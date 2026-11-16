// Netlify Edge Function: meta tags Open Graph para /e/:slug (CLAUDE.md §3.7).
// Los crawlers de WhatsApp/Instagram/etc. no ejecutan JS: les servimos el mismo
// index.html de la SPA pero con título, descripción e imagen del evento.
// Ante cualquier error devuelve la respuesta original sin tocar.

import { inyectarMetaTags, slugDeRuta, type EventoOg } from '../lib/og.ts'

declare const Netlify: { env: { get(nombre: string): string | undefined } }

interface Contexto {
  next: () => Promise<Response>
}

export default async function ogEvento(req: Request, context: Contexto): Promise<Response> {
  const respuesta = await context.next()

  try {
    if (!respuesta.headers.get('content-type')?.includes('text/html')) return respuesta

    const url = new URL(req.url)
    const slug = slugDeRuta(url.pathname)
    if (!slug) return respuesta

    const supabaseUrl = Netlify.env.get('VITE_SUPABASE_URL')
    const anonKey = Netlify.env.get('VITE_SUPABASE_ANON_KEY')
    if (!supabaseUrl || !anonKey) return respuesta

    // Vista pública de solo lectura (solo eventos PUBLICADO y campos públicos).
    const api = `${supabaseUrl}/rest/v1/eventos_publicos?slug=eq.${encodeURIComponent(slug)}&select=nombre,descripcion,fecha,lugar,imagen_url&limit=1`
    const res = await fetch(api, {
      headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(2500),
    })
    if (!res.ok) return respuesta

    const [evento] = (await res.json()) as EventoOg[]
    if (!evento) return respuesta

    const html = inyectarMetaTags(await respuesta.text(), evento, `${url.origin}/e/${slug}`)
    const headers = new Headers(respuesta.headers)
    headers.delete('content-length')
    headers.set('content-type', 'text/html; charset=utf-8')
    // El navegador siempre revalida (la SPA puede cambiar en cada deploy);
    // el CDN de Netlify cachea 5 minutos para no consultar Supabase en cada visita.
    headers.set('cache-control', 'public, max-age=0, must-revalidate')
    headers.set('netlify-cdn-cache-control', 'public, s-maxage=300, stale-while-revalidate=600')
    return new Response(html, { status: respuesta.status, headers })
  } catch (err) {
    console.error('og-evento', err)
    return respuesta
  }
}

export const config = {
  path: '/e/*',
  // Habilita el cacheo en el CDN según netlify-cdn-cache-control.
  cache: 'manual',
}
