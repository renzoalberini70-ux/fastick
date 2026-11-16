import { Link } from 'react-router'
import { cn } from '@/lib/utils'

/** Marca de FastTick: ícono de entrada flúor + nombre en Outfit. */
export function Logo({ to = '/', className, sufijo }: { to?: string; className?: string; sufijo?: string }) {
  return (
    <Link to={to} className={cn('inline-flex items-center gap-2 font-heading text-xl font-extrabold tracking-tight', className)}>
      <span className="grid size-7 -rotate-6 place-items-center rounded-md bg-fluo text-fluo-foreground shadow-[2px_2px_0_0_var(--foreground)]">
        <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={2.5}>
          <path d="M3 8a2 2 0 0 0 0 4v0a2 2 0 0 0 0 4v1a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-1a2 2 0 0 0 0-4v0a2 2 0 0 0 0-4V7a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1z" />
          <path d="M15 6v12" strokeDasharray="2 2" />
        </svg>
      </span>
      FastTick
      {sufijo && <span className="font-sans text-sm font-normal text-muted-foreground">· {sufijo}</span>}
    </Link>
  )
}
