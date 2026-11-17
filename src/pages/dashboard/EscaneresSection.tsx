import {
  borrarEscaner,
  invitarEscaner,
  linkInvitacionEscaner,
  listarEscaneres,
  reactivarEscaner,
  revocarEscaner,
} from '@/services/escaneres'
import { InvitacionesSection } from './InvitacionesSection'

const servicio = {
  listar: listarEscaneres,
  invitar: invitarEscaner,
  revocar: revocarEscaner,
  reactivar: reactivarEscaner,
  borrar: borrarEscaner,
  link: linkInvitacionEscaner,
}

export function EscaneresSection({ eventId }: { eventId: string }) {
  return (
    <InvitacionesSection
      eventId={eventId}
      titulo="Personal de escaneo"
      descripcion="Invitá a quienes van a controlar las entradas en la puerta. Ingresan con su cuenta de Google y solo pueden escanear los QR de este evento: no ven ventas, compradores ni nada más."
      queryKey="escaneres"
      quien="escáner"
      servicio={servicio}
    />
  )
}
