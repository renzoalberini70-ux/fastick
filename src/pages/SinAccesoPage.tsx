import { useAuth } from '@/app/auth-context'
import { ButtonLink } from '@/components/ButtonLink'
import { Button } from '@/components/ui/button'

export function SinAccesoPage() {
  const { session, profile, signOut } = useAuth()
  const suspendida = profile && !profile.activo

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-2xl font-bold">{suspendida ? 'Cuenta suspendida' : 'Sin acceso'}</h1>
      <p className="max-w-md text-muted-foreground">
        {suspendida
          ? 'Tu cuenta está suspendida. Contactate con FastTick para más información.'
          : session && !profile
            ? 'Tu cuenta no tiene acceso a ningún panel. Si sos vendedor, abrí el link de invitación que te mandó la productora.'
            : 'No tenés permisos para ver esta página.'}
      </p>
      <div className="flex gap-2">
        <ButtonLink variant="outline" to="/inicio">
          Ir al inicio
        </ButtonLink>
        {session && <Button onClick={() => void signOut()}>Cerrar sesión</Button>}
      </div>
    </main>
  )
}
