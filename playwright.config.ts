import { defineConfig, devices } from '@playwright/test'

/**
 * E2E contra el Supabase LOCAL (pnpm exec supabase start).
 * Nunca correr contra producción: los tests crean usuarios y datos.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  // Al terminar, borra las cuentas y eventos de prueba (no toca cuentas reales).
  globalTeardown: './e2e/limpieza.ts',
  // La primera carga tras reiniciar Vite optimiza dependencias y puede tardar.
  expect: { timeout: 10_000 },
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'retain-on-failure',
    locale: 'es-AR',
    timezoneId: 'America/Argentina/Buenos_Aires',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'pnpm dev --port 5173 --strictPort',
    url: 'http://localhost:5173',
    reuseExistingServer: true,
    timeout: 60_000,
  },
})
