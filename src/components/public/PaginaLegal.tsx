import { useEffect, type ReactNode } from 'react'
import { PublicFooter } from './PublicFooter'
import { PublicHeader } from './PublicHeader'

/** Estructura común de las páginas legales (privacidad, términos). */
export function PaginaLegal({
  titulo,
  actualizada,
  intro,
  children,
}: {
  titulo: string
  actualizada: string
  intro: ReactNode
  children: ReactNode
}) {
  useEffect(() => {
    document.title = `${titulo} · FastTick`
  }, [titulo])

  return (
    <div className="min-h-screen bg-background">
      <PublicHeader />
      <main className="mx-auto max-w-3xl px-4 pt-28 pb-20 sm:px-5">
        <p className="text-xs font-semibold tracking-[0.18em] text-uv uppercase">Legal</p>
        <h1 className="mt-3 font-heading text-4xl font-extrabold tracking-[-0.03em] sm:text-5xl">{titulo}</h1>
        <p className="mt-3 text-sm text-muted-foreground">Última actualización: {actualizada}</p>
        <div className="mt-8 text-[15px] leading-relaxed text-muted-foreground">{intro}</div>
        {children}
      </main>
      <PublicFooter />
    </div>
  )
}

export function SeccionLegal({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="font-heading text-xl font-bold tracking-tight sm:text-2xl">{titulo}</h2>
      <div className="mt-3 space-y-3 text-[15px] leading-relaxed text-muted-foreground [&_a]:text-foreground [&_a]:underline [&_a]:underline-offset-4 [&_strong]:font-semibold [&_strong]:text-foreground">
        {children}
      </div>
    </section>
  )
}
