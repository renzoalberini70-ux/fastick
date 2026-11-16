-- =============================================================================
-- FastTick — Migración 3: privilegios, RLS y vista pública
--
-- Criterio:
-- * Lecturas desde el cliente: controladas por RLS (mínimo privilegio).
-- * Escrituras simples de la productora (eventos, tandas, invitaciones):
--   permitidas por RLS, pero SOLO sobre las columnas que puede tocar
--   (grants por columna). Estados, stock vendido, créditos, roles, órdenes y
--   tickets NUNCA se escriben desde el cliente: se hacen vía RPC/Edge Functions.
-- * anon no lee tablas: solo la vista eventos_publicos.
-- * Productoras / vendedores suspendidos (activo = false) pierden el acceso.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Privilegios: partir de cero y dar solo lo necesario
-- -----------------------------------------------------------------------------
revoke all on all tables    in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;

-- Objetos futuros creados por postgres en public tampoco quedan abiertos:
-- cada migración nueva debe otorgar privilegios explícitamente.
alter default privileges for role postgres in schema public revoke all on tables    from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on functions from public, anon, authenticated;

-- generar_token() es el default de columnas que la productora inserta.
grant execute on function public.generar_token() to authenticated;

-- Los helpers de RLS viven en private y se ejecutan desde las políticas.
grant usage on schema private to anon, authenticated;

-- -----------------------------------------------------------------------------
-- 2. Helpers de autorización (security definer: evitan recursión de RLS)
-- -----------------------------------------------------------------------------
create function private.rol_actual()
returns public.rol_usuario
language sql
stable
security definer
set search_path = ''
as $$
  select p.rol
    from public.profiles p
   where p.id = auth.uid()
     and p.activo;
$$;

create function private.es_superadmin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.rol_actual() = 'SUPERADMIN', false);
$$;

-- ¿El usuario actual es la productora (activa) dueña del evento?
create function private.es_productora_de_evento(p_event_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.events e
      join public.profiles p on p.id = e.productora_id
     where e.id = p_event_id
       and p.id = auth.uid()
       and p.rol = 'PRODUCTORA'
       and p.activo
  );
$$;

-- ¿El usuario actual es vendedor (activo) con invitación ACEPTADA al evento?
create function private.es_vendedor_de_evento(p_event_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.event_vendedores ev
      join public.profiles p on p.id = ev.user_id
     where ev.event_id = p_event_id
       and ev.user_id = auth.uid()
       and ev.estado = 'ACEPTADA'
       and p.rol = 'VENDEDOR'
       and p.activo
  );
$$;

revoke all on function private.rol_actual()                   from public;
revoke all on function private.es_superadmin()                from public;
revoke all on function private.es_productora_de_evento(uuid)  from public;
revoke all on function private.es_vendedor_de_evento(uuid)    from public;
grant execute on function private.rol_actual()                  to authenticated;
grant execute on function private.es_superadmin()               to authenticated;
grant execute on function private.es_productora_de_evento(uuid) to authenticated;
grant execute on function private.es_vendedor_de_evento(uuid)   to authenticated;

-- -----------------------------------------------------------------------------
-- 3. profiles
-- -----------------------------------------------------------------------------
grant select on public.profiles to authenticated;
grant update (nombre) on public.profiles to authenticated;   -- solo el nombre

create policy "profiles: ver el propio"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));

create policy "profiles: superadmin ve todos"
  on public.profiles for select to authenticated
  using ((select private.es_superadmin()));

