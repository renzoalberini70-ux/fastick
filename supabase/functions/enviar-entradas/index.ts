// Reenvía el email con las entradas. Lo puede pedir quien tenga el token de
// acceso (el comprador). Siempre se envía al email de la orden, nunca a otro,
// y como máximo una vez por minuto.

import { enviarEntradas } from '../_shared/entradas.ts'
import { json, leerJson, preflight } from '../_shared/http.ts'
import { adminClient } from '../_shared/supabase.ts'

const ESPERA_MS = 60_000

Deno.serve(async (req) => {
  const pf = preflight(req)
  if (pf) return pf

  const body = await leerJson<{ access_token?: string }>(req)
  if (!body?.access_token || body.access_token.length !== 64) {
    return json({ ok: false, motivo: 'DATOS_INVALIDOS' }, 400)
  }

  const admin = adminClient()
  const { data: orden } = await admin
    .from('orders')
    .select('id, estado_pago, entradas_enviadas_at')
    .eq('access_token', body.access_token)
    .maybeSingle()

  if (!orden || orden.estado_pago !== 'PAGADO') return json({ ok: false, motivo: 'ORDEN_NO_PAGADA' }, 404)
  if (orden.entradas_enviadas_at && Date.now() - new Date(orden.entradas_enviadas_at).getTime() < ESPERA_MS) {
    return json({ ok: false, motivo: 'ESPERA_UN_MINUTO' }, 429)
  }

  const ok = await enviarEntradas(admin, orden.id)
  return json({ ok, motivo: ok ? undefined : 'ERROR_EMAIL' }, ok ? 200 : 502)
})
