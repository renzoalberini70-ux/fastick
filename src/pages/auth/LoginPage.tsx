import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { useAuth } from '@/app/auth-context'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { mensajeError } from '@/lib/errors'
import { supabase } from '@/lib/supabase'
import { rutaInicial } from '@/app/rutas'
import { loginConGoogle } from '@/services/vendedor'
import { AuthLayout } from './AuthLayout'
import { BotonGoogle, SeparadorAuth } from './BotonGoogle'
import { BOTON_AUTH, CAMPO_AUTH } from './estilos'

export function LoginPage() {
  const { session, profile, loading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  if (!loading && session && profile) {
    const from = (location.state as { from?: string } | null)?.from
    return <Navigate to={from ?? (profile.rol === 'SUPERADMIN' ? rutaInicial(profile.rol) : '/elegir')} replace />
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setEnviando(true)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setEnviando(false)
    if (error) {
      setError(mensajeError(error))
      return
    }
    navigate('/inicio', { replace: true })
  }

  async function onGoogle() {
    setError(null)
    try {
      await loginConGoogle()
    } catch (err) {
      setError(mensajeError(err))
    }
  }

  return (
    <AuthLayout titulo="Iniciá sesión" descripcion="Entrá para gestionar tus eventos y tus ventas." accion={{ to: '/registro', label: 'Crear cuenta' }}>
      <BotonGoogle onClick={() => void onGoogle()} />
      <p className="mt-2 text-center text-xs text-white/45">Productoras registradas con Google, vendedores y personal de escaneo.</p>

      <SeparadorAuth texto="o con tu email" />

      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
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
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Contraseña</Label>
            <Link to="/recuperar" className="text-sm text-white/55 transition-colors hover:text-white">
              ¿Te la olvidaste?
            </Link>
          </div>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={CAMPO_AUTH}
          />
        </div>
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <Button type="submit" className={BOTON_AUTH} disabled={enviando}>
          {enviando ? 'Ingresando…' : 'Ingresar'}
        </Button>
      </form>

      <p className="mt-8 text-center text-sm text-white/55">
        ¿Producís eventos y no tenés cuenta?{' '}
        <Link to="/registro" className="font-medium text-white underline underline-offset-4">
          Registrá tu productora
        </Link>
      </p>
    </AuthLayout>
  )
}
