import { NavLink } from 'react-router'
import { UserRound } from 'lucide-react'
import { useAuth } from '@/app/auth-context'
import { cn } from '@/lib/utils'

/** Botón "Mi cuenta" del encabezado de cada panel (el nombre del usuario queda como tooltip). */
export function CuentaLink({ to }: { to: string }) {
  const { profile } = useAuth()
  const nombre = profile?.nombre || profile?.email
  return (
    <NavLink
      to={to}
      title={nombre ? `Mi cuenta · ${nombre}` : 'Mi cuenta'}
      className={({ isActive }) =>
        cn(
          'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors',
          isActive ? 'border-primary bg-primary/15 text-foreground' : 'border-border text-foreground hover:bg-muted',
        )
      }
    >
      <UserRound className="size-4 shrink-0" />
      Mi cuenta
    </NavLink>
  )
}
