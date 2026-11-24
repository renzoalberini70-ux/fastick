import { Link, NavLink, Outlet } from 'react-router'
import { AlertTriangle, Coins } from 'lucide-react'
import { useAuth } from '@/app/auth-context'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { ButtonLink } from '@/components/ButtonLink'
import { CambiarPanel } from '@/components/CambiarPanel'
import { CuentaLink } from '@/components/CuentaLink'
import { Logo } from '@/components/Logo'
import { Button } from '@/components/ui/button'
import { formatNumero } from '@/lib/format'
import { cn } from '@/lib/utils'

/** Por debajo de este saldo avisamos que conviene comprar más créditos. */
export const UMBRAL_CREDITOS_BAJOS = 50

export function DashboardLayout() {
  const { profile, signOut } = useAuth()
  const saldo = profile?.credit_balance ?? 0

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    cn('text-sm font-medium transition-colors hover:text-foreground', isActive ? 'text-foreground' : 'text-muted-foreground')

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Logo />
          <nav className="flex gap-4">
            <NavLink to="/panel/eventos" className={linkClass}>
              Eventos
            </NavLink>
            <NavLink to="/panel/creditos" className={linkClass}>
              Créditos
            </NavLink>
            <NavLink to="/panel/cobro" className={linkClass}>
              Cobros
            </NavLink>
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <Link
              to="/panel/creditos"
              className={cn(
                'flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-medium',
                saldo === 0 ? 'border-destructive/40 text-destructive' : saldo < UMBRAL_CREDITOS_BAJOS ? 'border-amber-500/50 text-amber-700' : '',
              )}
              title="Créditos disponibles (1 crédito = 1 entrada)"
            >
              <Coins className="size-4" />
              {formatNumero(saldo)} créditos
            </Link>
            <CambiarPanel />
            <CuentaLink to="/panel/cuenta" />
            <Button variant="ghost" size="sm" onClick={() => void signOut()}>
              Salir
            </Button>
          </div>
        </div>
      </header>

      {saldo < UMBRAL_CREDITOS_BAJOS && (
        <div className="mx-auto max-w-5xl px-4 pt-4">
          <Alert variant={saldo === 0 ? 'destructive' : 'default'}>
            <AlertTriangle />
            <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
              {saldo === 0
                ? 'No tenés créditos: tus eventos no pueden vender entradas.'
                : `Te quedan pocos créditos (${formatNumero(saldo)}). Cada entrada vendida usa 1 crédito.`}
              <ButtonLink size="sm" to="/panel/creditos">
                Comprar créditos
              </ButtonLink>
            </AlertDescription>
          </Alert>
        </div>
      )}

      <main className="mx-auto max-w-5xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  )
}