create policy "profiles: editar el propio nombre"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()) and activo)
  with check (id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- 4. events
-- -----------------------------------------------------------------------------
grant select on public.events to authenticated;
grant insert (productora_id, nombre, descripcion, fecha, lugar, imagen_url, slug, estado)
  on public.events to authenticated;
grant update (nombre, descripcion, fecha, lugar, imagen_url, slug, estado)
  on public.events to authenticated;
grant delete on public.events to authenticated;

create policy "events: productora ve los suyos"
  on public.events for select to authenticated
  using (productora_id = (select auth.uid()) and (select private.rol_actual()) = 'PRODUCTORA');

create policy "events: vendedor ve los que tiene asignados"
  on public.events for select to authenticated
  using ((select private.es_vendedor_de_evento(id)));

create policy "events: superadmin ve todos"
  on public.events for select to authenticated
  using ((select private.es_superadmin()));

create policy "events: productora crea"
  on public.events for insert to authenticated
  with check (productora_id = (select auth.uid()) and (select private.rol_actual()) = 'PRODUCTORA');

create policy "events: productora edita los suyos"
  on public.events for update to authenticated
  using (productora_id = (select auth.uid()) and (select private.rol_actual()) = 'PRODUCTORA')
  with check (productora_id = (select auth.uid()));

-- Solo borradores. Si ya tiene órdenes, la FK (on delete restrict) lo impide igual.
create policy "events: productora borra borradores"
  on public.events for delete to authenticated
  using (
    productora_id = (select auth.uid())
    and (select private.rol_actual()) = 'PRODUCTORA'
    and estado = 'BORRADOR'
  );

-- -----------------------------------------------------------------------------
-- 5. price_tiers — estado, cantidad_vendida y activación solo vía RPC
-- -----------------------------------------------------------------------------
grant select on public.price_tiers to authenticated;
grant insert (event_id, nombre, precio, cantidad_total, orden, fecha_limite)
  on public.price_tiers to authenticated;
grant update (nombre, precio, cantidad_total, orden, fecha_limite)
  on public.price_tiers to authenticated;
grant delete on public.price_tiers to authenticated;

create policy "price_tiers: productora ve las de sus eventos"
  on public.price_tiers for select to authenticated
  using ((select private.es_productora_de_evento(event_id)));

create policy "price_tiers: vendedor ve las de sus eventos"
  on public.price_tiers for select to authenticated
  using ((select private.es_vendedor_de_evento(event_id)));

create policy "price_tiers: superadmin ve todas"
  on public.price_tiers for select to authenticated
  using ((select private.es_superadmin()));

create policy "price_tiers: productora crea en sus eventos"
  on public.price_tiers for insert to authenticated
  with check ((select private.es_productora_de_evento(event_id)));

-- Solo tandas que todavía no terminaron (PENDIENTE o VIGENTE).
create policy "price_tiers: productora edita las de sus eventos"
  on public.price_tiers for update to authenticated
  using ((select private.es_productora_de_evento(event_id)) and estado in ('PENDIENTE', 'VIGENTE'))
  with check ((select private.es_productora_de_evento(event_id)));

-- Solo tandas que nunca se activaron. Si tiene órdenes, la FK lo impide igual.
create policy "price_tiers: productora borra pendientes sin ventas"
  on public.price_tiers for delete to authenticated
  using (
    (select private.es_productora_de_evento(event_id))
    and estado = 'PENDIENTE'
    and cantidad_vendida = 0
  );

-- -----------------------------------------------------------------------------
-- 6. event_vendedores — la aceptación solo la hace el backend
-- -----------------------------------------------------------------------------
grant select on public.event_vendedores to authenticated;
grant insert (event_id, email) on public.event_vendedores to authenticated;
grant update (estado) on public.event_vendedores to authenticated;
grant delete on public.event_vendedores to authenticated;

create policy "event_vendedores: productora ve las de sus eventos"
  on public.event_vendedores for select to authenticated
  using ((select private.es_productora_de_evento(event_id)));

create policy "event_vendedores: vendedor ve las propias"
  on public.event_vendedores for select to authenticated
  using (user_id = (select auth.uid()));

create policy "event_vendedores: superadmin ve todas"
  on public.event_vendedores for select to authenticated
  using ((select private.es_superadmin()));

create policy "event_vendedores: productora invita"
  on public.event_vendedores for insert to authenticated
  with check ((select private.es_productora_de_evento(event_id)));

-- La productora puede revocar o reactivar como PENDIENTE, nunca marcar ACEPTADA.
create policy "event_vendedores: productora revoca"
  on public.event_vendedores for update to authenticated
  using ((select private.es_productora_de_evento(event_id)))
  with check ((select private.es_productora_de_evento(event_id)) and estado <> 'ACEPTADA');

create policy "event_vendedores: productora borra pendientes"
  on public.event_vendedores for delete to authenticated
  using ((select private.es_productora_de_evento(event_id)) and estado = 'PENDIENTE');

-- -----------------------------------------------------------------------------
-- 7. orders — solo lectura desde el cliente
-- -----------------------------------------------------------------------------
grant select on public.orders to authenticated;

create policy "orders: productora ve las de sus eventos"
  on public.orders for select to authenticated
  using ((select private.es_productora_de_evento(event_id)));

-- El vendedor ve únicamente las ventas que cargó él, de eventos donde sigue asignado.
create policy "orders: vendedor ve sus ventas"
  on public.orders for select to authenticated
  using (vendedor_id = (select auth.uid()) and (select private.es_vendedor_de_evento(event_id)));

create policy "orders: superadmin ve todas"
  on public.orders for select to authenticated
  using ((select private.es_superadmin()));

-- -----------------------------------------------------------------------------
-- 8. tickets — solo lectura (el comprador accede por token vía RPC)
-- -----------------------------------------------------------------------------
grant select on public.tickets to authenticated;

-- La subconsulta sobre orders respeta las políticas de orders.
create policy "tickets: visibles si la orden es visible"
  on public.tickets for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id));

