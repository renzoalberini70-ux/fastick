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
import { AuthLayout } from './AuthLayout'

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
    return <Navigate to={from ?? rutaInicial(profile.rol)} replace />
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

  return (
    <AuthLayout titulo="Ingresar" descripcion="Panel de productoras">
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Contraseña</Label>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <Button type="submit" className="w-full" disabled={enviando}>
          {enviando ? 'Ingresando…' : 'Ingresar'}
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          ¿No tenés cuenta?{' '}
          <Link to="/registro" className="font-medium text-foreground underline underline-offset-4">
            Registrá tu productora
          </Link>
        </p>
        <p className="text-center text-sm text-muted-foreground">
          ¿Sos vendedor?{' '}
          <Link to="/vendedor/login" className="font-medium text-foreground underline underline-offset-4">
            Ingresá con Google
          </Link>
        </p>
      </form>
    </AuthLayout>
  )
}
