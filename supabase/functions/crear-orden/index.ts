// Inicia una compra online: reserva stock + créditos (RPC crear_orden) y
// devuelve la URL de pago.
//
// - PAGOS_MOCK=true (desarrollo): checkout simulado en /checkout/:token.
// - Producción: Checkout Pro de Mercado Pago con la cuenta conectada de la
//   productora (el dinero va directo a ella; FastTick puede cobrar
//   marketplace_fee según MP_COMISION_PORCENTAJE).

import { comisionFastTick, tokenMercadoPagoProductora } from '../_shared/cobro.ts'
import { json, leerJson, preflight, siteUrl } from '../_shared/http.ts'
import { crearPreferencia } from '../_shared/mercadopago.ts'
import { captchaValido, dentroDelLimite, ipCliente } from '../_shared/proteccion.ts'
import { adminClient } from '../_shared/supabase.ts'

interface Body {
  slug?: string
  cantidad?: number
  email?: string
  /** Token de Cloudflare Turnstile (solo si el captcha está configurado). */
  captcha?: string
}

// Límites anti-acaparamiento (por ventana de 10 minutos).
const VENTANA_SEGUNDOS = 600
const MAX_POR_IP = Number(Deno.env.get('LIMITE_COMPRAS_POR_IP') ?? 12)
const MAX_POR_EMAIL = Number(Deno.env.get('LIMITE_COMPRAS_POR_EMAIL') ?? 6)

interface OrdenCreada {
  ok: boolean
  order_id?: string
  access_token?: string
  monto_total?: number
  reservada_hasta?: string
}

Deno.serve(async (req) => {
  const pf = preflight(req)
  if (pf) return pf
  if (req.method !== 'POST') return json({ ok: false, motivo: 'METODO_NO_PERMITIDO' }, 405)

  const body = await leerJson<Body>(req)
  if (!body?.slug || !body.email || !Number.isInteger(body.cantidad)) {
    return json({ ok: false, motivo: 'DATOS_INVALIDOS' }, 400)
  }

  const admin = adminClient()
  const mock = Deno.env.get('PAGOS_MOCK') === 'true'
  const ip = ipCliente(req)
  const email = body.email.trim().toLowerCase()

  // Anti-bots: captcha (si está configurado) y límite de pedidos por IP y por email.
  if (!(await captchaValido(body.captcha, ip))) return json({ ok: false, motivo: 'CAPTCHA_INVALIDO' })
  const permitido = await dentroDelLimite(admin, [
    ...(ip ? [{ clave: `ip:${ip}`, max: MAX_POR_IP, ventanaSegundos: VENTANA_SEGUNDOS }] : []),
    { clave: `email:${email}`, max: MAX_POR_EMAIL, ventanaSegundos: VENTANA_SEGUNDOS },
  ])
  if (!permitido) return json({ ok: false, motivo: 'DEMASIADOS_INTENTOS' })

  const { data: ev } = await admin
    .from('events')
    .select('id, productora_id, nombre')
    .eq('slug', body.slug)
    .eq('estado', 'PUBLICADO')
    .maybeSingle()
  if (!ev) return json({ ok: false, motivo: 'EVENTO_NO_DISPONIBLE' })

  // Sin método de cobro conectado no reservamos nada.
  const productoraId: string = ev.productora_id
  const nombreEvento: string = ev.nombre
  let tokenVendedor: string | null = null
  if (!mock) {
    tokenVendedor = await tokenMercadoPagoProductora(admin, ev.productora_id)
    if (!tokenVendedor) return json({ ok: false, motivo: 'COBRO_NO_CONFIGURADO' })
  }

  // Una sola reserva activa por email y evento: si vuelve a intentar, se libera la anterior
  // (si igual paga la vieja, el webhook la trata como pago tardío).
  await admin
    .from('orders')
    .update({ estado_pago: 'EXPIRADO' })
    .eq('event_id', ev.id)
    .eq('email', email)
    .eq('canal', 'ONLINE')
    .eq('estado_pago', 'PENDIENTE')

  const { data, error } = await admin.rpc('crear_orden', {
    p_slug: body.slug,
    p_cantidad: body.cantidad,
    p_email: email,
  })
  if (error) {
    console.error('crear_orden', error)
    return json({ ok: false, motivo: 'ERROR_INTERNO' }, 500)
  }

  const orden = data as OrdenCreada
  if (!orden.ok || !orden.order_id || !orden.access_token) return json(orden)

  if (mock) {
    return json({ ...orden, checkout_url: `${siteUrl()}/checkout/${orden.access_token}` })
  }

  try {
    const volver = `${siteUrl()}/entradas/${orden.access_token}`
    const monto = Number(orden.monto_total)
    const url = await crearPreferencia(
      {
        titulo: `${body.cantidad} × ${nombreEvento}`,
        monto,
        externalReference: `orden:${orden.order_id}`,
        backUrls: { success: volver, failure: volver, pending: volver },
        email,
      },
      {
        accessToken: tokenVendedor!,
        productoraId,
        comision: comisionFastTick(monto),
        expiraAt: orden.reservada_hasta,
      },
    )
    return json({ ...orden, checkout_url: url })
  } catch (err) {
    // Si no pudimos crear el pago, liberamos la reserva enseguida.
    console.error('Preferencia MP de orden', err)
    await admin.from('orders').update({ estado_pago: 'EXPIRADO' }).eq('id', orden.order_id).eq('estado_pago', 'PENDIENTE')
    return json({ ok: false, motivo: 'ERROR_PASARELA' }, 502)
  }
})
