// Integración con Mercado Pago (cuenta de FastTick, para la venta de créditos).
// Secretos: MP_ACCESS_TOKEN y MP_WEBHOOK_SECRET (supabase secrets set ...).

const API = 'https://api.mercadopago.com'

export function mercadoPagoConfigurado(): boolean {
  return Boolean(Deno.env.get('MP_ACCESS_TOKEN'))
}

function token(): string {
  const t = Deno.env.get('MP_ACCESS_TOKEN')
  if (!t) throw new Error('MP_ACCESS_TOKEN no configurado')
  return t
}

export interface Preferencia {
  titulo: string
  monto: number
  /** "creditos:<uuid>" u "orden:<uuid>" — así el webhook sabe qué confirmar. */
  externalReference: string
  backUrls: { success: string; failure: string; pending: string }
  email?: string
}

export interface OpcionesVendedor {
  /** Access token de la productora (OAuth). Si falta, se usa la cuenta de FastTick. */
  accessToken: string
  /** Para que el webhook sepa con qué credenciales consultar el pago. */
  productoraId: string
  /** Comisión de FastTick en ARS (marketplace_fee). 0 = sin comisión. */
  comision: number
  /** Vencimiento del link de pago (alineado con la reserva). */
  expiraAt?: string
}

/** Crea una preferencia de Checkout Pro y devuelve la URL de pago. */
export async function crearPreferencia(p: Preferencia, vendedor?: OpcionesVendedor): Promise<string> {
  const base = `${Deno.env.get('SUPABASE_URL')}/functions/v1/mercado-pago-webhook`
  const notificationUrl = vendedor ? `${base}?productora=${vendedor.productoraId}` : base
  const res = await fetch(`${API}/checkout/preferences`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${vendedor?.accessToken ?? token()}`,
      'Content-Type': 'application/json',
      'X-Idempotency-Key': p.externalReference,
    },
    body: JSON.stringify({
      items: [{ title: p.titulo, quantity: 1, unit_price: p.monto, currency_id: 'ARS' }],
      external_reference: p.externalReference,
      notification_url: notificationUrl,
      back_urls: p.backUrls,
      auto_return: 'approved',
      payer: p.email ? { email: p.email } : undefined,
      marketplace_fee: vendedor && vendedor.comision > 0 ? vendedor.comision : undefined,
      // Que el link de pago no quede abierto más que la reserva (o 24 h para créditos).
      expires: true,
      expiration_date_to: vendedor?.expiraAt ?? new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    }),
  })
  if (!res.ok) throw new Error(`Mercado Pago preferencia ${res.status}: ${await res.text()}`)
  const data = (await res.json()) as { init_point: string }
  return data.init_point
}

export interface PagoMP {
  id: number
  status: 'approved' | 'pending' | 'in_process' | 'rejected' | 'cancelled' | 'refunded' | 'charged_back' | string
  external_reference: string | null
  transaction_amount: number
  currency_id: string
}

/** Consulta el pago a la API (nunca confiar en el body del webhook). */
export async function obtenerPago(id: string, accessToken?: string): Promise<PagoMP> {
  const res = await fetch(`${API}/v1/payments/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${accessToken ?? token()}` },
  })
  if (!res.ok) throw new Error(`Mercado Pago pago ${res.status}: ${await res.text()}`)
  return (await res.json()) as PagoMP
}

/**
 * Verifica la firma x-signature del webhook (HMAC-SHA256 con MP_WEBHOOK_SECRET).
 * Manifest: "id:<data.id>;request-id:<x-request-id>;ts:<ts>;"
 */
export async function firmaValida(req: Request, dataId: string): Promise<boolean> {
  const secret = Deno.env.get('MP_WEBHOOK_SECRET')
  const signature = req.headers.get('x-signature')
  const requestId = req.headers.get('x-request-id')
  if (!secret || !signature || !requestId) return false

  const partes = Object.fromEntries(
    signature.split(',').map((p) => {
      const [k, ...v] = p.trim().split('=')
      return [k, v.join('=')]
    }),
  )
  const ts = partes['ts']
  const v1 = partes['v1']
  if (!ts || !v1) return false

  // Rechazar notificaciones viejas (posible replay): 10 minutos de tolerancia.
  const tsMs = ts.length > 10 ? Number(ts) : Number(ts) * 1000
  if (!Number.isFinite(tsMs) || Math.abs(Date.now() - tsMs) > 10 * 60 * 1000) return false

  const id = /^[a-z0-9]+$/i.test(dataId) ? dataId.toLowerCase() : dataId
  const manifest = `id:${id};request-id:${requestId};ts:${ts};`

  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const firma = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(manifest)))
  const hex = Array.from(firma, (b) => b.toString(16).padStart(2, '0')).join('')

  return compararSeguro(hex, v1.toLowerCase())
}

// -----------------------------------------------------------------------------
// OAuth de marketplace: cada productora conecta su cuenta de Mercado Pago.
// Secretos de la aplicación de FastTick: MP_CLIENT_ID y MP_CLIENT_SECRET.
// -----------------------------------------------------------------------------

export function oauthConfigurado(): boolean {
  return Boolean(Deno.env.get('MP_CLIENT_ID') && Deno.env.get('MP_CLIENT_SECRET'))
}

export function redirectUriOAuth(): string {
  return `${Deno.env.get('SUPABASE_URL')}/functions/v1/mp-oauth-callback`
}

async function hmacHex(texto: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(Deno.env.get('MP_CLIENT_SECRET') ?? ''),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const firma = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(texto)))
  return Array.from(firma, (b) => b.toString(16).padStart(2, '0')).join('')
}

/** state firmado (anti-CSRF): "<productoraId>.<timestamp>.<hmac>". Vale 15 minutos. */
export async function crearState(productoraId: string): Promise<string> {
  const base = `${productoraId}.${Date.now()}`
  return `${base}.${await hmacHex(base)}`
}

export async function validarState(state: string): Promise<string | null> {
  const [productoraId, ts, firma] = state.split('.')
  if (!productoraId || !ts || !firma) return null
  if (Date.now() - Number(ts) > 15 * 60 * 1000) return null
  return compararSeguro(await hmacHex(`${productoraId}.${ts}`), firma) ? productoraId : null
}

export function urlAutorizacion(state: string): string {
  const u = new URL('https://auth.mercadopago.com.ar/authorization')
  u.searchParams.set('client_id', Deno.env.get('MP_CLIENT_ID') ?? '')
  u.searchParams.set('response_type', 'code')
  u.searchParams.set('platform_id', 'mp')
  u.searchParams.set('state', state)
  u.searchParams.set('redirect_uri', redirectUriOAuth())
  return u.toString()
}

export interface TokenOAuth {
  access_token: string
  refresh_token: string
  user_id: number
  expires_in: number
}

async function pedirToken(body: Record<string, string>): Promise<TokenOAuth> {
  const res = await fetch(`${API}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: Deno.env.get('MP_CLIENT_ID'),
      client_secret: Deno.env.get('MP_CLIENT_SECRET'),
      ...body,
    }),
  })
  if (!res.ok) throw new Error(`Mercado Pago OAuth ${res.status}: ${await res.text()}`)
  return (await res.json()) as TokenOAuth
}

export function canjearCodigo(code: string): Promise<TokenOAuth> {
  return pedirToken({ grant_type: 'authorization_code', code, redirect_uri: redirectUriOAuth() })
}

export function refrescarToken(refreshToken: string): Promise<TokenOAuth> {
  return pedirToken({ grant_type: 'refresh_token', refresh_token: refreshToken })
}

function compararSeguro(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}
