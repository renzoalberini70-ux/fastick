import { Badge } from '@/components/ui/badge'
import type { EstadoEvento, EstadoPagoOrden, EstadoTanda } from '@/types'

type Variante = 'default' | 'secondary' | 'destructive' | 'outline'

const ETIQUETAS: Record<EstadoEvento | EstadoTanda | EstadoPagoOrden, { texto: string; variante: Variante }> = {
  BORRADOR: { texto: 'Borrador', variante: 'outline' },
  PUBLICADO: { texto: 'Publicado', variante: 'default' },
  FINALIZADO: { texto: 'Finalizado', variante: 'secondary' },
  PENDIENTE: { texto: 'Pendiente', variante: 'outline' },
  VIGENTE: { texto: 'Vigente', variante: 'default' },
  AGOTADA: { texto: 'Agotada', variante: 'destructive' },
  CERRADA: { texto: 'Cerrada', variante: 'secondary' },
  PAGADO: { texto: 'Pagado', variante: 'default' },
  RECHAZADO: { texto: 'Rechazado', variante: 'destructive' },
  EXPIRADO: { texto: 'Expirado', variante: 'secondary' },
  REEMBOLSO_PENDIENTE: { texto: 'Reembolso pendiente', variante: 'destructive' },
}

export function EstadoBadge({ estado }: { estado: EstadoEvento | EstadoTanda | EstadoPagoOrden }) {
  const { texto, variante } = ETIQUETAS[estado]
  return <Badge variant={variante}>{texto}</Badge>
}
