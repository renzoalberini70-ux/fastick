import { supabase } from '@/lib/supabase'
import { conFlyerAccesible } from '@/lib/urlLocal'
import type { TablesInsert, TablesUpdate } from '@/types/database'
import type { Evento, Tanda } from '@/types'

export type EventoConTandas = Evento & { price_tiers: Tanda[] }

/** Eventos de la productora, del más reciente al más antiguo (por fecha de creación). */
export async function listarMisEventos(productoraId: string): Promise<EventoConTandas[]> {
  const { data, error } = await supabase
    .from('events')
    .select('*, price_tiers(*)')
    .eq('productora_id', productoraId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data.map(conFlyerAccesible)
}

export async function obtenerEvento(id: string): Promise<EventoConTandas> {
  const { data, error } = await supabase
    .from('events')
    .select('*, price_tiers(*)')
    .eq('id', id)
    .order('orden', { referencedTable: 'price_tiers', ascending: true })
    .single()
  if (error) throw error
  return conFlyerAccesible(data)
}

export type NuevoEvento = Pick<
  TablesInsert<'events'>,
  'productora_id' | 'nombre' | 'descripcion' | 'fecha' | 'lugar' | 'imagen_url' | 'slug'
>

export async function crearEvento(evento: NuevoEvento): Promise<Evento> {
  const { data, error } = await supabase.from('events').insert(evento).select().single()
  if (error) throw error
  return data
}

export type CambiosEvento = Pick<
  TablesUpdate<'events'>,
  'nombre' | 'descripcion' | 'fecha' | 'lugar' | 'imagen_url' | 'slug' | 'estado'
>

export async function actualizarEvento(id: string, cambios: CambiosEvento): Promise<void> {
  const { error } = await supabase.from('events').update(cambios).eq('id', id)
  if (error) throw error
}

export async function borrarEvento(id: string): Promise<void> {
  const { error, count } = await supabase.from('events').delete({ count: 'exact' }).eq('id', id)
  if (error) throw error
  if (count === 0) throw new Error('Solo se pueden borrar eventos en borrador.')
}
