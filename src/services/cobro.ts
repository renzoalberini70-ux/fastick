import { supabase } from '@/lib/supabase'

export interface EstadoCobro {
  proveedor: 'MERCADOPAGO' | 'STRIPE' | 'MANUAL'
  activo: boolean
  mp_user_id: string | null
  updated_at: string
}

/** Método de cobro activo de la productora (sin credenciales: nunca llegan al cliente). */
export async function obtenerEstadoCobro(): Promise<EstadoCobro | null> {
  const { data, error } = await supabase
    .from('payment_configs')
    .select('proveedor, activo, mp_user_id, updated_at')
    .eq('activo', true)
    .maybeSingle()
  if (error) throw error
  return data
}

export async function conectarMercadoPago(): Promise<{ ok: boolean; url?: string; motivo?: string }> {
  const { data, error } = await supabase.functions.invoke<{ ok: boolean; url?: string; motivo?: string }>('mp-conectar', {
    body: {},
  })
  if (error) {
    const status = (error as { context?: Response }).context?.status
    const motivo = status === 501 ? 'OAUTH_NO_CONFIGURADO' : status === 401 ? 'NO_AUTENTICADO' : status === 403 ? 'SIN_PERMISO' : 'ERROR'
    return { ok: false, motivo }
  }
  return data ?? { ok: false }
}

export async function desconectarCobro(): Promise<void> {
  const { error } = await supabase.rpc('desconectar_cobro')
  if (error) throw error
}
