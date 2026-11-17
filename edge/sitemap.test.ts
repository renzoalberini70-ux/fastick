import { describe, expect, it } from 'vitest'
import { generarSitemap } from './sitemap'

describe('generarSitemap', () => {
  it('incluye las páginas fijas y un link por evento', () => {
    const xml = generarSitemap('https://fastick.pages.dev/', [{ slug: 'sunset-zv9p', fecha: '2026-11-21T21:00:00Z' }])
    expect(xml).toContain('<loc>https://fastick.pages.dev/</loc>')
    expect(xml).toContain('<loc>https://fastick.pages.dev/privacidad</loc>')
    expect(xml).toContain('<loc>https://fastick.pages.dev/e/sunset-zv9p</loc>')
    expect(xml.startsWith('<?xml')).toBe(true)
  })

  it('escapa caracteres especiales en los slugs', () => {
    const xml = generarSitemap('https://x.com', [{ slug: 'a&b', fecha: '2026-01-01T00:00:00Z' }])
    expect(xml).toContain('/e/a%26b')
    expect(xml).not.toMatch(/&(?!amp;|lt;|gt;|quot;|apos;)/)
  })
})
