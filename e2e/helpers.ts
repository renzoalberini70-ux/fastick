import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'

/** Ejecuta SQL contra el Postgres LOCAL de Supabase (contenedor Docker). Solo para tests. */
export function sql(query: string): string {
  return execFileSync('docker', ['exec', '-i', 'supabase_db_fastick', 'psql', '-U', 'postgres', '-d', 'postgres', '-tAq', '-v', 'ON_ERROR_STOP=1'], {
    input: query,
    encoding: 'utf8',
  }).trim()
}

const sq = (s: string) => `'${s.replaceAll("'", "''")}'`

/** Crea una productora con créditos y un evento publicado con una tanda. Devuelve el slug. */
export function crearEventoPublicado(opts: { creditos: number; stock: number; precio?: number; nombre?: string }): {
  slug: string
  productoraId: string
  eventId: string
} {
  const productoraId = randomUUID()
  const eventId = randomUUID()
  const slug = `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
  sql(`
    insert into auth.users (id, email) values (${sq(productoraId)}, ${sq(`${slug}@e2e.fasttick`)});
    update public.profiles set credit_balance = ${opts.creditos}, nombre = 'Productora E2E' where id = ${sq(productoraId)};
    insert into public.events (id, productora_id, nombre, fecha, lugar, slug, descripcion)
      values (${sq(eventId)}, ${sq(productoraId)}, ${sq(opts.nombre ?? 'Fiesta E2E')}, now() + interval '7 days', 'Club E2E', ${sq(slug)}, 'Descripción de prueba');
    insert into public.price_tiers (event_id, nombre, precio, cantidad_total, orden)
      values (${sq(eventId)}, 'General', ${opts.precio ?? 4000}, ${opts.stock}, 1);
    update public.events set estado = 'PUBLICADO' where id = ${sq(eventId)};
  `)
  return { slug, productoraId, eventId }
}

const API = 'http://127.0.0.1:55421'

export function claveLocal(nombre: 'SERVICE_ROLE_KEY' | 'PUBLISHABLE_KEY'): string {
  const env = execFileSync('pnpm', ['exec', 'supabase', 'status', '-o', 'env'], { encoding: 'utf8', shell: true })
  const linea = env.split('\n').find((l) => l.startsWith(`${nombre}=`))
  if (!linea) throw new Error(`No encontré ${nombre} en supabase status`)
  return linea.slice(nombre.length + 1).replace(/^"|"$/g, '').trim()
}

/**
 * Simula un usuario que entró con Google (no podemos hacer OAuth real en tests):
 * lo crea en Auth local, marca su proveedor como google y devuelve una sesión.
 */
export async function sesionGoogle(email: string): Promise<Record<string, unknown>> {
  const service = claveLocal('SERVICE_ROLE_KEY')
  const publishable = claveLocal('PUBLISHABLE_KEY')
  const password = `E2e-${randomUUID()}`

  const res = await fetch(`${API}/auth/v1/admin/users`, {
    method: 'POST',
    headers: { apikey: service, Authorization: `Bearer ${service}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, email_confirm: true, user_metadata: { full_name: 'Vendedor E2E' } }),
  })
  if (!res.ok) throw new Error(`No se pudo crear el usuario: ${await res.text()}`)
  // El alta por API admin cuenta como "email" y el trigger le creó perfil PRODUCTORA.
  // Un login real con Google NO crea perfil: lo dejamos igual que ese caso.
  sql(`
    update auth.users set raw_app_meta_data = '{"provider":"google","providers":["google"]}' where email = ${sq(email)};
    delete from public.profiles where email = ${sq(email)};
  `)

  const login = await fetch(`${API}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: publishable, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  if (!login.ok) throw new Error(`No se pudo iniciar sesión: ${await login.text()}`)
  return (await login.json()) as Record<string, unknown>
}

/** Clave de localStorage donde supabase-js guarda la sesión (proyecto local 127.0.0.1). */
export const STORAGE_KEY_SESION = 'sb-127-auth-token'

/** Busca en Mailpit local el último email enviado a `to`. */
export async function ultimoEmail(to: string): Promise<{ Subject: string; ID: string } | null> {
  const res = await fetch(`http://127.0.0.1:55424/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}&limit=1`)
  const data = (await res.json()) as { messages: { Subject: string; ID: string }[] }
  return data.messages[0] ?? null
}
