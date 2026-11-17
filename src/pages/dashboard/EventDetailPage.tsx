import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router'
import { BarChart3, Calendar, Copy, ExternalLink, MapPin, Pencil, ScanLine, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { ButtonLink } from '@/components/ButtonLink'
import { EstadoBadge } from '@/components/EstadoBadge'
import { PantallaCarga } from '@/components/PantallaCarga'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { mensajeError } from '@/lib/errors'
import { formatFecha } from '@/lib/format'
import { actualizarEvento, borrarEvento, obtenerEvento } from '@/services/events'
import type { EstadoEvento } from '@/types'
import { TiersSection } from './TiersSection'
import { EscaneresSection } from './EscaneresSection'
import { VendedoresSection } from './VendedoresSection'
import { VentasSection } from './VentasSection'

export function EventDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { data: evento, isPending, error } = useQuery({
    queryKey: ['evento', id],
    queryFn: () => obtenerEvento(id!),
  })

  if (isPending) return <PantallaCarga />
  if (error || !evento) return <p className="text-destructive">{mensajeError(error)}</p>

  const linkPublico = `${window.location.origin}/e/${evento.slug}`

  async function cambiarEstado(estado: EstadoEvento, mensaje: string) {
    try {
      await actualizarEvento(evento!.id, { estado })
      toast.success(mensaje)
      await queryClient.invalidateQueries({ queryKey: ['evento', evento!.id] })
      await queryClient.invalidateQueries({ queryKey: ['eventos'] })
    } catch (err) {
      toast.error(mensajeError(err))
    }
  }

  async function onBorrar() {
    if (!confirm('¿Borrar este evento? No se puede deshacer.')) return
    try {
      await borrarEvento(evento!.id)
      toast.success('Evento borrado')
      await queryClient.invalidateQueries({ queryKey: ['eventos'] })
      navigate('/panel/eventos', { replace: true })
    } catch (err) {
      toast.error(mensajeError(err))
    }
  }

  async function copiarLink() {
    await navigator.clipboard.writeText(linkPublico)
    toast.success('Link copiado')
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="flex flex-col gap-5 sm:flex-row">
          {evento.imagen_url && (
            <img src={evento.imagen_url} alt="" className="h-40 w-full rounded-lg object-cover sm:w-40" />
          )}
          <div className="flex-1 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold">{evento.nombre}</h1>
              <EstadoBadge estado={evento.estado} />
            </div>
            <div className="space-y-1 text-sm text-muted-foreground">
              <p className="flex items-center gap-1.5">
                <Calendar className="size-4" /> {formatFecha(evento.fecha)}
              </p>
              {evento.lugar && (
                <p className="flex items-center gap-1.5">
                  <MapPin className="size-4" /> {evento.lugar}
                </p>
              )}
            </div>

            {evento.estado === 'PUBLICADO' && (
              <div className="flex flex-wrap items-center gap-2 rounded-lg bg-muted px-3 py-2 text-sm">
                <span className="truncate font-mono">{linkPublico}</span>
                <Button size="xs" variant="outline" onClick={() => void copiarLink()}>
                  <Copy /> Copiar
                </Button>
                <a href={linkPublico} target="_blank" rel="noreferrer" className={buttonVariants({ size: 'xs', variant: 'ghost' })}>
                  <ExternalLink /> Abrir
                </a>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <ButtonLink to={`/panel/eventos/${evento.id}/dashboard`}>
                <BarChart3 /> Dashboard
              </ButtonLink>
              {evento.estado !== 'BORRADOR' && (
                <ButtonLink variant="outline" to={`/escanear/${evento.id}`}>
                  <ScanLine /> Escanear entradas
                </ButtonLink>
              )}
              {evento.estado === 'BORRADOR' && (
                <Button onClick={() => void cambiarEstado('PUBLICADO', 'Evento publicado: ya se pueden comprar entradas')}>
                  Publicar
                </Button>
              )}
              {evento.estado === 'PUBLICADO' && (
                <>
                  <Button variant="outline" onClick={() => void cambiarEstado('BORRADOR', 'Evento despublicado')}>
                    Despublicar
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      if (confirm('¿Finalizar el evento? Se dejan de vender entradas.')) {
                        void cambiarEstado('FINALIZADO', 'Evento finalizado')
                      }
                    }}
                  >
                    Finalizar
                  </Button>
                </>
              )}
              <ButtonLink variant="outline" to={`/panel/eventos/${evento.id}/editar`}>
                <Pencil /> Editar
              </ButtonLink>
              {evento.estado === 'BORRADOR' && (
                <Button variant="destructive" onClick={() => void onBorrar()}>
                  <Trash2 /> Borrar
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <TiersSection evento={evento} />
      <VentasSection eventId={evento.id} />
      <VendedoresSection eventId={evento.id} />
      <EscaneresSection eventId={evento.id} />
    </div>
  )
}
