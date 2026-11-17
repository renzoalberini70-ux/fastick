// Cloudflare Pages Function: meta tags Open Graph para /e/:slug (CLAUDE.md §3.7).
// Los crawlers de WhatsApp/Instagram/etc. no ejecutan JS: les servimos el mismo
// index.html de la SPA pero con título, descripción e imagen del evento.
// Ante cualquier error devuelve la respuesta original sin tocar.

import { inyectarMetaTags, slugDeRuta, type EventoOg } from '../../edge/og'

interface Env {
  VITE_SUPABASE_URL?: string
  VITE_SUPABASE_ANON_KEY?: string
}

interface Contexto {
  request: Request
  env: Env
  /** Sigue al servidor de archivos estáticos (con el fallback de SPA a index.html). */
  next: () => Promise<Response>
}

/** Opciones de fetch propias de Cloudflare: cachea la consulta en el borde. */
type FetchCloudflare = RequestInit & { cf?: { cacheTtl?: number; cacheEverything?: boolean } }

export async function onRequestGet({ request, env, next }: Contexto): Promise<Response> {
  const respuesta = await next()

  try {
    if (!respuesta.headers.get('content-type')?.includes('text/html')) return respuesta

    const url = new URL(request.url)
    const slug = slugDeRuta(url.pathname)
    if (!slug || !env.VITE_SUPABASE_URL || !env.VITE_SUPABASE_ANON_KEY) return respuesta

    // Vista pública de solo lectura (solo eventos PUBLICADO y campos públicos).
    // Se cachea 5 minutos en Cloudflare para no consultar Supabase en cada visita.
    const api = `${env.VITE_SUPABASE_URL}/rest/v1/eventos_publicos?slug=eq.${encodeURIComponent(slug)}&select=nombre,descripcion,fecha,lugar,imagen_url&limit=1`
    const opciones: FetchCloudflare = {
      headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${env.VITE_SUPABASE_ANON_KEY}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(2500),
      cf: { cacheTtl: 300, cacheEverything: true },
    }
    const res = await fetch(api, opciones)
    if (!res.ok) return respuesta

    const [evento] = (await res.json()) as EventoOg[]
    if (!evento) return respuesta

    const html = inyectarMetaTags(await respuesta.text(), evento, `${url.origin}/e/${slug}`)
    const headers = new Headers(respuesta.headers)
    headers.delete('content-length')
    headers.set('content-type', 'text/html; charset=utf-8')
    // El HTML no se cachea: cada deploy cambia los archivos de la SPA.
    headers.set('cache-control', 'public, max-age=0, must-revalidate')
    return new Response(html, { status: respuesta.status, headers })
  } catch (err) {
    console.error('og-evento', err)
    return respuesta
  }
}
