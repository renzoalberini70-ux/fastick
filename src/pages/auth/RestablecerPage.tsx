import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '@/app/auth-context'
import { PantallaCarga } from '@/components/PantallaCarga'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { mensajeError } from '@/lib/errors'
import { supabase } from '@/lib/supabase'
import { AuthLayout } from './AuthLayout'
import { BOTON_AUTH, CAMPO_AUTH } from './estilos'

/**
 * /restablecer — destino del link de "Olvidé mi contraseña". Supabase inicia una
 * sesión temporal al abrir el link; con ella se guarda la contraseña nueva.
 */
export function RestablecerPage() {
  const { session, loading } = useAuth()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [password2, setPassword2] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  if (loading) return <PantallaCarga />

  if (!session) {
    return (
      <AuthLayout titulo="El link venció" descripcion="Por seguridad, cada link sirve una sola vez y por poco tiempo." accion={{ to: '/login', label: 'Iniciar sesión' }}>
        <div className="text-center">
          <Link to="/recuperar" className="inline-block text-sm font-medium text-white underline underline-offset-4">
            Pedir un link nuevo
          </Link>
        </div>
      </AuthLayout>
    )
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (password.length < 8) return setError('La contraseña debe tener al menos 8 caracteres.')
    if (password !== password2) return setError('Las contraseñas no coinciden.')
    setEnviando(true)
    const { error } = await supabase.auth.updateUser({ password })
    setEnviando(false)
    if (error) return setError(mensajeError(error))
    navigate('/inicio', { replace: true })
  }

  return (
    <AuthLayout titulo="Elegí tu contraseña nueva" descripcion={session.user.email}>
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="password">Contraseña nueva</Label>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={CAMPO_AUTH}
          />
          <p className="text-xs text-white/45">Mínimo 8 caracteres.</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="password2">Repetila</Label>
          <Input
            id="password2"
            type="password"
            autoComplete="new-password"
            required
            value={password2}
            onChange={(e) => setPassword2(e.target.value)}
            className={CAMPO_AUTH}
          />
        </div>
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <Button type="submit" className={BOTON_AUTH} disabled={enviando}>
          {enviando ? 'Guardando…' : 'Guardar y entrar'}
        </Button>
      </form>
    </AuthLayout>
  )
}
