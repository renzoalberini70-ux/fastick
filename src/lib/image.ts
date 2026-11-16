/**
 * Redimensiona una imagen en el navegador antes de subirla:
 * máximo 1200 px de ancho y 1500 px de alto, manteniendo proporción, en WebP.
 * Flyers livianos = vista previa rápida en WhatsApp/Instagram (og:image).
 */
export async function redimensionarFlyer(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const escala = Math.min(1, 1200 / bitmap.width, 1500 / bitmap.height)
  const ancho = Math.round(bitmap.width * escala)
  const alto = Math.round(bitmap.height * escala)

  const canvas = document.createElement('canvas')
  canvas.width = ancho
  canvas.height = alto
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('No se pudo procesar la imagen')
  ctx.drawImage(bitmap, 0, 0, ancho, alto)
  bitmap.close()

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('No se pudo procesar la imagen'))),
      'image/webp',
      0.85,
    )
  })
}
