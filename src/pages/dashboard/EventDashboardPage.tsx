import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { AlertTriangle, ArrowLeft, CalendarClock, Coins, Info, RotateCcw } from 'lucide-react'
import { useAuth } from '@/app/auth-context'
import { ButtonLink } from '@/components/ButtonLink'
import { EstadoBadge } from '@/components/EstadoBadge'
import { PantallaCarga } from '@/components/PantallaCarga'
import { BarraSegmentada, Medidor } from '@/components/graficos/BarraSegmentada'
import { GraficoSerie, type PuntoSerie } from '@/components/graficos/GraficoSerie'
import { formatPorcentaje } from '@/components/graficos/utilidades'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { mensajeError } from '@/lib/errors'
import { calcularEstadisticas, diasParaEvento, type Estadisticas } from '@/lib/estadisticas'
import { formatARS, formatFecha, formatFechaCorta, formatNumero } from '@/lib/format'
import { obtenerEvento } from '@/services/events'
import { listarOrdenesEvento } from '@/services/orders'
import { listarInvitaciones } from '@/services/vendedores'

const diaLargo = new Intl.DateTimeFormat('es-AR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })

/** Ruta /panel/eventos/:id/dashboard — análisis de ventas de un evento. */
export function EventDashboardPage() {
  const { id = '' } = useParams()
  const { profile } = useAuth()

  const evento = useQuery({ queryKey: ['evento', id], queryFn: () => obtenerEvento(id) })
  // Las ventas se refrescan solas: el dashboard se puede dejar abierto la noche del evento.
  const ordenes = useQuery({ queryKey: ['ordenes', id], queryFn: () => listarOrdenesEvento(id), refetchInterval: 30_000 })
  const invitaciones = useQuery({ queryKey: ['invitaciones', id], queryFn: () => listarInvitaciones(id) })

  // "Ahora" = el momento de la última actualización de ventas: las cifras y el texto "Actualizado" coinciden.
  // (Las estadísticas solo se calculan cuando ya llegaron las órdenes, así que dataUpdatedAt siempre está.)
  const ahora = useMemo(() => new Date(ordenes.dataUpdatedAt), [ordenes.dataUpdatedAt])
  const stats = useMemo(() => {
    if (!evento.data || !ordenes.data || !invitaciones.data) return null
    return calcularEstadisticas({
      ordenes: ordenes.data,
      tandas: evento.data.price_tiers,
      invitaciones: invitaciones.data,
      ahora,
      fechaEvento: evento.data.fecha,
    })
  }, [evento.data, ordenes.data, invitaciones.data, ahora])

  const error = evento.error ?? ordenes.error ?? invitaciones.error
  if (error) return <p className="text-destructive">{mensajeError(error)}</p>
  if (!evento.data || !stats) return <PantallaCarga />

  const ev = evento.data
  const dias = diasParaEvento(ev.fecha, ahora)
  const saldo = profile?.credit_balance ?? 0
  const hayVentas = stats.compras > 0

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="space-y-3">
        <Link
          to={`/panel/eventos/${ev.id}`}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> Volver al evento
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-3xl font-bold">{ev.nombre}</h1>
              <EstadoBadge estado={ev.estado} />
            </div>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              <span className="first-letter:uppercase">{formatFecha(ev.fecha)}</span>
              <span className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-foreground">
                <CalendarClock className="size-3.5 text-uv" aria-hidden="true" />
                {dias > 1 ? `Faltan ${dias} días` : dias === 1 ? 'Es mañana' : dias === 0 ? 'Es hoy' : `Terminó hace ${-dias} días`}
              </span>
            </p>
          </div>
          <p className="text-xs text-muted-foreground" aria-live="polite">
            Actualizado {formatFechaCorta(ahora.toISOString()).split(', ')[1]} · se actualiza solo
          </p>
        </div>
      </div>

      <Avisos stats={stats} saldo={saldo} publicado={ev.estado === 'PUBLICADO'} sinTandas={ev.price_tiers.length === 0} />

      {/* Cifra principal + ocupación */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardContent className="flex h-full flex-col justify-between gap-6">
            <div>
              <p className="text-sm text-muted-foreground">Recaudado</p>
              <p className="mt-1 font-sans text-4xl font-semibold tracking-tight sm:text-5xl lg:text-6xl">{formatARS(stats.recaudado)}</p>
              <p className="mt-2 text-sm text-muted-foreground">
                {stats.ultimas24h.monto > 0 ? (
                  <>
                    <span className="font-medium text-foreground">+{formatARS(stats.ultimas24h.monto)}</span> en las últimas 24 h
                    ({formatNumero(stats.ultimas24h.entradas)} {stats.ultimas24h.entradas === 1 ? 'entrada' : 'entradas'})
                  </>
                ) : (
                  'Sin ventas en las últimas 24 h'
                )}
              </p>
            </div>
            <dl className="grid grid-cols-2 gap-4 border-t pt-4 text-sm">
              <div>
                <dt className="flex items-center gap-2 text-muted-foreground">
                  <span className="size-2.5 rounded-sm bg-serie-online" aria-hidden="true" /> Online (lo cobrás vos)
                </dt>
                <dd className="mt-1 text-lg font-semibold">{formatARS(stats.online.monto)}</dd>
              </div>
              <div>
                <dt className="flex items-center gap-2 text-muted-foreground">
                  <span className="size-2.5 rounded-sm bg-serie-vendedores" aria-hidden="true" /> Vendedores (cobran ellos)
                </dt>
                <dd className="mt-1 text-lg font-semibold">{formatARS(stats.vendedores.monto)}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex h-full flex-col justify-between gap-5">
            <div>
              <p className="text-sm text-muted-foreground">Entradas vendidas</p>
              <p className="mt-1 text-4xl font-semibold tracking-tight">
                {formatNumero(stats.entradasVendidas)}
                <span className="text-lg font-normal text-muted-foreground"> de {formatNumero(stats.capacidad)}</span>
              </p>
            </div>
            <div className="space-y-2">
              <Medidor valor={stats.entradasVendidas} total={stats.capacidad} etiqueta="Ocupación del evento" />
              <p className="text-sm text-muted-foreground">
                <span className="font-medium text-foreground">{formatPorcentaje(stats.ocupacion)}</span> de ocupación
              </p>
            </div>
            <dl className="grid grid-cols-2 gap-3 border-t pt-4 text-sm">
              <div>
                <dt className="text-muted-foreground">Quedan</dt>
                <dd className="mt-0.5 text-lg font-semibold">{formatNumero(stats.restantes)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Reservadas ahora</dt>
                <dd className="mt-0.5 text-lg font-semibold">{formatNumero(stats.reservadasAhora)}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      </div>

      {/* KPIs */}
      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Tile etiqueta="Compras" valor={formatNumero(stats.compras)} detalle={`${formatNumero(stats.compradoresUnicos)} compradores distintos`} />
        <Tile
          etiqueta="Ticket promedio"
          valor={formatARS(stats.ticketPromedio)}
          detalle={`${stats.entradasPorCompra.toLocaleString('es-AR', { maximumFractionDigits: 1 })} entradas por compra`}
        />
        <Tile etiqueta="Precio promedio por entrada" valor={formatARS(stats.precioPromedioEntrada)} detalle="Según la tanda en que se vendió" />
        <Tile
          etiqueta="Conversión online"
          valor={stats.conversionOnline ? formatPorcentaje(stats.conversionOnline.tasa) : '—'}
          detalle={
            stats.conversionOnline
              ? `${stats.conversionOnline.pagadas} de ${stats.conversionOnline.terminadas} checkouts terminaron en pago`
              : 'Todavía no hubo checkouts online'
          }
        />
      </dl>

      {/* Evolución */}
      <Card>
        <CardHeader>
          <CardTitle>Recaudación acumulada</CardTitle>
          <CardDescription>Cuánto llevás recaudado día a día, sumando online y vendedores.</CardDescription>
        </CardHeader>
        <CardContent>
          {hayVentas ? (
            <GraficoSerie
              tipo="linea"
              nombreSerie="Recaudado acumulado"
              prefijoEje="$ "
              formatearValor={formatARS}
              datos={stats.porDia.map((d) => ({ ...etiquetasDia(d.dia), valor: d.acumulado }))}
              descripcion={`Recaudación acumulada por día: ${formatARS(stats.recaudado)} al último día.`}
            />
          ) : (
            <SinVentas />
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Entradas vendidas por día</CardTitle>
            <CardDescription>Para ver qué días movieron la venta (anuncios, cambios de tanda).</CardDescription>
          </CardHeader>
          <CardContent>
            {hayVentas ? (
              <GraficoSerie
                tipo="columnas"
                nombreSerie="Entradas"
                formatearValor={(v) => `${formatNumero(v)} ${v === 1 ? 'entrada' : 'entradas'}`}
                datos={stats.porDia.map((d) => ({ ...etiquetasDia(d.dia), valor: d.entradas }))}
                descripcion={`Entradas vendidas por día durante ${stats.porDia.length} días.`}
              />
            ) : (
              <SinVentas />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>¿A qué hora te compran?</CardTitle>
            <CardDescription>Entradas vendidas según la hora del día. Útil para programar tus publicaciones.</CardDescription>
          </CardHeader>
          <CardContent>
            {hayVentas ? (
              <GraficoSerie
                tipo="columnas"
                nombreSerie="Entradas"
                formatearValor={(v) => `${formatNumero(v)} ${v === 1 ? 'entrada' : 'entradas'}`}
                mostrarEtiqueta={(i) => i % 3 === 0}
                datos={stats.porHora.map<PuntoSerie>((v, h) => ({ etiqueta: `${h} h`, etiquetaLarga: `De ${h} a ${h + 1} h`, valor: v }))}
                descripcion={`Entradas vendidas por hora del día. Hora pico: ${horaPico(stats)}.`}
              />
            ) : (
              <SinVentas />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Tandas y canales */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Tandas</CardTitle>
            <CardDescription>Cuánto se vendió de cada tanda y cuánto recaudó.</CardDescription>
          </CardHeader>
          <CardContent>
            {stats.porTanda.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Este evento todavía no tiene tandas.</p>
            ) : (
              <ul className="space-y-5">
                {stats.porTanda.map((t) => (
                  <li key={t.id} className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{t.nombre}</span>
                        <EstadoBadge estado={t.estado} />
                      </div>
                      <span className="text-sm tabular-nums">
                        <span className="font-semibold">{formatNumero(t.vendidas)}</span>
                        <span className="text-muted-foreground"> / {formatNumero(t.total)}</span>
                      </span>
                    </div>
                    <Medidor valor={t.vendidas} total={t.total} etiqueta={`Vendidas de la tanda ${t.nombre}`} />
                    <p className="flex justify-between gap-2 text-sm text-muted-foreground">
                      <span>{formatARS(t.precio)} por entrada</span>
                      <span>
                        Recaudó <span className="font-medium text-foreground">{formatARS(t.ingresos)}</span>
                      </span>
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Canales de venta</CardTitle>
            <CardDescription>Entradas vendidas por el link del evento y por tus vendedores.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <BarraSegmentada
              descripcion="Entradas vendidas por canal"
              partes={[
                {
                  nombre: 'Online',
                  valor: stats.online.entradas,
                  detalle: `${formatNumero(stats.online.entradas)} entradas`,
                  claseFondo: 'bg-serie-online',
                  claseTexto: 'text-white',
                },
                {
                  nombre: 'Vendedores',
                  valor: stats.vendedores.entradas,
                  detalle: `${formatNumero(stats.vendedores.entradas)} entradas`,
                  claseFondo: 'bg-serie-vendedores',
                  claseTexto: 'text-background',
                },
              ]}
            />
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Canal</TableHead>
                  <TableHead className="hidden text-right sm:table-cell">Compras</TableHead>
                  <TableHead className="text-right">Entradas</TableHead>
                  <TableHead className="text-right">Recaudado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(
                  [
                    ['Online', stats.online],
                    ['Vendedores', stats.vendedores],
                  ] as const
                ).map(([nombre, c]) => (
                  <TableRow key={nombre}>
                    <TableCell>{nombre}</TableCell>
                    <TableCell className="hidden text-right tabular-nums sm:table-cell">{formatNumero(c.compras)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatNumero(c.entradas)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatARS(c.monto)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Vendedores */}
      <Card>
        <CardHeader>
          <CardTitle>Ranking de vendedores</CardTitle>
          <CardDescription>
            Lo que vendió cada uno. La columna «Cobró» es la plata que tiene que rendirte: la cobraron por fuera de la app.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {stats.porVendedor.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-6 text-center text-sm text-muted-foreground">
              <p>Este evento no tiene vendedores invitados.</p>
              <ButtonLink size="sm" variant="outline" to={`/panel/eventos/${ev.id}`}>
                Invitar vendedores
              </ButtonLink>
            </div>
          ) : (
            <RankingVendedores stats={stats} />
          )}
        </CardContent>
      </Card>
    </div>
  )
}

function etiquetasDia(dia: string): Pick<PuntoSerie, 'etiqueta' | 'etiquetaLarga'> {
  return { etiqueta: `${dia.slice(8)}/${dia.slice(5, 7)}`, etiquetaLarga: diaLargo.format(new Date(`${dia}T12:00:00Z`)) }
}

function horaPico(stats: Estadisticas): string {
  const max = Math.max(...stats.porHora)
  const h = stats.porHora.indexOf(max)
  return `de ${h} a ${h + 1} h`
}

function Tile({ etiqueta, valor, detalle }: { etiqueta: string; valor: string; detalle: string }) {
  return (
    <div className="rounded-xl bg-card p-4 ring-1 ring-foreground/10">
      <dt className="text-sm text-muted-foreground">{etiqueta}</dt>
      <dd className="mt-1 text-2xl font-semibold tracking-tight">{valor}</dd>
      <dd className="mt-1 text-xs text-muted-foreground">{detalle}</dd>
    </div>
  )
}

function SinVentas() {
  return <p className="py-10 text-center text-sm text-muted-foreground">Todavía no hay ventas para mostrar.</p>
}

function Avisos({ stats, saldo, publicado, sinTandas }: { stats: Estadisticas; saldo: number; publicado: boolean; sinTandas: boolean }) {
  const faltanCreditos = publicado && stats.restantes > 0 && saldo < stats.restantes
  if (!stats.reembolsosPendientes.compras && !faltanCreditos && publicado && !sinTandas) return null
  return (
    <div className="space-y-3">
      {stats.reembolsosPendientes.compras > 0 && (
        <Alert variant="destructive">
          <RotateCcw />
          <AlertTitle>
            {stats.reembolsosPendientes.compras === 1 ? '1 compra para reembolsar' : `${stats.reembolsosPendientes.compras} compras para reembolsar`}
          </AlertTitle>
          <AlertDescription>
            Pagaron cuando ya no quedaban entradas o créditos ({formatARS(stats.reembolsosPendientes.monto)} en total). Hay que devolverles el dinero
            desde Mercado Pago.
          </AlertDescription>
        </Alert>
      )}
      {faltanCreditos && (
        <Alert>
          <Coins />
          <AlertTitle>Tus créditos no alcanzan para vender todo</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>
              Te quedan {formatNumero(saldo)} créditos y hay {formatNumero(stats.restantes)} entradas por vender. Cuando se terminen, el evento se
              mostrará agotado.
            </span>
            <ButtonLink size="sm" to="/panel/creditos">
              Comprar créditos
            </ButtonLink>
          </AlertDescription>
        </Alert>
      )}
      {!publicado && (
        <Alert>
          <Info />
          <AlertTitle>El evento no está publicado</AlertTitle>
          <AlertDescription>Nadie puede comprar por el link hasta que lo publiques.</AlertDescription>
        </Alert>
      )}
      {sinTandas && (
        <Alert>
          <AlertTriangle />
          <AlertTitle>Sin tandas de precio</AlertTitle>
          <AlertDescription>Agregá al menos una tanda para poder vender entradas.</AlertDescription>
        </Alert>
      )}
    </div>
  )
}

function RankingVendedores({ stats }: { stats: Estadisticas }) {
  const max = Math.max(1, ...stats.porVendedor.map((v) => v.entradas))
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-10">#</TableHead>
          <TableHead>Vendedor</TableHead>
          <TableHead className="hidden w-[28%] sm:table-cell">
            <span className="sr-only">Proporción de entradas</span>
          </TableHead>
          <TableHead className="text-right">Entradas</TableHead>
          <TableHead className="text-right">Ventas</TableHead>
          <TableHead className="text-right">Cobró</TableHead>
          <TableHead className="text-right">Última venta</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {stats.porVendedor.map((v, i) => (
          <TableRow key={v.clave}>
            <TableCell className="text-muted-foreground tabular-nums">{v.entradas > 0 ? i + 1 : '—'}</TableCell>
            <TableCell>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{v.email}</span>
                {v.estadoInvitacion === 'PENDIENTE' && <Badge variant="outline">Invitación pendiente</Badge>}
                {v.estadoInvitacion === 'REVOCADA' && <Badge variant="secondary">Revocado</Badge>}
              </div>
            </TableCell>
            <TableCell className="hidden sm:table-cell">
              <Medidor
                valor={v.entradas}
                total={max}
                etiqueta={`Entradas de ${v.email} respecto del que más vendió`}
                className="bg-serie-vendedores"
                pista="bg-serie-vendedores/15"
              />
            </TableCell>
            <TableCell className="text-right font-semibold tabular-nums">{formatNumero(v.entradas)}</TableCell>
            <TableCell className="text-right tabular-nums">{formatNumero(v.compras)}</TableCell>
            <TableCell className="text-right tabular-nums">{formatARS(v.monto)}</TableCell>
            <TableCell className="text-right whitespace-nowrap text-muted-foreground">
              {v.ultimaVenta ? formatFechaCorta(v.ultimaVenta) : '—'}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
