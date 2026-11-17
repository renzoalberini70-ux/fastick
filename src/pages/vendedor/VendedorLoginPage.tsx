import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useParams } from 'react-router'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { mensajeError } from '@/lib/errors'
import { loginConGoogle, obtenerInvitacion } from '@/services/vendedor'
import { AuthLayout } from '../auth/AuthLayout'
import { BotonGoogle } from '../auth/BotonGoogle'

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
          <p className="text-sm text-white/55">
            Usá la cuenta de Google <strong className="text-white">{invitacion.email_parcial}</strong>.
          </p>
        )}
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <BotonGoogle onClick={() => void onGoogle()} disabled={invitacion?.estado === 'REVOCADA'}>
          Ingresar con Google
        </BotonGoogle>
      </div>
    </AuthLayout>
  )
}
