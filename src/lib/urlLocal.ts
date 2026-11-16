// Desarrollo local desde otro dispositivo de la red (por ejemplo, el celular).
// Supabase local y los flyers usan "127.0.0.1": en el celular eso apuntaría al
// propio celular. Si la página se abrió por la IP de la compu, reemplazamos el
// host de loopback por ese mismo host. En producción (URLs reales) no cambia nada.

const LOOPBACK = new Set(['127.0.0.1', 'localhost', '::1', '[::1]'])

export function urlAccesible(url: string): string
export function urlAccesible(url: string | null): string | null
export function urlAccesible(url: string | null): string | null {
  if (!url || typeof window === 'undefined') return url
  const pagina = window.location.hostname
  if (LOOPBACK.has(pagina)) return url
  try {
    const u = new URL(url)
    if (!LOOPBACK.has(u.hostname)) return url
    u.hostname = pagina
    return url.endsWith('/') ? u.toString() : u.toString().replace(/\/$/, '')
  } catch {
    return url
  }
}

/** Aplica urlAccesible al flyer de un evento (o de cada evento de una lista). */
export function conFlyerAccesible<T extends { imagen_url: string | null }>(evento: T): T {
  return evento.imagen_url ? { ...evento, imagen_url: urlAccesible(evento.imagen_url) } : evento
}
