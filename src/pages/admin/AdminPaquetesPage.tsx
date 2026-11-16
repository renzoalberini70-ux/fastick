import { useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { PantallaCarga } from '@/components/PantallaCarga'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { mensajeError } from '@/lib/errors'
import { formatARS, formatNumero } from '@/lib/format'
import { guardarPaquete, listarPaquetes } from '@/services/admin'
import type { PaqueteCreditos } from '@/types'

export function AdminPaquetesPage() {
  const queryClient = useQueryClient()
  const [editando, setEditando] = useState<PaqueteCreditos | 'nuevo' | null>(null)
  const { data: paquetes = [], isPending } = useQuery({ queryKey: ['admin-paquetes'], queryFn: listarPaquetes })

  if (isPending) return <PantallaCarga />

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Paquetes de crédito</h1>
          <p className="text-sm text-muted-foreground">
            Los cambios aplican a compras nuevas. Las compras ya iniciadas mantienen su precio.
          </p>
        </div>
        <Button onClick={() => setEditando('nuevo')}>
          <Plus /> Nuevo paquete
        </Button>
      </div>

      <Card className="py-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nombre</TableHead>
              <TableHead className="text-right">Créditos</TableHead>
              <TableHead className="text-right">Precio por crédito</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {paquetes.map((p) => (
              <TableRow key={p.id}>
                <TableCell className="font-medium">{p.nombre}</TableCell>
                <TableCell className="text-right tabular-nums">{formatNumero(p.cantidad_creditos)}</TableCell>
                <TableCell className="text-right tabular-nums">{formatARS(p.precio_por_credito)}</TableCell>
                <TableCell className="text-right tabular-nums">{formatARS(p.cantidad_creditos * p.precio_por_credito)}</TableCell>
                <TableCell>{p.activo ? <Badge>Activo</Badge> : <Badge variant="secondary">Oculto</Badge>}</TableCell>
                <TableCell className="text-right">
                  <Button size="icon-xs" variant="ghost" aria-label={`Editar ${p.nombre}`} onClick={() => setEditando(p)}>
                    <Pencil />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <Dialog open={editando !== null} onOpenChange={(open) => !open && setEditando(null)}>
        <DialogContent>
          {editando !== null && (
            <PaqueteForm
              key={editando === 'nuevo' ? 'nuevo' : editando.id}
              paquete={editando === 'nuevo' ? undefined : editando}
              onListo={async () => {
                setEditando(null)
                await queryClient.invalidateQueries({ queryKey: ['admin-paquetes'] })
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function PaqueteForm({ paquete, onListo }: { paquete?: PaqueteCreditos; onListo: () => Promise<void> }) {
  const [nombre, setNombre] = useState(paquete?.nombre ?? '')
  const [cantidad, setCantidad] = useState(paquete ? String(paquete.cantidad_creditos) : '')
  const [precio, setPrecio] = useState(paquete ? String(paquete.precio_por_credito) : '')
  const [activo, setActivo] = useState(paquete?.activo ?? true)
  const [error, setError] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)

  const cant = Number(cantidad)
  const prec = Number(precio)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!Number.isInteger(cant) || cant <= 0) return setError('La cantidad de créditos tiene que ser un entero mayor a 0.')
    if (!Number.isFinite(prec) || prec <= 0) return setError('El precio por crédito tiene que ser mayor a 0.')
    setGuardando(true)
    try {
      await guardarPaquete(paquete?.id ?? null, {
        nombre: nombre.trim() || `Paquete ${cant}`,
        cantidad_creditos: cant,
        precio_por_credito: Math.round(prec * 100) / 100,
        activo,
      })
      toast.success('Paquete guardado')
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
        <DialogTitle>{paquete ? 'Editar paquete' : 'Nuevo paquete'}</DialogTitle>
      </DialogHeader>
      <div className="space-y-2">
        <Label htmlFor="pk-nombre">Nombre</Label>
        <Input id="pk-nombre" maxLength={60} value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Paquete 1000" />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="pk-cant">Créditos</Label>
          <Input id="pk-cant" type="number" min={1} step={1} required value={cantidad} onChange={(e) => setCantidad(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="pk-precio">Precio por crédito (ARS)</Label>
          <Input id="pk-precio" type="number" min={0.01} step={0.01} required value={precio} onChange={(e) => setPrecio(e.target.value)} />
        </div>
      </div>
      {cant > 0 && prec > 0 && <p className="text-sm text-muted-foreground">Total del paquete: {formatARS(cant * prec)}</p>}
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={activo} onChange={(e) => setActivo(e.target.checked)} className="size-4" />
        Visible para las productoras
      </label>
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
