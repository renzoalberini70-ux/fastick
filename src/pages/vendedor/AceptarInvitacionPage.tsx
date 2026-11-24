import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { useAuth } from '@/app/auth-context'
import { rutaInicial } from '@/app/rutas'
import { ButtonLink } from '@/components/ButtonLink'
import { PantallaCarga } from '@/components/PantallaCarga'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { aceptarInvitaciones, loginConGoogle, mensajeAceptacion } from '@/services/vendedor'
import { AuthLayout } from '../auth/AuthLayout'

/** Vuelta del login con Google: valida y acepta las invitaciones en la base. */
export function AceptarInvitacionPage() {
  const { session, profile, loading, refreshProfile, signOut } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const [sinInvitacion, setSinInvitacion] = useState(false)
  const [cambiando, setCambiando] = useState(false)
  const ejecutado = useRef(false)

  useEffect(() => {
    if (loading || !session || ejecutado.current) return
    ejecutado.current = true
    // Superadmin (Supabase vincula Google a su cuenta si es su mismo email): nunca recibe invitaciones.
    if (profile?.rol === 'SUPERADMIN') {
      navigate(rutaInicial(profile.rol), { replace: true })
      return
    }
    // Productora: acepta las invitaciones que tenga para vender/escanear en eventos de otras
    // productoras (si no tiene ninguna no pasa nada) y elige panel.
    if (profile?.rol === 'PRODUCTORA') {
      aceptarInvitaciones()
        .catch(() => undefined)
        .finally(() => {
          void refreshProfile().then(() => navigate('/elegir', { replace: true }))
        })
      return
    }
    aceptarInvitaciones()
      .then(async (res) => {
        if (!res.ok) {
          setError(mensajeAceptacion(res.motivo))
          // Cuenta de Google nueva y sin invitaciones: puede querer registrar su productora.
          setSinInvitacion(res.motivo === 'SIN_INVITACION' && !profile)
          return
        }
        await refreshProfile()
        navigate('/elegir', { replace: true })
      })
      .catch(() => setError(mensajeAceptacion()))
  }, [loading, session, profile, refreshProfile, navigate])

  if (!loading && !session && !cambiando) return <Navigate to="/vendedor/login" replace />
  if (!error) return <PantallaCarga />

  return (
    <AuthLayout titulo="No pudimos darte acceso">
      <div className="space-y-4">
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
        <p className="text-sm text-muted-foreground">Cuenta usada: {session?.user.email}</p>
        {sinInvitacion && (
          <div className="rounded-2xl border p-4 text-sm">
            <p className="text-muted-foreground">¿Producís eventos? Podés registrar tu productora con esta misma cuenta de Google.</p>
            <ButtonLink className="mt-3" to="/registro/google">
              Registrar mi productora
            </ButtonLink>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={cambiando}
            onClick={() => {
              // Cierra esta sesión y abre directo el selector de cuentas de Google.
              setCambiando(true)
              void signOut()
                .then(() => loginConGoogle())
                .catch(() => {
                  setCambiando(false)
                  navigate('/login', { replace: true })
                })
            }}
          >
            {cambiando ? 'Abriendo Google…' : 'Probar con otra cuenta'}
          </Button>
          <ButtonLink variant="ghost" to="/">
            Inicio
          </ButtonLink>
        </div>
      </div>
    </AuthLayout>
  )
}
