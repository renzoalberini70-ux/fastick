-- =============================================================================
-- FastTick — Migración 9: método de cobro por productora (Mercado Pago OAuth)
--
-- Cada productora conecta SU cuenta de Mercado Pago (OAuth de marketplace). Las
-- credenciales (access_token + refresh_token) se guardan cifradas en Supabase
-- Vault; payment_configs solo guarda la referencia (credenciales_secret_id).
-- Leer o escribir credenciales: solo service_role (Edge Functions).
-- =============================================================================

alter table public.payment_configs
  add column mp_user_id text,
  add column expira_at  timestamptz,
  add column updated_at timestamptz not null default now();

-- Un solo método de cobro activo por productora.
create unique index payment_configs_un_activo_por_productora
  on public.payment_configs (user_id)
  where activo;

-- La productora ve si está conectada (nunca las credenciales).
grant select (mp_user_id, expira_at, updated_at) on public.payment_configs to authenticated;

-- -----------------------------------------------------------------------------
-- Guardar/actualizar credenciales de Mercado Pago (solo backend)
-- -----------------------------------------------------------------------------
create function public.guardar_credenciales_mp(
  p_productora_id uuid,
  p_access_token  text,
  p_refresh_token text,
  p_mp_user_id    text,
  p_expira_at     timestamptz
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_cfg     public.payment_configs%rowtype;
  v_secreto text := jsonb_build_object('access_token', p_access_token, 'refresh_token', p_refresh_token)::text;
  v_secret_id uuid;
begin
  if not exists (select 1 from public.profiles where id = p_productora_id and rol = 'PRODUCTORA') then
    raise exception 'Productora inexistente';
  end if;

  select * into v_cfg
    from public.payment_configs
   where user_id = p_productora_id and proveedor = 'MERCADOPAGO'
   for update;

  if found and v_cfg.credenciales_secret_id is not null then
    perform vault.update_secret(v_cfg.credenciales_secret_id, v_secreto);
    v_secret_id := v_cfg.credenciales_secret_id;
  else
    v_secret_id := vault.create_secret(v_secreto, 'mp-' || p_productora_id::text, 'Credenciales Mercado Pago de la productora');
  end if;

  -- Desactiva cualquier otro método activo y deja Mercado Pago como el vigente.
  update public.payment_configs set activo = false, updated_at = now()
   where user_id = p_productora_id and proveedor <> 'MERCADOPAGO' and activo;

  insert into public.payment_configs (user_id, proveedor, credenciales_secret_id, activo, mp_user_id, expira_at, updated_at)
  values (p_productora_id, 'MERCADOPAGO', v_secret_id, true, p_mp_user_id, p_expira_at, now())
  on conflict (user_id, proveedor) do update
     set credenciales_secret_id = excluded.credenciales_secret_id,
         activo = true,
         mp_user_id = excluded.mp_user_id,
         expira_at = excluded.expira_at,
         updated_at = now();
end;
$$;

-- -----------------------------------------------------------------------------
-- Leer credenciales activas de una productora (solo backend)
-- -----------------------------------------------------------------------------
create function public.obtener_credenciales_cobro(p_productora_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
           'proveedor', c.proveedor,
           'mp_user_id', c.mp_user_id,
           'expira_at', c.expira_at
         ) || coalesce(s.decrypted_secret::jsonb, '{}'::jsonb)
    from public.payment_configs c
    left join vault.decrypted_secrets s on s.id = c.credenciales_secret_id
   where c.user_id = p_productora_id and c.activo
   limit 1;
$$;

-- -----------------------------------------------------------------------------
-- La productora desconecta su cuenta: se borran las credenciales de Vault.
-- -----------------------------------------------------------------------------
create function public.desconectar_cobro()
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_ids uuid[];
begin
  if coalesce(private.rol_actual() = 'PRODUCTORA', false) is false then
    raise exception 'Solo productoras' using errcode = '42501';
  end if;

  select array_agg(credenciales_secret_id) into v_ids
    from public.payment_configs
   where user_id = auth.uid() and credenciales_secret_id is not null;

  update public.payment_configs
     set activo = false, credenciales_secret_id = null, mp_user_id = null, expira_at = null, updated_at = now()
   where user_id = auth.uid();

  if v_ids is not null then
    delete from vault.secrets where id = any (v_ids);
  end if;
end;
$$;

revoke all on function public.guardar_credenciales_mp(uuid, text, text, text, timestamptz) from public, anon, authenticated;
revoke all on function public.obtener_credenciales_cobro(uuid)                             from public, anon, authenticated;
revoke all on function public.desconectar_cobro()                                          from public, anon;
grant execute on function public.guardar_credenciales_mp(uuid, text, text, text, timestamptz) to service_role;
grant execute on function public.obtener_credenciales_cobro(uuid)                             to service_role;
grant execute on function public.desconectar_cobro()                                          to authenticated;
