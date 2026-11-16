-- =============================================================================
-- FastTick — Migración 4: lógica de tandas y bucket de flyers
--
-- Orden de bloqueo en TODA operación que cambia estados de tandas o vende:
--   events (FOR UPDATE)  →  price_tiers  →  profiles
-- Así evitamos deadlocks y carreras entre ventas, activaciones y jobs.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Entradas reservadas por órdenes online PENDIENTE con reserva vigente
-- -----------------------------------------------------------------------------
create function private.reservas_activas_tanda(p_tier_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(o.cantidad_entradas), 0)::integer
    from public.orders o
   where o.price_tier_id = p_tier_id
     and o.estado_pago = 'PENDIENTE'
     and o.reservada_hasta > now();
$$;

-- -----------------------------------------------------------------------------
-- Activa la próxima tanda PENDIENTE (por orden) de un evento.
-- Las PENDIENTE cuya fecha_limite ya pasó se marcan CERRADA y se saltean.
-- Precondición: el llamador ya bloqueó la fila del evento y no hay VIGENTE.
-- Devuelve el id de la tanda activada, o null si no quedaba ninguna.
-- -----------------------------------------------------------------------------
create function private.activar_siguiente_tanda(p_event_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  update public.price_tiers
     set estado = 'CERRADA'
   where event_id = p_event_id
     and estado = 'PENDIENTE'
     and fecha_limite is not null
     and fecha_limite <= now();

  update public.price_tiers
     set estado = 'VIGENTE', activada_at = now(), activacion = 'AUTOMATICA'
   where id = (
           select t.id
             from public.price_tiers t
            where t.event_id = p_event_id
              and t.estado = 'PENDIENTE'
            order by t.orden
            limit 1
         )
  returning id into v_id;

  return v_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Si el evento está PUBLICADO y no tiene tanda VIGENTE, activa la siguiente.
-- -----------------------------------------------------------------------------
create function private.asegurar_tanda_vigente(p_event_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform 1 from public.events
   where id = p_event_id and estado = 'PUBLICADO'
   for update;

  if not found then
    return;
  end if;

  if not exists (
    select 1 from public.price_tiers
     where event_id = p_event_id and estado = 'VIGENTE'
  ) then
    perform private.activar_siguiente_tanda(p_event_id);
  end if;
end;
$$;

-- Al publicar un evento → se activa su primera tanda.
create function private.trg_evento_publicado()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.asegurar_tanda_vigente(new.id);
  return null;
end;
$$;

create trigger evento_publicado
  after insert or update of estado on public.events
  for each row
  when (new.estado = 'PUBLICADO')
  execute function private.trg_evento_publicado();

-- Al agregar una tanda a un evento publicado sin tanda vigente → se activa.
create function private.trg_tanda_creada()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.asegurar_tanda_vigente(new.event_id);
  return null;
end;
$$;

create trigger tanda_creada
  after insert on public.price_tiers
  for each row
  execute function private.trg_tanda_creada();

-- -----------------------------------------------------------------------------
-- No permitir bajar el límite de una tanda por debajo de vendidas + reservadas.
-- -----------------------------------------------------------------------------
create function private.trg_validar_cantidad_total()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_minimo integer;
begin
  v_minimo := new.cantidad_vendida + private.reservas_activas_tanda(new.id);
  if new.cantidad_total < v_minimo then
    raise exception 'El límite de la tanda no puede ser menor a % (vendidas + reservadas)', v_minimo
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger validar_cantidad_total
  before update of cantidad_total on public.price_tiers
  for each row
  when (new.cantidad_total < old.cantidad_total)
  execute function private.trg_validar_cantidad_total();

-- -----------------------------------------------------------------------------
-- RPC: activación manual de una tanda por la productora
-- -----------------------------------------------------------------------------
create function public.activar_tanda(p_tier_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event_id uuid;
  v_tier     public.price_tiers%rowtype;
begin
  select event_id into v_event_id from public.price_tiers where id = p_tier_id;

  if v_event_id is null or not private.es_productora_de_evento(v_event_id) then
    raise exception 'Tanda inexistente o sin permisos' using errcode = '42501';
  end if;

  perform 1 from public.events where id = v_event_id for update;

  select * into v_tier from public.price_tiers where id = p_tier_id for update;

  if v_tier.estado <> 'PENDIENTE' then
    raise exception 'Solo se puede activar una tanda PENDIENTE (estado actual: %)', v_tier.estado
      using errcode = 'P0001';
  end if;

  if v_tier.fecha_limite is not null and v_tier.fecha_limite <= now() then
    raise exception 'La fecha límite de la tanda ya pasó' using errcode = 'P0001';
  end if;

  update public.price_tiers
     set estado = 'CERRADA'
   where event_id = v_event_id and estado = 'VIGENTE';

  update public.price_tiers
     set estado = 'VIGENTE', activada_at = now(), activacion = 'MANUAL'
   where id = p_tier_id;
end;
$$;

revoke all on function public.activar_tanda(uuid) from public, anon;
grant execute on function public.activar_tanda(uuid) to authenticated;

revoke all on function private.reservas_activas_tanda(uuid)     from public;
revoke all on function private.activar_siguiente_tanda(uuid)    from public;
revoke all on function private.asegurar_tanda_vigente(uuid)     from public;
revoke all on function private.trg_evento_publicado()           from public;
revoke all on function private.trg_tanda_creada()               from public;
revoke all on function private.trg_validar_cantidad_total()     from public;

-- -----------------------------------------------------------------------------
-- Storage: bucket público event-flyers
-- Lectura pública por URL (lo necesitan los crawlers de og:image).
-- Cada productora escribe solo en su carpeta: event-flyers/<auth.uid()>/...
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('event-flyers', 'event-flyers', true, 5242880, array['image/jpeg', 'image/webp', 'image/png'])
on conflict (id) do nothing;

create policy "event-flyers: productora ve su carpeta"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'event-flyers'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "event-flyers: productora sube a su carpeta"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'event-flyers'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select private.rol_actual()) = 'PRODUCTORA'
  );

create policy "event-flyers: productora reemplaza en su carpeta"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'event-flyers'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select private.rol_actual()) = 'PRODUCTORA'
  );

create policy "event-flyers: productora borra de su carpeta"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'event-flyers'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select private.rol_actual()) = 'PRODUCTORA'
  );
