// La productora inicia la conexión de su cuenta de Mercado Pago (OAuth).
// Devuelve la URL de autorización de MP con un state firmado (anti-CSRF).

import { json, preflight } from '../_shared/http.ts'
import { crearState, oauthConfigurado, urlAutorizacion } from '../_shared/mercadopago.ts'
import { userClient } from '../_shared/supabase.ts'

Deno.serve(async (req) => {
  const pf = preflight(req)
  if (pf) return pf

  const usuario = await userClient(req)
  if (!usuario) return json({ ok: false, motivo: 'NO_AUTENTICADO' }, 401)

  const { data: perfil } = await usuario.client.from('profiles').select('rol, activo').eq('id', usuario.userId).single()
  if (perfil?.rol !== 'PRODUCTORA' || !perfil.activo) return json({ ok: false, motivo: 'SIN_PERMISO' }, 403)

  if (!oauthConfigurado()) return json({ ok: false, motivo: 'OAUTH_NO_CONFIGURADO' }, 501)

  return json({ ok: true, url: urlAutorizacion(await crearState(usuario.userId)) })
})
