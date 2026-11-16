// Inicia una compra online: reserva stock + créditos (RPC crear_orden) y
// devuelve la URL de pago.
//
// Mientras no esté integrado el cobro por productora (CLAUDE.md §3.6), el
// checkout es simulado (PAGOS_MOCK=true) → /checkout/:token en el frontend.

import { json, leerJson, preflight, siteUrl } from '../_shared/http.ts'
import { adminClient } from '../_shared/supabase.ts'

interface Body {
  slug?: string
  cantidad?: number
  email?: string
}

Deno.serve(async (req) => {
  const pf = preflight(req)
  if (pf) return pf
  if (req.method !== 'POST') return json({ ok: false, motivo: 'METODO_NO_PERMITIDO' }, 405)

  const body = await leerJson<Body>(req)
  if (!body?.slug || !body.email || !Number.isInteger(body.cantidad)) {
    return json({ ok: false, motivo: 'DATOS_INVALIDOS' }, 400)
  }

  const admin = adminClient()
  const { data, error } = await admin.rpc('crear_orden', {
    p_slug: body.slug,
    p_cantidad: body.cantidad,
    p_email: body.email,
  })
  if (error) {
    console.error('crear_orden', error)
    return json({ ok: false, motivo: 'ERROR_INTERNO' }, 500)
  }

  const res = data as { ok: boolean; access_token?: string }
  if (!res.ok) return json(res)

  if (Deno.env.get('PAGOS_MOCK') === 'true') {
    return json({ ...res, checkout_url: `${siteUrl()}/checkout/${res.access_token}` })
  }

  // TODO(§3.6): crear la preferencia de pago con el método de cobro de la productora.
  return json({ ok: false, motivo: 'COBRO_NO_CONFIGURADO' }, 501)
})
