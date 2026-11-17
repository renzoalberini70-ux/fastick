import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { Calendar, ImageOff, MapPin, Plus, Ticket } from 'lucide-react'
import { useAuth } from '@/app/auth-context'
import { EstadoBadge } from '@/components/EstadoBadge'
import { PantallaCarga } from '@/components/PantallaCarga'
import { ButtonLink } from '@/components/ButtonLink'
import { Card, CardContent } from '@/components/ui/card'
import { mensajeError } from '@/lib/errors'
import { formatARS, formatFechaCorta, formatNumero } from '@/lib/format'
import { listarMisEventos, type EventoConTandas } from '@/services/events'

export function EventsListPage() {
  const { profile } = useAuth()
  const { data: eventos, isPending, error } = useQuery({
    queryKey: ['eventos', profile?.id],
    queryFn: () => listarMisEventos(profile!.id),
    enabled: Boolean(profile),
  })

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Mis eventos</h1>
        <ButtonLink to="/panel/eventos/nuevo">
          <Plus /> Nuevo evento
        </ButtonLink>
      </div>

      {isPending && <PantallaCarga />}
      {error && <p className="text-destructive">{mensajeError(error)}</p>}

      {eventos && eventos.length === 0 && (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            Todavía no creaste ningún evento.
          </CardContent>
        </Card>
      )}

      {eventos && eventos.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {eventos.map((ev) => (
            <li key={ev.id}>
              <TarjetaEvento evento={ev} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Card del evento: toda la tarjeta es un link al detalle. */
function TarjetaEvento({ evento }: { evento: EventoConTandas }) {
  const vigente = evento.price_tiers.find((t) => t.estado === 'VIGENTE')
  const vendidas = evento.price_tiers.reduce((acc, t) => acc + t.cantidad_vendida, 0)

  return (
    <Link
      to={`/panel/eventos/${evento.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border bg-card transition-colors outline-none hover:border-primary/60 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-muted">
        {evento.imagen_url ? (
          <img
            src={evento.imagen_url}
            alt=""
            loading="lazy"
            className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="grid size-full place-items-center text-muted-foreground">
            <span className="flex flex-col items-center gap-2 text-sm">
              <ImageOff className="size-6" aria-hidden="true" /> Sin flyer
            </span>
          </div>
        )}
        <span className="absolute top-3 left-3">
          <EstadoBadge estado={evento.estado} />
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <h2 className="line-clamp-2 text-lg leading-tight font-bold">{evento.nombre}</h2>

        <div className="space-y-1 text-sm text-muted-foreground">
          <p className="flex items-center gap-1.5">
            <Calendar className="size-4 shrink-0 text-uv" aria-hidden="true" /> {formatFechaCorta(evento.fecha)}
          </p>
          {evento.lugar && (
            <p className="flex items-center gap-1.5">
              <MapPin className="size-4 shrink-0 text-uv" aria-hidden="true" /> <span className="truncate">{evento.lugar}</span>
            </p>
          )}
        </div>

        <div className="mt-auto flex items-center justify-between gap-3 border-t pt-3 text-sm">
          <span className="truncate">
            {vigente ? (
              <>
                {vigente.nombre} · <span className="font-semibold">{formatARS(vigente.precio)}</span>
              </>
            ) : (
              <span className="text-muted-foreground">Sin tanda vigente</span>
            )}
          </span>
          <span className="flex shrink-0 items-center gap-1.5 text-muted-foreground">
            <Ticket className="size-4" aria-hidden="true" />
            {formatNumero(vendidas)} vendidas
          </span>
        </div>
      </div>
    </Link>
  )
}
