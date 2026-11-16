// SOLO DESARROLLO: simula que la pasarela confirmó el pago de una orden.
// Hace lo mismo que hará el webhook real (confirmarPago). Deshabilitado salvo
// que PAGOS_MOCK=true — nunca activarlo en producción.

import { confirmarPago } from '../_shared/entradas.ts'
import { json, leerJson, preflight } from '../_shared/http.ts'
import { adminClient } from '../_shared/supabase.ts'

Deno.serve(async (req) => {
  const pf = preflight(req)
  if (pf) return pf
  if (Deno.env.get('PAGOS_MOCK') !== 'true') return json({ ok: false, motivo: 'NO_DISPONIBLE' }, 404)

  const body = await leerJson<{ access_token?: string }>(req)
  if (!body?.access_token || body.access_token.length !== 64) {
    return json({ ok: false, motivo: 'DATOS_INVALIDOS' }, 400)
  }

  const admin = adminClient()
  const { data: orden } = await admin
    .from('orders')
    .select('id')
    .eq('access_token', body.access_token)
    .maybeSingle()
  if (!orden) return json({ ok: false, motivo: 'ORDEN_INEXISTENTE' }, 404)

  try {
    const res = await confirmarPago(admin, orden.id, `mock-${orden.id}`)
    return json(res)
  } catch (err) {
    console.error('mock-pagar', err)
    return json({ ok: false, motivo: 'ERROR_INTERNO' }, 500)
  }
})
