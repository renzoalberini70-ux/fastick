import { useState, type FormEvent } from 'react'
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
import {
  borrarInvitacion,
  invitarVendedor,
  linkInvitacion,
  listarInvitaciones,
  reactivarInvitacion,
  revocarInvitacion,
} from '@/services/vendedores'
import type { InvitacionVendedor } from '@/types'

const ESTADOS: Record<InvitacionVendedor['estado'], { texto: string; variante: 'default' | 'outline' | 'secondary' }> = {
  PENDIENTE: { texto: 'Pendiente', variante: 'outline' },
  ACEPTADA: { texto: 'Activo', variante: 'default' },
  REVOCADA: { texto: 'Revocado', variante: 'secondary' },
}

export function VendedoresSection({ eventId }: { eventId: string }) {
  const queryClient = useQueryClient()
  const [email, setEmail] = useState('')
  const [enviando, setEnviando] = useState(false)
  const { data: invitaciones = [] } = useQuery({
    queryKey: ['invitaciones', eventId],
    queryFn: () => listarInvitaciones(eventId),
  })

  const refrescar = () => queryClient.invalidateQueries({ queryKey: ['invitaciones', eventId] })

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
    await accion(() => invitarVendedor(eventId, email), `Invitación enviada a ${email.trim()}`)
    setEmail('')
    setEnviando(false)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Vendedores</CardTitle>
        <CardDescription>
          Invitá gente para que venda entradas por fuera de la app (efectivo, transferencia). Ingresan con su cuenta de Google
          y solo ven sus propias ventas. Cada venta usa tus créditos.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={onInvitar} className="flex gap-2">
          <Input
            type="email"
            required
            placeholder="email@gmail.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-label="Email del vendedor"
          />
          <Button type="submit" disabled={enviando}>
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
                            void navigator.clipboard.writeText(linkInvitacion(inv.token))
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
                            if (confirm(`¿Revocar el acceso de ${inv.email}?`)) void accion(() => revocarInvitacion(inv.id), 'Acceso revocado')
                          }}
                        >
                          Revocar
                        </Button>
                      )}
                      {inv.estado === 'REVOCADA' && (
                        <Button size="xs" variant="outline" onClick={() => void accion(() => reactivarInvitacion(inv.id), 'Invitación reactivada')}>
                          Reinvitar
                        </Button>
                      )}
                      {inv.estado === 'PENDIENTE' && (
                        <Button size="xs" variant="ghost" onClick={() => void accion(() => borrarInvitacion(inv.id), 'Invitación borrada')}>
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
