// SOLO DESARROLLO (PAGOS_MOCK=true): simula el pago aprobado de una compra de
// créditos. La transacción se lee con el cliente del usuario → RLS garantiza
// que solo la productora dueña puede "pagarla".

import { json, leerJson, preflight } from '../_shared/http.ts'
import { adminClient, userClient } from '../_shared/supabase.ts'

Deno.serve(async (req) => {
  const pf = preflight(req)
  if (pf) return pf
  if (Deno.env.get('PAGOS_MOCK') !== 'true') return json({ ok: false, motivo: 'NO_DISPONIBLE' }, 404)

  const usuario = await userClient(req)
  if (!usuario) return json({ ok: false, motivo: 'NO_AUTENTICADO' }, 401)

  const body = await leerJson<{ transaction_id?: string }>(req)
  if (!body?.transaction_id) return json({ ok: false, motivo: 'DATOS_INVALIDOS' }, 400)

  const { data: tx } = await usuario.client
    .from('credit_transactions')
    .select('id, monto_pagado')
    .eq('id', body.transaction_id)
    .maybeSingle()
  if (!tx) return json({ ok: false, motivo: 'TRANSACCION_INEXISTENTE' }, 404)

  const { data, error } = await adminClient().rpc('confirmar_compra_creditos', {
    p_transaction_id: tx.id,
    p_pago_externo_id: `mock-${tx.id}`,
    p_monto_pagado: tx.monto_pagado,
  })
  if (error) {
    console.error('confirmar_compra_creditos', error)
    return json({ ok: false, motivo: 'ERROR_INTERNO' }, 500)
  }
  return json(data)
})
