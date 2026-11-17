// Lógica pura (sin dependencias del hosting) para las meta tags Open Graph de /e/:slug.
// La usa functions/e/[slug].ts (Cloudflare Pages Function) y se testea con Vitest.

export interface EventoOg {
  nombre: string
  descripcion: string | null
  fecha: string
  lugar: string | null
  imagen_url: string | null
}

const INICIO = '<!-- og:start'
const FIN = '<!-- og:end -->'

export function escapeAttr(texto: string): string {
  return texto
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
}

function recortar(texto: string, max: number): string {
  const limpio = texto.replace(/\s+/g, ' ').trim()
  return limpio.length <= max ? limpio : `${limpio.slice(0, max - 1).trimEnd()}…`
}

const formatoFecha = new Intl.DateTimeFormat('es-AR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23', // "23:30" en lugar de "11:30 p. m."
  timeZone: 'America/Argentina/Buenos_Aires',
})

/** "sábado, 21 de noviembre, 23:30 · Club X — Descripción corta…" (máx. ~200 caracteres). */
export function descripcionCorta(ev: EventoOg): string {
  const cabecera = [formatoFecha.format(new Date(ev.fecha)), ev.lugar].filter(Boolean).join(' · ')
  const cabeceraCap = cabecera.charAt(0).toUpperCase() + cabecera.slice(1)
  return ev.descripcion ? recortar(`${cabeceraCap} — ${ev.descripcion}`, 200) : cabeceraCap
}

export function metaTags(ev: EventoOg, url: string): string {
  const titulo = escapeAttr(recortar(ev.nombre, 90))
  const desc = escapeAttr(descripcionCorta(ev))
  const tags = [
    `<title>${titulo} · FastTick</title>`,
    `<meta name="description" content="${desc}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="FastTick" />`,
    `<meta property="og:title" content="${titulo}" />`,
    `<meta property="og:description" content="${desc}" />`,
    `<meta property="og:url" content="${escapeAttr(url)}" />`,
    `<link rel="canonical" href="${escapeAttr(url)}" />`,
  ]
  if (ev.imagen_url) {
    tags.push(
      `<meta property="og:image" content="${escapeAttr(ev.imagen_url)}" />`,
      `<meta property="og:image:alt" content="Flyer de ${titulo}" />`,
      `<meta name="twitter:card" content="summary_large_image" />`,
      `<meta name="twitter:image" content="${escapeAttr(ev.imagen_url)}" />`,
    )
  } else {
    tags.push(`<meta name="twitter:card" content="summary" />`)
  }
  tags.push(`<meta name="twitter:title" content="${titulo}" />`, `<meta name="twitter:description" content="${desc}" />`)
  return tags.join('\n    ')
}

/**
 * Reemplaza el bloque marcado en index.html por las meta tags del evento.
 * Si no encuentra los marcadores, devuelve el HTML intacto (nunca romper la página).
 */
export function inyectarMetaTags(html: string, ev: EventoOg, url: string): string {
  const i = html.indexOf(INICIO)
  const f = html.indexOf(FIN)
  if (i === -1 || f === -1 || f < i) return html
  return html.slice(0, i) + metaTags(ev, url) + html.slice(f + FIN.length)
}

/** Extrae el slug de /e/:slug (acepta barra final). null si la ruta no corresponde. */
export function slugDeRuta(pathname: string): string | null {
  const m = /^\/e\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/.exec(pathname)
  return m ? m[1] : null
}
