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

/** Crea una preferencia de Checkout Pro y devuelve la URL de pago. */
export async function crearPreferencia(p: Preferencia): Promise<string> {
  const notificationUrl = `${Deno.env.get('SUPABASE_URL')}/functions/v1/mercado-pago-webhook`
  const res = await fetch(`${API}/checkout/preferences`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token()}`,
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
      // La reserva de entradas dura poco: que el link de pago no quede abierto días.
      expires: true,
      expiration_date_to: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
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
export async function obtenerPago(id: string): Promise<PagoMP> {
  const res = await fetch(`${API}/v1/payments/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${token()}` },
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

function compararSeguro(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}
