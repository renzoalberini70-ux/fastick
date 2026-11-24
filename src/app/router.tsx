import { createBrowserRouter, Navigate, Outlet } from 'react-router'
import { PantallaCarga } from '@/components/PantallaCarga'
import { RequireRole } from '@/components/RequireRole'
import { LoginPage } from '@/pages/auth/LoginPage'
import { RegisterPage } from '@/pages/auth/RegisterPage'
import { HomePage } from '@/pages/HomePage'
import { InicioPorRol } from '@/pages/InicioPorRol'
import { ErrorPage } from '@/pages/ErrorPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { CheckoutMockPage } from '@/pages/public/CheckoutMockPage'
import { EntradasPage } from '@/pages/public/EntradasPage'
import { EventPage } from '@/pages/public/EventPage'
import { SinAccesoPage } from '@/pages/SinAccesoPage'

// Las páginas públicas del comprador van en el bundle principal (compra rapidísima).
// Los paneles (productora, vendedor, superadmin) se cargan bajo demanda.

export const router = createBrowserRouter([
  {
    hydrateFallbackElement: <PantallaCarga />,
    // Errores de cualquier ruta (incluido un archivo de una versión vieja que ya no existe).
    errorElement: <ErrorPage />,
    children: [
      { path: '/', element: <HomePage /> },

      // Público (comprador sin cuenta)
      { path: '/e/:slug', element: <EventPage /> },
      { path: '/checkout/:token', element: <CheckoutMockPage /> },
      { path: '/entradas/:token', element: <EntradasPage /> },

      { path: '/privacidad', lazy: async () => ({ Component: (await import('@/pages/PrivacidadPage')).PrivacidadPage }) },
      { path: '/terminos', lazy: async () => ({ Component: (await import('@/pages/TerminosPage')).TerminosPage }) },
      { path: '/login', element: <LoginPage /> },
      { path: '/auth/google', lazy: async () => ({ Component: (await import('@/pages/auth/GoogleVueltaPage')).GoogleVueltaPage }) },
      { path: '/recuperar', lazy: async () => ({ Component: (await import('@/pages/auth/RecuperarPage')).RecuperarPage }) },
      { path: '/restablecer', lazy: async () => ({ Component: (await import('@/pages/auth/RestablecerPage')).RestablecerPage }) },
      { path: '/registro', element: <RegisterPage /> },
      // Vuelta de Google al registrar una productora: pide el nombre y crea el perfil.
      { path: '/registro/google', lazy: async () => ({ Component: (await import('@/pages/auth/RegistroGooglePage')).RegistroGooglePage }) },
      { path: '/inicio', element: <InicioPorRol /> },
      // Cuentas con varios paneles (productora + vendedor/escaneo para otras productoras).
      { path: '/elegir', lazy: async () => ({ Component: (await import('@/pages/ElegirPanelPage')).ElegirPanelPage }) },
      { path: '/sin-acceso', element: <SinAccesoPage /> },

      {
        path: '/panel',
        element: (
          <RequireRole roles={['PRODUCTORA']}>
            <Outlet />
          </RequireRole>
        ),
        children: [
          {
            lazy: async () => ({ Component: (await import('@/pages/dashboard/DashboardLayout')).DashboardLayout }),
            children: [
              { index: true, element: <Navigate to="eventos" replace /> },
              { path: 'eventos', lazy: async () => ({ Component: (await import('@/pages/dashboard/EventsListPage')).EventsListPage }) },
              { path: 'eventos/nuevo', lazy: async () => ({ Component: (await import('@/pages/dashboard/EventFormPage')).EventFormPage }) },
              { path: 'eventos/:id', lazy: async () => ({ Component: (await import('@/pages/dashboard/EventDetailPage')).EventDetailPage }) },
              { path: 'eventos/:id/editar', lazy: async () => ({ Component: (await import('@/pages/dashboard/EventFormPage')).EventFormPage }) },
              {
                path: 'eventos/:id/dashboard',
                lazy: async () => ({ Component: (await import('@/pages/dashboard/EventDashboardPage')).EventDashboardPage }),
              },
              { path: 'creditos', lazy: async () => ({ Component: (await import('@/pages/dashboard/CreditsPage')).CreditsPage }) },
              { path: 'cuenta', lazy: async () => ({ Component: (await import('@/pages/CuentaPage')).CuentaPage }) },
              { path: 'cobro', lazy: async () => ({ Component: (await import('@/pages/dashboard/CobroPage')).CobroPage }) },
              {
                path: 'creditos/checkout/:id',
                lazy: async () => ({ Component: (await import('@/pages/dashboard/CreditsCheckoutMockPage')).CreditsCheckoutMockPage }),
              },
            ],
          },
        ],
      },

      {
        path: '/admin',
        element: (
          <RequireRole roles={['SUPERADMIN']}>
            <Outlet />
          </RequireRole>
        ),
        children: [
          {
            lazy: async () => ({ Component: (await import('@/pages/admin/AdminLayout')).AdminLayout }),
            children: [
              { index: true, lazy: async () => ({ Component: (await import('@/pages/admin/AdminResumenPage')).AdminResumenPage }) },
              { path: 'productoras', lazy: async () => ({ Component: (await import('@/pages/admin/AdminProductorasPage')).AdminProductorasPage }) },
              { path: 'cuenta', lazy: async () => ({ Component: (await import('@/pages/CuentaPage')).CuentaPage }) },
              { path: 'paquetes', lazy: async () => ({ Component: (await import('@/pages/admin/AdminPaquetesPage')).AdminPaquetesPage }) },
            ],
          },
        ],
      },

      // Vendedores (login exclusivo con Google)
      { path: '/vendedor/login', lazy: async () => ({ Component: (await import('@/pages/vendedor/VendedorLoginPage')).VendedorLoginPage }) },
      {
        path: '/vendedor/invitacion/:token',
        lazy: async () => ({ Component: (await import('@/pages/vendedor/VendedorLoginPage')).VendedorLoginPage }),
      },
      {
        path: '/vendedor/aceptar',
        lazy: async () => ({ Component: (await import('@/pages/vendedor/AceptarInvitacionPage')).AceptarInvitacionPage }),
      },
      {
        path: '/vendedor',
        element: (
          // Una productora también puede vender para otras (con invitación aceptada; lo valida RLS).
          <RequireRole roles={['VENDEDOR', 'PRODUCTORA']}>
            <Outlet />
          </RequireRole>
        ),
        children: [
          {
            lazy: async () => ({ Component: (await import('@/pages/vendedor/VendedorLayout')).VendedorLayout }),
            children: [
              { index: true, lazy: async () => ({ Component: (await import('@/pages/vendedor/VendedorEventosPage')).VendedorEventosPage }) },
              { path: 'eventos/:id', lazy: async () => ({ Component: (await import('@/pages/vendedor/VendedorEventoPage')).VendedorEventoPage }) },
              { path: 'cuenta', lazy: async () => ({ Component: (await import('@/pages/CuentaPage')).CuentaPage }) },
            ],
          },
        ],
      },

      // Personal de escaneo (rol ESCANER, login exclusivo con Google; acepta en /vendedor/aceptar)
      {
        path: '/escaner/invitacion/:token',
        lazy: async () => ({ Component: (await import('@/pages/vendedor/VendedorLoginPage')).VendedorLoginPage }),
      },
      { path: '/escaner/login', lazy: async () => ({ Component: (await import('@/pages/vendedor/VendedorLoginPage')).VendedorLoginPage }) },
      {
        path: '/escaner',
        element: (
          // Escáneres, y vendedores/productoras invitados a escanear (eventos_para_escanear filtra en la base).
          <RequireRole roles={['ESCANER', 'VENDEDOR', 'PRODUCTORA']}>
            <Outlet />
          </RequireRole>
        ),
        children: [
          {
            lazy: async () => ({ Component: (await import('@/pages/escaner/EscanerLayout')).EscanerLayout }),
            children: [
              { index: true, lazy: async () => ({ Component: (await import('@/pages/escaner/EscanerEventosPage')).EscanerEventosPage }) },
            ],
          },
        ],
      },

      // Escáner de entradas a pantalla completa: productora, vendedor o escáner del evento (la base valida el permiso).
      {
        path: '/escanear/:eventId',
        element: (
          <RequireRole roles={['PRODUCTORA', 'VENDEDOR', 'ESCANER']}>
            <Outlet />
          </RequireRole>
        ),
        children: [{ index: true, lazy: async () => ({ Component: (await import('@/pages/escaner/EscanearPage')).EscanearPage }) }],
      },

      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
