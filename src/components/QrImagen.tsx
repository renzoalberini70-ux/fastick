import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

/** Muestra un QR. Solo visualización: la validación real se hace en el backend al escanear. */
export function QrImagen({ valor, size = 240, alt }: { valor: string; size?: number; alt: string }) {
  const [src, setSrc] = useState<string | null>(null)

  useEffect(() => {
    let activo = true
    QRCode.toDataURL(valor, { width: size * 2, margin: 2, errorCorrectionLevel: 'M' }).then((url) => {
      if (activo) setSrc(url)
    })
    return () => {
      activo = false
    }
  }, [valor, size])

  if (!src) return <div style={{ width: size, height: size }} className="animate-pulse rounded-lg bg-muted" />
  return <img src={src} width={size} height={size} alt={alt} className="rounded-lg" />
}

export async function descargarQr(valor: string, nombreArchivo: string) {
  const url = await QRCode.toDataURL(valor, { width: 800, margin: 3, errorCorrectionLevel: 'M' })
  const a = document.createElement('a')
  a.href = url
  a.download = nombreArchivo
  a.click()
}
