import { Link, Navigate } from 'react-router'
import { ChevronRight, Building2, ScanLine, ShieldCheck, Ticket } from 'lucide-react'
import { useAuth } from '@/app/auth-context'
import { rutaInicial } from '@/app/rutas'
import { usePaneles } from '@/app/usePaneles'
import { PantallaCarga } from '@/components/PantallaCarga'
import type { Panel } from '@/services/paneles'
import { AuthLayout } from './auth/AuthLayout'

const ICONOS: Record<Panel['clave'], typeof Ticket> = {
  admin: ShieldCheck,
  productora: Building2,
  vendedor: Ticket,
  escaner: ScanLine,
}

/** /elegir — si la cuenta tiene más de un panel (productora, vendedor, escaneo), elige con cuál entrar. */
export function ElegirPanelPage() {
  const { session, profile, loading } = useAuth()
  const { paneles, cargando } = usePaneles()

  if (loading) return <PantallaCarga />
  if (!session) return <Navigate to="/login" replace />
  if (!profile) return <Navigate to="/inicio" replace />
  if (!profile.activo) return <Navigate to="/sin-acceso" replace />
  if (cargando) return <PantallaCarga />
  if (paneles.length === 0) return <Navigate to={rutaInicial(profile.rol)} replace />
  if (paneles.length === 1) return <Navigate to={paneles[0].ruta} replace />

  return (
    <AuthLayout titulo="¿Con qué panel entrás?" descripcion="Tu cuenta tiene más de un uso. Podés cambiar cuando quieras desde el menú.">
      <ul className="space-y-3">
        {paneles.map((panel) => {
          const Icono = ICONOS[panel.clave]
          return (
            <li key={panel.clave}>
              <Link
                to={panel.ruta}
                className="flex items-center gap-4 rounded-2xl border border-white/12 bg-white/[0.03] p-4 transition-colors outline-none hover:bg-white/[0.07] focus-visible:ring-3 focus-visible:ring-ring/60"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-uv">
                  <Icono className="size-5" />
                </span>
                <span className="flex-1">
                  <span className="block font-semibold text-white">
                    {panel.clave === 'productora' && profile.nombre ? profile.nombre : panel.titulo}
                  </span>
                  <span className="block text-sm text-white/55">{panel.descripcion}</span>
                </span>
                <ChevronRight className="size-4 text-white/45" />
              </Link>
            </li>
          )
        })}
      </ul>
      <p className="mt-6 text-center text-xs text-white/45">Sesión iniciada como {session.user.email}</p>
    </AuthLayout>
  )
}
