import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useParams } from 'react-router'
import { Calendar, Copy, Download, Loader2, Mail, MapPin } from 'lucide-react'
import { toast } from 'sonner'
import { ButtonLink } from '@/components/ButtonLink'
import { PantallaCarga } from '@/components/PantallaCarga'
import { descargarQr, QrImagen } from '@/components/QrImagen'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { codigoCorto, formatARS, formatFecha } from '@/lib/format'
import { obtenerEntradas, reenviarEntradas } from '@/services/public'
import { NotFoundPage } from '../NotFoundPage'

/** /entradas/:token — acceso a las entradas sin cuenta, con el link aleatorio. */
export function EntradasPage() {
  const { token = '' } = useParams()
  const [reenviando, setReenviando] = useState(false)
  const { data, isPending } = useQuery({
    queryKey: ['entradas', token],
    queryFn: () => obtenerEntradas(token),
    // Mientras el pago no se confirma (webhook), consultamos cada 3 segundos.
    refetchInterval: (q) => (q.state.data?.estado_pago === 'PENDIENTE' ? 3000 : false),
  })

  useEffect(() => {
    if (data) document.title = `Entradas · ${data.evento.nombre}`
  }, [data])

  if (isPending) return <PantallaCarga />
  if (!data) return <NotFoundPage />

  const link = window.location.href

  async function onReenviar() {
    setReenviando(true)
    const res = await reenviarEntradas(token)
    setReenviando(false)
    if (res.ok) toast.success(`Te reenviamos las entradas a ${data!.email}`)
    else if (res.motivo === 'ESPERA_UN_MINUTO') toast.error('Esperá un minuto antes de volver a pedirlas.')
    else toast.error('No pudimos reenviar el email. Probá más tarde.')
  }

  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-xl space-y-5 px-4 py-8">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold">{data.evento.nombre}</h1>
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Calendar className="size-4" /> <span className="first-letter:uppercase">{formatFecha(data.evento.fecha)}</span>
          </p>
          {data.evento.lugar && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <MapPin className="size-4" /> {data.evento.lugar}
            </p>
          )}
        </div>

        {data.estado_pago === 'PENDIENTE' && (
          <Card>
            <CardContent className="flex items-center gap-3 py-6">
              <Loader2 className="size-5 animate-spin" />
              <p>Estamos esperando la confirmación del pago. Esta página se actualiza sola.</p>
            </CardContent>
          </Card>
        )}

        {data.estado_pago === 'EXPIRADO' && (
          <EstadoMensaje slug={data.evento.slug} texto="La reserva venció antes de que se confirmara el pago y las entradas se liberaron." />
        )}
        {data.estado_pago === 'RECHAZADO' && <EstadoMensaje slug={data.evento.slug} texto="El pago fue rechazado. Podés intentar de nuevo." />}
        {data.estado_pago === 'REEMBOLSO_PENDIENTE' && (
          <Alert variant="destructive">
            <AlertDescription>
              Tu pago llegó después de que venciera la reserva y ya no quedaban entradas. Te vamos a devolver el dinero; la
              productora ya fue notificada.
            </AlertDescription>
          </Alert>
        )}

        {data.estado_pago === 'PAGADO' && (
          <>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  void navigator.clipboard.writeText(link)
                  toast.success('Link copiado. Guardalo: con él accedés a tus entradas.')
                }}
              >
                <Copy /> Copiar link
              </Button>
              <Button variant="outline" size="sm" disabled={reenviando} onClick={() => void onReenviar()}>
                <Mail /> Reenviar a mi email
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">
              {data.cantidad_entradas} {data.cantidad_entradas === 1 ? 'entrada' : 'entradas'} · {data.tanda.nombre} · {formatARS(data.monto_total)} ·
              enviadas a {data.email}
            </p>

            <div className="space-y-4">
              {data.tickets.map((t, i) => (
                <Card key={t.codigo_qr}>
                  <CardContent className="flex flex-col items-center gap-3 py-2">
                    <div className="flex w-full items-center justify-between">
                      <span className="font-medium">
                        Entrada {i + 1} de {data.tickets.length}
                      </span>
                      {t.estado === 'USADO' ? <Badge variant="secondary">Usada</Badge> : <Badge>Válida</Badge>}
                    </div>
                    <div className={t.estado === 'USADO' ? 'opacity-30' : ''}>
                      <QrImagen valor={t.codigo_qr} alt={`QR de la entrada ${i + 1}`} />
                    </div>
                    <p className="font-mono text-sm tracking-widest text-muted-foreground">
                      <span className="sr-only">Código para cargar a mano: </span>
                      {codigoCorto(t.codigo_qr)}
                    </p>
                    <Button variant="ghost" size="sm" onClick={() => void descargarQr(t.codigo_qr, `entrada-${i + 1}.png`)}>
                      <Download /> Descargar
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
            <p className="text-center text-xs text-muted-foreground">
              Cada QR se puede usar una sola vez. No compartas este link: quien lo tenga puede usar tus entradas.
            </p>
          </>
        )}
      </div>
    </main>
  )
}

function EstadoMensaje({ texto, slug }: { texto: string; slug: string }) {
  return (
    <Card>
      <CardContent className="space-y-4 py-6 text-center">
        <p>{texto}</p>
        <ButtonLink to={`/e/${slug}`}>Volver al evento</ButtonLink>
      </CardContent>
    </Card>
  )
}
