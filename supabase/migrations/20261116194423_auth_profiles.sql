-- =============================================================================
-- FastTick — Migración 2: alta de cuentas y perfiles
--
-- * Registro con email + contraseña  → perfil PRODUCTORA con 0 créditos.
-- * Login con Google (vendedores)     → NO se crea perfil acá. El perfil
--   VENDEDOR se crea al validar la invitación (Edge Function / RPC confiable).
-- * El rol nunca lo elige el cliente: se ignora cualquier metadata de rol.
-- * Superadmin: solo mediante private.promover_a_superadmin(), ejecutable
--   únicamente por el dueño de la base (SQL editor / psql), nunca vía API.
-- =============================================================================

-- Esquema no expuesto por la API (config.toml → api.schemas solo incluye public).
-- Acá viven funciones auxiliares y administrativas.
create schema if not exists private;
revoke all on schema private from public;

-- -----------------------------------------------------------------------------
-- Crear perfil al registrarse
-- -----------------------------------------------------------------------------
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_provider text := coalesce(new.raw_app_meta_data ->> 'provider', 'email');
  v_nombre   text := nullif(trim(new.raw_user_meta_data ->> 'nombre'), '');
begin
  -- Solo el registro con email/contraseña crea una productora.
  if v_provider <> 'email' then
    return new;
  end if;

  insert into public.profiles (id, email, nombre, rol, credit_balance)
  values (new.id, lower(new.email), left(v_nombre, 120), 'PRODUCTORA', 0);

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- -----------------------------------------------------------------------------
-- Mantener profiles.email sincronizado si cambia el email en Auth
-- -----------------------------------------------------------------------------
create function private.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles
     set email = lower(new.email)
   where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function private.handle_user_email_change();

-- -----------------------------------------------------------------------------
-- Promover un usuario existente a SUPERADMIN (proceso administrativo manual)
--   select private.promover_a_superadmin('admin@ejemplo.com');
-- El usuario primero se registra normalmente y después se lo promueve.
-- -----------------------------------------------------------------------------
create function private.promover_a_superadmin(p_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles
     set rol = 'SUPERADMIN', credit_balance = 0
   where email = lower(trim(p_email));

  if not found then
    raise exception 'No existe un perfil con el email %', p_email;
  end if;
end;
$$;

revoke all on function private.handle_new_user()           from public, anon, authenticated;
revoke all on function private.handle_user_email_change()  from public, anon, authenticated;
revoke all on function private.promover_a_superadmin(text) from public, anon, authenticated, service_role;
