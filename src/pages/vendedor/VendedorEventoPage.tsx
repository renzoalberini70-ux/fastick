import { useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useParams } from 'react-router'
import { Copy, ScanLine } from 'lucide-react'
import { toast } from 'sonner'
import { ButtonLink } from '@/components/ButtonLink'
import { PantallaCarga } from '@/components/PantallaCarga'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { mensajeError } from '@/lib/errors'
import { formatARS, formatFecha, formatFechaCorta, formatNumero } from '@/lib/format'
import { obtenerEvento } from '@/services/events'
import { listarOrdenesEvento } from '@/services/orders'
import { obtenerEventoPublico } from '@/services/public'
import { crearVentaManual } from '@/services/vendedor'
import { mensajeRechazo } from '@/types/compra'

const EMAIL_REGEX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

export function VendedorEventoPage() {
  const { id = '' } = useParams()
  const queryClient = useQueryClient()
  const { data: evento, isPending, error } = useQuery({ queryKey: ['evento', id], queryFn: () => obtenerEvento(id) })
  const { data: publico } = useQuery({
    queryKey: ['evento-publico', evento?.slug],
    queryFn: () => obtenerEventoPublico(evento!.slug),
    enabled: evento?.estado === 'PUBLICADO',
  })
  // RLS: el vendedor solo recibe SUS ventas.
  const { data: ventas = [] } = useQuery({ queryKey: ['ordenes', id], queryFn: () => listarOrdenesEvento(id) })

  const [email, setEmail] = useState('')
  const [email2, setEmail2] = useState('')
  const [cantidad, setCantidad] = useState('1')
  const [enviando, setEnviando] = useState(false)
  const [errorVenta, setErrorVenta] = useState<string | null>(null)

  if (isPending) return <PantallaCarga />
  if (error || !evento) return <p className="text-destructive">{mensajeError(error)}</p>

  const tanda = publico?.tanda
  const disponible = publico?.disponible ?? 0
  const cant = Number(cantidad)
  const totalEntradas = ventas.reduce((a, v) => a + v.cantidad_entradas, 0)
  const totalMonto = ventas.reduce((a, v) => a + v.monto_total, 0)

  async function onVender(e: FormEvent) {
    e.preventDefault()
    setErrorVenta(null)
    if (!EMAIL_REGEX.test(email.trim())) return setErrorVenta('El email no parece válido.')
    if (email.trim().toLowerCase() !== email2.trim().toLowerCase()) return setErrorVenta('Los emails no coinciden.')
    if (!Number.isInteger(cant) || cant < 1) return setErrorVenta('Cantidad inválida.')
    if (!confirm(`¿Confirmás que cobraste ${formatARS((tanda?.precio ?? 0) * cant)} por ${cant} entrada(s) para ${email.trim()}?`)) return

    setEnviando(true)
    const res = await crearVentaManual(id, cant, email.trim())
    setEnviando(false)
    if (!res.ok) {
      setErrorVenta(mensajeRechazo(res.motivo, res))
      return
    }
    toast.success(res.email_enviado ? `Venta registrada. Le enviamos las entradas a ${email.trim()}` : 'Venta registrada.')
    setEmail('')
    setEmail2('')
    setCantidad('1')
    await queryClient.invalidateQueries({ queryKey: ['ordenes', id] })
    await queryClient.invalidateQueries({ queryKey: ['evento-publico', evento!.slug] })
  }

  return (
    <div className="space-y-6">
      <div>
        <ButtonLink variant="link" className="px-0" to="/vendedor">
          ← Mis eventos
        </ButtonLink>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">{evento.nombre}</h1>
            <p className="text-sm text-muted-foreground first-letter:uppercase">{formatFecha(evento.fecha)}</p>
          </div>
          {evento.estado !== 'BORRADOR' && (
            <ButtonLink variant="outline" to={`/escanear/${evento.id}`}>
              <ScanLine /> Escanear entradas
            </ButtonLink>
          )}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Cargar venta</CardTitle>
          <CardDescription>
            {tanda
              ? `${tanda.nombre} · ${formatARS(tanda.precio)} por entrada · ${formatNumero(disponible)} disponibles`
              : evento.estado === 'PUBLICADO'
                ? 'No hay entradas disponibles en este momento.'
                : 'El evento todavía no está publicado.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onVender} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-[1fr_1fr_120px]">
              <div className="space-y-2">
                <Label htmlFor="v-email">Email del comprador</Label>
                <Input id="v-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="v-email2">Repetí el email</Label>
                <Input id="v-email2" type="email" required value={email2} onChange={(e) => setEmail2(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="v-cant">Entradas</Label>
                <Input
                  id="v-cant"
                  type="number"
                  min={1}
                  max={Math.max(1, disponible)}
                  required
                  value={cantidad}
                  onChange={(e) => setCantidad(e.target.value)}
                />
              </div>
            </div>
            {errorVenta && (
              <Alert variant="destructive">
                <AlertDescription>{errorVenta}</AlertDescription>
              </Alert>
            )}
            <Button type="submit" disabled={enviando || !tanda || disponible <= 0}>
              {enviando ? 'Registrando…' : tanda ? `Registrar venta · ${formatARS(tanda.precio * (cant || 0))}` : 'Registrar venta'}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Mis ventas</CardTitle>
          <CardDescription>
            {formatNumero(totalEntradas)} entradas · {formatARS(totalMonto)} cobrados por vos
          </CardDescription>
        </CardHeader>
        <CardContent>
          {ventas.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">Todavía no cargaste ventas.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Fecha</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead className="text-right">Entradas</TableHead>
                  <TableHead className="text-right">Monto</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {ventas.map((v) => (
                  <TableRow key={v.id}>
                    <TableCell>{formatFechaCorta(v.created_at)}</TableCell>
                    <TableCell>{v.email}</TableCell>
                    <TableCell className="text-right">{v.cantidad_entradas}</TableCell>
                    <TableCell className="text-right">{formatARS(v.monto_total)}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="xs"
                        variant="ghost"
                        onClick={() => {
                          void navigator.clipboard.writeText(`${window.location.origin}/entradas/${v.access_token}`)
                          toast.success('Link de las entradas copiado')
                        }}
                      >
                        <Copy /> Link
                      </Button>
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
