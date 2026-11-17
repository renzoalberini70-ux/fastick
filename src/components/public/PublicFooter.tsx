import { Link } from 'react-router'

const ANIO = new Date().getFullYear()

export function PublicFooter() {
  return (
    <footer className="border-t border-border/60">
      <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-6 text-sm text-muted-foreground sm:px-5">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <span>© {ANIO} FastTick</span>
          <a href="/#eventos" className="transition-colors hover:text-foreground">
            Eventos
          </a>
          <a href="/#organizadores" className="transition-colors hover:text-foreground">
            Para productoras
          </a>
          <Link to="/terminos" className="transition-colors hover:text-foreground">
            Términos
          </Link>
          <Link to="/privacidad" className="transition-colors hover:text-foreground">
            Privacidad
          </Link>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <Link to="/vendedor/login" className="transition-colors hover:text-foreground">
            Soy vendedor
          </Link>
          <Link to="/login" className="transition-colors hover:text-foreground">
            Iniciar sesión
          </Link>
        </div>
      </div>
    </footer>
  )
}
