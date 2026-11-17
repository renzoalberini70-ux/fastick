# FastTick

Ticketera de eventos con entradas QR. El comprador entra al link del evento, elige cantidad, pone su email y recibe sus QR. No necesita registrarse.

El contexto completo del proyecto (reglas de negocio, modelo de datos y convenciones) está en [CLAUDE.md](CLAUDE.md).

## Stack

React + Vite + TypeScript · Tailwind + shadcn/ui · Supabase (Postgres, Auth, RLS, Storage, Edge Functions, pg_cron, Vault) · Mercado Pago · Resend · Cloudflare Pages · Vitest + Playwright + pgTAP.

## Desarrollo local

Requisitos: Node 22 o superior, pnpm y Docker Desktop.

```bash
pnpm install
pnpm db:start                     # levanta Supabase local en Docker (puertos 5542x)
cp .env.example .env.local        # completar VITE_SUPABASE_ANON_KEY con PUBLISHABLE_KEY de `pnpm exec supabase status`
cp supabase/functions/.env.example supabase/functions/.env
pnpm dev                          # http://localhost:5173
```

| Servicio | URL |
|---|---|
| App | http://localhost:5173 |
| Supabase Studio | http://127.0.0.1:55423 |
| Mailpit (emails de prueba) | http://127.0.0.1:55424 |
| API | http://127.0.0.1:55421 |

En local, los pagos son **simulados** (`PAGOS_MOCK=true`) y los emails llegan a Mailpit.

### Crear el Superadmin

El usuario se registra normalmente en `/registro`. Después, desde el SQL editor de Studio:

```sql
select private.promover_a_superadmin('email@ejemplo.com');
```

### Login con Google (vendedores)

Viene deshabilitado en local porque requiere credenciales propias. Para habilitarlo, seguí las instrucciones del bloque `[auth.external.google]` de [supabase/config.toml](supabase/config.toml).

## Tests

```bash
pnpm test        # unitarios (Vitest)
pnpm test:db     # reglas de negocio en la base (pgTAP)
pnpm test:e2e    # flujos completos en navegador (Playwright, contra Supabase local)
pnpm typecheck && pnpm lint
```

## Migraciones

Están en [supabase/migrations/](supabase/migrations/), en orden. Para crear una nueva:

```bash
pnpm exec supabase migration new nombre_descriptivo
pnpm exec supabase migration up   # aplica en local
pnpm db:types                     # regenera src/types/database.ts
```

## Producción (checklist)

1. **Supabase:** crear el proyecto y correr `supabase link` y `supabase db push`. Después, `supabase functions deploy`.
2. **Secretos de Edge Functions** (`supabase secrets set ...`):
   - `SITE_URL`: dominio público, por ejemplo `https://fasttick.com`.
   - `PAGOS_MOCK=false` (**nunca** `true` en producción).
   - `RESEND_API_KEY`, `EMAIL_FROM` y `EMAIL_FROM_NAME`, con el dominio verificado en Resend.
   - `MP_ACCESS_TOKEN` y `MP_WEBHOOK_SECRET`: cuenta de FastTick, para la venta de créditos.
   - `MP_CLIENT_ID` y `MP_CLIENT_SECRET`: app de marketplace, para que las productoras conecten su cuenta.
   - `MP_COMISION_PORCENTAJE`: comisión por venta (default 0).
3. **Mercado Pago:**
   - Webhook (evento "Pagos"): `https://<proyecto>.supabase.co/functions/v1/mercado-pago-webhook`.
   - Redirect URI de OAuth: `https://<proyecto>.supabase.co/functions/v1/mp-oauth-callback`.
4. **Supabase Auth:**
   - `Site URL` y Redirect URLs con el dominio público.
   - Habilitar el proveedor Google, con credenciales de Google Cloud.
   - Confirmación de email activada.
5. **Cloudflare Pages:** conectar el repo de GitHub (Workers & Pages → Create → Pages → Connect to Git). Build: `pnpm build`, salida: `dist`. Las variables públicas `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` van en `.env.production` (build) y en `[vars]` de `wrangler.toml` (función de vista previa); con `wrangler.toml` el panel de Cloudflare solo acepta secretos. Probar local con `pnpm cf:dev`.
