export function slugify(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
}

/** Slug a partir del nombre + sufijo corto aleatorio para evitar colisiones. */
export function generarSlug(nombre: string): string {
  const base = slugify(nombre) || 'evento'
  const sufijo = Math.random().toString(36).slice(2, 6)
  return `${base}-${sufijo}`
}

export const SLUG_REGEX = /^[a-z0-9]+(-[a-z0-9]+)*$/
