import {
  borrarInvitacion,
  invitarVendedor,
  linkInvitacion,
  listarInvitaciones,
  reactivarInvitacion,
  revocarInvitacion,
} from '@/services/vendedores'
import { InvitacionesSection } from './InvitacionesSection'

const servicio = {
  listar: listarInvitaciones,
  invitar: invitarVendedor,
  revocar: revocarInvitacion,
  reactivar: reactivarInvitacion,
  borrar: borrarInvitacion,
  link: linkInvitacion,
}

export function VendedoresSection({ eventId }: { eventId: string }) {
  return (
    <InvitacionesSection
      eventId={eventId}
      titulo="Vendedores"
      descripcion="Invitá gente para que venda entradas por fuera de la app (efectivo, transferencia). Ingresan con su cuenta de Google y solo ven sus propias ventas. Cada venta usa tus créditos. También pueden escanear entradas en la puerta."
      queryKey="invitaciones"
      quien="vendedor"
      servicio={servicio}
    />
  )
}
