/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string
  readonly VITE_SUPABASE_ANON_KEY: string
  /** Clave pública de Cloudflare Turnstile (opcional: sin ella no hay captcha). */
  readonly VITE_TURNSTILE_SITE_KEY?: string
  /** ID de cliente OAuth de Google (público). Con él, el login con Google vuelve a la propia web. */
  readonly VITE_GOOGLE_CLIENT_ID?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
