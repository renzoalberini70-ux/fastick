import { useEffect, useRef } from 'react'
import { TURNSTILE_SITE_KEY } from '@/lib/captcha'

interface TurnstileApi {
  render: (el: HTMLElement, opciones: Record<string, unknown>) => string
  reset: (id: string) => void
  remove: (id: string) => void
}

declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
let carga: Promise<TurnstileApi> | null = null

function cargarTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile)
  carga ??= new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = SCRIPT
    s.async = true
    s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('turnstile')))
    s.onerror = () => {
      carga = null
      reject(new Error('No se pudo cargar el captcha'))
    }
    document.head.appendChild(s)
  })
  return carga
}

/**
 * Captcha de Cloudflare Turnstile (casi siempre invisible: solo pide un clic si sospecha).
 * Cambiar `reinicio` fuerza un token nuevo (cada token sirve para un solo intento).
 */
export function Turnstile({ onToken, reinicio = 0 }: { onToken: (token: string | null) => void; reinicio?: number }) {
  const caja = useRef<HTMLDivElement>(null)
  const widget = useRef<string | null>(null)
  const callback = useRef(onToken)
  useEffect(() => {
    callback.current = onToken
  })

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || !caja.current) return
    let activo = true
    cargarTurnstile()
      .then((ts) => {
        if (!activo || !caja.current) return
        widget.current = ts.render(caja.current, {
          sitekey: TURNSTILE_SITE_KEY,
          theme: 'dark',
          language: 'es',
          size: 'flexible',
          callback: (t: string) => callback.current(t),
          'expired-callback': () => callback.current(null),
          'error-callback': () => callback.current(null),
        })
      })
      .catch(() => callback.current(null))
    return () => {
      activo = false
      if (widget.current) window.turnstile?.remove(widget.current)
      widget.current = null
    }
  }, [])

  useEffect(() => {
    if (reinicio > 0 && widget.current) {
      callback.current(null)
      window.turnstile?.reset(widget.current)
    }
  }, [reinicio])

  if (!TURNSTILE_SITE_KEY) return null
  return <div ref={caja} className="min-h-[65px]" />
}
