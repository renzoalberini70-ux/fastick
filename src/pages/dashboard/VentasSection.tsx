import { useQuery } from '@tanstack/react-query'
import { EstadoBadge } from '@/components/EstadoBadge'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatARS, formatFechaCorta, formatNumero } from '@/lib/format'
import { listarOrdenesEvento } from '@/services/orders'
import { listarInvitaciones } from '@/services/vendedores'

export function VentasSection({ eventId }: { eventId: string }) {
  const { data: ordenes = [] } = useQuery({
    queryKey: ['ordenes', eventId],
    queryFn: () => listarOrdenesEvento(eventId),
  })
  const { data: invitaciones = [] } = useQuery({
    queryKey: ['invitaciones', eventId],
    queryFn: () => listarInvitaciones(eventId),
  })

  const emailVendedor = new Map(invitaciones.filter((i) => i.user_id).map((i) => [i.user_id!, i.email]))
  const pagadas = ordenes.filter((o) => o.estado_pago === 'PAGADO')
  const entradas = pagadas.reduce((acc, o) => acc + o.cantidad_entradas, 0)
  const online = pagadas.filter((o) => o.canal === 'ONLINE').reduce((acc, o) => acc + o.monto_total, 0)
  const manual = pagadas.filter((o) => o.canal === 'MANUAL').reduce((acc, o) => acc + o.monto_total, 0)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Ventas</CardTitle>
        <CardDescription>
          {formatNumero(entradas)} entradas vendidas · {formatARS(online)} online · {formatARS(manual)} por vendedores
        </CardDescription>
      </CardHeader>
      <CardContent>
        {ordenes.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Todavía no hay ventas.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Tanda</TableHead>
                <TableHead className="text-right">Entradas</TableHead>
                <TableHead className="text-right">Monto</TableHead>
                <TableHead>Canal</TableHead>
                <TableHead>Estado</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ordenes.map((o) => (
                <TableRow key={o.id}>
                  <TableCell>{formatFechaCorta(o.created_at)}</TableCell>
                  <TableCell>{o.email}</TableCell>
                  <TableCell>{o.price_tiers?.nombre ?? '—'}</TableCell>
                  <TableCell className="text-right">{o.cantidad_entradas}</TableCell>
                  <TableCell className="text-right">{formatARS(o.monto_total)}</TableCell>
                  <TableCell>
                    {o.canal === 'ONLINE' ? (
                      <Badge variant="outline">Online</Badge>
                    ) : (
                      <Badge variant="secondary" title={o.vendedor_id ? emailVendedor.get(o.vendedor_id) : undefined}>
                        Vendedor{o.vendedor_id && emailVendedor.get(o.vendedor_id) ? `: ${emailVendedor.get(o.vendedor_id)}` : ''}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <EstadoBadge estado={o.estado_pago} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}
