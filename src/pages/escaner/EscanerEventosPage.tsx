import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { ChevronRight, ScanLine } from 'lucide-react'
import { Medidor } from '@/components/graficos/BarraSegmentada'
import { PantallaCarga } from '@/components/PantallaCarga'
import { SumarProductora } from '@/components/SumarProductora'
import { Card, CardContent } from '@/components/ui/card'
import { mensajeError } from '@/lib/errors'
import { formatFecha, formatNumero } from '@/lib/format'
import { eventosParaEscanear } from '@/services/escaneo'

/** Ruta /escaner — eventos que el personal de escaneo tiene asignados. */
export function EscanerEventosPage() {
  const { data: eventos, isPending, error } = useQuery({ queryKey: ['eventos-para-escanear'], queryFn: eventosParaEscanear })

  if (isPending) return <PantallaCarga />
  if (error) return <p className="text-destructive">{mensajeError(error)}</p>

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Eventos para escanear</h1>
        <p className="text-sm text-muted-foreground">Elegí el evento y apuntá la cámara al QR de cada entrada.</p>
      </div>

      {eventos.length === 0 && (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            Todavía no tenés eventos asignados. Pedile a la productora que te invite.
          </CardContent>
        </Card>
      )}

      <ul className="space-y-3">
        {eventos.map((ev) => (
          <li key={ev.id}>
            <Link
              to={`/escanear/${ev.id}`}
              className={`block rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50 ${ev.pasado ? 'opacity-60' : ''}`}
            >
              <Card className="transition-colors hover:bg-muted/50">
                <CardContent className="flex items-center gap-4">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground" aria-hidden="true">
                    <ScanLine className="size-5" />
                  </span>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <p className="truncate font-semibold">{ev.nombre}</p>
                    <p className="text-sm text-muted-foreground first-letter:uppercase">{formatFecha(ev.fecha)}</p>
                    <div className="flex items-center gap-2">
                      <Medidor valor={ev.ingresadas} total={ev.total} etiqueta={`Ingresadas en ${ev.nombre}`} />
                      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                        {formatNumero(ev.ingresadas)} / {formatNumero(ev.total)}
                      </span>
                    </div>
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                </CardContent>
              </Card>
            </Link>
          </li>
        ))}
      </ul>
      <SumarProductora />
    </div>
  )
}
