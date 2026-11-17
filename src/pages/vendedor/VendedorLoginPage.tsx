import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useParams } from 'react-router'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { mensajeError } from '@/lib/errors'
import { loginConGoogle, obtenerInvitacion } from '@/services/vendedor'
import { AuthLayout } from '../auth/AuthLayout'

/** /vendedor/login, /escaner/login y sus /invitacion/:token — login exclusivo con Google (vendedores y personal de escaneo). */
export function VendedorLoginPage() {
  const { token } = useParams()
  const [error, setError] = useState<string | null>(null)
  const { data: invitacion } = useQuery({
    queryKey: ['invitacion', token],
    queryFn: () => obtenerInvitacion(token!),
    enabled: Boolean(token),
  })

  async function onGoogle() {
    setError(null)
    try {
      await loginConGoogle()
    } catch (err) {
      setError(mensajeError(err))
    }
  }

  return (
    <AuthLayout
      titulo={
        invitacion
          ? invitacion.tipo === 'ESCANER'
            ? 'Te invitaron a escanear entradas'
            : 'Te invitaron a vender entradas'
          : 'Ingreso de vendedores y personal de escaneo'
      }
      descripcion={
        invitacion
          ? `${invitacion.productora} te invitó a ${invitacion.tipo === 'ESCANER' ? 'escanear las entradas' : 'vender entradas'} de "${invitacion.evento}".`
          : 'Ingresá con la cuenta de Google a la que te invitaron.'
      }
    >
      <div className="space-y-4">
        {invitacion?.estado === 'REVOCADA' && (
          <Alert variant="destructive">
            <AlertDescription>Esta invitación fue revocada por la productora.</AlertDescription>
          </Alert>
        )}
        {invitacion && invitacion.estado !== 'REVOCADA' && (
          <p className="text-sm text-muted-foreground">
            Usá la cuenta de Google <strong className="text-foreground">{invitacion.email_parcial}</strong>.
          </p>
        )}
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <Button className="w-full" size="lg" onClick={() => void onGoogle()} disabled={invitacion?.estado === 'REVOCADA'}>
          <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
            <path fill="currentColor" d="M21.35 11.1H12v2.8h5.35c-.23 1.4-1.66 4.1-5.35 4.1-3.22 0-5.85-2.67-5.85-5.95S8.78 6.1 12 6.1c1.83 0 3.06.78 3.76 1.45l2.56-2.47C16.68 3.56 14.55 2.6 12 2.6 6.82 2.6 2.6 6.82 2.6 12s4.22 9.4 9.4 9.4c5.43 0 9.03-3.82 9.03-9.19 0-.62-.07-1.09-.15-1.56z" />
          </svg>
          Ingresar con Google
        </Button>
      </div>
    </AuthLayout>
  )
}
