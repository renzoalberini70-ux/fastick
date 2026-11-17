import { useState, type FormEvent, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Copy, UserPlus } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { mensajeError } from '@/lib/errors'
import { formatFechaCorta } from '@/lib/format'
import type { InvitacionVendedor } from '@/types'

type Invitacion = Pick<InvitacionVendedor, 'id' | 'email' | 'estado' | 'invited_at' | 'token'>

const ESTADOS: Record<Invitacion['estado'], { texto: string; variante: 'default' | 'outline' | 'secondary' }> = {
  PENDIENTE: { texto: 'Pendiente', variante: 'outline' },
  ACEPTADA: { texto: 'Activo', variante: 'default' },
  REVOCADA: { texto: 'Revocado', variante: 'secondary' },
}

/** Invitaciones por evento (vendedores o escáneres): invitar, copiar link, revocar, reinvitar y borrar. */
export function InvitacionesSection({
  eventId,
  titulo,
  descripcion,
  queryKey,
  quien,
  servicio,
}: {
  eventId: string
  titulo: string
  descripcion: ReactNode
  /** Clave de React Query de la lista (ej. 'invitaciones', 'escaneres'). */
  queryKey: string
  /** "vendedor" / "escáner": arma el texto accesible del campo y del botón. */
  quien: string
  servicio: {
    listar: (eventId: string) => Promise<Invitacion[]>
    invitar: (eventId: string, email: string) => Promise<void>
    revocar: (id: string) => Promise<void>
    reactivar: (id: string) => Promise<void>
    borrar: (id: string) => Promise<void>
    link: (token: string) => string
  }
}) {
  const queryClient = useQueryClient()
  const [email, setEmail] = useState('')
  const [enviando, setEnviando] = useState(false)
  const { data: invitaciones = [] } = useQuery({
    queryKey: [queryKey, eventId],
    queryFn: () => servicio.listar(eventId),
  })

  const refrescar = () => queryClient.invalidateQueries({ queryKey: [queryKey, eventId] })

  async function accion(fn: () => Promise<void>, ok: string) {
    try {
      await fn()
      toast.success(ok)
      await refrescar()
    } catch (err) {
      toast.error(mensajeError(err))
    }
  }

  async function onInvitar(e: FormEvent) {
    e.preventDefault()
    setEnviando(true)
    await accion(() => servicio.invitar(eventId, email), `Invitación enviada a ${email.trim()}`)
    setEmail('')
    setEnviando(false)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{titulo}</CardTitle>
        <CardDescription>{descripcion}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={onInvitar} className="flex gap-2">
          <Input
            type="email"
            required
            placeholder="email@gmail.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-label={`Email del ${quien}`}
          />
          <Button type="submit" disabled={enviando} aria-label={`Invitar ${quien}`}>
            <UserPlus /> Invitar
          </Button>
        </form>

        {invitaciones.length > 0 && (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Email</TableHead>
                <TableHead>Invitado</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {invitaciones.map((inv) => (
                <TableRow key={inv.id}>
                  <TableCell>{inv.email}</TableCell>
                  <TableCell>{formatFechaCorta(inv.invited_at)}</TableCell>
                  <TableCell>
                    <Badge variant={ESTADOS[inv.estado].variante}>{ESTADOS[inv.estado].texto}</Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      {inv.estado === 'PENDIENTE' && (
                        <Button
                          size="xs"
                          variant="ghost"
                          onClick={() => {
                            void navigator.clipboard.writeText(servicio.link(inv.token))
                            toast.success('Link de invitación copiado')
                          }}
                        >
                          <Copy /> Link
                        </Button>
                      )}
                      {inv.estado !== 'REVOCADA' && (
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => {
                            if (confirm(`¿Revocar el acceso de ${inv.email}?`)) void accion(() => servicio.revocar(inv.id), 'Acceso revocado')
                          }}
                        >
                          Revocar
                        </Button>
                      )}
                      {inv.estado === 'REVOCADA' && (
                        <Button size="xs" variant="outline" onClick={() => void accion(() => servicio.reactivar(inv.id), 'Invitación reactivada')}>
                          Reinvitar
                        </Button>
                      )}
                      {inv.estado === 'PENDIENTE' && (
                        <Button size="xs" variant="ghost" onClick={() => void accion(() => servicio.borrar(inv.id), 'Invitación borrada')}>
                          Borrar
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
    </Card>
  )
}
