import { createBrowserRouter, Navigate } from 'react-router'
import { RequireRole } from '@/components/RequireRole'
import { AdminLayout } from '@/pages/admin/AdminLayout'
import { AdminPaquetesPage } from '@/pages/admin/AdminPaquetesPage'
import { AdminProductorasPage } from '@/pages/admin/AdminProductorasPage'
import { AdminResumenPage } from '@/pages/admin/AdminResumenPage'
import { LoginPage } from '@/pages/auth/LoginPage'
import { RegisterPage } from '@/pages/auth/RegisterPage'
import { CreditsCheckoutMockPage } from '@/pages/dashboard/CreditsCheckoutMockPage'
import { CreditsPage } from '@/pages/dashboard/CreditsPage'
import { DashboardLayout } from '@/pages/dashboard/DashboardLayout'
import { EventDetailPage } from '@/pages/dashboard/EventDetailPage'
import { EventFormPage } from '@/pages/dashboard/EventFormPage'
import { EventsListPage } from '@/pages/dashboard/EventsListPage'
import { HomePage } from '@/pages/HomePage'
import { InicioPorRol } from '@/pages/InicioPorRol'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { CheckoutMockPage } from '@/pages/public/CheckoutMockPage'
import { EntradasPage } from '@/pages/public/EntradasPage'
import { EventPage } from '@/pages/public/EventPage'
import { SinAccesoPage } from '@/pages/SinAccesoPage'
import { AceptarInvitacionPage } from '@/pages/vendedor/AceptarInvitacionPage'
import { VendedorEventoPage } from '@/pages/vendedor/VendedorEventoPage'
import { VendedorEventosPage } from '@/pages/vendedor/VendedorEventosPage'
import { VendedorLayout } from '@/pages/vendedor/VendedorLayout'
import { VendedorLoginPage } from '@/pages/vendedor/VendedorLoginPage'

export const router = createBrowserRouter([
  { path: '/', element: <HomePage /> },

  // Público (comprador sin cuenta)
  { path: '/e/:slug', element: <EventPage /> },
  { path: '/checkout/:token', element: <CheckoutMockPage /> },
  { path: '/entradas/:token', element: <EntradasPage /> },

  { path: '/login', element: <LoginPage /> },
  { path: '/registro', element: <RegisterPage /> },
  { path: '/inicio', element: <InicioPorRol /> },
  { path: '/sin-acceso', element: <SinAccesoPage /> },

  {
    path: '/panel',
    element: (
      <RequireRole roles={['PRODUCTORA']}>
        <DashboardLayout />
      </RequireRole>
    ),
    children: [
      { index: true, element: <Navigate to="eventos" replace /> },
      { path: 'eventos', element: <EventsListPage /> },
      { path: 'eventos/nuevo', element: <EventFormPage /> },
      { path: 'eventos/:id', element: <EventDetailPage /> },
      { path: 'eventos/:id/editar', element: <EventFormPage /> },
      { path: 'creditos', element: <CreditsPage /> },
      { path: 'creditos/checkout/:id', element: <CreditsCheckoutMockPage /> },
    ],
  },

  {
    path: '/admin',
    element: (
      <RequireRole roles={['SUPERADMIN']}>
        <AdminLayout />
      </RequireRole>
    ),
    children: [
      { index: true, element: <AdminResumenPage /> },
      { path: 'productoras', element: <AdminProductorasPage /> },
      { path: 'paquetes', element: <AdminPaquetesPage /> },
    ],
  },

  // Vendedores (login exclusivo con Google)
  { path: '/vendedor/login', element: <VendedorLoginPage /> },
  { path: '/vendedor/invitacion/:token', element: <VendedorLoginPage /> },
  { path: '/vendedor/aceptar', element: <AceptarInvitacionPage /> },
  {
    path: '/vendedor',
    element: (
      <RequireRole roles={['VENDEDOR']}>
        <VendedorLayout />
      </RequireRole>
    ),
    children: [
      { index: true, element: <VendedorEventosPage /> },
      { path: 'eventos/:id', element: <VendedorEventoPage /> },
    ],
  },

  { path: '*', element: <NotFoundPage /> },
])
