import { describe, expect, it } from 'vitest'
import { descripcionCorta, escapeAttr, inyectarMetaTags, slugDeRuta, type EventoOg } from './og'

const html = `<!doctype html><html><head>
    <!-- og:start — comentario -->
    <title>FastTick</title>
    <!-- og:end -->
  </head><body><div id="root"></div></body></html>`

const evento: EventoOg = {
  nombre: 'Fiesta "Verano" <2027>',
  descripcion: 'La mejor fiesta del año.\n\nCon DJs invitados.',
  fecha: '2027-01-16T02:30:00Z', // viernes 15/1 23:30 en Argentina
  lugar: 'Club Atlético',
  imagen_url: 'https://xyz.supabase.co/storage/v1/object/public/event-flyers/a/b.webp',
}

describe('og', () => {
  it('reemplaza el bloque marcado y deja la SPA intacta', () => {
    const out = inyectarMetaTags(html, evento, 'https://fasttick.com/e/fiesta-verano')
    expect(out).not.toContain('og:start')
    expect(out).toContain('<div id="root"></div>')
    expect(out).toContain('<meta property="og:url" content="https://fasttick.com/e/fiesta-verano" />')
    expect(out).toContain(`<meta property="og:image" content="${evento.imagen_url}" />`)
    expect(out).toContain('<meta name="twitter:card" content="summary_large_image" />')
  })

  it('escapa comillas y < > del contenido de la productora', () => {
    const out = inyectarMetaTags(html, evento, 'https://fasttick.com/e/x')
    expect(out).toContain('content="Fiesta &quot;Verano&quot; &lt;2027&gt;"')
    expect(out).not.toContain('<2027>')
    expect(escapeAttr('a&b')).toBe('a&amp;b')
  })

  it('sin flyer usa twitter:card summary y no emite og:image', () => {
    const out = inyectarMetaTags(html, { ...evento, imagen_url: null }, 'https://fasttick.com/e/x')
    expect(out).not.toContain('og:image')
    expect(out).toContain('<meta name="twitter:card" content="summary" />')
  })

  it('arma una descripción corta con fecha en hora argentina y lugar', () => {
    const d = descripcionCorta(evento)
    expect(d).toMatch(/^Viernes, 15 de enero, 23:30 · Club Atlético — La mejor fiesta del año\. Con DJs invitados\.$/)
    expect(descripcionCorta({ ...evento, descripcion: 'x'.repeat(500) }).length).toBeLessThanOrEqual(200)
  })

  it('si faltan los marcadores devuelve el HTML sin cambios', () => {
    const sinMarcas = '<html><head><title>X</title></head></html>'
    expect(inyectarMetaTags(sinMarcas, evento, 'https://x')).toBe(sinMarcas)
  })

  it('extrae el slug solo de rutas /e/:slug válidas', () => {
    expect(slugDeRuta('/e/fiesta-verano-ab12')).toBe('fiesta-verano-ab12')
    expect(slugDeRuta('/e/fiesta/')).toBe('fiesta')
    expect(slugDeRuta('/e/')).toBeNull()
    expect(slugDeRuta('/e/../admin')).toBeNull()
    expect(slugDeRuta('/e/Fiesta')).toBeNull()
  })
})
