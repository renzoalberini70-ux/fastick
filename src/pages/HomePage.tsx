import { QrCode, Timer, Users } from 'lucide-react'
import { ButtonLink } from '@/components/ButtonLink'

export function HomePage() {
  return (
    <main className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
        <span className="text-xl font-bold tracking-tight">FastTick</span>
        <ButtonLink variant="ghost" to="/login">
          Ingresar
        </ButtonLink>
      </header>
      <section className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Vendé entradas con QR en segundos</h1>
        <p className="mt-4 text-lg text-muted-foreground">
          Tus compradores eligen cantidad, ponen su email y listo. Sin registro, sin vueltas.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <ButtonLink size="lg" to="/registro">
            Registrá tu productora
          </ButtonLink>
          <ButtonLink size="lg" variant="outline" to="/login">
            Ya tengo cuenta
          </ButtonLink>
        </div>
      </section>
      <section className="mx-auto grid max-w-4xl gap-6 px-4 pb-20 sm:grid-cols-3">
        {[
          { icon: Timer, titulo: 'Compra rapidísima', texto: 'Link del evento, cantidad, email. Las entradas llegan al instante.' },
          { icon: QrCode, titulo: 'QR único por entrada', texto: 'Cada entrada tiene su código, imposible de duplicar.' },
          { icon: Users, titulo: 'Vendedores', texto: 'Sumá gente que venda en efectivo y seguí cada venta.' },
        ].map(({ icon: Icon, titulo, texto }) => (
          <div key={titulo} className="rounded-xl border p-5">
            <Icon className="mb-3 size-6" />
            <h2 className="font-semibold">{titulo}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{texto}</p>
          </div>
        ))}
      </section>
    </main>
  )
}
