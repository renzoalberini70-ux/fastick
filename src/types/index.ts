import type { Enums, Tables } from './database'

export type Profile = Tables<'profiles'>
export type Evento = Tables<'events'>
export type Tanda = Tables<'price_tiers'>
export type Orden = Tables<'orders'>
export type Ticket = Tables<'tickets'>
export type PaqueteCreditos = Tables<'credit_packages'>
export type TransaccionCreditos = Tables<'credit_transactions'>
export type InvitacionVendedor = Tables<'event_vendedores'>
export type InvitacionEscaner = Tables<'event_escaneres'>
export type EventoPublico = Tables<'eventos_publicos'>

export type Rol = Enums<'rol_usuario'>
export type EstadoEvento = Enums<'estado_evento'>
export type EstadoTanda = Enums<'estado_tanda'>
export type EstadoPagoOrden = Enums<'estado_pago_orden'>
