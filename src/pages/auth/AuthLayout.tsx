import type { CSSProperties, ReactNode } from 'react'
import { Link } from 'react-router'
import { ChevronLeft, QrCode, ScanLine, Users } from 'lucide-react'
import { Logo } from '@/components/Logo'

const PUNTOS = [
  {
    icono: QrCode,
    titulo: 'Tu público compra sin registrarse',
    texto: 'Elige cantidad, pone su email y recibe sus QR al instante.',
  },
  {
    icono: ScanLine,
    titulo: 'La puerta, desde el celular',
    texto: 'Escaneá con la cámara y mirá en vivo cuánta gente ya entró.',
  },
  {
    icono: Users,
    titulo: 'Tu equipo, cada uno con su rol',
    texto: 'Invitá vendedores y personal de escaneo evento por evento.',
  },
]

/** Pantallas de acceso: panel de marca a la izquierda (escritorio) y formulario a la derecha. */
export function AuthLayout({
  titulo,
  descripcion,
  accion,
  children,
}: {
  titulo: string
  descripcion?: ReactNode
  /** Link secundario arriba a la derecha (por ejemplo, "Crear cuenta"). */
  accion?: { to: string; label: string }
  children: ReactNode
}) {
  return (
    <main className="grid min-h-dvh bg-black text-white lg:grid-cols-2">
      {/* Panel de marca */}
      <aside className="relative hidden overflow-hidden border-r border-white/8 bg-[linear-gradient(160deg,#151522,#0b0b12_55%,#09090f)] lg:flex lg:flex-col lg:justify-between lg:p-10 xl:p-12">
        <div aria-hidden="true" className="pointer-events-none absolute -top-40 -left-32 size-[36rem] rounded-full bg-primary/25 blur-[140px]" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 [background-image:radial-gradient(rgba(255,255,255,0.08)_1px,transparent_1.3px)] [background-size:22px_22px] [mask-image:radial-gradient(70%_60%_at_30%_40%,#000,transparent)]"
        />

        <Logo className="relative text-2xl" />

        <div className="relative max-w-md">
          <h2 className="anim-rise font-heading text-4xl leading-[1.05] font-bold tracking-[-0.03em] xl:text-[2.75rem]">
            Todo tu evento, desde la preventa <span className="text-uv">hasta la puerta.</span>
          </h2>
          <ul className="mt-10 space-y-6">
            {PUNTOS.map(({ icono: Icono, titulo: t, texto }, i) => (
              <li key={t} className="anim-rise flex gap-4" style={{ '--d': `${0.12 + i * 0.08}s` } as CSSProperties}>
                <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/5 text-uv">
                  <Icono className="size-5" aria-hidden="true" />
                </span>
                <span>
                  <span className="block font-semibold">{t}</span>
                  <span className="mt-0.5 block text-sm text-white/55">{texto}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-sm text-white/40">© FastTick · Entradas con QR, sin vueltas.</p>
      </aside>

      {/* Formulario */}
      <section className="flex flex-col px-4 py-6 sm:px-8">
        <div className="flex items-center justify-between text-sm">
          <Link to="/" className="flex items-center gap-1 text-white/60 transition-colors hover:text-white">
            <ChevronLeft className="size-4" aria-hidden="true" /> Volver
          </Link>
          {accion && (
            <Link to={accion.to} className="text-white/60 transition-colors hover:text-white">
              {accion.label}
            </Link>
          )}
        </div>

        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          <Logo className="mx-auto mb-8 text-2xl lg:hidden" />
          <h1 className="text-center font-heading text-3xl font-extrabold tracking-[-0.03em] sm:text-4xl">{titulo}</h1>
          {descripcion && <p className="mt-2 text-center text-sm text-white/55">{descripcion}</p>}
          <div className="mt-8">{children}</div>
        </div>
      </section>
    </main>
  )
}
