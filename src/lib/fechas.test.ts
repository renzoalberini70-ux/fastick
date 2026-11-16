import { describe, expect, it } from 'vitest'
import { enRango, kickerFecha, mosaicoFecha, rangoFiltro } from './fechas'

// Las fechas se expresan en UTC; Argentina es UTC-3.
const miercoles = new Date('2026-11-18T15:00:00Z') // mié 18/11 12:00 AR
const sabado = new Date('2026-11-21T15:00:00Z') // sáb 21/11
const domingo = new Date('2026-11-22T15:00:00Z') // dom 22/11

describe('rangoFiltro', () => {
  it('hoy', () => {
    expect(rangoFiltro('hoy', miercoles)).toEqual(['2026-11-18', '2026-11-18'])
  })
  it('este finde desde un día de semana = viernes a domingo', () => {
    expect(rangoFiltro('finde', miercoles)).toEqual(['2026-11-20', '2026-11-22'])
  })
  it('este finde un sábado arranca hoy', () => {
    expect(rangoFiltro('finde', sabado)).toEqual(['2026-11-21', '2026-11-22'])
    expect(rangoFiltro('finde', domingo)).toEqual(['2026-11-22', '2026-11-22'])
  })
  it('próximo finde = el de la semana siguiente', () => {
    expect(rangoFiltro('proximo-finde', miercoles)).toEqual(['2026-11-27', '2026-11-29'])
    expect(rangoFiltro('proximo-finde', domingo)).toEqual(['2026-11-27', '2026-11-29'])
  })
  it('todos no filtra', () => {
    expect(rangoFiltro('todos', miercoles)).toBeNull()
  })
})

describe('enRango', () => {
  it('usa el día argentino (un evento a la 1 AM AR es del día siguiente en UTC-3)', () => {
    // 2026-11-21T03:30Z = sáb 21/11 00:30 AR
    expect(enRango('2026-11-21T03:30:00Z', ['2026-11-21', '2026-11-21'])).toBe(true)
    expect(enRango('2026-11-21T02:30:00Z', ['2026-11-21', '2026-11-21'])).toBe(false)
  })
})

describe('formatos', () => {
  it('kicker y mosaico', () => {
    expect(kickerFecha('2026-11-22T02:30:00Z')).toBe('SÁB 21 NOV · 23:30')
    expect(kickerFecha('2026-11-22T02:30:00Z', false)).toBe('SÁB 21 NOV')
    expect(mosaicoFecha('2026-11-19T21:00:00Z')).toEqual({ mes: 'NOV', dia: '19' })
  })
})
