import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { PantallaCarga } from '@/components/PantallaCarga'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { completarLoginGoogle, type ErrorVueltaGoogle } from '@/lib/googleLogin'
import { AuthLayout } from './AuthLayout'

const MENSAJES: Record<ErrorVueltaGoogle, string> = {
  CANCELADO: 'Cancelaste el inicio de sesión con Google.',
  VENCIDO: 'El inicio de sesión venció o se abrió en otra pestaña. Volvé a intentarlo.',
  ERROR: 'No pudimos iniciar sesión con Google. Volvé a intentarlo.',
}

/** /auth/google — vuelta de Google: abre la sesión y sigue a la pantalla que corresponda. */
export function GoogleVueltaPage() {
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const ejecutado = useRef(false)

  useEffect(() => {
    if (ejecutado.current) return
    ejecutado.current = true
    const hash = window.location.hash
    // Sacar el token de la barra de direcciones y del historial cuanto antes.
    window.history.replaceState(null, '', window.location.pathname)
    void completarLoginGoogle(hash).then((res) => {
      if (res.ok) navigate(res.destino, { replace: true })
      else setError(MENSAJES[res.motivo])
    })
  }, [navigate])

  if (!error) return <PantallaCarga />

  return (
    <AuthLayout titulo="No pudimos iniciar sesión">
      <div className="space-y-4 text-center">
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
        <Link to="/login" className="inline-block text-sm font-medium text-white underline underline-offset-4">
          Volver a iniciar sesión
        </Link>
      </div>
    </AuthLayout>
  )
}
