import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { useAuth } from '@/app/auth-context'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { mensajeError } from '@/lib/errors'
import { supabase } from '@/lib/supabase'
import { AuthLayout } from './AuthLayout'

export function RegisterPage() {
  const { session } = useAuth()
  const navigate = useNavigate()
  const [nombre, setNombre] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [password2, setPassword2] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [revisarEmail, setRevisarEmail] = useState(false)

  if (session) return <Navigate to="/inicio" replace />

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

  if (revisarEmail) {
    return (
      <AuthLayout titulo="Revisá tu email">
        <p className="text-sm text-muted-foreground">
          Te mandamos un link a <strong className="text-foreground">{email}</strong> para confirmar tu cuenta.
        </p>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout titulo="Registrá tu productora" descripcion="Creá eventos y vendé entradas con QR en minutos.">
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="nombre">Nombre de la productora</Label>
          <Input id="nombre" required maxLength={120} value={nombre} onChange={(e) => setNombre(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Contraseña</Label>
          <Input
            id="password"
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
        <Button type="submit" className="w-full" disabled={enviando}>
          {enviando ? 'Creando cuenta…' : 'Crear cuenta'}
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          ¿Ya tenés cuenta?{' '}
          <Link to="/login" className="font-medium text-foreground underline underline-offset-4">
            Ingresá
          </Link>
        </p>
      </form>
    </AuthLayout>
  )
}
