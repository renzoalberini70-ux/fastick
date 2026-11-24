// Login con Google directo desde fastick.app (sin pasar por la URL de Supabase).
//
// Con signInWithOAuth, Google vuelve a <proyecto>.supabase.co y en su pantalla muestra
// "Ir a mvtivhxgpfsbyzkepicv.supabase.co". Acá la web va directo a Google (OpenID Connect,
// response_type=id_token) con la vuelta en fastick.app/auth/google, así que Google muestra
// fastick.app (y "FastTick" cuando la marca esté verificada en Google Cloud). Al volver,
// /auth/google le pasa el ID token a Supabase con signInWithIdToken: Supabase verifica la
// firma de Google, el client_id y el nonce, y abre la sesión. Las reglas de roles e
// invitaciones no cambian (siguen en la base).
//
// Sin VITE_GOOGLE_CLIENT_ID (por ejemplo en local) se usa el flujo anterior de Supabase.

import { supabase } from '@/lib/supabase'

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? ''
const CLAVE = 'fasttick:google-login'
export const RUTA_VUELTA_GOOGLE = '/auth/google'

interface Pendiente {
  state: string
  nonce: string
  destino: string
}

function aleatorio(bytes = 32): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (b) => b.toString(16).padStart(2, '0')).join('')
}

async function sha256Hex(texto: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto))
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('')
}

/** Abre Google para elegir cuenta y, al volver, lleva a `destino` (ruta de la app). */
export async function entrarConGoogle(destino: string): Promise<void> {
  if (!CLIENT_ID) {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}${destino}`, queryParams: { prompt: 'select_account' } },
    })
    if (error) throw error
    return
  }

  // state: que la vuelta corresponda a este intento. nonce: Google lo firma dentro del token
  // (hasheado) y Supabase lo compara con el original, así un token robado no sirve.
  const pendiente: Pendiente = { state: aleatorio(16), nonce: aleatorio(), destino }
  sessionStorage.setItem(CLAVE, JSON.stringify(pendiente))

  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  url.searchParams.set('client_id', CLIENT_ID)
  url.searchParams.set('redirect_uri', `${window.location.origin}${RUTA_VUELTA_GOOGLE}`)
  url.searchParams.set('response_type', 'id_token')
  url.searchParams.set('scope', 'openid email profile')
  url.searchParams.set('nonce', await sha256Hex(pendiente.nonce))
  url.searchParams.set('state', pendiente.state)
  url.searchParams.set('prompt', 'select_account')
  window.location.assign(url.toString())
}

export type ErrorVueltaGoogle = 'CANCELADO' | 'VENCIDO' | 'ERROR'

/** En /auth/google: valida la vuelta, abre la sesión en Supabase y devuelve a dónde ir. */
export async function completarLoginGoogle(hash: string): Promise<{ ok: true; destino: string } | { ok: false; motivo: ErrorVueltaGoogle }> {
  const params = new URLSearchParams(hash.replace(/^#/, ''))
  let pendiente: Pendiente | null = null
  try {
    pendiente = JSON.parse(sessionStorage.getItem(CLAVE) ?? 'null') as Pendiente | null
  } catch {
    pendiente = null
  }
  sessionStorage.removeItem(CLAVE)

  if (params.get('error')) return { ok: false, motivo: params.get('error') === 'access_denied' ? 'CANCELADO' : 'ERROR' }
  const token = params.get('id_token')
  if (!pendiente || !token || params.get('state') !== pendiente.state) return { ok: false, motivo: 'VENCIDO' }

  const { error } = await supabase.auth.signInWithIdToken({ provider: 'google', token, nonce: pendiente.nonce })
  if (error) {
    console.error('signInWithIdToken', error)
    return { ok: false, motivo: 'ERROR' }
  }
  // Solo rutas internas: nunca redirigir a otro sitio.
  const destino = pendiente.destino.startsWith('/') && !pendiente.destino.startsWith('//') ? pendiente.destino : '/inicio'
  return { ok: true, destino }
}
