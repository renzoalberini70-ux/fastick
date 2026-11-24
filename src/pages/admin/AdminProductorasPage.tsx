import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { PantallaCarga } from '@/components/PantallaCarga'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { mensajeError } from '@/lib/errors'
import { formatARS, formatFechaCorta, formatNumero } from '@/lib/format'
import { listarProductoras, setProductoraActiva, type ProductoraAdmin } from '@/services/admin'
import { AjusteCreditosDialog } from './AjusteCreditosDialog'

export function AdminProductorasPage() {
  const queryClient = useQueryClient()
  const [filtro, setFiltro] = useState('')
  const [ajustando, setAjustando] = useState<ProductoraAdmin | null>(null)
  const { data: productoras = [], isPending } = useQuery({ queryKey: ['admin-productoras'], queryFn: listarProductoras })

  async function onToggle(p: ProductoraAdmin) {
    const accion = p.activo ? 'suspender' : 'reactivar'
    const aviso = p.activo ? ' Pierde el acceso y sus eventos dejan de vender entradas.' : ''
    if (!confirm(`¿${accion[0].toUpperCase()}${accion.slice(1)} a ${p.nombre ?? p.email}?${aviso}`)) return
    try {
      await setProductoraActiva(p.id, !p.activo)
      toast.success(p.activo ? 'Productora suspendida' : 'Productora reactivada')
      await queryClient.invalidateQueries({ queryKey: ['admin-productoras'] })
      await queryClient.invalidateQueries({ queryKey: ['admin-metricas'] })
    } catch (err) {
      toast.error(mensajeError(err))
    }
  }

  if (isPending) return <PantallaCarga />

  const q = filtro.trim().toLowerCase()
  const visibles = q ? productoras.filter((p) => p.email.includes(q) || (p.nombre ?? '').toLowerCase().includes(q)) : productoras

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Productoras ({formatNumero(productoras.length)})</h1>
        <Input className="max-w-xs" placeholder="Buscar por nombre o email" value={filtro} onChange={(e) => setFiltro(e.target.value)} />
      </div>
      <Card className="py-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Productora</TableHead>
              <TableHead>Alta</TableHead>
              <TableHead className="text-right">Saldo</TableHead>
              <TableHead className="text-right">Créditos comprados</TableHead>
              <TableHead className="text-right">Eventos</TableHead>
              <TableHead className="text-right">Entradas vendidas</TableHead>
              <TableHead className="text-right">Recaudado online</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {visibles.map((p) => (
              <TableRow key={p.id}>
                <TableCell>
                  <div className="font-medium">{p.nombre ?? '—'}</div>
                  <div className="text-xs text-muted-foreground">{p.email}</div>
                </TableCell>
                <TableCell>{formatFechaCorta(p.created_at)}</TableCell>
                <TableCell className="text-right tabular-nums">{formatNumero(p.credit_balance)}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatNumero(p.creditos_comprados)}
                  <div className="text-xs text-muted-foreground">{formatARS(p.pagado_creditos)}</div>
                </TableCell>
                <TableCell className="text-right tabular-nums">{formatNumero(p.eventos)}</TableCell>
                <TableCell className="text-right tabular-nums">{formatNumero(p.entradas_vendidas)}</TableCell>
                <TableCell className="text-right tabular-nums">{formatARS(p.recaudado_online)}</TableCell>
                <TableCell>{p.activo ? <Badge>Activa</Badge> : <Badge variant="destructive">Suspendida</Badge>}</TableCell>
                <TableCell className="space-x-1 whitespace-nowrap">
                  <Button size="xs" variant="outline" onClick={() => setAjustando(p)}>
                    Créditos
                  </Button>
                  <Button size="xs" variant={p.activo ? 'outline' : 'default'} onClick={() => void onToggle(p)}>
                    {p.activo ? 'Suspender' : 'Reactivar'}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      <AjusteCreditosDialog productora={ajustando} onClose={() => setAjustando(null)} />
    </div>
  )
}
