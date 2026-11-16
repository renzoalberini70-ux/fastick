import { ArrowRight, Mail, QrCode, Timer, Users, Zap } from 'lucide-react'
import { ButtonLink } from '@/components/ButtonLink'
import { Logo } from '@/components/Logo'

export function HomePage() {
  return (
    <main className="min-h-screen overflow-x-hidden bg-background">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5">
        <Logo />
        <nav className="flex items-center gap-2">
          <ButtonLink variant="ghost" to="/login">
            Ingresar
          </ButtonLink>
          <ButtonLink to="/registro" className="hidden sm:inline-flex">
            Crear cuenta
          </ButtonLink>
        </nav>
      </header>

      {/* Hero */}
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-10 pb-20 lg:grid-cols-[1.1fr_0.9fr] lg:pt-16">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-uv/30 bg-uv/10 px-3 py-1 text-xs font-semibold text-uv">
            <Zap className="size-3.5" /> Entradas con QR para productoras
          </span>
          <h1 className="mt-5 text-5xl leading-[0.95] font-extrabold sm:text-6xl lg:text-7xl">
            Vendé entradas en <span className="resaltado">segundos</span>, no en formularios.
          </h1>
          <p className="mt-6 max-w-xl text-lg text-muted-foreground">
            Tu público entra al link, elige cuántas, pone su email y listo. Sin registrarse, sin vueltas. Los QR llegan al instante.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <ButtonLink size="lg" to="/registro" className="h-12 px-6 text-base">
              Empezar a vender <ArrowRight />
            </ButtonLink>
            <ButtonLink size="lg" variant="outline" to="/login" className="h-12 px-6 text-base">
              Ya tengo cuenta
            </ButtonLink>
          </div>
          <p className="mt-4 font-marker text-lg text-uv">Pagás solo por las entradas que vendés.</p>
        </div>

        <EntradaMuestra />
      </section>

      {/* Beneficios */}
      <section className="mx-auto max-w-6xl px-4 pb-20">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Timer, titulo: 'Compra exprés', texto: 'Cantidad + email y pagar. Sin cuentas ni contraseñas para tu público.' },
            { icon: QrCode, titulo: 'Un QR por entrada', texto: 'Códigos únicos, de un solo uso. Imposibles de duplicar.' },
            { icon: Mail, titulo: 'Directo al mail', texto: 'Las entradas llegan al instante, con un link para verlas siempre.' },
            { icon: Users, titulo: 'Vendedores', texto: 'Sumá gente que venda en efectivo y seguí cada venta por separado.' },
          ].map(({ icon: Icon, titulo, texto }) => (
            <div key={titulo} className="rounded-2xl border bg-card p-6 transition-transform hover:-translate-y-0.5">
              <span className="grid size-10 place-items-center rounded-xl bg-secondary">
                <Icon className="size-5" />
              </span>
              <h2 className="mt-4 text-lg font-bold">{titulo}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{texto}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Cómo funciona */}
      <section className="mx-auto max-w-6xl px-4 pb-20">
        <h2 className="text-3xl font-extrabold sm:text-4xl">Así de simple</h2>
        <ol className="mt-8 grid gap-6 sm:grid-cols-3">
          {[
            ['Creá tu evento', 'Nombre, fecha, flyer y tandas de precio. Preventa, 1ra, 2da… se activan solas.'],
            ['Compartí el link', 'Mandalo por WhatsApp o Instagram: se ve con tu flyer y el nombre del evento.'],
            ['Vendé y controlá', 'Mirá cada venta en tiempo real, online y de tus vendedores.'],
          ].map(([titulo, texto], i) => (
            <li key={titulo} className="relative rounded-2xl border bg-card p-6">
              <span className="font-heading text-5xl font-extrabold text-uv/20">0{i + 1}</span>
              <h3 className="mt-2 text-xl font-bold">{titulo}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{texto}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* CTA final */}
      <section className="px-4 pb-16">
        <div className="mx-auto max-w-6xl overflow-hidden rounded-3xl bg-primary px-6 py-14 text-center text-primary-foreground sm:px-12">
          <h2 className="text-4xl font-extrabold sm:text-5xl">
            Tu próximo evento, <span className="text-fluo">agotado</span>.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-primary-foreground/70">Creá tu cuenta gratis y publicá tu primer evento hoy.</p>
          <ButtonLink to="/registro" size="lg" className="mt-8 h-12 bg-fluo px-6 text-base text-fluo-foreground hover:bg-fluo/90">
            Registrá tu productora <ArrowRight />
          </ButtonLink>
        </div>
      </section>

      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 border-t px-4 py-8 text-sm text-muted-foreground">
        <Logo className="text-base" />
        <span>FastTick · Entradas con QR</span>
      </footer>
    </main>
  )
}

/** Entrada ilustrativa (decorativa) para el hero. */
function EntradaMuestra() {
  return (
    <div className="relative mx-auto w-full max-w-sm" aria-hidden="true">
      <div className="absolute -inset-6 -z-10 rounded-[2.5rem] bg-uv/15 blur-2xl" />
      <div className="rotate-2 rounded-3xl border bg-card shadow-[0_24px_60px_-28px_rgba(60,40,10,0.35)]">
        <div className="rounded-t-3xl bg-primary p-6 text-primary-foreground">
          <p className="text-xs font-semibold tracking-widest text-fluo uppercase">Sábado · 23:30</p>
          <p className="mt-2 font-heading text-3xl leading-none font-extrabold">Noche de Verano</p>
          <p className="mt-2 text-sm text-primary-foreground/70">Club del Río · Preventa</p>
        </div>
        <div className="relative">
          <span className="absolute top-0 -left-3 size-6 -translate-y-1/2 rounded-full bg-background" />
          <span className="absolute top-0 -right-3 size-6 -translate-y-1/2 rounded-full bg-background" />
          <div className="talon mx-6" />
        </div>
        <div className="flex items-center gap-5 p-6">
          <QrDecorativo />
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">Entrada 1 de 2</p>
            <p className="font-heading text-2xl font-extrabold">$ 12.000</p>
            <span className="inline-block rounded-full bg-fluo px-2.5 py-0.5 text-xs font-bold text-fluo-foreground">Válida</span>
          </div>
        </div>
      </div>
    </div>
  )
}

function QrDecorativo() {
  // Patrón fijo (no es un QR real): solo ilustración.
  const celdas = '1110111010110101011101100100111011010110010101110110101101100111'
  return (
    <div className="grid size-24 shrink-0 grid-cols-8 gap-0.5 rounded-lg border p-1.5">
      {celdas.split('').map((c, i) => (
        <span key={i} className={c === '1' ? 'rounded-[1px] bg-foreground' : ''} />
      ))}
    </div>
  )
}
