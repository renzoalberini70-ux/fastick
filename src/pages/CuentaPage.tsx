import { useState, type FormEvent } from 'react'
import { Briefcase, KeyRound, ScanLine, ShieldCheck, Store, UserRound } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/app/auth-context'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { mensajeError } from '@/lib/errors'
import { cn } from '@/lib/utils'
import { actualizarNombre, cambiarContrasena } from '@/services/cuenta'
import type { Rol } from '@/types'

const ROLES: { rol: Rol; titulo: string; descripcion: string; icono: typeof Store }[] = [
  { rol: 'PRODUCTORA', titulo: 'Productora', descripcion: 'Crea eventos, vende entradas y gestiona vendedores.', icono: Store },
  { rol: 'VENDEDOR', titulo: 'Vendedor', descripcion: 'Vende entradas de los eventos a los que lo invitan.', icono: Briefcase },
  { rol: 'ESCANER', titulo: 'Escaneo', descripcion: 'Controla las entradas en la puerta de los eventos a los que lo invitan.', icono: ScanLine },
  { rol: 'SUPERADMIN', titulo: 'Superadmin', descripcion: 'Administra la plataforma.', icono: ShieldCheck },
]

const ETIQUETA_NOMBRE: Record<Rol, { label: string; ayuda: string }> = {
  PRODUCTORA: {
    label: 'Nombre de la productora',
    ayuda: 'Es el nombre público: aparece como "por …" en tus eventos y en la página de cada evento.',
  },
  VENDEDOR: { label: 'Tu nombre', ayuda: 'Lo ve la productora en el listado de vendedores.' },
  ESCANER: { label: 'Tu nombre', ayuda: 'Aparece cuando una entrada ya fue escaneada por vos.' },
  SUPERADMIN: { label: 'Tu nombre', ayuda: 'Solo se usa dentro del panel.' },
}

/** Mi cuenta: datos del perfil según el tipo de cuenta. Se usa en los tres paneles. */
export function CuentaPage() {
  const { session, profile, refreshProfile } = useAuth()
  if (!profile || !session) return null

  const conGoogle = session.user.app_metadata.providers?.includes('google') && !session.user.app_metadata.providers?.includes('email')

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Mi cuenta</h1>
        <p className="text-sm text-muted-foreground">Tus datos y la seguridad de tu cuenta.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Tipo de cuenta</CardTitle>
          <CardDescription>
            El tipo de cuenta no se puede cambiar desde acá: las productoras se registran, los vendedores entran por invitación y el
            superadmin lo asigna FastTick.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-3">
          {ROLES.map(({ rol, titulo, descripcion, icono: Icono }) => {
            const actual = rol === profile.rol
            return (
              <div
                key={rol}
                aria-current={actual ? 'true' : undefined}
                className={cn(
                  'rounded-xl border p-4 transition-colors',
                  actual ? 'border-primary bg-primary/10' : 'opacity-50',
                )}
              >
                <div className="flex items-center justify-between">
                  <Icono className={cn('size-5', actual ? 'text-primary' : 'text-muted-foreground')} />
                  {actual && <Badge>Tu cuenta</Badge>}
                </div>
                <p className="mt-3 font-semibold">{titulo}</p>
                <p className="mt-1 text-xs text-muted-foreground">{descripcion}</p>
              </div>
            )
          })}
        </CardContent>
      </Card>

      <DatosForm
        key={profile.nombre ?? ''}
        userId={profile.id}
        rol={profile.rol}
        nombreActual={profile.nombre ?? ''}
        email={profile.email}
        onGuardado={refreshProfile}
      />

      {conGoogle ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="size-5" /> Contraseña
            </CardTitle>
            <CardDescription>Entrás con tu cuenta de Google, así que no tenés contraseña en FastTick.</CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <ContrasenaForm />
      )}
    </div>
  )
}

function DatosForm({
  userId,
  rol,
  nombreActual,
  email,
  onGuardado,
}: {
  userId: string
  rol: Rol
  nombreActual: string
  email: string
  onGuardado: () => Promise<void>
}) {
  const [nombre, setNombre] = useState(nombreActual)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { label, ayuda } = ETIQUETA_NOMBRE[rol]
  const sinCambios = nombre.trim() === nombreActual.trim()

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setGuardando(true)
    try {
      await actualizarNombre(userId, nombre)
      await onGuardado()
      toast.success('Nombre actualizado')
    } catch (err) {
      setError(mensajeError(err))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <UserRound className="size-5" /> Datos
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="cuenta-nombre">{label}</Label>
            <Input id="cuenta-nombre" required minLength={2} maxLength={120} value={nombre} onChange={(e) => setNombre(e.target.value)} />
            <p className="text-xs text-muted-foreground">{ayuda}</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="cuenta-email">Email</Label>
            <Input id="cuenta-email" value={email} disabled readOnly />
          </div>
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <div className="flex justify-end">
            <Button type="submit" disabled={guardando || sinCambios}>
              {guardando ? 'Guardando…' : 'Guardar'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

function ContrasenaForm() {
  const [nueva, setNueva] = useState('')
  const [repetida, setRepetida] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (nueva !== repetida) return setError('Las contraseñas no coinciden.')
    setGuardando(true)
    try {
      await cambiarContrasena(nueva)
      setNueva('')
      setRepetida('')
      toast.success('Contraseña actualizada')
    } catch (err) {
      setError(mensajeError(err))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <KeyRound className="size-5" /> Contraseña
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="cuenta-pass">Nueva contraseña</Label>
              <Input
                id="cuenta-pass"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={nueva}
                onChange={(e) => setNueva(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cuenta-pass2">Repetila</Label>
              <Input
                id="cuenta-pass2"
                type="password"
                autoComplete="new-password"
                required
                value={repetida}
                onChange={(e) => setRepetida(e.target.value)}
              />
            </div>
          </div>
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <div className="flex justify-end">
            <Button type="submit" disabled={guardando || !nueva}>
              {guardando ? 'Guardando…' : 'Cambiar contraseña'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
