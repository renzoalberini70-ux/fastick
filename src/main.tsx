import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from 'react-router'
import { Toaster } from '@/components/ui/sonner'
import { AuthProvider } from '@/app/AuthProvider'
import { router } from '@/app/router'
import { recargarPorVersionNueva } from '@/lib/versionNueva'
import './index.css'

// Si se publicó una versión nueva con la pestaña abierta, los archivos viejos ya no existen:
// Vite avisa con este evento y recargamos una vez para traer la versión nueva.
window.addEventListener('vite:preloadError', (event) => {
  if (recargarPorVersionNueva()) event.preventDefault()
})

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, refetchOnWindowFocus: true, retry: 1 },
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
        <Toaster richColors position="top-center" />
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
)
