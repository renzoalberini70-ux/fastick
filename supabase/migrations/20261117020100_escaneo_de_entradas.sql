-- =============================================================================
-- FastTick — Migración 12: escaneo de entradas en la puerta
--
-- Quién puede escanear los QR de un evento:
--   * la productora dueña del evento,
--   * los vendedores con invitación ACEPTADA a ese evento,
--   * los escáneres con invitación ACEPTADA a ese evento (rol ESCANER).
--
-- El rol ESCANER solo puede escanear: no ve eventos, ventas, tandas ni compradores
-- por las tablas. Todo lo que necesita lo recibe por RPC con los datos mínimos.
-- Por eso sus invitaciones van en una tabla propia (event_escaneres) y no en
-- event_vendedores: las políticas que dan acceso a "vendedores del evento" nunca
-- lo alcanzan.
--
-- Escanear = RPC validar_entrada(): bloquea el ticket (FOR UPDATE), verifica que
-- sea de ese evento y de una orden PAGADA, y lo marca USADO una sola vez.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Quién escaneó cada entrada
-- -----------------------------------------------------------------------------
alter table public.tickets
  add column escaneado_por uuid references public.profiles (id) on delete set null;

-- -----------------------------------------------------------------------------
-- 2. event_escaneres — invitación/membresía de un escáner a un evento
--    (misma forma que event_vendedores)
-- -----------------------------------------------------------------------------
create table public.event_escaneres (
  id          uuid primary key default gen_random_uuid(),
  event_id    uuid not null references public.events (id) on delete cascade,
  email       text not null check (email = lower(email)),
  user_id     uuid references public.profiles (id) on delete set null,
  estado      public.estado_invitacion not null default 'PENDIENTE',
  token       text not null unique default public.generar_token(),
  invited_at  timestamptz not null default now(),
  accepted_at timestamptz,
  unique (event_id, email),
  check (estado <> 'ACEPTADA' or (user_id is not null and accepted_at is not null))
);

create index event_escaneres_user_id_idx on public.event_escaneres (user_id);
create index event_escaneres_email_idx   on public.event_escaneres (email);

alter table public.event_escaneres enable row level security;

grant select on public.event_escaneres to authenticated;
grant insert (event_id, email) on public.event_escaneres to authenticated;
grant update (estado) on public.event_escaneres to authenticated;
grant delete on public.event_escaneres to authenticated;

create policy "event_escaneres: productora ve las de sus eventos"
  on public.event_escaneres for select to authenticated
  using ((select private.es_productora_de_evento(event_id)));

create policy "event_escaneres: superadmin ve todas"
  on public.event_escaneres for select to authenticated
  using ((select private.es_superadmin()));

create policy "event_escaneres: productora invita"
  on public.event_escaneres for insert to authenticated
  with check ((select private.es_productora_de_evento(event_id)));

-- La productora puede revocar o reactivar como PENDIENTE, nunca marcar ACEPTADA.
create policy "event_escaneres: productora revoca"
  on public.event_escaneres for update to authenticated
  using ((select private.es_productora_de_evento(event_id)))
  with check ((select private.es_productora_de_evento(event_id)) and estado <> 'ACEPTADA');

create policy "event_escaneres: productora borra pendientes"
  on public.event_escaneres for delete to authenticated
  using ((select private.es_productora_de_evento(event_id)) and estado = 'PENDIENTE');

-- -----------------------------------------------------------------------------
-- 3. Helpers de autorización
-- -----------------------------------------------------------------------------
-- ¿El usuario actual tiene invitación de escáner ACEPTADA al evento?
-- (Un VENDEDOR también puede aceptar invitaciones de escáner: ambos pueden escanear.)
create function private.es_escaner_de_evento(p_event_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.event_escaneres ee
      join public.profiles p on p.id = ee.user_id
     where ee.event_id = p_event_id
       and ee.user_id = auth.uid()
       and ee.estado = 'ACEPTADA'
       and p.rol in ('ESCANER', 'VENDEDOR')
       and p.activo
  );
$$;

