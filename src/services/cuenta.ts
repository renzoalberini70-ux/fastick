import { supabase } from '@/lib/supabase'

/** Cambia el nombre del propio perfil (RLS + grant por columna: solo `nombre`). */
export async function actualizarNombre(userId: string, nombre: string): Promise<void> {
  const limpio = nombre.trim()
  if (limpio.length < 2) throw new Error('El nombre tiene que tener al menos 2 caracteres.')
  if (limpio.length > 120) throw new Error('El nombre puede tener hasta 120 caracteres.')
  const { error, count } = await supabase.from('profiles').update({ nombre: limpio }, { count: 'exact' }).eq('id', userId)
  if (error) throw error
  if (count === 0) throw new Error('No se pudo actualizar el nombre.')
}

/** Cambia la contraseña de la sesión actual (Supabase Auth). */
export async function cambiarContrasena(nueva: string): Promise<void> {
  if (nueva.length < 8) throw new Error('La contraseña debe tener al menos 8 caracteres.')
  const { error } = await supabase.auth.updateUser({ password: nueva })
  if (error) throw error
}
