// Estadísticas de venta de un evento (dashboard de la productora).
// Funciones puras: reciben lo que la productora ya puede leer por RLS (órdenes, tandas, invitaciones)
// y devuelven las métricas. Todo se agrupa en hora argentina.

import { diaAR, sumarDias } from '@/lib/fechas'
import type { InvitacionVendedor, Tanda } from '@/types'
import type { OrdenConTanda } from '@/services/orders'

const TZ = 'America/Argentina/Buenos_Aires'
const DIA_MS = 86_400_000

export type PuntoDia = { dia: string; entradas: number; monto: number; acumulado: number }
export type ResumenTanda = {
  id: string
  nombre: string
  estado: Tanda['estado']
  precio: number
  vendidas: number
  total: number
  ingresos: number
}
export type ResumenVendedor = {
  clave: string
  email: string
  estadoInvitacion: InvitacionVendedor['estado'] | null
  compras: number
  entradas: number
  monto: number
  ultimaVenta: string | null
}
export type Canal = { entradas: number; monto: number; compras: number }

export type Estadisticas = {
  recaudado: number
  entradasVendidas: number
  capacidad: number
  /** 0..1 */
  ocupacion: number
  compras: number
  compradoresUnicos: number
  ticketPromedio: number
  entradasPorCompra: number
  precioPromedioEntrada: number
  ultimas24h: { entradas: number; monto: number }
  online: Canal
  vendedores: Canal
  reservadasAhora: number
  /** Compras online pagadas sobre las online que terminaron (pagadas + vencidas/rechazadas). null si no hubo ninguna. */
  conversionOnline: { pagadas: number; terminadas: number; tasa: number } | null
  reembolsosPendientes: { compras: number; monto: number }
  /** Entradas que todavía se pueden vender (capacidad − vendidas − reservadas). */
  restantes: number
  porDia: PuntoDia[]
  /** 24 posiciones (0..23 h) con entradas vendidas en cada hora. */
  porHora: number[]
  porTanda: ResumenTanda[]
  porVendedor: ResumenVendedor[]
}

function horaAR(fecha: Date): number {
  const h = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', hourCycle: 'h23' }).format(fecha)
  return Number(h) % 24
}

/** Momento en que se concretó la venta (las manuales se crean pagadas, sin paid_at distinto). */
function momentoVenta(o: OrdenConTanda): string {
  return o.paid_at ?? o.created_at
}

