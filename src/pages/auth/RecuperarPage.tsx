import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { MailCheck } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { mensajeError } from '@/lib/errors'
import { supabase } from '@/lib/supabase'
import { AuthLayout } from './AuthLayout'
import { BOTON_AUTH, CAMPO_AUTH } from './estilos'

/** /recuperar — pide el link para elegir una contraseña nueva. */
export function RecuperarPage() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [enviado, setEnviado] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setEnviando(true)
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/restablecer`,
    })
    setEnviando(false)
    if (error) return setError(mensajeError(error))
    setEnviado(true)
  }

  if (enviado) {
    return (
      <AuthLayout titulo="Revisá tu email" accion={{ to: '/login', label: 'Iniciar sesión' }}>
        <div className="space-y-6 text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-2xl border border-white/10 bg-white/5 text-uv">
            <MailCheck className="size-7" aria-hidden="true" />
          </span>
          <p className="text-sm leading-relaxed text-white/65">
            Si hay una cuenta con <strong className="text-white">{email.trim()}</strong>, te mandamos un link para elegir una contraseña nueva. Puede
            tardar unos minutos: fijate también en spam.
          </p>
          <Link to="/login" className="inline-block text-sm font-medium text-white underline underline-offset-4">
            Volver a iniciar sesión
          </Link>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      titulo="Recuperá tu cuenta"
      descripcion="Te mandamos un link a tu email para que elijas una contraseña nueva."
      accion={{ to: '/login', label: 'Iniciar sesión' }}
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">Email de tu cuenta</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="Ej: vos@gmail.com"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={CAMPO_AUTH}
          />
        </div>
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <Button type="submit" className={BOTON_AUTH} disabled={enviando}>
          {enviando ? 'Enviando…' : 'Enviarme el link'}
        </Button>
      </form>
      <p className="mt-8 text-center text-sm text-white/55">
        ¿Entrás con Google? No necesitás contraseña:{' '}
        <Link to="/login" className="font-medium text-white underline underline-offset-4">
          usá "Continuar con Google"
        </Link>
        .
      </p>
    </AuthLayout>
  )
}
