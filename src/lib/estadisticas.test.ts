import { describe, expect, it } from 'vitest'
import { calcularEstadisticas, diasParaEvento } from './estadisticas'
import type { InvitacionVendedor, Tanda } from '@/types'
import type { OrdenConTanda } from '@/services/orders'

// Argentina es UTC-3: 2026-11-18T15:00:00Z = miércoles 18/11 12:00 en AR.
const ahora = new Date('2026-11-18T15:00:00Z')
const fechaEvento = '2026-11-21T03:00:00Z' // sáb 21/11 00:00 AR

let n = 0
function orden(o: Partial<OrdenConTanda>): OrdenConTanda {
  n += 1
  return {
    access_token: `t${n}`,
    canal: 'ONLINE',
    cantidad_entradas: 1,
    created_at: '2026-11-17T15:00:00Z',
    email: `c${n}@x.com`,
    entradas_enviadas_at: null,
    estado_pago: 'PAGADO',
    event_id: 'ev',
    id: `o${n}`,
    monto_total: 1000,
    pago_externo_id: null,
    paid_at: null,
    price_tier_id: 'preventa',
    reservada_hasta: null,
    vendedor_id: null,
    price_tiers: { nombre: 'Preventa' },
    ...o,
  }
}

function tanda(t: Partial<Tanda>): Tanda {
  return {
    activacion: null,
    activada_at: null,
    cantidad_total: 100,
    cantidad_vendida: 0,
    estado: 'PENDIENTE',
    event_id: 'ev',
    fecha_limite: null,
    id: 'x',
    nombre: 'X',
    orden: 1,
    precio: 1000,
    ...t,
  }
}

function invitacion(i: Partial<InvitacionVendedor>): InvitacionVendedor {
  return {
    accepted_at: null,
    email: 'v@x.com',
    estado: 'ACEPTADA',
    event_id: 'ev',
    id: 'inv',
    invited_at: '2026-11-10T12:00:00Z',
    token: 'tok',
    user_id: null,
    ...i,
  }
}

const tandas = [
  tanda({ id: 'preventa', nombre: 'Preventa', orden: 1, estado: 'VIGENTE', cantidad_total: 50, cantidad_vendida: 6, precio: 1000 }),
  tanda({ id: 'primera', nombre: '1ra tanda', orden: 2, cantidad_total: 50, precio: 2000 }),
]

describe('calcularEstadisticas', () => {
  const ordenes = [
    orden({ cantidad_entradas: 2, monto_total: 2000, paid_at: '2026-11-16T23:30:00Z', email: 'Ana@x.com' }), // 16/11 20:30 AR
    orden({ cantidad_entradas: 1, monto_total: 1000, paid_at: '2026-11-18T13:00:00Z', email: 'ana@x.com' }), // 18/11 10:00 AR
    orden({ canal: 'MANUAL', vendedor_id: 'u1', cantidad_entradas: 3, monto_total: 3000, created_at: '2026-11-18T14:00:00Z' }),
    orden({ estado_pago: 'EXPIRADO', cantidad_entradas: 4 }),
    orden({ estado_pago: 'PENDIENTE', cantidad_entradas: 2, reservada_hasta: '2026-11-18T15:10:00Z' }), // reserva vigente
    orden({ estado_pago: 'REEMBOLSO_PENDIENTE', monto_total: 5000 }),
  ]
  const invitaciones = [
    invitacion({ id: 'i1', user_id: 'u1', email: 'vende@x.com' }),
    invitacion({ id: 'i2', email: 'nuevo@x.com', estado: 'PENDIENTE' }),
    invitacion({ id: 'i3', email: 'echado@x.com', estado: 'REVOCADA' }),
  ]
  const e = calcularEstadisticas({ ordenes, tandas, invitaciones, ahora, fechaEvento })

  it('totales solo con órdenes pagadas', () => {
    expect(e.recaudado).toBe(6000)
    expect(e.entradasVendidas).toBe(6)
    expect(e.compras).toBe(3)
    expect(e.capacidad).toBe(100)
    expect(e.ocupacion).toBeCloseTo(0.06)
    expect(e.ticketPromedio).toBe(2000)
    expect(e.precioPromedioEntrada).toBe(1000)
  })

  it('compradores únicos ignoran mayúsculas en el email', () => {
    expect(e.compradoresUnicos).toBe(2)
  })

  it('separa online y vendedores', () => {
    expect(e.online).toEqual({ entradas: 3, monto: 3000, compras: 2 })
    expect(e.vendedores).toEqual({ entradas: 3, monto: 3000, compras: 1 })
  })

  it('reservas vigentes, restantes y reembolsos', () => {
    expect(e.reservadasAhora).toBe(2)
    expect(e.restantes).toBe(100 - 6 - 2)
    expect(e.reembolsosPendientes).toEqual({ compras: 1, monto: 5000 })
  })

  it('conversión online: excluye las reservas todavía vigentes', () => {
    // terminadas: 2 pagadas + 1 expirada + 1 reembolso (pagó tarde) = 4; pagaron 3.
    expect(e.conversionOnline).toEqual({ pagadas: 3, terminadas: 4, tasa: 0.75 })
  })

  it('serie diaria en hora argentina, sin huecos y acumulada', () => {
    expect(e.porDia).toEqual([
      { dia: '2026-11-16', entradas: 2, monto: 2000, acumulado: 2000 },
      { dia: '2026-11-17', entradas: 0, monto: 0, acumulado: 2000 },
      { dia: '2026-11-18', entradas: 4, monto: 4000, acumulado: 6000 },
    ])
  })

  it('ventas por hora en hora argentina', () => {
    expect(e.porHora[20]).toBe(2)
    expect(e.porHora[10]).toBe(1)
    expect(e.porHora[11]).toBe(3)
    expect(e.porHora.reduce((a, b) => a + b, 0)).toBe(6)
  })

  it('últimas 24 h', () => {
    expect(e.ultimas24h).toEqual({ entradas: 4, monto: 4000 })
  })

  it('ingresos por tanda en el orden de activación', () => {
    expect(e.porTanda.map((t) => [t.nombre, t.vendidas, t.ingresos])).toEqual([
      ['Preventa', 6, 6000],
      ['1ra tanda', 0, 0],
    ])
  })

  it('vendedores: ranking por entradas, incluye invitados sin ventas y oculta revocados sin ventas', () => {
    expect(e.porVendedor.map((v) => [v.email, v.entradas, v.monto])).toEqual([
      ['vende@x.com', 3, 3000],
      ['nuevo@x.com', 0, 0],
    ])
    expect(e.porVendedor[0].ultimaVenta).toBe('2026-11-18T14:00:00Z')
  })
})

describe('calcularEstadisticas sin ventas', () => {
  it('no divide por cero', () => {
    const e = calcularEstadisticas({ ordenes: [], tandas: [], invitaciones: [], ahora, fechaEvento })
    expect(e.ocupacion).toBe(0)
    expect(e.ticketPromedio).toBe(0)
    expect(e.conversionOnline).toBeNull()
    expect(e.porDia).toEqual([])
  })
})

describe('diasParaEvento', () => {
  it('cuenta días de calendario en hora argentina', () => {
    expect(diasParaEvento(fechaEvento, ahora)).toBe(3)
    expect(diasParaEvento('2026-11-18T23:00:00Z', ahora)).toBe(0) // hoy 20:00 AR
    expect(diasParaEvento('2026-11-10T23:00:00Z', ahora)).toBe(-8)
  })
})
