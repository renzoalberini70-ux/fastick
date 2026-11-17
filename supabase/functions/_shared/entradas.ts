import QRCode from 'npm:qrcode@1.5.4'
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'
import { enviarEmail, escapeHtml, type Adjunto } from './email.ts'
import { siteUrl } from './http.ts'

const ars = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' })
const fecha = new Intl.DateTimeFormat('es-AR', {
  dateStyle: 'full',
  timeStyle: 'short',
  timeZone: 'America/Argentina/Buenos_Aires',
})

interface OrdenParaEmail {
  id: string
  email: string
  access_token: string
  cantidad_entradas: number
  monto_total: number
  estado_pago: string
  events: { nombre: string; fecha: string; lugar: string | null }
  tickets: { codigo_qr: string }[]
}

/**
 * Envía al comprador el email con sus QR (uno por entrada, inline) y el link
 * de acceso. Se llama SIEMPRE después de confirmar la transacción.
 */
export async function enviarEntradas(admin: SupabaseClient, orderId: string): Promise<boolean> {
  const { data, error } = await admin
    .from('orders')
    .select('id, email, access_token, cantidad_entradas, monto_total, estado_pago, events(nombre, fecha, lugar), tickets(codigo_qr)')
    .eq('id', orderId)
    .single<OrdenParaEmail>()

  if (error || !data || data.estado_pago !== 'PAGADO') {
    console.error('No se pueden enviar entradas de la orden', orderId, error)
    return false
  }

  const link = `${siteUrl()}/entradas/${data.access_token}`
  const adjuntos: Adjunto[] = []
  const bloquesQr: string[] = []

  for (const [i, ticket] of data.tickets.entries()) {
    const dataUrl: string = await QRCode.toDataURL(ticket.codigo_qr, { width: 360, margin: 2, errorCorrectionLevel: 'M' })
    const cid = `qr-${i + 1}`
    adjuntos.push({
      filename: `entrada-${i + 1}.png`,
      content: dataUrl.replace(/^data:image\/png;base64,/, ''),
      contentType: 'image/png',
      contentId: cid,
    })
    bloquesQr.push(`
      <div style="display:inline-block;margin:8px;padding:12px;border:1px solid #e5e5e5;border-radius:12px;text-align:center">
        <img src="cid:${cid}" width="180" height="180" alt="QR entrada ${i + 1}" style="display:block" />
        <div style="font-size:13px;color:#555;margin-top:6px">Entrada ${i + 1} de ${data.tickets.length}</div>
        <div style="font-family:monospace;font-size:13px;letter-spacing:2px;color:#555;margin-top:2px">${codigoCorto(ticket.codigo_qr)}</div>
      </div>`)
  }

  const ev = data.events
  const html = `
  <div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;color:#111">
    <h1 style="font-size:22px">¡Tus entradas para ${escapeHtml(ev.nombre)}!</h1>
    <p style="margin:4px 0">📅 ${escapeHtml(fecha.format(new Date(ev.fecha)))}</p>
    ${ev.lugar ? `<p style="margin:4px 0">📍 ${escapeHtml(ev.lugar)}</p>` : ''}
    <p style="margin:12px 0">${data.cantidad_entradas} entrada(s) · Total ${ars.format(data.monto_total)}</p>
    <p>Mostrá cada QR en la puerta. Cada código se puede usar una sola vez.</p>
    <div style="text-align:center">${bloquesQr.join('')}</div>
    <p style="margin-top:24px">
      También podés ver y descargar tus entradas acá:<br/>
      <a href="${link}" style="display:inline-block;margin-top:8px;padding:10px 16px;background:#111;color:#fff;border-radius:8px;text-decoration:none">Ver mis entradas</a>
    </p>
    <p style="font-size:12px;color:#777;margin-top:24px">No compartas este email ni el link: quien los tenga puede usar tus entradas.</p>
  </div>`

  const ok = await enviarEmail({
    to: data.email,
    subject: `Tus entradas: ${ev.nombre}`,
    html,
    attachments: adjuntos,
  })

  if (ok) {
    await admin.from('orders').update({ entradas_enviadas_at: new Date().toISOString() }).eq('id', orderId)
  }
  return ok
}

interface ResultadoConfirmacion {
  ok: boolean
  motivo?: string
  order_id?: string
  access_token?: string
  email?: string
  productora_id?: string
  ya_confirmada?: boolean
}

/**
 * Confirma un pago online (fuente de verdad: webhook de la pasarela o el mock
 * en desarrollo). Transacción en la RPC; emails después de confirmar.
 */
export async function confirmarPago(
  admin: SupabaseClient,
  orderId: string,
  pagoExternoId: string,
): Promise<ResultadoConfirmacion> {
  const { data, error } = await admin.rpc('confirmar_orden_pagada', {
    p_order_id: orderId,
    p_pago_externo_id: pagoExternoId,
  })
  if (error) throw error
  const res = data as ResultadoConfirmacion

  if (res.ok && !res.ya_confirmada) {
    await enviarEntradas(admin, orderId)
  } else if (res.motivo === 'REEMBOLSO_PENDIENTE') {
    await notificarReembolsoPendiente(admin, orderId, res.productora_id)
  }
  return res
}

async function notificarReembolsoPendiente(admin: SupabaseClient, orderId: string, productoraId?: string) {
  const { data: destinatarios } = await admin
    .from('profiles')
    .select('email')
    .or(`rol.eq.SUPERADMIN${productoraId ? `,id.eq.${productoraId}` : ''}`)
    .eq('activo', true)

  for (const { email } of destinatarios ?? []) {
    await enviarEmail({
      to: email,
      subject: 'FastTick: pago recibido sin stock — reembolso pendiente',
      html: `<p>Llegó el pago de la orden <code>${escapeHtml(orderId)}</code> después de que venciera su reserva y ya no hay stock o créditos para emitir las entradas.</p>
             <p>La orden quedó en <strong>REEMBOLSO_PENDIENTE</strong>: hay que devolverle el dinero al comprador.</p>`,
    })
  }
}

/** Código corto para cargar la entrada a mano en la puerta (igual que codigoCorto del frontend). */
function codigoCorto(codigoQr: string): string {
  const base = codigoQr.replace(/-/g, '').slice(0, 8).toUpperCase()
  return `${base.slice(0, 4)}-${base.slice(4)}`
}
