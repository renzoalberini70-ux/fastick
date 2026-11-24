-- =============================================================================
-- FastTick — Migración 14: alta de productora con Google
--
-- Además del registro con email + contraseña (trigger private.handle_new_user),
-- una productora puede registrarse con Google desde /registro. El login con
-- Google sigue SIN crear perfil por sí solo: después de volver de Google, la
-- pantalla /registro/google pide el nombre de la productora y llama a esta RPC,
-- que valida del lado confiable y crea el perfil PRODUCTORA con 0 créditos.
--
-- Reglas:
--   * Solo cuentas de Google con email verificado.
--   * Si el usuario ya tiene perfil PRODUCTORA → OK (idempotente, no toca nada).
--   * Si ya tiene otro rol (vendedor, escáner, superadmin) → ROL_INCOMPATIBLE.
--   * Si el email ya pertenece a otra cuenta → ROL_INCOMPATIBLE.
--   * El rol nunca lo elige el cliente: esta función solo puede crear PRODUCTORA.
-- =============================================================================

create function public.registrar_productora_google(p_nombre text)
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
    return jsonb_build_object('ok', false, 'motivo', 'ROL_INCOMPATIBLE');
  end if;

  if exists (select 1 from public.profiles where email = v_email) then
    return jsonb_build_object('ok', false, 'motivo', 'ROL_INCOMPATIBLE');
  end if;

  if v_nombre is null then
    return jsonb_build_object('ok', false, 'motivo', 'NOMBRE_INVALIDO');
  end if;

  insert into public.profiles (id, email, nombre, rol, credit_balance)
  values (v_uid, v_email, v_nombre, 'PRODUCTORA', 0);

  return jsonb_build_object('ok', true, 'creada', true);
end;
$$;

revoke all on function public.registrar_productora_google(text) from public, anon;
grant execute on function public.registrar_productora_google(text) to authenticated;
