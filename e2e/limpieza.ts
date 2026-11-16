import { claveLocal, sql } from './helpers'

/**
 * Borra TODO lo que crean los tests (y la demo) en la base LOCAL: cuentas con
 * emails @e2e.fasttick / @test.fasttick / demo@fasttick.local y todos sus datos.
 * Nunca toca cuentas reales. Se ejecuta al terminar `pnpm test:e2e`.
 */
const FILTRO_CUENTAS = `email like '%@e2e.fasttick' or email like '%@test.fasttick' or email = 'demo@fasttick.local'`

const SQL_LIMPIEZA = `
begin;
create temp table _cuentas_test on commit drop as
  select id from auth.users where ${FILTRO_CUENTAS};

create temp table _eventos_test on commit drop as
  select id from public.events where productora_id in (select id from _cuentas_test);

delete from public.tickets where order_id in (
  select id from public.orders
   where event_id in (select id from _eventos_test) or vendedor_id in (select id from _cuentas_test));
delete from public.orders
 where event_id in (select id from _eventos_test) or vendedor_id in (select id from _cuentas_test);
delete from public.events where id in (select id from _eventos_test);
delete from public.credit_transactions where productora_id in (select id from _cuentas_test);
delete from public.payment_configs where user_id in (select id from _cuentas_test);
delete from auth.users where id in (select id from _cuentas_test);
commit;
`

const API = 'http://127.0.0.1:55421/storage/v1'

/** Los flyers se borran por la API de Storage (Supabase no permite borrarlos por SQL). */
async function borrarFlyers(ids: string[]) {
  if (ids.length === 0) return
  const key = claveLocal('SERVICE_ROLE_KEY')
  const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }
  const paths: string[] = []
  for (const id of ids) {
    const res = await fetch(`${API}/object/list/event-flyers`, { method: 'POST', headers, body: JSON.stringify({ prefix: id, limit: 1000 }) })
    if (!res.ok) continue
    const archivos = (await res.json()) as { name: string }[]
    paths.push(...archivos.map((a) => `${id}/${a.name}`))
  }
  if (paths.length > 0) {
    await fetch(`${API}/object/event-flyers`, { method: 'DELETE', headers, body: JSON.stringify({ prefixes: paths }) })
  }
}

export default async function limpieza() {
  const ids = sql(`select id from auth.users where ${FILTRO_CUENTAS}`).split('\n').filter(Boolean)
  await borrarFlyers(ids)
  sql(SQL_LIMPIEZA)
}
