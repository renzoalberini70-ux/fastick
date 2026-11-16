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
