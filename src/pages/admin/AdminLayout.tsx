import { NavLink, Outlet } from 'react-router'
import { Logo } from '@/components/Logo'
import { useAuth } from '@/app/auth-context'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export function AdminLayout() {
  const { profile, signOut } = useAuth()
  const linkClass = ({ isActive }: { isActive: boolean }) =>
    cn('text-sm font-medium transition-colors hover:text-foreground', isActive ? 'text-foreground' : 'text-muted-foreground')

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Logo to="/admin" sufijo="Superadmin" />
          <nav className="flex gap-4">
            <NavLink to="/admin" end className={linkClass}>
              Resumen
            </NavLink>
            <NavLink to="/admin/productoras" className={linkClass}>
              Productoras
            </NavLink>
            <NavLink to="/admin/paquetes" className={linkClass}>
              Paquetes de crédito
            </NavLink>
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden text-sm text-muted-foreground sm:inline">{profile?.email}</span>
            <Button variant="ghost" size="sm" onClick={() => void signOut()}>
              Salir
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  )
}
