// Venta manual de un vendedor (cobra por fuera de la app).
// La RPC crear_venta_manual corre como el usuario (auth.uid()) y valida que sea
// vendedor con invitación ACEPTADA, stock y créditos — todo en una transacción.
// Después de confirmar, se envía el email con los QR.

import { enviarEntradas } from '../_shared/entradas.ts'
import { json, leerJson, preflight } from '../_shared/http.ts'
import { adminClient, userClient } from '../_shared/supabase.ts'

interface Body {
  event_id?: string
  cantidad?: number
  email?: string
}

Deno.serve(async (req) => {
  const pf = preflight(req)
  if (pf) return pf

  const usuario = await userClient(req)
  if (!usuario) return json({ ok: false, motivo: 'NO_AUTENTICADO' }, 401)

  const body = await leerJson<Body>(req)
  if (!body?.event_id || !body.email || !Number.isInteger(body.cantidad)) {
    return json({ ok: false, motivo: 'DATOS_INVALIDOS' }, 400)
  }

  const { data, error } = await usuario.client.rpc('crear_venta_manual', {
    p_event_id: body.event_id,
    p_cantidad: body.cantidad,
    p_email: body.email,
  })
  if (error) {
    const sinPermiso = error.code === '42501'
    if (!sinPermiso) console.error('crear_venta_manual', error)
    return json({ ok: false, motivo: sinPermiso ? 'SIN_PERMISO' : 'ERROR_INTERNO' }, sinPermiso ? 403 : 500)
  }

  const res = data as { ok: boolean; order_id?: string }
  if (res.ok && res.order_id) {
    const enviado = await enviarEntradas(adminClient(), res.order_id)
    return json({ ...res, email_enviado: enviado })
  }
  return json(res)
})
