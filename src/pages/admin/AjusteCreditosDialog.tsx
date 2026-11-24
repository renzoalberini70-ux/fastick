import { useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { mensajeError } from '@/lib/errors'
import { formatFechaCorta, formatNumero } from '@/lib/format'
import { cn } from '@/lib/utils'
import { ajustarCreditos, listarAjustesCreditos, mensajeAjuste, type ProductoraAdmin } from '@/services/admin'

type Operacion = 'dar' | 'quitar'

/** Superadmin: dar o quitar créditos a una productora, con motivo e historial. */
export function AjusteCreditosDialog({ productora, onClose }: { productora: ProductoraAdmin | null; onClose: () => void }) {
  return (
    <Dialog open={productora !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">{productora && <Formulario key={productora.id} productora={productora} onClose={onClose} />}</DialogContent>
    </Dialog>
  )
}

function Formulario({ productora, onClose }: { productora: ProductoraAdmin; onClose: () => void }) {
  const queryClient = useQueryClient()
  const [operacion, setOperacion] = useState<Operacion>('dar')
  const [cantidad, setCantidad] = useState('')
  const [motivo, setMotivo] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)
  const { data: historial = [] } = useQuery({
    queryKey: ['admin-ajustes', productora.id],
    queryFn: () => listarAjustesCreditos(productora.id),
  })

  const n = Number.parseInt(cantidad, 10)
  const valida = Number.isInteger(n) && n > 0
  const saldoNuevo = valida ? productora.credit_balance + (operacion === 'dar' ? n : -n) : null

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!valida) return setError('Poné una cantidad mayor a 0.')
    if (motivo.trim().length < 3) return setError('Escribí el motivo (por ejemplo: "Bonificación lanzamiento").')
    setGuardando(true)
    try {
      const res = await ajustarCreditos(productora.id, operacion === 'dar' ? n : -n, motivo.trim())
      if (!res.ok) {
        setError(mensajeAjuste(res.motivo, res.saldo))
        return
      }
      toast.success(
        operacion === 'dar'
          ? `Le diste ${formatNumero(n)} créditos a ${productora.nombre ?? productora.email}`
          : `Le quitaste ${formatNumero(n)} créditos a ${productora.nombre ?? productora.email}`,
      )
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-productoras'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-metricas'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-ajustes', productora.id] }),
      ])
      onClose()
    } catch (err) {
      setError(mensajeError(err))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <DialogHeader>
        <DialogTitle>Créditos de {productora.nombre ?? productora.email}</DialogTitle>
        <DialogDescription>
          Saldo actual: <strong className="text-foreground">{formatNumero(productora.credit_balance)} créditos</strong>
        </DialogDescription>
      </DialogHeader>

      <div className="grid grid-cols-2 gap-2 rounded-xl bg-muted p-1" role="radiogroup" aria-label="Operación">
        {(['dar', 'quitar'] as const).map((op) => (
          <button
            key={op}
            type="button"
            role="radio"
            aria-checked={operacion === op}
            onClick={() => setOperacion(op)}
            className={cn(
              'h-9 rounded-lg text-sm font-semibold transition-colors',
              operacion === op ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {op === 'dar' ? 'Dar créditos' : 'Quitar créditos'}
          </button>
        ))}
      </div>

      <div className="space-y-2">
        <Label htmlFor="cantidad">Cantidad</Label>
        <Input
          id="cantidad"
          type="number"
          inputMode="numeric"
          min={1}
          max={1000000}
          step={1}
          placeholder="Ej: 300"
          value={cantidad}
          onChange={(e) => setCantidad(e.target.value)}
        />
        {saldoNuevo !== null && (
          <p className={cn('text-xs', saldoNuevo < 0 ? 'text-destructive' : 'text-muted-foreground')}>
            Saldo después del ajuste: {formatNumero(saldoNuevo)} créditos
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="motivo">Motivo</Label>
        <Input id="motivo" maxLength={200} placeholder="Ej: Bonificación lanzamiento" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
        <p className="text-xs text-muted-foreground">Queda registrado junto con tu nombre y la fecha.</p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" variant={operacion === 'quitar' ? 'destructive' : 'default'} disabled={guardando || saldoNuevo === null || saldoNuevo < 0}>
          {guardando ? 'Guardando…' : operacion === 'dar' ? 'Dar créditos' : 'Quitar créditos'}
        </Button>
      </DialogFooter>

      {historial.length > 0 && (
        <div className="space-y-2 border-t pt-4">
          <p className="text-sm font-semibold">Ajustes anteriores</p>
          <ul className="max-h-40 space-y-2 overflow-y-auto text-xs">
            {historial.map((a) => (
              <li key={a.created_at} className="flex items-start justify-between gap-3">
                <span className="min-w-0">
                  <span className="block truncate text-foreground">{a.motivo}</span>
                  <span className="text-muted-foreground">
                    {formatFechaCorta(a.created_at)} · {a.admin}
                  </span>
                </span>
                <span className={cn('shrink-0 font-semibold tabular-nums', a.cantidad > 0 ? 'text-[#4ade80]' : 'text-destructive')}>
                  {a.cantidad > 0 ? '+' : ''}
                  {formatNumero(a.cantidad)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </form>
  )
}
