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

/** Busca en Mailpit local el último email enviado a `to`. */
export async function ultimoEmail(to: string): Promise<{ Subject: string; ID: string } | null> {
  const res = await fetch(`http://127.0.0.1:55424/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}&limit=1`)
  const data = (await res.json()) as { messages: { Subject: string; ID: string }[] }
  return data.messages[0] ?? null
}
