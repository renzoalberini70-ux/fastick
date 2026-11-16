import { supabase } from '@/lib/supabase'
import type { TablesInsert, TablesUpdate } from '@/types/database'

export type NuevaTanda = Pick<
  TablesInsert<'price_tiers'>,
  'event_id' | 'nombre' | 'precio' | 'cantidad_total' | 'orden' | 'fecha_limite'
>

export async function crearTanda(tanda: NuevaTanda): Promise<void> {
  const { error } = await supabase.from('price_tiers').insert(tanda)
  if (error) throw error
}

export type CambiosTanda = Pick<
  TablesUpdate<'price_tiers'>,
  'nombre' | 'precio' | 'cantidad_total' | 'fecha_limite'
>

export async function actualizarTanda(id: string, cambios: CambiosTanda): Promise<void> {
  const { error, count } = await supabase
    .from('price_tiers')
    .update(cambios, { count: 'exact' })
    .eq('id', id)
  if (error) throw error
  if (count === 0) throw new Error('Esta tanda ya no se puede editar.')
}

export async function borrarTanda(id: string): Promise<void> {
  const { error, count } = await supabase.from('price_tiers').delete({ count: 'exact' }).eq('id', id)
  if (error) throw error
  if (count === 0) throw new Error('Solo se pueden borrar tandas pendientes sin ventas.')
}

/** Activación manual (RPC): la vigente anterior pasa a CERRADA. */
export async function activarTanda(id: string): Promise<void> {
  const { error } = await supabase.rpc('activar_tanda', { p_tier_id: id })
  if (error) throw error
}
