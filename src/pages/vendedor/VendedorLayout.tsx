import { Outlet } from 'react-router'
import { Logo } from '@/components/Logo'
import { useAuth } from '@/app/auth-context'
import { Button } from '@/components/ui/button'

export function VendedorLayout() {
  const { profile, signOut } = useAuth()
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-3xl items-center gap-4 px-4 py-3">
          <Logo to="/vendedor" sufijo="Vendedor" />
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden text-sm text-muted-foreground sm:inline">{profile?.email}</span>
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
