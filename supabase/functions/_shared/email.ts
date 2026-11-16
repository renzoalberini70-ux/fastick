// Envío de emails transaccionales.
// - Producción: Resend (RESEND_API_KEY).
// - Desarrollo local: Mailpit de Supabase (MAILPIT_URL) → http://127.0.0.1:55424
// - Sin ninguno configurado: se loguea y no se envía.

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

const FROM_EMAIL = Deno.env.get('EMAIL_FROM') ?? 'entradas@fasttick.com'
const FROM_NAME = Deno.env.get('EMAIL_FROM_NAME') ?? 'FastTick'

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
