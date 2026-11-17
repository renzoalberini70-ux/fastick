import { describe, expect, it } from 'vitest'
import { mensajeError } from './errors'
import { codigoCorto, formatARS, inputLocalToIso, isoToInputLocal } from './format'
import { generarSlug, SLUG_REGEX, slugify } from './slug'

describe('slug', () => {
  it('normaliza acentos, espacios y símbolos', () => {
    expect(slugify('Fiesta de Año Nuevo ¡2027!')).toBe('fiesta-de-ano-nuevo-2027')
    expect(slugify('  --Hola   Mundo--  ')).toBe('hola-mundo')
  })

  it('genera slugs válidos para la base (mismo regex que el CHECK)', () => {
    for (const nombre of ['Fiesta', '¿¿??', 'Ñandú & Cía.', 'x'.repeat(200)]) {
      expect(generarSlug(nombre)).toMatch(SLUG_REGEX)
    }
  })
})

describe('format', () => {
  it('formatea ARS con separadores argentinos', () => {
    // Intl usa espacio no separable entre $ y el número.
    expect(formatARS(1234567.5).replace(/\s/g, ' ')).toBe('$ 1.234.567,50')
  })

  it('ida y vuelta datetime-local ↔ ISO', () => {
    const iso = inputLocalToIso('2027-03-20T23:30')!
    expect(isoToInputLocal(iso)).toBe('2027-03-20T23:30')
    expect(inputLocalToIso('')).toBeNull()
  })
})

describe('mensajeError', () => {
  it('traduce errores comunes de Postgres/Supabase', () => {
    expect(mensajeError({ code: '23505', message: 'duplicate key value violates unique constraint "events_slug_key"' })).toMatch(/link ya está en uso/)
    expect(mensajeError({ code: '42501', message: 'x' })).toBe('No tenés permisos para hacer esto.')
    expect(mensajeError({ message: 'Invalid login credentials' })).toBe('Email o contraseña incorrectos.')
    expect(mensajeError(null)).toBe('Ocurrió un error inesperado.')
  })
})

describe('codigoCorto', () => {
  it('primeros 8 caracteres del QR, en mayúsculas y separados', () => {
    expect(codigoCorto('3f2a9c1e-77aa-4b2b-9c3d-0123456789ab')).toBe('3F2A-9C1E')
  })
})
