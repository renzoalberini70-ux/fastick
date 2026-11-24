import { Navigate } from 'react-router'
import { useAuth } from '@/app/auth-context'
import { rutaInicial } from '@/app/rutas'
import { PantallaCarga } from '@/components/PantallaCarga'

/** Redirige al panel que corresponde según el rol del usuario logueado. */
export function InicioPorRol() {
  const { session, profile, loading } = useAuth()
  if (loading) return <PantallaCarga />
  if (!session) return <Navigate to="/login" replace />
  if (!profile) {
    // Login con Google sin perfil todavía → validar invitación de vendedor.
    const viaGoogle = session.user.app_metadata.providers?.includes('google')
    return <Navigate to={viaGoogle ? '/vendedor/aceptar' : '/sin-acceso'} replace />
  }
  // Superadmin directo a su panel; el resto elige si tiene más de uno (si tiene uno solo, /elegir redirige).
  return <Navigate to={profile.rol === 'SUPERADMIN' ? rutaInicial(profile.rol) : '/elegir'} replace />
}
