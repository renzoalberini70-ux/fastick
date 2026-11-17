// Envío de emails transaccionales. Se usa el primero que esté configurado:
// 1. Resend (RESEND_API_KEY) — producción, con dominio propio verificado.
// 2. SMTP (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS) — p. ej. Gmail con contraseña de aplicación.
// 3. Mailpit local de Supabase (MAILPIT_URL) → http://127.0.0.1:55424
// Sin ninguno configurado: se loguea y no se envía.

import nodemailer from 'npm:nodemailer@6.9.16'

export interface Adjunto {
  filename: string
  /** Contenido en base64 */
  content: string
  contentType: string
  /** Para imágenes inline: <img src="cid:ID"> */
  contentId?: string
}

export interface Email {
  to: string
  subject: string
  html: string
  attachments?: Adjunto[]
}

const FROM_EMAIL = Deno.env.get('EMAIL_FROM') || 'entradas@fasttick.com'
const FROM_NAME = Deno.env.get('EMAIL_FROM_NAME') || 'FastTick'

export async function enviarEmail(email: Email): Promise<boolean> {
  const resendKey = Deno.env.get('RESEND_API_KEY')
  const mailpitUrl = Deno.env.get('MAILPIT_URL')

  try {
    if (resendKey) {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: `${FROM_NAME} <${FROM_EMAIL}>`,
          to: [email.to],
          subject: email.subject,
          html: email.html,
          attachments: email.attachments?.map((a) => ({
            filename: a.filename,
            content: a.content,
            content_type: a.contentType,
            content_id: a.contentId,
          })),
        }),
      })
      if (!res.ok) console.error('Resend error', res.status, await res.text())
      return res.ok
    }

    const smtpHost = Deno.env.get('SMTP_HOST')
    const smtpUser = Deno.env.get('SMTP_USER')
    const smtpPass = Deno.env.get('SMTP_PASS')
    if (smtpHost) {
      const puerto = Number(Deno.env.get('SMTP_PORT') ?? '465')
      const transporte = nodemailer.createTransport({
        host: smtpHost,
        port: puerto,
        // 465 = SSL directo (Supabase en la nube bloquea el 587).
        secure: puerto === 465,
        auth: smtpUser && smtpPass ? { user: smtpUser, pass: smtpPass } : undefined,
      })
      await transporte.sendMail({
        // Gmail exige que el remitente sea la propia cuenta.
        from: `${FROM_NAME} <${Deno.env.get('EMAIL_FROM') || smtpUser || FROM_EMAIL}>`,
        to: email.to,
        subject: email.subject,
        html: email.html,
        attachments: email.attachments?.map((a) => ({
          filename: a.filename,
          content: a.content,
          encoding: 'base64',
          contentType: a.contentType,
          cid: a.contentId,
        })),
      })
      return true
    }

    if (mailpitUrl) {
      const res = await fetch(`${mailpitUrl.replace(/\/$/, '')}/api/v1/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          From: { Email: FROM_EMAIL, Name: FROM_NAME },
          To: [{ Email: email.to }],
          Subject: email.subject,
          HTML: email.html,
          Attachments: email.attachments?.map((a) => ({
            Filename: a.filename,
            Content: a.content,
            ContentType: a.contentType,
            ContentID: a.contentId,
          })),
        }),
      })
      if (!res.ok) console.error('Mailpit error', res.status, await res.text())
      return res.ok
    }

    console.warn(`[email no configurado] Para: ${email.to} — ${email.subject}`)
    return false
  } catch (err) {
    console.error('Error enviando email', err)
    return false
  }
}

export function escapeHtml(texto: string): string {
  return texto
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}
