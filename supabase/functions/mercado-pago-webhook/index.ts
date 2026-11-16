// Webhook de Mercado Pago — ÚNICA fuente de verdad para marcar pagos online.
// 1. Verifica la firma (x-signature) con MP_WEBHOOK_SECRET.
// 2. Consulta el pago a la API de MP (no se confía en el body).
// 3. Según external_reference confirma créditos u órdenes, de forma idempotente
//    (pago_externo_id único en la base).
// Responde 200 a todo lo que ya procesó o no le corresponde, para que MP no
// reintente; 500 solo ante errores transitorios (MP reintenta).

import { confirmarPago } from '../_shared/entradas.ts'
import { json } from '../_shared/http.ts'
import { firmaValida, obtenerPago } from '../_shared/mercadopago.ts'
import { adminClient } from '../_shared/supabase.ts'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ ok: false }, 405)

  const url = new URL(req.url)
  let body: { type?: string; action?: string; data?: { id?: string | number } } = {}
  try {
    body = await req.json()
  } catch {
    // MP a veces notifica solo por query string.
  }
  const tipo = url.searchParams.get('type') ?? url.searchParams.get('topic') ?? body.type
  const dataId = url.searchParams.get('data.id') ?? (body.data?.id != null ? String(body.data.id) : null)

  if (!dataId) return json({ ok: true, ignorado: 'sin data.id' })
  if (!(await firmaValida(req, dataId))) {
    console.warn('Webhook MP con firma inválida', { dataId })
    return json({ ok: false, motivo: 'FIRMA_INVALIDA' }, 401)
  }
  if (tipo !== 'payment') return json({ ok: true, ignorado: tipo })

  try {
    const pago = await obtenerPago(dataId)
    const [clase, id] = (pago.external_reference ?? '').split(':')
    if (!id || !UUID.test(id)) return json({ ok: true, ignorado: 'external_reference desconocida' })
    if (pago.currency_id !== 'ARS') {
      console.error('Pago en moneda distinta de ARS', pago.id, pago.currency_id)
      return json({ ok: true, ignorado: 'moneda' })
    }

    const admin = adminClient()
    const pagoId = String(pago.id)

    if (clase === 'creditos') {
      if (pago.status === 'approved') {
        const { data, error } = await admin.rpc('confirmar_compra_creditos', {
          p_transaction_id: id,
          p_pago_externo_id: pagoId,
          p_monto_pagado: pago.transaction_amount,
        })
        if (error) throw error
        return json(data)
      }
      if (pago.status === 'rejected' || pago.status === 'cancelled') {
        const { error } = await admin.rpc('rechazar_compra_creditos', { p_transaction_id: id })
        if (error) throw error
      }
      return json({ ok: true, estado: pago.status })
    }

    if (clase === 'orden') {
      if (pago.status === 'approved') return json(await confirmarPago(admin, id, pagoId))
      return json({ ok: true, estado: pago.status })
    }

    return json({ ok: true, ignorado: clase })
  } catch (err) {
    console.error('Webhook MP', err)
    return json({ ok: false, motivo: 'ERROR_TRANSITORIO' }, 500)
  }
})
