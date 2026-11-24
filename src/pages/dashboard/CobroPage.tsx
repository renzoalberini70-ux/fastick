import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useSearchParams } from 'react-router'
import { useAuth } from '@/app/auth-context'
import { CheckCircle2, Wallet } from 'lucide-react'
import { toast } from 'sonner'
import { AvisoPlataAlInstante } from '@/components/AvisoPlataAlInstante'
import { PantallaCarga } from '@/components/PantallaCarga'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { mensajeError } from '@/lib/errors'
import { formatFechaCorta } from '@/lib/format'
import { conectarMercadoPago, desconectarCobro, obtenerEstadoCobro } from '@/services/cobro'

const RESULTADOS: Record<string, { texto: string; error: boolean }> = {
  conectado: { texto: '¡Listo! Tu cuenta de Mercado Pago quedó conectada.', error: false },
  cancelado: { texto: 'Cancelaste la conexión con Mercado Pago.', error: true },
  invalido: { texto: 'El link de conexión venció. Volvé a intentarlo.', error: true },
  error: { texto: 'No pudimos conectar tu cuenta de Mercado Pago. Intentá de nuevo.', error: true },
}

export function CobroPage() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const { signOut } = useAuth()
  const [params, setParams] = useSearchParams()
  const [conectando, setConectando] = useState(false)
  const { data: cobro, isPending } = useQuery({ queryKey: ['cobro'], queryFn: obtenerEstadoCobro })
  const resultado = RESULTADOS[params.get('resultado') ?? '']

  async function onConectar() {
    setConectando(true)
    const res = await conectarMercadoPago()
    if (res.ok && res.url) {
      window.location.href = res.url
      return
    }
    setConectando(false)
    if (res.motivo === 'NO_AUTENTICADO') {
      // La sesión ya no vale en el servidor (por ejemplo, se cerró en otro dispositivo): volver a entrar.
      toast.error('Tu sesión venció. Volvé a iniciar sesión para conectar Mercado Pago.')
      await signOut().catch(() => undefined)
      navigate('/login', { replace: true, state: { from: '/panel/cobro' } })
      return
    }
    toast.error(
      res.motivo === 'OAUTH_NO_CONFIGURADO'
        ? 'La conexión con Mercado Pago todavía no está habilitada en FastTick.'
        : res.motivo === 'SIN_PERMISO'
          ? 'Solo una cuenta de productora activa puede conectar Mercado Pago.'
          : 'No pudimos iniciar la conexión. Intentá de nuevo.',
    )
  }

  async function onDesconectar() {
    if (!confirm('¿Desconectar tu cuenta de Mercado Pago? Tus eventos dejan de poder cobrar entradas online.')) return
    try {
      await desconectarCobro()
      toast.success('Cuenta desconectada')
      await queryClient.invalidateQueries({ queryKey: ['cobro'] })
    } catch (err) {
      toast.error(mensajeError(err))
    }
  }

  if (isPending) return <PantallaCarga />

  const conectado = cobro?.proveedor === 'MERCADOPAGO' && cobro.activo

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Cobros</h1>
        <p className="text-sm text-muted-foreground">
          Conectá tu cuenta de Mercado Pago: el dinero de cada entrada vendida online va directo a tu cuenta.
        </p>
      </div>

      {resultado && (
        <Alert variant={resultado.error ? 'destructive' : 'default'}>
          <AlertDescription className="flex items-center justify-between gap-2">
            {resultado.texto}
            <Button size="xs" variant="ghost" onClick={() => setParams({})}>
              Cerrar
            </Button>
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Wallet className="size-5" /> Mercado Pago
            {conectado ? <Badge>Conectada</Badge> : <Badge variant="outline">Sin conectar</Badge>}
          </CardTitle>
          <CardDescription>
            {conectado
              ? `Cuenta de Mercado Pago #${cobro.mp_user_id} · conectada el ${formatFechaCorta(cobro.updated_at)}`
              : 'Sin una cuenta conectada, tus eventos no pueden vender entradas online (las ventas de tus vendedores siguen funcionando).'}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {conectado ? (
            <>
              <Button variant="outline" onClick={() => void onConectar()} disabled={conectando}>
                Reconectar
              </Button>
              <Button variant="destructive" onClick={() => void onDesconectar()}>
                Desconectar
              </Button>
            </>
          ) : (
            <Button onClick={() => void onConectar()} disabled={conectando}>
              {conectando ? 'Redirigiendo…' : 'Conectar Mercado Pago'}
            </Button>
          )}
        </CardContent>
      </Card>

      {conectado && <AvisoPlataAlInstante cuentaMp={cobro.mp_user_id ?? 'cuenta'} />}

      <ul className="space-y-2 text-sm text-muted-foreground">
        <li className="flex gap-2">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" /> FastTick nunca ve tu contraseña: la autorización se hace en Mercado Pago.
        </li>
        <li className="flex gap-2">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" /> Las credenciales se guardan cifradas y podés desconectarlas cuando quieras.
        </li>
      </ul>
    </div>
  )
}
