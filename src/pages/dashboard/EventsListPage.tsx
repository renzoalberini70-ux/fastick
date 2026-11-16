import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { Plus } from 'lucide-react'
import { useAuth } from '@/app/auth-context'
import { EstadoBadge } from '@/components/EstadoBadge'
import { PantallaCarga } from '@/components/PantallaCarga'
import { ButtonLink } from '@/components/ButtonLink'
import { Card, CardContent } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { mensajeError } from '@/lib/errors'
import { formatARS, formatFechaCorta, formatNumero } from '@/lib/format'
import { listarMisEventos } from '@/services/events'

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
        <Card className="py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Evento</TableHead>
                <TableHead>Fecha</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Tanda vigente</TableHead>
                <TableHead className="text-right">Vendidas</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {eventos.map((ev) => {
                const vigente = ev.price_tiers.find((t) => t.estado === 'VIGENTE')
                const vendidas = ev.price_tiers.reduce((acc, t) => acc + t.cantidad_vendida, 0)
                return (
                  <TableRow key={ev.id}>
                    <TableCell className="font-medium">
                      <Link to={`/panel/eventos/${ev.id}`} className="hover:underline">
                        {ev.nombre}
                      </Link>
                    </TableCell>
                    <TableCell>{formatFechaCorta(ev.fecha)}</TableCell>
                    <TableCell>
                      <EstadoBadge estado={ev.estado} />
                    </TableCell>
                    <TableCell>
                      {vigente ? `${vigente.nombre} · ${formatARS(vigente.precio)}` : <span className="text-muted-foreground">—</span>}
                    </TableCell>
                    <TableCell className="text-right">{formatNumero(vendidas)}</TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  )
}
