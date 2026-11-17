import { supabase } from '@/lib/supabase'
import type { InvitacionEscaner } from '@/types'

// Invitaciones de escáner (personal de puerta) a un evento. Misma mecánica que las de vendedor.

export async function listarEscaneres(eventId: string): Promise<InvitacionEscaner[]> {
  const { data, error } = await supabase
    .from('event_escaneres')
    .select('*')
    .eq('event_id', eventId)
    .order('invited_at', { ascending: false })
  if (error) throw error
  return data
}

export async function invitarEscaner(eventId: string, email: string): Promise<void> {
  const { error } = await supabase
    .from('event_escaneres')
    .insert({ event_id: eventId, email: email.trim().toLowerCase() })
  if (error) throw error
  // El email de invitación lo manda una Edge Function (no bloquea la invitación si falla).
  await supabase.functions.invoke('enviar-invitacion', {
    body: { event_id: eventId, email: email.trim().toLowerCase(), tipo: 'ESCANER' },
  })
}

export async function revocarEscaner(id: string): Promise<void> {
  const { error } = await supabase.from('event_escaneres').update({ estado: 'REVOCADA' }).eq('id', id)
  if (error) throw error
}

export async function reactivarEscaner(id: string): Promise<void> {
  const { error } = await supabase.from('event_escaneres').update({ estado: 'PENDIENTE' }).eq('id', id)
  if (error) throw error
}

export async function borrarEscaner(id: string): Promise<void> {
  const { error } = await supabase.from('event_escaneres').delete().eq('id', id)
  if (error) throw error
}

export function linkInvitacionEscaner(token: string): string {
  return `${window.location.origin}/escaner/invitacion/${token}`
}
