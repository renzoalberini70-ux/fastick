import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { CheckCircle2, Coins, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/app/auth-context'
import { EstadoBadge } from '@/components/EstadoBadge'
import { PantallaCarga } from '@/components/PantallaCarga'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatARS, formatFechaCorta, formatNumero } from '@/lib/format'
import { comprarCreditos, listarMisCompras, listarPaquetesActivos, obtenerCompra } from '@/services/creditos'

export function CreditsPage() {
  const { profile, refreshProfile } = useAuth()
  const queryClient = useQueryClient()
  const [params, setParams] = useSearchParams()
  const compraId = params.get('compra')
  const [comprando, setComprando] = useState<string | null>(null)

  const { data: paquetes, isPending } = useQuery({ queryKey: ['paquetes'], queryFn: listarPaquetesActivos })
  const { data: compras = [] } = useQuery({ queryKey: ['compras-creditos'], queryFn: listarMisCompras })

  // Vuelta del checkout: esperamos a que el webhook confirme (consulta cada 3 s).
  const { data: compraVuelta } = useQuery({
    queryKey: ['compra-creditos', compraId],
    queryFn: () => obtenerCompra(compraId!),
    enabled: Boolean(compraId),
    refetchInterval: (q) => (q.state.data?.estado_pago === 'PENDIENTE' ? 3000 : false),
  })

  useEffect(() => {
    if (compraVuelta?.estado_pago === 'PAGADO') {
      void refreshProfile()
      void queryClient.invalidateQueries({ queryKey: ['compras-creditos'] })
    }
  }, [compraVuelta?.estado_pago, refreshProfile, queryClient])

  async function onComprar(id: string) {
    setComprando(id)
    const res = await comprarCreditos(id)
    if (!res.ok) {
      setComprando(null)
      toast.error(res.motivo === 'COBRO_NO_CONFIGURADO' ? 'El cobro todavía no está configurado.' : 'No pudimos iniciar la compra. Intentá de nuevo.')
      return
    }
    window.location.href = res.checkout_url
  }

  if (isPending) return <PantallaCarga />

  const saldo = profile?.credit_balance ?? 0
  const mejorPrecio = paquetes?.length ? Math.min(...paquetes.map((p) => p.precio_por_credito)) : null

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Créditos</h1>
          <p className="text-sm text-muted-foreground">1 crédito = 1 entrada vendida (online o por vendedores).</p>
        </div>
        <div className="flex items-center gap-2 rounded-xl border bg-background px-4 py-3">
          <Coins className="size-5" />
          <span className="text-2xl font-bold tabular-nums">{formatNumero(saldo)}</span>
          <span className="text-sm text-muted-foreground">disponibles</span>
        </div>
      </div>

      {compraId && compraVuelta && (
        <Alert variant={compraVuelta.estado_pago === 'RECHAZADO' ? 'destructive' : 'default'}>
          {compraVuelta.estado_pago === 'PAGADO' ? <CheckCircle2 /> : compraVuelta.estado_pago === 'PENDIENTE' ? <Loader2 className="animate-spin" /> : null}
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            {compraVuelta.estado_pago === 'PAGADO' && `¡Listo! Se acreditaron ${formatNumero(compraVuelta.cantidad_creditos)} créditos.`}
            {compraVuelta.estado_pago === 'PENDIENTE' && 'Esperando la confirmación del pago…'}
            {compraVuelta.estado_pago === 'RECHAZADO' && 'El pago fue rechazado. Podés intentar de nuevo.'}
            <Button size="xs" variant="ghost" onClick={() => setParams({})}>
              Cerrar
            </Button>
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 pt-2 sm:grid-cols-2 lg:grid-cols-4">
        {paquetes?.map((p) => {
          const destacado = p.precio_por_credito === mejorPrecio && paquetes.length > 1
          return (
            // overflow-visible: la etiqueta "Mejor precio" se apoya sobre el borde superior sin desplazar el contenido.
            <Card key={p.id} className={`relative overflow-visible ${destacado ? 'ring-2 ring-primary' : ''}`}>
              {destacado && <Badge className="absolute -top-2.5 right-4">Mejor precio</Badge>}
              <CardHeader>
                <CardTitle className="text-xl">{formatNumero(p.cantidad_creditos)} créditos</CardTitle>
                <CardDescription>{formatARS(p.precio_por_credito)} por crédito</CardDescription>
              </CardHeader>
              {/* flex-1: el pie con el botón queda abajo aunque la grilla estire la card. */}
              <CardContent className="flex-1">
                <p className="text-2xl font-bold">{formatARS(p.cantidad_creditos * p.precio_por_credito)}</p>
              </CardContent>
              <CardFooter>
                <Button className="w-full" disabled={comprando !== null} onClick={() => void onComprar(p.id)}>
                  {comprando === p.id ? 'Redirigiendo…' : 'Comprar'}
                </Button>
              </CardFooter>
            </Card>
          )
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Historial de compras</CardTitle>
        </CardHeader>
        <CardContent>
          {compras.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">Todavía no compraste créditos.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fecha</TableHead>
                  <TableHead className="text-right">Créditos</TableHead>
                  <TableHead className="text-right">Monto</TableHead>
                  <TableHead>Estado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {compras.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>{formatFechaCorta(c.created_at)}</TableCell>
                    <TableCell className="text-right">{formatNumero(c.cantidad_creditos)}</TableCell>
                    <TableCell className="text-right">{formatARS(c.monto_pagado)}</TableCell>
                    <TableCell>
                      <EstadoBadge estado={c.estado_pago} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
