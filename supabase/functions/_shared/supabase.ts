import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'

/**
 * Cliente con service_role: SOLO en Edge Functions (entorno confiable).
 * Saltea RLS, así que cada función valida por su cuenta quién puede hacer qué.
 */
export function adminClient(): SupabaseClient {
  return createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

/**
 * Cliente que actúa como el usuario que llamó a la función (respeta RLS y
 * auth.uid() en las RPC). Devuelve null si no vino un JWT de usuario válido.
 */
export async function userClient(req: Request): Promise<{ client: SupabaseClient; userId: string } | null> {
  const authHeader = req.headers.get('Authorization') ?? ''
  const token = authHeader.replace(/^Bearer\s+/i, '')
  if (!token) return null

  const client = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data, error } = await client.auth.getUser(token)
  if (error || !data.user) return null
  return { client, userId: data.user.id }
}
