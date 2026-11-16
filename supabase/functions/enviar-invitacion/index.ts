// Envía el email de invitación a un vendedor. La llama la productora después
// de crear la invitación. La lectura se hace con el cliente del USUARIO, así que
// RLS garantiza que solo la productora dueña del evento puede dispararlo.

import { enviarEmail, escapeHtml } from '../_shared/email.ts'
import { json, leerJson, preflight, siteUrl } from '../_shared/http.ts'
import { userClient } from '../_shared/supabase.ts'

interface Invitacion {
  token: string
  email: string
  estado: string
  events: { nombre: string; fecha: string }
}

Deno.serve(async (req) => {
  const pf = preflight(req)
  if (pf) return pf

  const usuario = await userClient(req)
  if (!usuario) return json({ ok: false, motivo: 'NO_AUTENTICADO' }, 401)

  const body = await leerJson<{ event_id?: string; email?: string }>(req)
  if (!body?.event_id || !body.email) return json({ ok: false, motivo: 'DATOS_INVALIDOS' }, 400)

  const { data: inv } = await usuario.client
    .from('event_vendedores')
    .select('token, email, estado, events(nombre, fecha)')
    .eq('event_id', body.event_id)
    .eq('email', body.email.trim().toLowerCase())
    .maybeSingle<Invitacion>()

  if (!inv || inv.estado !== 'PENDIENTE') return json({ ok: false, motivo: 'INVITACION_INEXISTENTE' }, 404)

  const { data: perfil } = await usuario.client.from('profiles').select('nombre').eq('id', usuario.userId).single()
  const productora = perfil?.nombre ?? 'Una productora'
  const link = `${siteUrl()}/vendedor/invitacion/${inv.token}`

  const ok = await enviarEmail({
    to: inv.email,
    subject: `${productora} te invitó a vender entradas de ${inv.events.nombre}`,
    html: `
      <div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;color:#111">
        <h1 style="font-size:20px">Te invitaron a vender entradas</h1>
        <p><strong>${escapeHtml(productora)}</strong> te invitó a vender entradas de
           <strong>${escapeHtml(inv.events.nombre)}</strong> con FastTick.</p>
        <p>Ingresá con tu cuenta de Google <strong>${escapeHtml(inv.email)}</strong> (tiene que ser este mismo email).</p>
        <p><a href="${link}" style="display:inline-block;padding:10px 16px;background:#111;color:#fff;border-radius:8px;text-decoration:none">Aceptar invitación</a></p>
      </div>`,
  })
  return json({ ok })
})
