-- =============================================================================
-- FastTick — Migración 16: el superadmin da (o quita) créditos a una productora
--
-- Para bonificar a una productora sin que tenga que comprar (y sin regalar
-- créditos automáticos al registrarse, que invitan a crear cuentas falsas).
-- Cada ajuste queda registrado: quién, a quién, cuánto, por qué y cuándo.
-- El saldo nunca puede quedar negativo (CHECK de profiles + validación acá).
-- =============================================================================

create table private.ajustes_creditos (
  id            uuid primary key default gen_random_uuid(),
  productora_id uuid not null references public.profiles (id),
  admin_id      uuid not null references public.profiles (id),
  cantidad      integer not null check (cantidad <> 0),
  saldo_final   integer not null check (saldo_final >= 0),
  motivo        text not null check (length(trim(motivo)) between 3 and 200),
  created_at    timestamptz not null default now()
);
create index ajustes_creditos_productora_idx on private.ajustes_creditos (productora_id, created_at desc);

-- Suma (cantidad > 0) o resta (cantidad < 0) créditos. Devuelve el saldo nuevo.
create function public.admin_ajustar_creditos(p_productora_id uuid, p_cantidad integer, p_motivo text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_motivo text := trim(coalesce(p_motivo, ''));
  v_saldo  integer;
begin
  perform private.exigir_superadmin();

  if p_cantidad is null or p_cantidad = 0 or abs(p_cantidad) > 1000000 then
    return jsonb_build_object('ok', false, 'motivo', 'CANTIDAD_INVALIDA');
  end if;
  if length(v_motivo) < 3 or length(v_motivo) > 200 then
    return jsonb_build_object('ok', false, 'motivo', 'MOTIVO_INVALIDO');
  end if;

  select credit_balance into v_saldo
    from public.profiles
   where id = p_productora_id and rol = 'PRODUCTORA'
     for update;
  if not found then
    return jsonb_build_object('ok', false, 'motivo', 'PRODUCTORA_INEXISTENTE');
  end if;

  if v_saldo + p_cantidad < 0 then
    return jsonb_build_object('ok', false, 'motivo', 'SALDO_INSUFICIENTE', 'saldo', v_saldo);
  end if;

  update public.profiles
     set credit_balance = credit_balance + p_cantidad
   where id = p_productora_id
  returning credit_balance into v_saldo;

  insert into private.ajustes_creditos (productora_id, admin_id, cantidad, saldo_final, motivo)
  values (p_productora_id, auth.uid(), p_cantidad, v_saldo, v_motivo);

  return jsonb_build_object('ok', true, 'saldo', v_saldo);
end;
$$;

-- Últimos ajustes de una productora (para el historial del panel).
create function public.admin_ajustes_creditos(p_productora_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.exigir_superadmin();
  return coalesce((
    select jsonb_agg(fila order by fila.created_at desc)
      from (
        select a.cantidad, a.saldo_final, a.motivo, a.created_at,
               coalesce(adm.nombre, adm.email) as admin
          from private.ajustes_creditos a
          join public.profiles adm on adm.id = a.admin_id
         where a.productora_id = p_productora_id
         order by a.created_at desc
         limit 20
      ) fila
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.admin_ajustar_creditos(uuid, integer, text) from public, anon;
revoke all on function public.admin_ajustes_creditos(uuid)                 from public, anon;
grant execute on function public.admin_ajustar_creditos(uuid, integer, text) to authenticated;
grant execute on function public.admin_ajustes_creditos(uuid)                 to authenticated;
