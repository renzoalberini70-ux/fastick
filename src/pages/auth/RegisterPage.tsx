import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { useAuth } from '@/app/auth-context'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { mensajeError } from '@/lib/errors'
import { supabase } from '@/lib/supabase'
import { registrarseConGoogle } from '@/services/registro'
import { AuthLayout } from './AuthLayout'
import { BotonGoogle, SeparadorAuth } from './BotonGoogle'
import { BOTON_AUTH, CAMPO_AUTH } from './estilos'

export function RegisterPage() {
  const { session, profile, loading } = useAuth()
  const navigate = useNavigate()
  const [nombre, setNombre] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [password2, setPassword2] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [revisarEmail, setRevisarEmail] = useState(false)

  if (session && !loading) {
    // Un vendedor o escáner logueado que quiere su productora: directo a ponerle el nombre.
    const sumarProductora = profile?.rol === 'VENDEDOR' || profile?.rol === 'ESCANER'
    return <Navigate to={sumarProductora ? '/registro/google' : '/inicio'} replace />
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (password.length < 8) return setError('La contraseña debe tener al menos 8 caracteres.')
    if (password !== password2) return setError('Las contraseñas no coinciden.')

    setEnviando(true)
    // El rol NO se envía: lo asigna la base de datos (siempre PRODUCTORA).
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { nombre: nombre.trim() },
        emailRedirectTo: `${window.location.origin}/inicio`,
      },
    })
    setEnviando(false)
    if (error) return setError(mensajeError(error))
    if (data.session) navigate('/inicio', { replace: true })
    else setRevisarEmail(true)
  }

  async function onGoogle() {
    setError(null)
    try {
      await registrarseConGoogle()
    } catch (err) {
      setError(mensajeError(err))
    }
  }

  if (revisarEmail) {
    return (
      <AuthLayout titulo="Revisá tu email">
        <p className="text-sm text-white/55">
          Te mandamos un link a <strong className="text-foreground">{email}</strong> para confirmar tu cuenta.
        </p>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout titulo="Creá tu cuenta" descripcion="Registrá tu productora y empezá a vender entradas con QR." accion={{ to: '/login', label: 'Iniciar sesión' }}>
      <BotonGoogle onClick={() => void onGoogle()}>Registrarme con Google</BotonGoogle>

      <SeparadorAuth texto="o con tu email" />

      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="nombre">Nombre de la productora</Label>
          <Input id="nombre" className={CAMPO_AUTH} placeholder="Ej: Noches del Sur" required maxLength={120} value={nombre} onChange={(e) => setNombre(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" className={CAMPO_AUTH} placeholder="Ej: vos@gmail.com" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Contraseña</Label>
          <Input
            id="password"
            className={CAMPO_AUTH}
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password2">Repetí la contraseña</Label>
          <Input
            id="password2"
            className={CAMPO_AUTH}
            type="password"
            autoComplete="new-password"
            required
            value={password2}
            onChange={(e) => setPassword2(e.target.value)}
          />
        </div>
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <Button type="submit" className={BOTON_AUTH} disabled={enviando}>
          {enviando ? 'Creando cuenta…' : 'Crear cuenta'}
        </Button>
        <p className="text-center text-xs text-white/45">
          Al crear tu cuenta aceptás los{' '}
          <Link to="/terminos" className="underline underline-offset-4 hover:text-white">
            términos y condiciones
          </Link>{' '}
          y la{' '}
          <Link to="/privacidad" className="underline underline-offset-4 hover:text-white">
            política de privacidad
          </Link>
          .
        </p>
        <p className="text-center text-sm text-white/55">
          ¿Ya tenés cuenta?{' '}
          <Link to="/login" className="font-medium text-white underline underline-offset-4">
            Ingresá
          </Link>
        </p>
      </form>
    </AuthLayout>
  )
}
