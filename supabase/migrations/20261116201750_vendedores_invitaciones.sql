-- =============================================================================
-- FastTick — Migración 6: invitaciones de vendedores
--
-- Flujo: la productora invita un email a un evento → el vendedor entra con
-- Google usando ESE email → aceptar_invitaciones() valida del lado confiable:
--   * que el usuario actual se autenticó con Google y tiene el email verificado,
--   * que ese email no pertenece a una productora/superadmin (sin mezcla de roles),
--   * que existe al menos una invitación PENDIENTE para ese email,
-- y en una sola transacción crea el perfil VENDEDOR y acepta TODAS sus
-- invitaciones pendientes.
-- =============================================================================

create function public.aceptar_invitaciones()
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
  v_profile public.profiles%rowtype;
  v_n       integer;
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

  if found and v_profile.rol <> 'VENDEDOR' then
    return jsonb_build_object('ok', false, 'motivo', 'ROL_INCOMPATIBLE');
  end if;
  if found and not v_profile.activo then
    return jsonb_build_object('ok', false, 'motivo', 'CUENTA_SUSPENDIDA');
  end if;
  -- Mismo email ya usado por otra cuenta (p. ej. una productora con contraseña).
  if exists (select 1 from public.profiles where email = v_email and id <> v_uid) then
    return jsonb_build_object('ok', false, 'motivo', 'ROL_INCOMPATIBLE');
  end if;

  perform 1 from public.event_vendedores
   where email = v_email and estado = 'PENDIENTE'
   for update;

  if not found then
    -- Sin invitaciones nuevas: OK solo si ya era vendedor.
    if v_profile.id is null then
      return jsonb_build_object('ok', false, 'motivo', 'SIN_INVITACION');
    end if;
    return jsonb_build_object('ok', true, 'aceptadas', 0);
  end if;

  if v_profile.id is null then
    insert into public.profiles (id, email, nombre, rol, credit_balance)
    values (
      v_uid,
      v_email,
      left(nullif(trim(coalesce(v_user.raw_user_meta_data ->> 'full_name', v_user.raw_user_meta_data ->> 'name')), ''), 120),
      'VENDEDOR',
      0
    );
  end if;

  update public.event_vendedores
     set estado = 'ACEPTADA', user_id = v_uid, accepted_at = now()
   where email = v_email and estado = 'PENDIENTE';
  get diagnostics v_n = row_count;

  return jsonb_build_object('ok', true, 'aceptadas', v_n);
end;
$$;

-- -----------------------------------------------------------------------------
-- RPC pública: datos mínimos de una invitación (para la pantalla de bienvenida).
-- No revela el email completo.
-- -----------------------------------------------------------------------------
create function public.obtener_invitacion(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
           'evento', e.nombre,
           'productora', coalesce(p.nombre, 'una productora'),
           'estado', ev.estado,
           'email_parcial', left(ev.email, 2) || '•••@' || split_part(ev.email, '@', 2)
         )
    from public.event_vendedores ev
    join public.events e on e.id = ev.event_id
    join public.profiles p on p.id = e.productora_id
   where ev.token = p_token
     and length(p_token) = 64;
$$;

revoke all on function public.aceptar_invitaciones()   from public, anon;
revoke all on function public.obtener_invitacion(text) from public;
grant execute on function public.aceptar_invitaciones()   to authenticated;
grant execute on function public.obtener_invitacion(text) to anon, authenticated;
