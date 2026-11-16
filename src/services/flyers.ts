import { redimensionarFlyer } from '@/lib/image'
import { supabase } from '@/lib/supabase'

const BUCKET = 'event-flyers'

/** Sube el flyer a event-flyers/<productoraId>/<uuid>.<ext> y devuelve su URL pública. */
export async function subirFlyer(productoraId: string, file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('El flyer tiene que ser una imagen.')
  const blob = await redimensionarFlyer(file)
  // Algunos navegadores (Safari) no codifican WebP y devuelven PNG.
  const ext = blob.type === 'image/webp' ? 'webp' : 'png'
  const path = `${productoraId}/${crypto.randomUUID()}.${ext}`

  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, blob, { contentType: blob.type, cacheControl: '31536000' })
  if (error) throw error

  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
}

/**
 * Borra un flyer del bucket a partir de su URL pública. Si la URL no es de
 * nuestro bucket (o el archivo ya no existe) no hace nada. Nunca lanza error:
 * borrar la imagen vieja es limpieza, no debe frenar el guardado del evento.
 */
export async function borrarFlyer(urlPublica: string): Promise<void> {
  const marca = `/storage/v1/object/public/${BUCKET}/`
  const i = urlPublica.indexOf(marca)
  if (i === -1) return
  const path = decodeURIComponent(urlPublica.slice(i + marca.length).split('?')[0] ?? '')
  if (!path) return
  const { error } = await supabase.storage.from(BUCKET).remove([path])
  if (error) console.warn('No se pudo borrar el flyer anterior', error)
}
