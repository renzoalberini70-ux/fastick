import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { useAuth } from '@/app/auth-context'
import { rutaInicial } from '@/app/rutas'
import { PantallaCarga } from '@/components/PantallaCarga'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { mensajeError } from '@/lib/errors'
import { mensajeRegistroGoogle, registrarProductoraGoogle, registrarseConGoogle } from '@/services/registro'
import { AuthLayout } from './AuthLayout'
import { BOTON_AUTH, CAMPO_AUTH } from './estilos'

/**
 * Vuelta de Google desde /registro: pide el nombre de la productora y crea el perfil en la base.
 * Si la cuenta ya vende o escanea para otras productoras, suma la productora sin perder eso.
 */
export function RegistroGooglePage() {
  const { session, profile, loading, refreshProfile, signOut } = useAuth()
  const navigate = useNavigate()
  const [nombre, setNombre] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [cambiando, setCambiando] = useState(false)

  if (loading) return <PantallaCarga />
  if (!session && !cambiando) return <Navigate to="/registro" replace />
  // Ya tiene productora (o es admin): a su panel. Mientras se crea, la navegación la hace onSubmit.
  if (!enviando && profile && (profile.rol === 'PRODUCTORA' || profile.rol === 'SUPERADMIN')) {
    return <Navigate to={rutaInicial(profile.rol)} replace />
  }

  const yaTrabajaCon = profile?.rol === 'ESCANER' ? 'escaneás entradas' : profile?.rol === 'VENDEDOR' ? 'vendés entradas' : null

  function usarOtraCuenta() {
    // Cierra esta sesión y abre directo el selector de cuentas de Google.
    setCambiando(true)
    void signOut()
      .then(() => registrarseConGoogle())
      .catch(() => {
        setCambiando(false)
        navigate('/registro', { replace: true })
      })
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!nombre.trim()) return setError(mensajeRegistroGoogle('NOMBRE_INVALIDO'))
    setEnviando(true)
    try {
      const res = await registrarProductoraGoogle(nombre)
      if (!res.ok) {
        setError(mensajeRegistroGoogle(res.motivo))
        setEnviando(false)
        return
      }
      await refreshProfile()
      navigate('/panel/eventos', { replace: true })
    } catch (err) {
      setError(mensajeError(err))
      setEnviando(false)
    }
  }

  return (
    <AuthLayout titulo="Último paso" descripcion="Contanos cómo se llama tu productora y listo.">
      <form onSubmit={(e) => void onSubmit(e)} className="space-y-4">
        <p className="text-sm text-white/55">
          Cuenta de Google: <strong className="text-white">{session?.user.email}</strong>
        </p>
        {yaTrabajaCon && (
          <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-4 text-sm text-white/70">
            Con esta cuenta ya {yaTrabajaCon} para otras productoras. Vas a poder seguir haciéndolo y además manejar tu productora:
            cuando entres, elegís el panel.
          </div>
        )}
        <div className="space-y-2">
          <Label htmlFor="nombre">Nombre de la productora</Label>
          <Input
            id="nombre"
            className={CAMPO_AUTH}
            placeholder="Ej: Noches del Sur"
            required
            maxLength={120}
            autoFocus
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
          />
        </div>
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <Button type="submit" className={BOTON_AUTH} disabled={enviando || cambiando}>
          {enviando ? 'Creando cuenta…' : yaTrabajaCon ? 'Crear mi productora' : 'Crear cuenta'}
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
          ¿No es tu cuenta?{' '}
          <button type="button" className="font-medium text-white underline underline-offset-4" disabled={cambiando} onClick={usarOtraCuenta}>
            {cambiando ? 'Abriendo Google…' : 'Usar otra cuenta de Google'}
          </button>
        </p>
      </form>
    </AuthLayout>
  )
}
