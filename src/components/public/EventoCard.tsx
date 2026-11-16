import { Link } from 'react-router'
import { kickerFecha } from '@/lib/fechas'
import { cn } from '@/lib/utils'

export interface EventoCardData {
  slug: string | null
  nombre: string | null
  fecha: string | null
  lugar: string | null
  imagen_url: string | null
}

/** Flyer de reemplazo cuando el evento no tiene imagen: degradé de marca + nombre. */
export function FlyerPlaceholder({ nombre, className }: { nombre: string; className?: string }) {
  return (
    <div
      className={cn(
        'flex size-full items-end bg-[radial-gradient(120%_90%_at_20%_10%,var(--primary),transparent_60%),radial-gradient(90%_80%_at_90%_90%,var(--acento),transparent_60%)] bg-muted p-[8%]',
        className,
      )}
    >
      <span className="font-heading text-[clamp(1.25rem,4cqw+0.5rem,2.75rem)] leading-[0.95] font-extrabold tracking-[-0.03em] text-white uppercase drop-shadow">
        {nombre}
      </span>
    </div>
  )
}

/** Tarjeta de la cartelera: flyer 4:5 + fecha + nombre + lugar. */
export function EventoCard({ evento, className }: { evento: EventoCardData; className?: string }) {
  const nombre = evento.nombre ?? ''
  return (
    <Link to={`/e/${evento.slug}`} className={cn('group block outline-none', className)}>
      <div className="relative aspect-4/5 overflow-hidden rounded-[1.5rem] bg-muted ring-offset-2 ring-offset-background [container-type:inline-size] group-focus-visible:ring-2 group-focus-visible:ring-ring sm:rounded-[1.75rem]">
        {evento.imagen_url ? (
          <img
            src={evento.imagen_url}
            alt={`Flyer de ${nombre}`}
            loading="lazy"
            className="size-full object-cover transition-transform duration-700 ease-[var(--ease-out-strong)] group-hover:scale-[1.04]"
          />
        ) : (
          <FlyerPlaceholder nombre={nombre} className="transition-transform duration-700 ease-[var(--ease-out-strong)] group-hover:scale-[1.04]" />
        )}
      </div>
      <div className="px-0.5 pt-3.5">
        {evento.fecha && (
          <p className="text-[11px] font-semibold tracking-[0.14em] text-muted-foreground sm:text-xs">{kickerFecha(evento.fecha)}</p>
        )}
        <h3 className="mt-1 line-clamp-2 font-heading text-[17px] leading-tight font-bold tracking-[-0.01em] sm:text-lg">{nombre}</h3>
        {evento.lugar && <p className="mt-1 line-clamp-1 text-sm text-muted-foreground">{evento.lugar}</p>}
      </div>
    </Link>
  )
}
