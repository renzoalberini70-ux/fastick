import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'
import { urlAccesible } from './urlLocal'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Faltan VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY en el .env')
}

// Solo URL + clave anon/publishable. Nunca service_role en el frontend.
// urlAccesible: en desarrollo, permite abrir la app desde el celular por la IP de la compu.
export const supabase = createClient<Database>(urlAccesible(supabaseUrl), supabaseAnonKey)
