import type { EstadoPagoOrden } from '.'

/** Respuesta de la RPC obtener_evento_publico. */
export interface EventoPublicoDetalle {
  evento: {
    id: string
    slug: string
    nombre: string
    descripcion: string | null
    fecha: string
    lugar: string | null
    imagen_url: string | null
    productora: string
  }
  tanda: { id: string; nombre: string; precio: number } | null
  /** Máximo que se puede comprar ahora: min(stock, créditos de la productora, tope por compra). */
  disponible: number
}

export type MotivoRechazo =
  | 'AGOTADO'
  | 'SIN_DISPONIBILIDAD'
  | 'EMAIL_INVALIDO'
  | 'CANTIDAD_INVALIDA'
  | 'EVENTO_NO_DISPONIBLE'
  | 'COBRO_NO_CONFIGURADO'
  | 'DATOS_INVALIDOS'
  | 'SIN_PERMISO'
  | 'NO_AUTENTICADO'
  | 'ERROR_INTERNO'
  | 'DEMASIADOS_INTENTOS'
  | 'CAPTCHA_INVALIDO'

export type ResultadoOrden =
  | { ok: true; order_id: string; access_token: string; monto_total: number; reservada_hasta?: string; checkout_url?: string }
  | { ok: false; motivo: MotivoRechazo; disponible?: number; maximo?: number }

/** Respuesta de la RPC obtener_entradas. */
export interface EntradasDetalle {
  estado_pago: EstadoPagoOrden
  email: string
  cantidad_entradas: number
  monto_total: number
  reservada_hasta: string | null
  paid_at: string | null
  evento: { nombre: string; fecha: string; lugar: string | null; imagen_url: string | null; slug: string }
  tanda: { nombre: string; precio: number }
  tickets: { codigo_qr: string; estado: 'VALIDO' | 'USADO' }[]
}

export function mensajeRechazo(motivo: MotivoRechazo, extra?: { disponible?: number; maximo?: number }): string {
  switch (motivo) {
    case 'AGOTADO':
      return 'Se agotaron las entradas disponibles.'
    case 'SIN_DISPONIBILIDAD':
      return `Solo quedan ${extra?.disponible ?? 0} entradas disponibles. Elegí una cantidad menor.`
    case 'EMAIL_INVALIDO':
      return 'Revisá el email: no parece válido.'
    case 'CANTIDAD_INVALIDA':
      return extra?.maximo ? `Podés comprar hasta ${extra.maximo} entradas por compra.` : 'Cantidad inválida.'
    case 'EVENTO_NO_DISPONIBLE':
      return 'Este evento ya no está disponible.'
    case 'COBRO_NO_CONFIGURADO':
      return 'La productora todavía no configuró el cobro. Probá más tarde.'
    case 'SIN_PERMISO':
      return 'No tenés permiso para vender en este evento.'
    case 'DEMASIADOS_INTENTOS':
      return 'Hiciste muchos intentos seguidos. Esperá unos minutos y probá de nuevo.'
    case 'CAPTCHA_INVALIDO':
      return 'No pudimos verificar que no seas un robot. Recargá la página y probá de nuevo.'
    case 'NO_AUTENTICADO':
      return 'Tu sesión venció. Volvé a ingresar.'
    default:
      return 'No pudimos procesar la compra. Intentá de nuevo.'
  }
}