-- -----------------------------------------------------------------------------
-- 9. credit_packages — productoras ven los activos; superadmin CRUD completo
-- -----------------------------------------------------------------------------
grant select, insert, update, delete on public.credit_packages to authenticated;

create policy "credit_packages: productora ve los activos"
  on public.credit_packages for select to authenticated
  using (activo and (select private.rol_actual()) = 'PRODUCTORA');

create policy "credit_packages: superadmin ve todos"
  on public.credit_packages for select to authenticated
  using ((select private.es_superadmin()));

create policy "credit_packages: superadmin crea"
  on public.credit_packages for insert to authenticated
  with check ((select private.es_superadmin()));

create policy "credit_packages: superadmin edita"
  on public.credit_packages for update to authenticated
  using ((select private.es_superadmin()))
  with check ((select private.es_superadmin()));

create policy "credit_packages: superadmin borra"
  on public.credit_packages for delete to authenticated
  using ((select private.es_superadmin()));

-- -----------------------------------------------------------------------------
-- 10. credit_transactions — solo lectura (se crean/confirman vía backend)
-- -----------------------------------------------------------------------------
grant select on public.credit_transactions to authenticated;

create policy "credit_transactions: productora ve las propias"
  on public.credit_transactions for select to authenticated
  using (productora_id = (select auth.uid()) and (select private.rol_actual()) = 'PRODUCTORA');

create policy "credit_transactions: superadmin ve todas"
  on public.credit_transactions for select to authenticated
  using ((select private.es_superadmin()));

-- -----------------------------------------------------------------------------
-- 11. payment_configs — solo lectura de la propia (se configura vía backend)
-- -----------------------------------------------------------------------------
grant select (id, user_id, proveedor, activo, created_at) on public.payment_configs to authenticated;

create policy "payment_configs: productora ve las propias"
  on public.payment_configs for select to authenticated
  using (user_id = (select auth.uid()) and (select private.rol_actual()) = 'PRODUCTORA');

-- -----------------------------------------------------------------------------
-- 12. Vista pública eventos_publicos (anon + authenticated)
-- Corre con los privilegios del dueño (no del que consulta) a propósito: así
-- anon puede leer estos campos sin tener acceso a la tabla events.
-- Solo eventos PUBLICADO de productoras activas, solo campos públicos.
-- -----------------------------------------------------------------------------
create view public.eventos_publicos
with (security_barrier = true)
as
select
  e.id,
  e.slug,
  e.nombre,
  e.descripcion,
  e.fecha,
  e.lugar,
  e.imagen_url
from public.events e
join public.profiles p on p.id = e.productora_id
where e.estado = 'PUBLICADO'
  and p.activo;

revoke all on public.eventos_publicos from anon, authenticated;
grant select on public.eventos_publicos to anon, authenticated;
