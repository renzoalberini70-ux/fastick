import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { useAuth } from '@/app/auth-context'
import type { Rol } from '@/types'
import { PantallaCarga } from './PantallaCarga'

/**
 * Guardia de rutas SOLO para la experiencia de usuario.
 * La autorización real está en RLS / RPC del lado de Supabase.
 */
export function RequireRole({ roles, children }: { roles: Rol[]; children: ReactNode }) {
  const { session, profile, loading } = useAuth()
  const location = useLocation()

  if (loading) return <PantallaCarga />
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (!profile || !profile.activo || !roles.includes(profile.rol)) {
    return <Navigate to="/sin-acceso" replace />
  }
  return <>{children}</>
}
