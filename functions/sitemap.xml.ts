// Cloudflare Pages Function: /sitemap.xml con los eventos publicados (para buscadores).
// Ante cualquier error devuelve al menos las páginas fijas.

import { generarSitemap, type EventoSitemap } from '../edge/sitemap'

interface Env {
  VITE_SUPABASE_URL?: string
  VITE_SUPABASE_ANON_KEY?: string
}

type FetchCloudflare = RequestInit & { cf?: { cacheTtl?: number; cacheEverything?: boolean } }

export async function onRequestGet({ request, env }: { request: Request; env: Env }): Promise<Response> {
  const origen = new URL(request.url).origin
  let eventos: EventoSitemap[] = []
  try {
    if (env.VITE_SUPABASE_URL && env.VITE_SUPABASE_ANON_KEY) {
      const desde = new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString()
      const api = `${env.VITE_SUPABASE_URL}/rest/v1/eventos_publicos?select=slug,fecha&fecha=gte.${encodeURIComponent(desde)}&order=fecha.asc&limit=1000`
      const opciones: FetchCloudflare = {
        headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${env.VITE_SUPABASE_ANON_KEY}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(2500),
        cf: { cacheTtl: 600, cacheEverything: true },
      }
      const res = await fetch(api, opciones)
      if (res.ok) eventos = (await res.json()) as EventoSitemap[]
    }
  } catch (err) {
    console.error('sitemap', err)
  }
  return new Response(generarSitemap(origen, eventos), {
    headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=600' },
  })
}
