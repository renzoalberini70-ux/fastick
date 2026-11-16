import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { LayoutDashboard, LogIn, Sparkles, UserRound } from 'lucide-react'
import { useAuth } from '@/app/auth-context'
import { rutaCuenta } from '@/app/rutas'
import { Logo } from '@/components/Logo'
import { cn } from '@/lib/utils'

/** Encabezado público: transparente arriba de todo, "vidrio" esmerilado al scrollear. */
export function PublicHeader({ centrado = false }: { centrado?: boolean }) {
  const { session, profile } = useAuth()
  const [scrolleado, setScrolleado] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolleado(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header
      className={cn(
        'sticky top-0 z-40 transition-[background-color,border-color,backdrop-filter] duration-300',
        scrolleado ? 'border-b border-border/60 bg-background/70 backdrop-blur-xl' : 'border-b border-transparent',
      )}
    >
      <div className={cn('mx-auto flex h-16 max-w-[1400px] items-center gap-4 px-4 sm:px-5', centrado && 'justify-center')}>
        <Logo className="text-[1.6rem]" />
        {!centrado && (
          <nav className="ml-auto flex items-center gap-1 sm:gap-2">
            <a
              href="/#organizadores"
              className="hidden items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground md:inline-flex"
            >
              <Sparkles className="size-3.5" /> Organizá tu evento
            </a>
            <span className="mx-1 hidden h-5 w-px bg-border md:block" />
            {session && profile ? (
              <>
                <Link
                  to={rutaCuenta(profile.rol)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors hover:bg-foreground/5"
                >
                  <UserRound className="size-4" /> Mi cuenta
                </Link>
                <Link
                  to="/inicio"
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-foreground px-3.5 text-sm font-semibold text-background transition-[opacity,scale] duration-150 hover:opacity-90 active:scale-[0.97]"
                >
                  <LayoutDashboard className="size-4" /> Mi panel
                </Link>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors hover:bg-foreground/5"
                >
                  <LogIn className="size-4" /> <span className="hidden sm:inline">Iniciar sesión</span>
                </Link>
                <Link
                  to="/registro"
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-foreground px-3.5 text-sm font-semibold text-background transition-[opacity,scale] duration-150 hover:opacity-90 active:scale-[0.97]"
                >
                  <UserRound className="size-4" /> Crear cuenta
                </Link>
              </>
            )}
          </nav>
        )}
      </div>
    </header>
  )
}
