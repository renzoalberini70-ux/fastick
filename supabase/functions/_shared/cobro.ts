import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'
import { refrescarToken } from './mercadopago.ts'

interface Credenciales {
  proveedor: 'MERCADOPAGO' | 'STRIPE' | 'MANUAL'
  mp_user_id: string | null
  expira_at: string | null
  access_token?: string
  refresh_token?: string
}

const MARGEN_RENOVACION_MS = 7 * 24 * 60 * 60 * 1000

/**
 * Access token de Mercado Pago de la productora (o null si no conectó su cuenta).
 * Si vence en menos de 7 días, lo renueva con el refresh_token y lo guarda en Vault.
 */
export async function tokenMercadoPagoProductora(admin: SupabaseClient, productoraId: string): Promise<string | null> {
  const { data, error } = await admin.rpc('obtener_credenciales_cobro', { p_productora_id: productoraId })
  if (error) throw error
  const cred = data as Credenciales | null
  if (!cred || cred.proveedor !== 'MERCADOPAGO' || !cred.access_token) return null

  const vence = cred.expira_at ? new Date(cred.expira_at).getTime() : 0
  if (cred.refresh_token && vence - Date.now() < MARGEN_RENOVACION_MS) {
    try {
      const nuevo = await refrescarToken(cred.refresh_token)
      await admin.rpc('guardar_credenciales_mp', {
        p_productora_id: productoraId,
        p_access_token: nuevo.access_token,
        p_refresh_token: nuevo.refresh_token,
        p_mp_user_id: String(nuevo.user_id),
        p_expira_at: new Date(Date.now() + nuevo.expires_in * 1000).toISOString(),
      })
      return nuevo.access_token
    } catch (err) {
      // Si la renovación falla pero el token sigue vigente, lo usamos igual.
      console.error('No se pudo renovar el token de MP', productoraId, err)
      if (vence > Date.now()) return cred.access_token
      return null
    }
  }
  return cred.access_token
}

/** Comisión de FastTick por venta online (ARS). Configurable: MP_COMISION_PORCENTAJE (default 0). */
export function comisionFastTick(monto: number): number {
  const pct = Number(Deno.env.get('MP_COMISION_PORCENTAJE') ?? '0')
  if (!Number.isFinite(pct) || pct <= 0) return 0
  return Math.round(monto * pct) / 100
}
