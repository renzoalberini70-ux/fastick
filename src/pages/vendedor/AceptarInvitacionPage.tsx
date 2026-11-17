import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { useAuth } from '@/app/auth-context'
import { rutaInicial } from '@/app/rutas'
import { ButtonLink } from '@/components/ButtonLink'
import { PantallaCarga } from '@/components/PantallaCarga'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { aceptarInvitaciones, mensajeAceptacion } from '@/services/vendedor'
import { AuthLayout } from '../auth/AuthLayout'

/** Vuelta del login con Google: valida y acepta las invitaciones en la base. */
export function AceptarInvitacionPage() {
  const { session, profile, loading, refreshProfile, signOut } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const ejecutado = useRef(false)

  useEffect(() => {
    if (loading || !session || ejecutado.current) return
    ejecutado.current = true
    // Productora o superadmin que entró con Google usando su mismo email (Supabase vincula
    // la identidad verificada a su cuenta): va a su panel. Nunca recibe permisos de vendedor.
    if (profile && (profile.rol === 'PRODUCTORA' || profile.rol === 'SUPERADMIN')) {
      navigate(rutaInicial(profile.rol), { replace: true })
      return
    }
    aceptarInvitaciones()
      .then(async (res) => {
        if (!res.ok) {
          setError(mensajeAceptacion(res.motivo))
          return
        }
        await refreshProfile()
        navigate(res.rol ? rutaInicial(res.rol) : '/inicio', { replace: true })
      })
      .catch(() => setError(mensajeAceptacion()))
  }, [loading, session, profile, refreshProfile, navigate])

  if (!loading && !session) return <Navigate to="/vendedor/login" replace />
  if (!error) return <PantallaCarga />

  return (
    <AuthLayout titulo="No pudimos darte acceso">
      <div className="space-y-4">
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
        <p className="text-sm text-muted-foreground">Cuenta usada: {session?.user.email}</p>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => {
              void signOut().then(() => navigate('/vendedor/login', { replace: true }))
            }}
          >
            Probar con otra cuenta
          </Button>
          <ButtonLink variant="ghost" to="/">
            Inicio
          </ButtonLink>
        </div>
      </div>
    </AuthLayout>
  )
}
