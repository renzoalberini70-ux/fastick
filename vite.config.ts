/// <reference types="vitest/config" />
import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  test: {
    // Unit tests. Los e2e (e2e/*.spec.ts) los corre Playwright.
    include: ['src/**/*.test.{ts,tsx}', 'netlify/**/*.test.ts'],
    environment: 'node',
  },
})
