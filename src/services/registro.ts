import { supabase } from '@/lib/supabase'

// Alta de productora con Google: Google autentica, y la RPC registrar_productora_google
// crea el perfil PRODUCTORA del lado confiable (el cliente nunca elige el rol).

export type MotivoRegistroGoogle =
  | 'NO_AUTENTICADO'
  | 'SOLO_GOOGLE'
  | 'EMAIL_NO_VERIFICADO'
  | 'ROL_INCOMPATIBLE'
  | 'CUENTA_SUSPENDIDA'
  | 'NOMBRE_INVALIDO'

export type ResultadoRegistroGoogle = { ok: boolean; motivo?: MotivoRegistroGoogle; creada?: boolean }

/** Abre Google y vuelve a /registro/google, donde se pide el nombre de la productora. */
export async function registrarseConGoogle(): Promise<void> {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${window.location.origin}/registro/google`,
      queryParams: { prompt: 'select_account' },
    },
  })
  if (error) throw error
}

export async function registrarProductoraGoogle(nombre: string): Promise<ResultadoRegistroGoogle> {
  const { data, error } = await supabase.rpc('registrar_productora_google', { p_nombre: nombre.trim() })
  if (error) throw error
  return data as ResultadoRegistroGoogle
}

export function mensajeRegistroGoogle(motivo?: MotivoRegistroGoogle): string {
  switch (motivo) {
    case 'SOLO_GOOGLE':
      return 'Para registrarte con email y contraseña usá el formulario de registro.'
    case 'EMAIL_NO_VERIFICADO':
      return 'Tu email de Google no está verificado.'
    case 'ROL_INCOMPATIBLE':
      return 'Este email pertenece a otra cuenta de FastTick o a un administrador, así que no puede usarse para una productora.'
    case 'CUENTA_SUSPENDIDA':
      return 'Tu cuenta está suspendida.'
    case 'NOMBRE_INVALIDO':
      return 'Escribí el nombre de tu productora.'
    default:
      return 'No pudimos crear tu cuenta. Intentá de nuevo.'
  }
}
