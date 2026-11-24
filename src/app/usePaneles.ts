import { useQuery } from '@tanstack/react-query'
import { misPaneles, panelesDisponibles } from '@/services/paneles'
import { useAuth } from './auth-context'

/** Paneles que puede abrir el usuario logueado (productora, vendedor, escaneo, admin). */
export function usePaneles() {
  const { profile } = useAuth()
  const query = useQuery({
    queryKey: ['paneles', profile?.id],
    queryFn: misPaneles,
    enabled: Boolean(profile?.activo),
  })
  return { paneles: panelesDisponibles(query.data), cargando: Boolean(profile?.activo) && query.isPending }
}
