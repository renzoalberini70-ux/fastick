import { supabase } from '@/lib/supabase'
import { conFlyerAccesible } from '@/lib/urlLocal'
import type { EventoPublico } from '@/types'
import type { EntradasDetalle, EventoPublicoDetalle, ResultadoOrden } from '@/types/compra'

/** Cartelera: eventos publicados que todavía no pasaron (margen de 6 h para los que están en curso). */
export async function listarEventosPublicos(): Promise<EventoPublico[]> {
  const desde = new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString()
  const { data, error } = await supabase
    .from('eventos_publicos')
    .select('*')
    .gte('fecha', desde)
    .order('fecha', { ascending: true })
    .limit(300)
  if (error) throw error
  return data.map(conFlyerAccesible)
}

export async function obtenerEventoPublico(slug: string): Promise<EventoPublicoDetalle | null> {
  const { data, error } = await supabase.rpc('obtener_evento_publico', { p_slug: slug })
  if (error) throw error
  const detalle = data as EventoPublicoDetalle | null
  return detalle ? { ...detalle, evento: conFlyerAccesible(detalle.evento) } : null
}

/** Reserva stock + créditos y devuelve la URL de pago (Edge Function crear-orden). */
export async function crearOrden(slug: string, cantidad: number, email: string, captcha?: string): Promise<ResultadoOrden> {
  const { data, error } = await supabase.functions.invoke<ResultadoOrden>('crear-orden', {
    body: { slug, cantidad, email, captcha },
  })
  if (error || !data) return { ok: false, motivo: 'ERROR_INTERNO' }
  return data
}

export async function obtenerEntradas(token: string): Promise<EntradasDetalle | null> {
  const { data, error } = await supabase.rpc('obtener_entradas', { p_token: token })
  if (error) throw error
  return data as EntradasDetalle | null
}

/** SOLO desarrollo: simula la confirmación de la pasarela. */
export async function pagarMock(token: string): Promise<{ ok: boolean; motivo?: string }> {
  const { data, error } = await supabase.functions.invoke<{ ok: boolean; motivo?: string }>('mock-pagar', {
    body: { access_token: token },
  })
  if (error || !data) return { ok: false, motivo: 'ERROR_INTERNO' }
  return data
}

export async function reenviarEntradas(token: string): Promise<{ ok: boolean; motivo?: string }> {
  const { data, error } = await supabase.functions.invoke<{ ok: boolean; motivo?: string }>('enviar-entradas', {
    body: { access_token: token },
  })
  if (error) {
    const status = (error as { context?: Response }).context?.status
    return { ok: false, motivo: status === 429 ? 'ESPERA_UN_MINUTO' : 'ERROR' }
  }
  return data ?? { ok: false }
}
