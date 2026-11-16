import { createBrowserRouter, Navigate } from 'react-router'
import { RequireRole } from '@/components/RequireRole'
import { LoginPage } from '@/pages/auth/LoginPage'
import { RegisterPage } from '@/pages/auth/RegisterPage'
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
    ],
  },

  { path: '*', element: <NotFoundPage /> },
])
