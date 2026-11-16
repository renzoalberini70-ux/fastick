import { supabase } from '@/lib/supabase'
import type { PaqueteCreditos, TransaccionCreditos } from '@/types'

export async function listarPaquetesActivos(): Promise<PaqueteCreditos[]> {
  const { data, error } = await supabase
    .from('credit_packages')
    .select('*')
    .eq('activo', true)
    .order('cantidad_creditos', { ascending: true })
  if (error) throw error
  return data
}

export async function listarMisCompras(): Promise<TransaccionCreditos[]> {
  const { data, error } = await supabase
    .from('credit_transactions')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(50)
  if (error) throw error
  return data
}

export async function obtenerCompra(id: string): Promise<TransaccionCreditos | null> {
  const { data, error } = await supabase.from('credit_transactions').select('*').eq('id', id).maybeSingle()
  if (error) throw error
  return data
}

export type ResultadoCompraCreditos =
  | { ok: true; transaction_id: string; checkout_url: string; cantidad_creditos: number; monto: number }
  | { ok: false; motivo: string }

/** Crea la transacción PENDIENTE y devuelve la URL de pago (Edge Function). */
export async function comprarCreditos(packageId: string): Promise<ResultadoCompraCreditos> {
  const { data, error } = await supabase.functions.invoke<ResultadoCompraCreditos>('crear-compra-creditos', {
    body: { package_id: packageId },
  })
  if (error || !data) return { ok: false, motivo: 'ERROR' }
  return data
}

/** SOLO desarrollo: simula el pago aprobado. */
export async function pagarCreditosMock(transactionId: string): Promise<{ ok: boolean }> {
  const { data, error } = await supabase.functions.invoke<{ ok: boolean }>('mock-pagar-creditos', {
    body: { transaction_id: transactionId },
  })
  if (error || !data) return { ok: false }
  return data
}
