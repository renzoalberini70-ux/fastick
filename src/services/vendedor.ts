import { supabase } from '@/lib/supabase'
import { conFlyerAccesible } from '@/lib/urlLocal'
import type { EventoConTandas } from '@/services/events'
import type { Rol } from '@/types'
import type { MotivoRechazo } from '@/types/compra'

export type MotivoAceptacion =
  | 'NO_AUTENTICADO'
  | 'SOLO_GOOGLE'
  | 'EMAIL_NO_VERIFICADO'
  | 'ROL_INCOMPATIBLE'
  | 'CUENTA_SUSPENDIDA'
  | 'SIN_INVITACION'
  | 'SOLO_ESCANEO'

export async function loginConGoogle(): Promise<void> {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${window.location.origin}/vendedor/aceptar`,
      // Siempre mostrar el selector de cuentas: si no, Google reusa la última cuenta
      // y no hay forma de entrar con otra (por ejemplo, después de "Probar con otra cuenta").
      queryParams: { prompt: 'select_account' },
    },
  })
  if (error) throw error
}

export type ResultadoAceptacion = { ok: boolean; motivo?: MotivoAceptacion; aceptadas?: number; rol?: Rol }

/** Valida en la base (RPC) y acepta las invitaciones pendientes del email (de vendedor y de escáner). */
export async function aceptarInvitaciones(): Promise<ResultadoAceptacion> {
  const { data, error } = await supabase.rpc('aceptar_invitaciones')
  if (error) throw error
  return data as ResultadoAceptacion
}

export type InvitacionPublica = {
  tipo: 'VENDEDOR' | 'ESCANER'
  evento: string
  productora: string
  estado: string
  email_parcial: string
}

export async function obtenerInvitacion(token: string): Promise<InvitacionPublica | null> {
  const { data, error } = await supabase.rpc('obtener_invitacion', { p_token: token })
  if (error) throw error
  return data as InvitacionPublica | null
}

/**
 * Eventos donde el usuario tiene invitación de vendedor ACEPTADA (RLS filtra el resto).
 * Si además es productora, RLS también le devuelve sus propios eventos: esos van en su panel, no acá.
 */
export async function listarEventosVendedor(): Promise<EventoConTandas[]> {
  const { data: sesion } = await supabase.auth.getSession()
  const uid = sesion.session?.user.id
  if (!uid) return []
  const { data, error } = await supabase
    .from('events')
    .select('*, price_tiers(*)')
    .neq('productora_id', uid)
    .order('fecha', { ascending: true })
  if (error) throw error
  return data.map(conFlyerAccesible)
}

export type ResultadoVentaManual =
  | { ok: true; order_id: string; access_token: string; monto_total: number; email_enviado?: boolean }
  | { ok: false; motivo: MotivoRechazo; disponible?: number; maximo?: number }

export async function crearVentaManual(eventId: string, cantidad: number, email: string): Promise<ResultadoVentaManual> {
  const { data, error } = await supabase.functions.invoke<ResultadoVentaManual>('crear-venta-manual', {
    body: { event_id: eventId, cantidad, email },
  })
  if (error) {
    const status = (error as { context?: Response }).context?.status
    return { ok: false, motivo: status === 403 ? 'SIN_PERMISO' : status === 401 ? 'NO_AUTENTICADO' : 'ERROR_INTERNO' }
  }
  return data ?? { ok: false, motivo: 'ERROR_INTERNO' }
}

export function mensajeAceptacion(motivo?: MotivoAceptacion): string {
  switch (motivo) {
    case 'SOLO_GOOGLE':
      return 'Los vendedores y el personal de escaneo ingresan solo con Google.'
    case 'EMAIL_NO_VERIFICADO':
      return 'Tu email de Google no está verificado.'
    case 'ROL_INCOMPATIBLE':
      return 'Este email pertenece a otra cuenta de FastTick o a un administrador, así que no puede usarse para vender ni escanear con esta cuenta.'
    case 'CUENTA_SUSPENDIDA':
      return 'Tu cuenta está suspendida.'
    case 'SOLO_ESCANEO':
      return 'Tu cuenta es solo para escanear entradas, así que no puede usarse para vender. Pedile a la productora que te invite con otro email.'
    case 'SIN_INVITACION':
      return 'No encontramos invitaciones para tu email. Pedile a la productora que te invite con el email de tu cuenta de Google.'
    default:
      return 'No pudimos validar tu invitación.'
  }
}
