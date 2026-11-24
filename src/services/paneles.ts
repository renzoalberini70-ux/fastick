import { supabase } from '@/lib/supabase'

// Una misma cuenta puede tener varios paneles: su productora y, a la vez, vender o escanear
// para otras productoras. La base decide cuáles (RPC mis_paneles); acá solo se muestran.

export type Paneles = { admin: boolean; productora: boolean; vendedor: boolean; escaner: boolean }

export type Panel = { clave: keyof Paneles; ruta: string; titulo: string; descripcion: string }

const PANELES: Panel[] = [
  { clave: 'admin', ruta: '/admin', titulo: 'Administración', descripcion: 'Productoras, paquetes de crédito y métricas.' },
  { clave: 'productora', ruta: '/panel/eventos', titulo: 'Mi productora', descripcion: 'Tus eventos, tandas, créditos y ventas.' },
  { clave: 'vendedor', ruta: '/vendedor', titulo: 'Vendedor', descripcion: 'Eventos de otras productoras donde vendés entradas.' },
  { clave: 'escaner', ruta: '/escaner', titulo: 'Escaneo', descripcion: 'Eventos donde controlás las entradas en la puerta.' },
]

export async function misPaneles(): Promise<Paneles> {
  const { data, error } = await supabase.rpc('mis_paneles')
  if (error) throw error
  return data as Paneles
}

/** Paneles disponibles, en orden de importancia. */
export function panelesDisponibles(p: Paneles | undefined): Panel[] {
  return p ? PANELES.filter((panel) => p[panel.clave]) : []
}
