import { supabase } from '@/lib/supabase'

// Escaneo de entradas en la puerta. Toda la validación ocurre en la base (RPC validar_entrada):
// el cliente solo manda el contenido del QR.

export type ResultadoEscaneo =
  | { ok: true; resultado: 'VALIDA'; tanda: string; numero: number; de: number; email_parcial: string }
  | { ok: true; resultado: 'YA_USADA'; tanda: string; numero: number; de: number; usada_at: string; usada_por: string | null }
  | { ok: true; resultado: 'OTRO_EVENTO' | 'NO_EXISTE' | 'NO_PAGADA' | 'CODIGO_INVALIDO' }
  | { ok: false; motivo: 'NO_AUTENTICADO' | 'SIN_PERMISO' }

export type ResumenEscaneo =
  | { ok: true; nombre: string; fecha: string; lugar: string | null; ingresadas: number; total: number }
  | { ok: false; motivo: 'SIN_PERMISO' }

export type EventoEscaneable = {
  id: string
  nombre: string
  fecha: string
  lugar: string | null
  imagen_url: string | null
  pasado: boolean
  ingresadas: number
  total: number
}

export async function validarEntrada(eventId: string, codigo: string): Promise<ResultadoEscaneo> {
  const { data, error } = await supabase.rpc('validar_entrada', { p_event_id: eventId, p_codigo: codigo })
  if (error) throw error
  return data as ResultadoEscaneo
}

export async function resumenEscaneo(eventId: string): Promise<ResumenEscaneo> {
  const { data, error } = await supabase.rpc('resumen_escaneo', { p_event_id: eventId })
  if (error) throw error
  return data as ResumenEscaneo
}

/** Eventos que el usuario puede escanear: los suyos (productora) o a los que lo invitaron. */
export async function eventosParaEscanear(): Promise<EventoEscaneable[]> {
  const { data, error } = await supabase.rpc('eventos_para_escanear')
  if (error) throw error
  return data as EventoEscaneable[]
}
