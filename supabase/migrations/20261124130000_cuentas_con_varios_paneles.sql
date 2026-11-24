-- =============================================================================
-- FastTick — Migración 15: una misma cuenta con varios paneles
--
-- Es normal que una persona tenga su productora y, a la vez, venda o escanee
-- para otra productora. El "tipo de cuenta" (profiles.rol) sigue siendo uno,
-- pero los permisos de vendedor y de escáner ya dependían de una invitación
-- ACEPTADA a cada evento puntual, así que se amplían así:
--
--   * PRODUCTORA: sus eventos + vender/escanear donde tenga invitación aceptada.
--   * VENDEDOR:   vender/escanear donde tenga invitación aceptada (igual que antes).
--   * ESCANER:    solo escanear donde tenga invitación aceptada (igual que antes).
--   * SUPERADMIN: no se mezcla con nada (igual que antes).
--
-- Un VENDEDOR o ESCANER que se registra como productora con Google pasa a
-- PRODUCTORA y conserva sus invitaciones aceptadas.
--
-- Ningún permiso de productora alcanza eventos ajenos: todas sus políticas
-- exigen ser la dueña del evento (productora_id = auth.uid()).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Helpers: una productora también puede ser vendedora / escáner invitada
-- -----------------------------------------------------------------------------
create or replace function private.es_vendedor_de_evento(p_event_id uuid)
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
       and p.rol in ('VENDEDOR', 'PRODUCTORA')
       and p.activo
  );
$$;

create or replace function private.es_escaner_de_evento(p_event_id uuid)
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
       and p.rol in ('ESCANER', 'VENDEDOR', 'PRODUCTORA')
       and p.activo
  );
$$;

-- -----------------------------------------------------------------------------
-- 2. Aceptación de invitaciones — ahora también para productoras
--
--   * Solo cuentas de Google con email verificado (igual que antes).
--   * Sin perfil: VENDEDOR si hay alguna invitación de vendedor, si no ESCANER.
--   * PRODUCTORA y VENDEDOR aceptan invitaciones de vendedor y de escáner.
--   * ESCANER acepta solo las de escáner (SOLO_ESCANEO si lo invitan a vender).
--   * SUPERADMIN: ROL_INCOMPATIBLE.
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

  if found and v_profile.rol not in ('VENDEDOR', 'ESCANER', 'PRODUCTORA') then
    return jsonb_build_object('ok', false, 'motivo', 'ROL_INCOMPATIBLE');
  end if;
  if found and not v_profile.activo then
    return jsonb_build_object('ok', false, 'motivo', 'CUENTA_SUSPENDIDA');
  end if;
  -- Mismo email ya usado por otra cuenta distinta.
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

  if v_rol in ('VENDEDOR', 'PRODUCTORA') then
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

-- -----------------------------------------------------------------------------
-- 3. Alta de productora con Google — un vendedor o escáner puede pasar a productora
-- -----------------------------------------------------------------------------
create or replace function public.registrar_productora_google(p_nombre text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  v_user    record;
  v_email   text;
  v_nombre  text := left(nullif(trim(p_nombre), ''), 120);
  v_profile public.profiles%rowtype;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'motivo', 'NO_AUTENTICADO');
  end if;

  select u.email, u.email_confirmed_at, u.raw_app_meta_data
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

  if found then
    if v_profile.rol = 'PRODUCTORA' then
      return jsonb_build_object('ok', true, 'creada', false);
    end if;
    if v_profile.rol = 'SUPERADMIN' then
      return jsonb_build_object('ok', false, 'motivo', 'ROL_INCOMPATIBLE');
    end if;
    if not v_profile.activo then
      return jsonb_build_object('ok', false, 'motivo', 'CUENTA_SUSPENDIDA');
    end if;
  elsif exists (select 1 from public.profiles where email = v_email) then
    return jsonb_build_object('ok', false, 'motivo', 'ROL_INCOMPATIBLE');
  end if;

  if v_nombre is null then
    return jsonb_build_object('ok', false, 'motivo', 'NOMBRE_INVALIDO');
  end if;

  if v_profile.id is null then
    insert into public.profiles (id, email, nombre, rol, credit_balance)
    values (v_uid, v_email, v_nombre, 'PRODUCTORA', 0);
  else
    -- Vendedor o escáner que además arma su productora: conserva sus invitaciones aceptadas.
    update public.profiles
       set rol = 'PRODUCTORA', nombre = v_nombre
     where id = v_uid;
  end if;

  return jsonb_build_object('ok', true, 'creada', true);
end;
$$;

-- -----------------------------------------------------------------------------
-- 4. ¿Qué paneles puede abrir el usuario actual? (para elegir al entrar)
-- -----------------------------------------------------------------------------
create function public.mis_paneles()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
           'admin', coalesce(p.rol = 'SUPERADMIN', false),
           'productora', coalesce(p.rol = 'PRODUCTORA', false),
           'vendedor', coalesce(
             p.rol = 'VENDEDOR'
             or (p.rol = 'PRODUCTORA' and exists (
               select 1 from public.event_vendedores ev
                where ev.user_id = p.id and ev.estado = 'ACEPTADA')),
             false),
           'escaner', coalesce(
             p.rol = 'ESCANER'
             or (p.rol in ('VENDEDOR', 'PRODUCTORA') and exists (
               select 1 from public.event_escaneres ee
                where ee.user_id = p.id and ee.estado = 'ACEPTADA')),
             false)
         )
    from (select 1) uno
    left join public.profiles p on p.id = auth.uid() and p.activo;
$$;

revoke all on function public.mis_paneles() from public, anon;
grant execute on function public.mis_paneles() to authenticated;
