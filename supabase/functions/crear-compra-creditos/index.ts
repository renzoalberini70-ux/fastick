// La productora elige un paquete → se crea la transacción PENDIENTE (RPC,
// como el usuario) → se devuelve la URL de pago (Mercado Pago o mock).

import { json, leerJson, preflight, siteUrl } from '../_shared/http.ts'
import { crearPreferencia, mercadoPagoConfigurado } from '../_shared/mercadopago.ts'
import { userClient } from '../_shared/supabase.ts'

Deno.serve(async (req) => {
  const pf = preflight(req)
  if (pf) return pf

  const usuario = await userClient(req)
  if (!usuario) return json({ ok: false, motivo: 'NO_AUTENTICADO' }, 401)

  const body = await leerJson<{ package_id?: string }>(req)
  if (!body?.package_id) return json({ ok: false, motivo: 'DATOS_INVALIDOS' }, 400)

  const { data, error } = await usuario.client.rpc('iniciar_compra_creditos', { p_package_id: body.package_id })
  if (error) {
    const sinPermiso = error.code === '42501'
    if (!sinPermiso) console.error('iniciar_compra_creditos', error)
    return json({ ok: false, motivo: sinPermiso ? 'SIN_PERMISO' : 'ERROR_INTERNO' }, sinPermiso ? 403 : 500)
  }

  const tx = data as { ok: boolean; transaction_id?: string; cantidad_creditos?: number; monto?: number; paquete?: string }
  if (!tx.ok || !tx.transaction_id) return json(tx)

  const volver = `${siteUrl()}/panel/creditos?compra=${tx.transaction_id}`

  if (mercadoPagoConfigurado()) {
    try {
      const url = await crearPreferencia({
        titulo: `FastTick — ${tx.cantidad_creditos} créditos`,
        monto: Number(tx.monto),
        externalReference: `creditos:${tx.transaction_id}`,
        backUrls: { success: volver, failure: volver, pending: volver },
      })
      return json({ ...tx, checkout_url: url })
    } catch (err) {
      console.error('Mercado Pago', err)
      return json({ ok: false, motivo: 'ERROR_PASARELA' }, 502)
    }
  }

  if (Deno.env.get('PAGOS_MOCK') === 'true') {
    return json({ ...tx, checkout_url: `${siteUrl()}/panel/creditos/checkout/${tx.transaction_id}` })
  }
  return json({ ok: false, motivo: 'COBRO_NO_CONFIGURADO' }, 501)
})
