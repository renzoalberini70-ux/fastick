import { supabase } from '@/lib/supabase'
import { conFlyerAccesible } from '@/lib/urlLocal'
import type { EventoConTandas } from '@/services/events'
import type { MotivoRechazo } from '@/types/compra'

export type MotivoAceptacion =
  | 'NO_AUTENTICADO'
  | 'SOLO_GOOGLE'
  | 'EMAIL_NO_VERIFICADO'
  | 'ROL_INCOMPATIBLE'
  | 'CUENTA_SUSPENDIDA'
  | 'SIN_INVITACION'

export async function loginConGoogle(): Promise<void> {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${window.location.origin}/vendedor/aceptar` },
  })
  if (error) throw error
}

/** Valida en la base (RPC) y acepta todas las invitaciones pendientes del email. */
export async function aceptarInvitaciones(): Promise<{ ok: boolean; motivo?: MotivoAceptacion; aceptadas?: number }> {
  const { data, error } = await supabase.rpc('aceptar_invitaciones')
  if (error) throw error
  return data as { ok: boolean; motivo?: MotivoAceptacion; aceptadas?: number }
}

export async function obtenerInvitacion(
  token: string,
): Promise<{ evento: string; productora: string; estado: string; email_parcial: string } | null> {
  const { data, error } = await supabase.rpc('obtener_invitacion', { p_token: token })
  if (error) throw error
  return data as { evento: string; productora: string; estado: string; email_parcial: string } | null
}

/** Eventos donde el vendedor tiene invitación ACEPTADA (RLS filtra el resto). */
export async function listarEventosVendedor(): Promise<EventoConTandas[]> {
  const { data, error } = await supabase
    .from('events')
    .select('*, price_tiers(*)')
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
      return 'Los vendedores ingresan solo con Google.'
    case 'EMAIL_NO_VERIFICADO':
      return 'Tu email de Google no está verificado.'
    case 'ROL_INCOMPATIBLE':
      return 'Este email ya está registrado como productora o administrador, así que no puede usarse como vendedor.'
    case 'CUENTA_SUSPENDIDA':
      return 'Tu cuenta de vendedor está suspendida.'
    case 'SIN_INVITACION':
      return 'No encontramos invitaciones para tu email. Pedile a la productora que te invite con el email de tu cuenta de Google.'
    default:
      return 'No pudimos validar tu invitación.'
  }
}