create function private.puede_escanear_evento(p_event_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.es_productora_de_evento(p_event_id)
      or private.es_vendedor_de_evento(p_event_id)
      or private.es_escaner_de_evento(p_event_id);
$$;

revoke all on function private.es_escaner_de_evento(uuid)  from public;
revoke all on function private.puede_escanear_evento(uuid) from public;
grant execute on function private.es_escaner_de_evento(uuid)  to authenticated;
grant execute on function private.puede_escanear_evento(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 4. Aceptación de invitaciones (vendedor y escáner) — reemplaza la versión anterior
--
-- Reglas:
--   * Solo cuentas de Google con email verificado (igual que antes).
--   * Sin perfil: si hay alguna invitación de VENDEDOR pendiente → perfil VENDEDOR;
--     si solo hay de escáner → perfil ESCANER.
--   * Un VENDEDOR acepta sus invitaciones de vendedor y de escáner.
--   * Un ESCANER acepta solo las de escáner: nunca puede vender.
-- -----------------------------------------------------------------------------
create or replace function public.aceptar_invitaciones()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid      uuid := auth.uid();
  v_user     record;
  v_email    text;
  v_profile  public.profiles%rowtype;
  v_rol      public.rol_usuario;
  v_hay_vend boolean;
  v_hay_esc  boolean;
  v_vend     integer := 0;
  v_esc      integer := 0;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'motivo', 'NO_AUTENTICADO');
  end if;

  select u.email, u.email_confirmed_at, u.raw_app_meta_data, u.raw_user_meta_data
    into v_user
    from auth.users u
   where u.id = v_uid;

  v_email := lower(v_user.email);

  if not coalesce(v_user.raw_app_meta_data -> 'providers', '[]'::jsonb) ? 'google' then
    return jsonb_build_object('ok', false, 'motivo', 'SOLO_GOOGLE');
  end if;
  if v_user.email_confirmed_at is null then
    return jsonb_build_object('ok', false, 'motivo', 'EMAIL_NO_VERIFICADO');
  end if;

  select * into v_profile from public.profiles where id = v_uid for update;

  if found and v_profile.rol not in ('VENDEDOR', 'ESCANER') then
    return jsonb_build_object('ok', false, 'motivo', 'ROL_INCOMPATIBLE');
  end if;
  if found and not v_profile.activo then
    return jsonb_build_object('ok', false, 'motivo', 'CUENTA_SUSPENDIDA');
  end if;
  -- Mismo email ya usado por otra cuenta (p. ej. una productora con contraseña).
  if exists (select 1 from public.profiles where email = v_email and id <> v_uid) then
    return jsonb_build_object('ok', false, 'motivo', 'ROL_INCOMPATIBLE');
  end if;

  perform 1 from public.event_vendedores where email = v_email and estado = 'PENDIENTE' for update;
  v_hay_vend := found;
  perform 1 from public.event_escaneres where email = v_email and estado = 'PENDIENTE' for update;
  v_hay_esc := found;

  v_rol := coalesce(
    v_profile.rol,
    case when v_hay_vend then 'VENDEDOR'::public.rol_usuario
         when v_hay_esc  then 'ESCANER'::public.rol_usuario end
  );

  if v_rol is null then
    return jsonb_build_object('ok', false, 'motivo', 'SIN_INVITACION');
  end if;

  -- Una cuenta de escaneo invitada solo a vender: no se acepta (sus otras invitaciones sí).
  if v_rol = 'ESCANER' and v_hay_vend and not v_hay_esc then
    return jsonb_build_object('ok', false, 'motivo', 'SOLO_ESCANEO');
  end if;

  if v_profile.id is null then
    insert into public.profiles (id, email, nombre, rol, credit_balance)
    values (
      v_uid,
      v_email,
      left(nullif(trim(coalesce(v_user.raw_user_meta_data ->> 'full_name', v_user.raw_user_meta_data ->> 'name')), ''), 120),
      v_rol,
      0
    );
  end if;

  if v_rol = 'VENDEDOR' then
    update public.event_vendedores
       set estado = 'ACEPTADA', user_id = v_uid, accepted_at = now()
     where email = v_email and estado = 'PENDIENTE';
    get diagnostics v_vend = row_count;
  end if;

  update public.event_escaneres
     set estado = 'ACEPTADA', user_id = v_uid, accepted_at = now()
   where email = v_email and estado = 'PENDIENTE';
  get diagnostics v_esc = row_count;

  return jsonb_build_object('ok', true, 'aceptadas', v_vend + v_esc, 'rol', v_rol);
end;
$$;

-- Datos mínimos de una invitación (vendedor o escáner) para la pantalla de bienvenida.
create or replace function public.obtener_invitacion(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
           'tipo', i.tipo,
           'evento', e.nombre,
           'productora', coalesce(p.nombre, 'una productora'),
           'estado', i.estado,
           'email_parcial', left(i.email, 2) || '•••@' || split_part(i.email, '@', 2)
         )
    from (
      select 'VENDEDOR' as tipo, event_id, email, estado, token from public.event_vendedores
      union all
      select 'ESCANER', event_id, email, estado, token from public.event_escaneres
    ) i
    join public.events e on e.id = i.event_id
    join public.profiles p on p.id = e.productora_id
   where i.token = p_token
     and length(p_token) = 64
   limit 1;
$$;

-- -----------------------------------------------------------------------------
-- 5. Escaneo
-- -----------------------------------------------------------------------------
-- Valida una entrada en la puerta y la marca USADA (una sola vez, atómico).
-- p_codigo: el contenido del QR (el UUID de tickets.codigo_qr; si viene dentro
-- de un texto más largo, se extrae el UUID).
create function public.validar_entrada(p_event_id uuid, p_codigo text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  v_txt    text;
  v_codigo uuid;
  v_t      record;
  v_numero integer;
  v_por    text;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'motivo', 'NO_AUTENTICADO');
  end if;
  if not private.puede_escanear_evento(p_event_id) then
    return jsonb_build_object('ok', false, 'motivo', 'SIN_PERMISO');
  end if;

  v_txt := substring(coalesce(p_codigo, '') from '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}');
  if v_txt is not null then
    v_codigo := v_txt::uuid;
  else
    -- Código corto (carga a mano): los primeros 8 caracteres del código, ej. "3F2A-9C1E".
    -- Se busca SOLO entre las entradas de este evento; si no hay exactamente una, no existe.
    v_txt := lower(regexp_replace(coalesce(p_codigo, ''), '[^0-9a-fA-F]', '', 'g'));
    if length(v_txt) <> 8 then
      return jsonb_build_object('ok', true, 'resultado', 'CODIGO_INVALIDO');
    end if;
    select min(t.codigo_qr::text)::uuid into v_codigo
      from public.tickets t
      join public.orders o on o.id = t.order_id
     where o.event_id = p_event_id
       and left(t.codigo_qr::text, 8) = v_txt
    having count(*) = 1;
    if v_codigo is null then
      return jsonb_build_object('ok', true, 'resultado', 'NO_EXISTE');
    end if;
  end if;

  select t.id, t.order_id, t.estado, t.used_at, t.created_at, t.escaneado_por,
         o.event_id, o.estado_pago, o.cantidad_entradas, o.email, pt.nombre as tanda
    into v_t
    from public.tickets t
    join public.orders o on o.id = t.order_id
    join public.price_tiers pt on pt.id = o.price_tier_id
   where t.codigo_qr = v_codigo
     for update of t;

  if not found then
    return jsonb_build_object('ok', true, 'resultado', 'NO_EXISTE');
  end if;
  -- No se revela de qué evento es.
  if v_t.event_id <> p_event_id then
    return jsonb_build_object('ok', true, 'resultado', 'OTRO_EVENTO');
  end if;
  if v_t.estado_pago <> 'PAGADO' then
    return jsonb_build_object('ok', true, 'resultado', 'NO_PAGADA');
  end if;

  select count(*) into v_numero
    from public.tickets t2
   where t2.order_id = v_t.order_id
     and (t2.created_at, t2.id) <= (v_t.created_at, v_t.id);

  if v_t.estado = 'USADO' then
    select coalesce(nullif(trim(p.nombre), ''), left(p.email, 2) || '•••@' || split_part(p.email, '@', 2))
      into v_por
      from public.profiles p
     where p.id = v_t.escaneado_por;

    return jsonb_build_object(
      'ok', true, 'resultado', 'YA_USADA',
      'usada_at', v_t.used_at, 'usada_por', v_por,
      'tanda', v_t.tanda, 'numero', v_numero, 'de', v_t.cantidad_entradas
    );
  end if;

  update public.tickets
     set estado = 'USADO', used_at = now(), escaneado_por = v_uid
   where id = v_t.id;

  return jsonb_build_object(
    'ok', true, 'resultado', 'VALIDA',
    'tanda', v_t.tanda, 'numero', v_numero, 'de', v_t.cantidad_entradas,
    'email_parcial', left(v_t.email, 2) || '•••@' || split_part(v_t.email, '@', 2)
  );
end;
$$;

-- Nombre del evento y contador de ingresos, para la pantalla del escáner.
create function public.resumen_escaneo(p_event_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_res jsonb;
begin
  if not private.puede_escanear_evento(p_event_id) then
    return jsonb_build_object('ok', false, 'motivo', 'SIN_PERMISO');
  end if;

  select jsonb_build_object(
           'ok', true,
           'nombre', e.nombre,
           'fecha', e.fecha,
           'lugar', e.lugar,
           'ingresadas', (select count(*) from public.tickets t join public.orders o on o.id = t.order_id
                           where o.event_id = e.id and o.estado_pago = 'PAGADO' and t.estado = 'USADO'),
           'total', (select count(*) from public.tickets t join public.orders o on o.id = t.order_id
                      where o.event_id = e.id and o.estado_pago = 'PAGADO')
         )
    into v_res
    from public.events e
   where e.id = p_event_id;

  return v_res;
end;
$$;

-- Eventos que el usuario actual puede escanear (los próximos primero).
create function public.eventos_para_escanear()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(x order by x.pasado, x.fecha), '[]'::jsonb)
    from (
      select e.id, e.nombre, e.fecha, e.lugar, e.imagen_url,
             e.fecha < now() - interval '1 day' as pasado,
             (select count(*) from public.tickets t join public.orders o on o.id = t.order_id
               where o.event_id = e.id and o.estado_pago = 'PAGADO' and t.estado = 'USADO') as ingresadas,
             (select count(*) from public.tickets t join public.orders o on o.id = t.order_id
               where o.event_id = e.id and o.estado_pago = 'PAGADO') as total
        from public.events e
       where e.estado <> 'BORRADOR'
         and private.puede_escanear_evento(e.id)
    ) x;
$$;

revoke all on function public.validar_entrada(uuid, text)  from public, anon;
revoke all on function public.resumen_escaneo(uuid)        from public, anon;
revoke all on function public.eventos_para_escanear()      from public, anon;
grant execute on function public.validar_entrada(uuid, text) to authenticated;
grant execute on function public.resumen_escaneo(uuid)       to authenticated;
grant execute on function public.eventos_para_escanear()     to authenticated;
