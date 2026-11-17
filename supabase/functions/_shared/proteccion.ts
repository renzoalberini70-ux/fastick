// Protección de la compra contra bots y acaparamiento de entradas.

import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'

/** IP del cliente según los headers del proxy de Supabase/Cloudflare. */
export function ipCliente(req: Request): string | null {
  const ip = req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0] ?? req.headers.get('x-real-ip')
  return ip?.trim() || null
}

/**
 * Registra un intento para cada clave y devuelve false si alguna superó su límite.
 * Si la base falla, deja pasar (no bloqueamos ventas por un problema del limitador).
 */
export async function dentroDelLimite(admin: SupabaseClient, limites: { clave: string; max: number; ventanaSegundos: number }[]): Promise<boolean> {
  for (const l of limites) {
    const { data, error } = await admin.rpc('registrar_intento_compra', {
      p_clave: l.clave,
      p_max: l.max,
      p_ventana_segundos: l.ventanaSegundos,
    })
    if (error) {
      console.error('registrar_intento_compra', error)
      continue
    }
    if (data === false) return false
  }
  return true
}

/**
 * Verifica el captcha de Cloudflare Turnstile. Solo se exige si está configurado
 * el secreto TURNSTILE_SECRET_KEY (y la web tiene VITE_TURNSTILE_SITE_KEY).
 */
export async function captchaValido(token: string | undefined, ip: string | null): Promise<boolean> {
  const secreto = Deno.env.get('TURNSTILE_SECRET_KEY')
  if (!secreto) return true
  if (!token) return false
  try {
    const form = new FormData()
    form.append('secret', secreto)
    form.append('response', token)
    if (ip) form.append('remoteip', ip)
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(5000),
    })
    const r = (await res.json()) as { success?: boolean }
    return r.success === true
  } catch (err) {
    console.error('turnstile', err)
    return false
  }
}
