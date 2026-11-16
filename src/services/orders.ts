import { supabase } from '@/lib/supabase'
import type { Orden } from '@/types'

export type OrdenConTanda = Orden & { price_tiers: { nombre: string } | null }

/** Órdenes visibles por RLS: la productora ve todas las de su evento; el vendedor solo las propias. */
export async function listarOrdenesEvento(eventId: string): Promise<OrdenConTanda[]> {
  const { data, error } = await supabase
    .from('orders')
    .select('*, price_tiers(nombre)')
    .eq('event_id', eventId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}
