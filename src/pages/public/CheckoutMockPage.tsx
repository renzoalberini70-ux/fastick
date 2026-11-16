import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Navigate, useNavigate, useParams } from 'react-router'
import { FlaskConical, Timer } from 'lucide-react'
import { ButtonLink } from '@/components/ButtonLink'
import { PantallaCarga } from '@/components/PantallaCarga'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatMinutos, useCuentaRegresiva } from '@/hooks/useCuentaRegresiva'
import { formatARS } from '@/lib/format'
import { obtenerEntradas, pagarMock } from '@/services/public'
import { NotFoundPage } from '../NotFoundPage'

/**
 * Checkout SIMULADO para desarrollo (Edge Function mock-pagar).
 * En producción el comprador va a la pasarela de pago y vuelve a /entradas/:token.
 */
export function CheckoutMockPage() {
  const { token = '' } = useParams()
  const navigate = useNavigate()
  const [pagando, setPagando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { data, isPending } = useQuery({ queryKey: ['entradas', token], queryFn: () => obtenerEntradas(token) })
  const segundos = useCuentaRegresiva(data?.reservada_hasta)

  if (isPending) return <PantallaCarga />
  if (!data) return <NotFoundPage />
  if (data.estado_pago !== 'PENDIENTE') return <Navigate to={`/entradas/${token}`} replace />

  const vencida = segundos <= 0

  async function onPagar() {
    setPagando(true)
    setError(null)
    const res = await pagarMock(token)
    if (res.ok || res.motivo === 'REEMBOLSO_PENDIENTE') navigate(`/entradas/${token}`, { replace: true })
    else {
      setPagando(false)
      setError('No se pudo procesar el pago. Intentá de nuevo.')
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-xl">Confirmá tu compra</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <Alert>
            <FlaskConical />
            <AlertTitle>Modo de prueba</AlertTitle>
            <AlertDescription>Este pago es simulado: no se cobra nada.</AlertDescription>
          </Alert>

          <div className="space-y-1">
            <p className="font-semibold">{data.evento.nombre}</p>
            <p className="text-sm text-muted-foreground">
              {data.cantidad_entradas} × {data.tanda.nombre} ({formatARS(data.tanda.precio)})
            </p>
            <p className="text-sm text-muted-foreground">Entradas para {data.email}</p>
            <p className="pt-2 text-2xl font-bold">{formatARS(data.monto_total)}</p>
          </div>

          {vencida ? (
            <Alert variant="destructive">
              <AlertDescription>La reserva venció y las entradas se liberaron. Volvé a iniciar la compra.</AlertDescription>
            </Alert>
          ) : (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Timer className="size-4" /> Tus entradas están reservadas por {formatMinutos(segundos)}
            </p>
          )}

          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {vencida ? (
            <ButtonLink className="w-full" size="lg" to={`/e/${data.evento.slug}`}>
              Volver al evento
            </ButtonLink>
          ) : (
            <Button className="h-12 w-full text-base" size="lg" onClick={() => void onPagar()} disabled={pagando}>
              {pagando ? 'Procesando…' : `Pagar ${formatARS(data.monto_total)}`}
            </Button>
          )}
        </CardContent>
      </Card>
    </main>
  )
}
