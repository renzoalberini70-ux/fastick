// Lógica pura del sitemap.xml (la usa functions/sitemap.xml.ts; se testea con Vitest).

export interface EventoSitemap {
  slug: string
  fecha: string
}

const escapeXml = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;')

/** Arma el sitemap con las páginas públicas fijas y un link por evento publicado. */
export function generarSitemap(origen: string, eventos: EventoSitemap[]): string {
  const base = origen.replace(/\/$/, '')
  const urls = [
    { loc: `${base}/`, prioridad: '1.0' },
    { loc: `${base}/registro`, prioridad: '0.5' },
    { loc: `${base}/privacidad`, prioridad: '0.2' },
    { loc: `${base}/terminos`, prioridad: '0.2' },
    ...eventos.map((e) => ({ loc: `${base}/e/${encodeURIComponent(e.slug)}`, prioridad: '0.8' })),
  ]
  const cuerpo = urls.map((u) => `  <url><loc>${escapeXml(u.loc)}</loc><priority>${u.prioridad}</priority></url>`).join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${cuerpo}\n</urlset>\n`
}
