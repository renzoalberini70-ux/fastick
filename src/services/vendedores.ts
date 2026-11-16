import { supabase } from '@/lib/supabase'
import type { InvitacionVendedor } from '@/types'

export async function listarInvitaciones(eventId: string): Promise<InvitacionVendedor[]> {
  const { data, error } = await supabase
    .from('event_vendedores')
    .select('*')
    .eq('event_id', eventId)
    .order('invited_at', { ascending: false })
  if (error) throw error
  return data
}

export async function invitarVendedor(eventId: string, email: string): Promise<void> {
  const { error } = await supabase
    .from('event_vendedores')
    .insert({ event_id: eventId, email: email.trim().toLowerCase() })
  if (error) throw error
  // El email de invitación lo manda una Edge Function (no bloquea la invitación si falla).
  await supabase.functions.invoke('enviar-invitacion', { body: { event_id: eventId, email: email.trim().toLowerCase() } })
}

export async function revocarInvitacion(id: string): Promise<void> {
  const { error } = await supabase.from('event_vendedores').update({ estado: 'REVOCADA' }).eq('id', id)
  if (error) throw error
}

export async function reactivarInvitacion(id: string): Promise<void> {
  const { error } = await supabase.from('event_vendedores').update({ estado: 'PENDIENTE' }).eq('id', id)
  if (error) throw error
}

export async function borrarInvitacion(id: string): Promise<void> {
  const { error } = await supabase.from('event_vendedores').delete().eq('id', id)
  if (error) throw error
}

export function linkInvitacion(token: string): string {
  return `${window.location.origin}/vendedor/invitacion/${token}`
}
