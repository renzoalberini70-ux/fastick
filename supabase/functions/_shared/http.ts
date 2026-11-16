// Utilidades HTTP comunes a todas las Edge Functions.

// Sin cookies: la autenticación viaja en el header Authorization, así que
// permitir cualquier origen no expone sesiones.
export const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

export function preflight(req: Request): Response | null {
  return req.method === 'OPTIONS' ? new Response('ok', { headers: corsHeaders }) : null
}

export async function leerJson<T>(req: Request): Promise<T | null> {
  try {
    return (await req.json()) as T
  } catch {
    return null
  }
}

export function siteUrl(): string {
  return (Deno.env.get('SITE_URL') ?? 'http://localhost:5173').replace(/\/$/, '')
}