export function calcularEstadisticas(params: {
  ordenes: OrdenConTanda[]
  tandas: Tanda[]
  invitaciones: InvitacionVendedor[]
  ahora: Date
  /** Hasta qué día dibujar la serie diaria (normalmente la fecha del evento). */
  fechaEvento: string
}): Estadisticas {
  const { ordenes, tandas, invitaciones, ahora, fechaEvento } = params
  const pagadas = ordenes.filter((o) => o.estado_pago === 'PAGADO')

  const sumar = (lista: OrdenConTanda[]): Canal => ({
    entradas: lista.reduce((a, o) => a + o.cantidad_entradas, 0),
    monto: lista.reduce((a, o) => a + Number(o.monto_total), 0),
    compras: lista.length,
  })

  const total = sumar(pagadas)
  const online = sumar(pagadas.filter((o) => o.canal === 'ONLINE'))
  const vendedores = sumar(pagadas.filter((o) => o.canal === 'MANUAL'))

  const capacidad = tandas.reduce((a, t) => a + t.cantidad_total, 0)
  const reservadasAhora = ordenes
    .filter((o) => o.estado_pago === 'PENDIENTE' && o.reservada_hasta && new Date(o.reservada_hasta) > ahora)
    .reduce((a, o) => a + o.cantidad_entradas, 0)

  // Conversión del checkout online: las pendientes con reserva vigente todavía no terminaron.
  const onlineTerminadas = ordenes.filter(
    (o) =>
      o.canal === 'ONLINE' &&
      !(o.estado_pago === 'PENDIENTE' && o.reservada_hasta && new Date(o.reservada_hasta) > ahora),
  )
  const onlinePagadas = onlineTerminadas.filter((o) => o.estado_pago === 'PAGADO' || o.estado_pago === 'REEMBOLSO_PENDIENTE')
  const conversionOnline =
    onlineTerminadas.length > 0
      ? { pagadas: onlinePagadas.length, terminadas: onlineTerminadas.length, tasa: onlinePagadas.length / onlineTerminadas.length }
      : null

  const reembolsos = ordenes.filter((o) => o.estado_pago === 'REEMBOLSO_PENDIENTE')

  const hace24h = new Date(ahora.getTime() - DIA_MS)
  const recientes = sumar(pagadas.filter((o) => new Date(momentoVenta(o)) > hace24h))

  // Serie diaria: desde el primer día con ventas hasta hoy (o hasta el evento, si ya pasó), sin huecos.
  const porDiaMapa = new Map<string, { entradas: number; monto: number }>()
  for (const o of pagadas) {
    const dia = diaAR(new Date(momentoVenta(o)))
    const p = porDiaMapa.get(dia) ?? { entradas: 0, monto: 0 }
    p.entradas += o.cantidad_entradas
    p.monto += Number(o.monto_total)
    porDiaMapa.set(dia, p)
  }
  const porDia: PuntoDia[] = []
  if (porDiaMapa.size > 0) {
    const dias = [...porDiaMapa.keys()].sort()
    const hoy = diaAR(ahora)
    const diaEvento = diaAR(new Date(fechaEvento))
    const hasta = [hoy < diaEvento ? hoy : diaEvento, dias[dias.length - 1]].sort().at(-1)!
    let acumulado = 0
    for (let dia = dias[0]; dia <= hasta; dia = sumarDias(dia, 1)) {
      const p = porDiaMapa.get(dia) ?? { entradas: 0, monto: 0 }
      acumulado += p.monto
      porDia.push({ dia, entradas: p.entradas, monto: p.monto, acumulado })
    }
  }

  const porHora = Array.from({ length: 24 }, () => 0)
  for (const o of pagadas) porHora[horaAR(new Date(momentoVenta(o)))] += o.cantidad_entradas

  const ingresosPorTanda = new Map<string, number>()
  for (const o of pagadas) ingresosPorTanda.set(o.price_tier_id, (ingresosPorTanda.get(o.price_tier_id) ?? 0) + Number(o.monto_total))
  const porTanda: ResumenTanda[] = [...tandas]
    .sort((a, b) => a.orden - b.orden)
    .map((t) => ({
      id: t.id,
      nombre: t.nombre,
      estado: t.estado,
      precio: Number(t.precio),
      vendidas: t.cantidad_vendida,
      total: t.cantidad_total,
      ingresos: ingresosPorTanda.get(t.id) ?? 0,
    }))

  // Vendedores: todos los invitados (aunque no hayan vendido) más cualquiera con ventas.
  const vendedoresMapa = new Map<string, ResumenVendedor>()
  for (const inv of invitaciones) {
    const clave = inv.user_id ?? `inv:${inv.id}`
    vendedoresMapa.set(clave, {
      clave,
      email: inv.email,
      estadoInvitacion: inv.estado,
      compras: 0,
      entradas: 0,
      monto: 0,
      ultimaVenta: null,
    })
  }
  for (const o of pagadas.filter((o) => o.canal === 'MANUAL')) {
    const clave = o.vendedor_id ?? 'sin-vendedor'
    const v = vendedoresMapa.get(clave) ?? {
      clave,
      email: 'Vendedor sin invitación',
      estadoInvitacion: null,
      compras: 0,
      entradas: 0,
      monto: 0,
      ultimaVenta: null,
    }
    v.compras += 1
    v.entradas += o.cantidad_entradas
    v.monto += Number(o.monto_total)
    const momento = momentoVenta(o)
    if (!v.ultimaVenta || momento > v.ultimaVenta) v.ultimaVenta = momento
    vendedoresMapa.set(clave, v)
  }
  const porVendedor = [...vendedoresMapa.values()]
    .filter((v) => v.estadoInvitacion !== 'REVOCADA' || v.compras > 0)
    .sort((a, b) => b.entradas - a.entradas || b.monto - a.monto || a.email.localeCompare(b.email))

  return {
    recaudado: total.monto,
    entradasVendidas: total.entradas,
    capacidad,
    ocupacion: capacidad > 0 ? total.entradas / capacidad : 0,
    compras: total.compras,
    compradoresUnicos: new Set(pagadas.map((o) => o.email.trim().toLowerCase())).size,
    ticketPromedio: total.compras > 0 ? total.monto / total.compras : 0,
    entradasPorCompra: total.compras > 0 ? total.entradas / total.compras : 0,
    precioPromedioEntrada: total.entradas > 0 ? total.monto / total.entradas : 0,
    ultimas24h: { entradas: recientes.entradas, monto: recientes.monto },
    online,
    vendedores,
    reservadasAhora,
    conversionOnline,
    reembolsosPendientes: { compras: reembolsos.length, monto: sumar(reembolsos).monto },
    restantes: Math.max(0, capacidad - total.entradas - reservadasAhora),
    porDia,
    porHora,
    porTanda,
    porVendedor,
  }
}

/** Días completos que faltan para el evento (negativo si ya pasó). */
export function diasParaEvento(fechaEvento: string, ahora: Date): number {
  const desde = new Date(`${diaAR(ahora)}T12:00:00Z`).getTime()
  const hasta = new Date(`${diaAR(new Date(fechaEvento))}T12:00:00Z`).getTime()
  return Math.round((hasta - desde) / DIA_MS)
}
