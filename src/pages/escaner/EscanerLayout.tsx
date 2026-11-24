import { Outlet } from 'react-router'
import { useAuth } from '@/app/auth-context'
import { CambiarPanel } from '@/components/CambiarPanel'
import { Logo } from '@/components/Logo'
import { Button } from '@/components/ui/button'

/** Panel del rol ESCANER: solo la lista de eventos para escanear. Nada más. */
export function EscanerLayout() {
  const { signOut } = useAuth()
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-3xl items-center gap-4 px-4 py-3">
          <Logo sufijo="Escaneo" />
          <div className="ml-auto flex items-center gap-3">
            <CambiarPanel />
            <Button variant="ghost" size="sm" onClick={() => void signOut()}>
              Salir
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  )
}
