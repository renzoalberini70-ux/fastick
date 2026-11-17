import { useEffect, useRef, useState } from 'react'
import jsQR from 'jsqr'

// Lector de QR con la cámara trasera.
// - Usa el BarcodeDetector nativo cuando existe (Chrome/Android: rápido y sin costo de CPU).
// - Si no (Safari/iPhone, Firefox), decodifica cuadros del video con jsQR.
// getUserMedia solo funciona en HTTPS o en localhost.

type BarcodeDetectorLike = { detect: (fuente: CanvasImageSource) => Promise<{ rawValue: string }[]> }
type BarcodeDetectorCtor = {
  new (opts: { formats: string[] }): BarcodeDetectorLike
  getSupportedFormats?: () => Promise<string[]>
}

export type EstadoCamara = 'iniciando' | 'activa' | 'sin-permiso' | 'sin-camara' | 'inseguro' | 'error'

const INTERVALO_MS = 150 // ~6–7 lecturas por segundo: suficiente y no recalienta el celular
const LADO_MAX = 720 // jsQR: se escala el cuadro para que sea rápido

async function crearDetectorNativo(): Promise<BarcodeDetectorLike | null> {
  const Ctor = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector
  if (!Ctor) return null
  try {
    const formatos = (await Ctor.getSupportedFormats?.()) ?? ['qr_code']
    return formatos.includes('qr_code') ? new Ctor({ formats: ['qr_code'] }) : null
  } catch {
    return null
  }
}

/**
 * Abre la cámara en el <video> devuelto y llama a `onCodigo` con el texto de cada QR leído.
 * Mientras `pausado` es true sigue mostrando la imagen pero no lee (por ejemplo, con un resultado en pantalla).
 */
export function useCamaraQr(onCodigo: (texto: string) => void, pausado: boolean) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [estado, setEstado] = useState<EstadoCamara>('iniciando')
  const [intento, setIntento] = useState(0)

  // Refs para que el loop siempre use los valores actuales sin reiniciar la cámara.
  const onCodigoRef = useRef(onCodigo)
  const pausadoRef = useRef(pausado)
  useEffect(() => {
    onCodigoRef.current = onCodigo
    pausadoRef.current = pausado
  })

  useEffect(() => {
    let cancelado = false
    let stream: MediaStream | null = null
    let timer: number | undefined
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d', { willReadFrequently: true })

    async function iniciar() {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        setEstado(window.isSecureContext ? 'sin-camara' : 'inseguro')
        return
      }
      setEstado('iniciando')
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        })
      } catch (err) {
        const nombre = (err as DOMException).name
        setEstado(nombre === 'NotAllowedError' || nombre === 'SecurityError' ? 'sin-permiso' : nombre === 'NotFoundError' || nombre === 'OverconstrainedError' ? 'sin-camara' : 'error')
        return
      }
      if (cancelado) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      const video = videoRef.current
      if (!video) return
      video.srcObject = stream
      await video.play().catch(() => undefined)
      setEstado('activa')

      const nativo = await crearDetectorNativo()

      const leer = async () => {
        if (cancelado) return
        if (!pausadoRef.current && video.readyState >= 2 && video.videoWidth > 0) {
          try {
            let texto: string | null = null
            if (nativo) {
              const [codigo] = await nativo.detect(video)
              texto = codigo?.rawValue ?? null
            } else if (ctx) {
              const escala = Math.min(1, LADO_MAX / Math.max(video.videoWidth, video.videoHeight))
              canvas.width = Math.round(video.videoWidth * escala)
              canvas.height = Math.round(video.videoHeight * escala)
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
              const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
              texto = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' })?.data ?? null
            }
            if (texto && !cancelado && !pausadoRef.current) onCodigoRef.current(texto)
          } catch {
            // Un cuadro que no se pudo leer no es un error: se sigue con el próximo.
          }
        }
        timer = window.setTimeout(() => void leer(), INTERVALO_MS)
      }
      void leer()
    }

    void iniciar()
    return () => {
      cancelado = true
      window.clearTimeout(timer)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [intento])

  return { videoRef, estado, reintentar: () => setIntento((n) => n + 1) }
}
