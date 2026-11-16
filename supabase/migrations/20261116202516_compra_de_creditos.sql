-- =============================================================================
-- FastTick — Migración 7: compra de créditos (productora → FastTick)
--
-- 1. La productora inicia la compra (RPC iniciar_compra_creditos): se crea una
--    credit_transactions PENDIENTE con cantidad y monto "congelados".
-- 2. La Edge Function crea el checkout (Mercado Pago o mock en desarrollo).
-- 3. El webhook (única fuente de verdad) confirma: confirmar_compra_creditos
--    acredita el saldo de forma idempotente y verifica el monto pagado.
-- =============================================================================

create function public.iniciar_compra_creditos(p_package_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_pkg public.credit_packages%rowtype;
  v_tx  public.credit_transactions%rowtype;
begin
  if coalesce(private.rol_actual() = 'PRODUCTORA', false) is false then
    raise exception 'Solo productoras activas pueden comprar créditos' using errcode = '42501';
  end if;

  select * into v_pkg from public.credit_packages where id = p_package_id and activo;
  if not found then
    return jsonb_build_object('ok', false, 'motivo', 'PAQUETE_NO_DISPONIBLE');
  end if;

  insert into public.credit_transactions (productora_id, credit_package_id, cantidad_creditos, monto_pagado, estado_pago)
  values (auth.uid(), v_pkg.id, v_pkg.cantidad_creditos, v_pkg.cantidad_creditos * v_pkg.precio_por_credito, 'PENDIENTE')
  returning * into v_tx;

  return jsonb_build_object(
    'ok', true,
    'transaction_id', v_tx.id,
    'cantidad_creditos', v_tx.cantidad_creditos,
    'monto', v_tx.monto_pagado,
    'paquete', v_pkg.nombre
  );
end;
$$;

-- Solo backend (service_role). Idempotente por pago_externo_id.
create function public.confirmar_compra_creditos(
  p_transaction_id  uuid,
  p_pago_externo_id text,
  p_monto_pagado    numeric
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_tx   public.credit_transactions%rowtype;
  v_otra uuid;
begin
  select id into v_otra from public.credit_transactions where pago_externo_id = p_pago_externo_id;
  if found and v_otra <> p_transaction_id then
    return jsonb_build_object('ok', false, 'motivo', 'PAGO_DE_OTRA_TRANSACCION');
  end if;

  select * into v_tx from public.credit_transactions where id = p_transaction_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'motivo', 'TRANSACCION_INEXISTENTE');
  end if;
  if v_tx.estado_pago = 'PAGADO' then
    return jsonb_build_object('ok', true, 'ya_confirmada', true);
  end if;
  -- Un pago aprobado puede llegar después de un rechazo previo (reintento en la pasarela).
  if p_monto_pagado is null or p_monto_pagado < v_tx.monto_pagado then
    return jsonb_build_object('ok', false, 'motivo', 'MONTO_INSUFICIENTE');
  end if;

  perform 1 from public.profiles where id = v_tx.productora_id for update;

  update public.credit_transactions
     set estado_pago = 'PAGADO', paid_at = now(), pago_externo_id = p_pago_externo_id
   where id = v_tx.id;

  update public.profiles
     set credit_balance = credit_balance + v_tx.cantidad_creditos
   where id = v_tx.productora_id;

  return jsonb_build_object('ok', true, 'cantidad_creditos', v_tx.cantidad_creditos, 'productora_id', v_tx.productora_id);
end;
$$;

-- Solo backend: pago rechazado/cancelado en la pasarela.
create function public.rechazar_compra_creditos(p_transaction_id uuid)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  update public.credit_transactions
     set estado_pago = 'RECHAZADO'
   where id = p_transaction_id and estado_pago = 'PENDIENTE';
$$;

revoke all on function public.iniciar_compra_creditos(uuid)                     from public, anon;
revoke all on function public.confirmar_compra_creditos(uuid, text, numeric)    from public, anon, authenticated;
revoke all on function public.rechazar_compra_creditos(uuid)                    from public, anon, authenticated;
grant execute on function public.iniciar_compra_creditos(uuid)                  to authenticated;
grant execute on function public.confirmar_compra_creditos(uuid, text, numeric) to service_role;
grant execute on function public.rechazar_compra_creditos(uuid)                 to service_role;
