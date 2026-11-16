import { useQuery } from '@tanstack/react-query'
import { PantallaCarga } from '@/components/PantallaCarga'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatARS, formatFechaCorta, formatNumero } from '@/lib/format'
import { listarReembolsos, obtenerMetricas } from '@/services/admin'

function Metrica({ titulo, valor, detalle }: { titulo: string; valor: string; detalle?: string }) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardDescription>{titulo}</CardDescription>
        <CardTitle className="text-2xl tabular-nums">{valor}</CardTitle>
      </CardHeader>
      {detalle && <CardContent className="text-xs text-muted-foreground">{detalle}</CardContent>}
    </Card>
  )
}

export function AdminResumenPage() {
  const { data: m, isPending } = useQuery({ queryKey: ['admin-metricas'], queryFn: obtenerMetricas })
  const { data: reembolsos = [] } = useQuery({ queryKey: ['admin-reembolsos'], queryFn: listarReembolsos })

  if (isPending || !m) return <PantallaCarga />

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Resumen de la plataforma</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Metrica titulo="Ingresos por créditos" valor={formatARS(m.ingresos_creditos)} detalle={`${formatARS(m.ingresos_creditos_30_dias)} en los últimos 30 días`} />
        <Metrica titulo="Entradas vendidas" valor={formatNumero(m.entradas_vendidas)} detalle={`${formatNumero(m.entradas_30_dias)} en los últimos 30 días`} />
        <Metrica
          titulo="Productoras activas"
          valor={formatNumero(m.productoras_activas)}
          detalle={m.productoras_suspendidas ? `${formatNumero(m.productoras_suspendidas)} suspendidas` : undefined}
        />
        <Metrica titulo="Eventos publicados" valor={formatNumero(m.eventos_publicados)} />
        <Metrica titulo="Créditos sin usar" valor={formatNumero(m.creditos_en_circulacion)} detalle="Saldo total de todas las productoras" />
        <Metrica titulo="Reembolsos pendientes" valor={formatNumero(m.reembolsos_pendientes)} />
      </div>

      {reembolsos.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Reembolsos pendientes</CardTitle>
            <CardDescription>
              Pagos que llegaron después de vencer la reserva, sin stock o créditos para emitir entradas. Hay que devolver el dinero.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Comprador</TableHead>
                  <TableHead>Evento</TableHead>
                  <TableHead>Productora</TableHead>
                  <TableHead className="text-right">Monto</TableHead>
                  <TableHead>ID de pago</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {reembolsos.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>{formatFechaCorta(r.created_at)}</TableCell>
                    <TableCell>{r.email}</TableCell>
                    <TableCell>{r.evento}</TableCell>
                    <TableCell>{r.productora}</TableCell>
                    <TableCell className="text-right">{formatARS(r.monto_total)}</TableCell>
                    <TableCell className="font-mono text-xs">{r.pago_externo_id}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
