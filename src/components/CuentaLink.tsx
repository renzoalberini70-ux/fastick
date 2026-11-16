import { NavLink } from 'react-router'
import { UserRound } from 'lucide-react'
import { useAuth } from '@/app/auth-context'
import { cn } from '@/lib/utils'

/** Acceso a "Mi cuenta" en el encabezado de cada panel: ícono + nombre. */
export function CuentaLink({ to }: { to: string }) {
  const { profile } = useAuth()
  const nombre = profile?.nombre || profile?.email || 'Mi cuenta'
  return (
    <NavLink
      to={to}
      title="Mi cuenta"
      aria-label="Mi cuenta"
      className={({ isActive }) =>
        cn(
          'inline-flex h-8 max-w-[14rem] items-center gap-1.5 rounded-full px-2.5 text-sm transition-colors hover:bg-muted',
          isActive ? 'bg-muted text-foreground' : 'text-muted-foreground hover:text-foreground',
        )
      }
    >
      <UserRound className="size-4 shrink-0" />
      <span className="hidden truncate sm:inline">{nombre}</span>
    </NavLink>
  )
}
