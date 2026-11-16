import { supabase } from '@/lib/supabase'
import type { Database } from '@/types/database'
import type { PaqueteCreditos } from '@/types'

type Fn = Database['public']['Functions']
export type ProductoraAdmin = Fn['admin_listar_productoras']['Returns'][number]
export type ReembolsoPendiente = Fn['admin_reembolsos_pendientes']['Returns'][number]

export interface MetricasGlobales {
  productoras_activas: number
  productoras_suspendidas: number
  eventos_publicados: number
  entradas_vendidas: number
  entradas_30_dias: number
  ingresos_creditos: number
  ingresos_creditos_30_dias: number
  creditos_en_circulacion: number
  reembolsos_pendientes: number
}

export async function obtenerMetricas(): Promise<MetricasGlobales> {
  const { data, error } = await supabase.rpc('admin_metricas')
  if (error) throw error
  return data as unknown as MetricasGlobales
}

export async function listarProductoras(): Promise<ProductoraAdmin[]> {
  const { data, error } = await supabase.rpc('admin_listar_productoras')
  if (error) throw error
  return data
}

export async function setProductoraActiva(id: string, activo: boolean): Promise<void> {
  const { error } = await supabase.rpc('admin_set_productora_activa', { p_productora_id: id, p_activo: activo })
  if (error) throw error
}

export async function listarReembolsos(): Promise<ReembolsoPendiente[]> {
  const { data, error } = await supabase.rpc('admin_reembolsos_pendientes')
  if (error) throw error
  return data
}

// --- Paquetes de crédito (RLS: solo superadmin escribe) ---

export async function listarPaquetes(): Promise<PaqueteCreditos[]> {
  const { data, error } = await supabase.from('credit_packages').select('*').order('cantidad_creditos')
  if (error) throw error
  return data
}

export type DatosPaquete = Pick<PaqueteCreditos, 'nombre' | 'cantidad_creditos' | 'precio_por_credito' | 'activo'>

export async function guardarPaquete(id: string | null, datos: DatosPaquete): Promise<void> {
  const { error } = id
    ? await supabase.from('credit_packages').update(datos).eq('id', id)
    : await supabase.from('credit_packages').insert(datos)
  if (error) throw error
}

export async function borrarPaquete(id: string): Promise<void> {
  const { error } = await supabase.from('credit_packages').delete().eq('id', id)
  if (error) throw error
}
