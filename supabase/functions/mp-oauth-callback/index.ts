// Redirect de Mercado Pago después de que la productora autoriza a FastTick.
// Valida el state, canjea el code por tokens y los guarda cifrados en Vault.
// Termina redirigiendo al panel de la productora.

import { siteUrl } from '../_shared/http.ts'
import { canjearCodigo, validarState } from '../_shared/mercadopago.ts'
import { adminClient } from '../_shared/supabase.ts'

function volver(resultado: string): Response {
  return Response.redirect(`${siteUrl()}/panel/cobro?resultado=${resultado}`, 302)
}

Deno.serve(async (req) => {
  const url = new URL(req.url)
  const code = url.searchParams.get('code')
  const state = url.searchParams.get('state')
  if (!code || !state) return volver('cancelado')

  const productoraId = await validarState(state)
  if (!productoraId) return volver('invalido')

  try {
    const token = await canjearCodigo(code)
    const { error } = await adminClient().rpc('guardar_credenciales_mp', {
      p_productora_id: productoraId,
      p_access_token: token.access_token,
      p_refresh_token: token.refresh_token,
      p_mp_user_id: String(token.user_id),
      p_expira_at: new Date(Date.now() + token.expires_in * 1000).toISOString(),
    })
    if (error) throw error
    return volver('conectado')
  } catch (err) {
    console.error('mp-oauth-callback', err)
    return volver('error')
  }
})
