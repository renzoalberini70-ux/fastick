import { useState, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Pencil, Play, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { EstadoBadge } from '@/components/EstadoBadge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { mensajeError } from '@/lib/errors'
import { formatARS, formatFechaCorta, formatNumero, inputLocalToIso, isoToInputLocal } from '@/lib/format'
import type { EventoConTandas } from '@/services/events'
import { activarTanda, actualizarTanda, borrarTanda, crearTanda } from '@/services/tiers'
import type { Tanda } from '@/types'

export function TiersSection({ evento }: { evento: EventoConTandas }) {
  const queryClient = useQueryClient()
  const [editando, setEditando] = useState<Tanda | 'nueva' | null>(null)
  const tandas = evento.price_tiers
  const hayVigente = tandas.some((t) => t.estado === 'VIGENTE')

  async function refrescar() {
    await queryClient.invalidateQueries({ queryKey: ['evento', evento.id] })
    await queryClient.invalidateQueries({ queryKey: ['eventos'] })
  }

  async function onActivar(tanda: Tanda) {
    const msg = hayVigente
      ? `¿Activar "${tanda.nombre}"? La tanda vigente actual pasa a cerrada y no se puede reabrir.`
      : `¿Activar "${tanda.nombre}"?`
    if (!confirm(msg)) return
    try {
      await activarTanda(tanda.id)
      toast.success(`"${tanda.nombre}" es la tanda vigente`)
      await refrescar()
    } catch (err) {
      toast.error(mensajeError(err))
    }
  }

  async function onBorrar(tanda: Tanda) {
    if (!confirm(`¿Borrar la tanda "${tanda.nombre}"?`)) return
    try {
      await borrarTanda(tanda.id)
      toast.success('Tanda borrada')
      await refrescar()
    } catch (err) {
      toast.error(mensajeError(err))
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Tandas de precio</CardTitle>
        <CardDescription>
          Se vende una tanda a la vez. Cuando se agota o vence su fecha límite, se activa automáticamente la siguiente.
        </CardDescription>
        <CardAction>
          <Button size="sm" onClick={() => setEditando('nueva')}>
            <Plus /> Agregar tanda
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {evento.estado === 'PUBLICADO' && !hayVigente && (
          <Alert className="mb-4">
            <AlertDescription>
              El evento no tiene tanda vigente: se muestra como agotado. Agregá o activá una tanda para seguir vendiendo.
            </AlertDescription>
          </Alert>
        )}
        {evento.estado === 'BORRADOR' && tandas.length > 0 && (
          <p className="mb-4 text-sm text-muted-foreground">La primera tanda se activa automáticamente al publicar el evento.</p>
        )}

        {tandas.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Todavía no cargaste tandas.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>#</TableHead>
                <TableHead>Tanda</TableHead>
                <TableHead>Precio</TableHead>
                <TableHead>Vendidas</TableHead>
                <TableHead>Fecha límite</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {tandas.map((t) => (
                <TableRow key={t.id}>
                  <TableCell className="text-muted-foreground">{t.orden}</TableCell>
                  <TableCell className="font-medium">
                    {t.nombre}
                    {t.activacion === 'MANUAL' && <span className="ml-1 text-xs text-muted-foreground">(manual)</span>}
                  </TableCell>
                  <TableCell>{formatARS(t.precio)}</TableCell>
                  <TableCell>
                    {formatNumero(t.cantidad_vendida)} / {formatNumero(t.cantidad_total)}
                  </TableCell>
                  <TableCell>{t.fecha_limite ? formatFechaCorta(t.fecha_limite) : '—'}</TableCell>
                  <TableCell>
                    <EstadoBadge estado={t.estado} />
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      {t.estado === 'PENDIENTE' && evento.estado === 'PUBLICADO' && (
                        <Button size="xs" variant="outline" onClick={() => void onActivar(t)}>
                          <Play /> Activar
                        </Button>
                      )}
                      {(t.estado === 'PENDIENTE' || t.estado === 'VIGENTE') && (
                        <Button size="icon-xs" variant="ghost" aria-label="Editar" onClick={() => setEditando(t)}>
                          <Pencil />
                        </Button>
                      )}
                      {t.estado === 'PENDIENTE' && t.cantidad_vendida === 0 && (
                        <Button size="icon-xs" variant="ghost" aria-label="Borrar" onClick={() => void onBorrar(t)}>
                          <Trash2 />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>

      <Dialog open={editando !== null} onOpenChange={(open) => !open && setEditando(null)}>
        <DialogContent>
          {editando !== null && (
            <TandaForm
              key={editando === 'nueva' ? 'nueva' : editando.id}
              eventId={evento.id}
              tanda={editando === 'nueva' ? undefined : editando}
              siguienteOrden={Math.max(0, ...tandas.map((t) => t.orden)) + 1}
              onListo={async () => {
                setEditando(null)
                await refrescar()
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </Card>
  )
}

function TandaForm({
  eventId,
  tanda,
  siguienteOrden,
  onListo,
}: {
  eventId: string
  tanda?: Tanda
  siguienteOrden: number
  onListo: () => Promise<void>
}) {
  const [nombre, setNombre] = useState(tanda?.nombre ?? (siguienteOrden === 1 ? 'Preventa' : `Tanda ${siguienteOrden}`))
  const [precio, setPrecio] = useState(tanda ? String(tanda.precio) : '')
  const [cantidad, setCantidad] = useState(tanda ? String(tanda.cantidad_total) : '')
  const [fechaLimite, setFechaLimite] = useState(isoToInputLocal(tanda?.fecha_limite ?? null))
  const [error, setError] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    const precioNum = Number(precio)
    const cantidadNum = Number(cantidad)
    if (!Number.isFinite(precioNum) || precioNum < 0) return setError('Ingresá un precio válido.')
    if (!Number.isInteger(cantidadNum) || cantidadNum <= 0) return setError('La cantidad tiene que ser un número entero mayor a 0.')
    if (tanda && cantidadNum < tanda.cantidad_vendida) {
      return setError(`No puede ser menor a las ${tanda.cantidad_vendida} entradas ya vendidas.`)
    }

    const datos = {
      nombre: nombre.trim(),
      precio: Math.round(precioNum * 100) / 100,
      cantidad_total: cantidadNum,
      fecha_limite: inputLocalToIso(fechaLimite),
    }
    setGuardando(true)
    try {
      if (tanda) await actualizarTanda(tanda.id, datos)
      else await crearTanda({ ...datos, event_id: eventId, orden: siguienteOrden })
      toast.success(tanda ? 'Tanda actualizada' : 'Tanda agregada')
      await onListo()
    } catch (err) {
      setError(mensajeError(err))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <DialogHeader>
        <DialogTitle>{tanda ? 'Editar tanda' : 'Nueva tanda'}</DialogTitle>
      </DialogHeader>
      <div className="space-y-2">
        <Label htmlFor="tanda-nombre">Nombre</Label>
        <Input id="tanda-nombre" required maxLength={60} value={nombre} onChange={(e) => setNombre(e.target.value)} />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="tanda-precio">Precio (ARS)</Label>
          <Input id="tanda-precio" type="number" min="0" step="0.01" required value={precio} onChange={(e) => setPrecio(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="tanda-cantidad">Límite de entradas</Label>
          <Input id="tanda-cantidad" type="number" min="1" step="1" required value={cantidad} onChange={(e) => setCantidad(e.target.value)} />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="tanda-fecha">Fecha límite (opcional)</Label>
        <Input id="tanda-fecha" type="datetime-local" value={fechaLimite} onChange={(e) => setFechaLimite(e.target.value)} />
        <p className="text-xs text-muted-foreground">Al llegar esta fecha la tanda se cierra y se activa la siguiente.</p>
      </div>
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <DialogFooter>
        <Button type="submit" disabled={guardando}>
          {guardando ? 'Guardando…' : 'Guardar'}
        </Button>
      </DialogFooter>
    </form>
  )
}
