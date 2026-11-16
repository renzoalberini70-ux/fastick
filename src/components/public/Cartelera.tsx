import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { Reveal } from '@/components/motion/Reveal'
import { enRango, rangoFiltro, type FiltroFecha } from '@/lib/fechas'
import { cn } from '@/lib/utils'
import type { EventoPublico } from '@/types'
import { EventoCard } from './EventoCard'

const POR_PAGINA = 12

const FILTROS: { id: FiltroFecha; texto: string }[] = [
  { id: 'todos', texto: 'Todos' },
  { id: 'hoy', texto: 'Hoy' },
  { id: 'finde', texto: 'Este finde' },
  { id: 'proximo-finde', texto: 'Próximo finde' },
]

function normalizar(t: string): string {
  return t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

export function Cartelera({ eventos, cargando }: { eventos: EventoPublico[]; cargando: boolean }) {
  const [busqueda, setBusqueda] = useState('')
  const [filtro, setFiltro] = useState<FiltroFecha>('todos')
  const [pagina, setPagina] = useState(0)
  const [ahora] = useState(() => new Date())

  const filtrados = useMemo(() => {
    const rango = rangoFiltro(filtro, ahora)
    const q = normalizar(busqueda.trim())
    return eventos.filter((e) => {
      if (!e.fecha || !enRango(e.fecha, rango)) return false
      if (!q) return true
      return normalizar(`${e.nombre ?? ''} ${e.lugar ?? ''} ${e.productora ?? ''}`).includes(q)
    })
  }, [eventos, filtro, busqueda, ahora])

  const paginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA))
  const pag = Math.min(pagina, paginas - 1)
  const visibles = filtrados.slice(pag * POR_PAGINA, (pag + 1) * POR_PAGINA)

  function cambiarPagina(n: number) {
    setPagina(n)
    document.getElementById('eventos')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <section id="eventos" className="mx-auto max-w-[1400px] scroll-mt-20 px-4 pt-6 pb-20 sm:px-5">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <Reveal as="h2" className="font-heading text-4xl font-bold tracking-[-0.025em]">
          Eventos
        </Reveal>
        <Reveal delay={0.05} className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={busqueda}
            onChange={(e) => {
              setBusqueda(e.target.value)
              setPagina(0)
            }}
            placeholder="Evento, lugar o productora"
            aria-label="Buscar eventos"
            className="h-12 w-full rounded-full border border-border bg-card/70 pr-4 pl-11 text-[15px] backdrop-blur outline-none transition-[border-color,box-shadow] placeholder:text-muted-foreground focus:border-foreground/30 focus:ring-4 focus:ring-ring/15"
          />
        </Reveal>
      </div>

      <Reveal delay={0.08} className="scrollbar-oculta -mx-4 mt-5 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        {FILTROS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => {
              setFiltro(f.id)
              setPagina(0)
            }}
            aria-pressed={filtro === f.id}
            className={cn(
              'h-10 shrink-0 rounded-full border px-4 text-sm font-medium transition-[background-color,color,border-color,scale] duration-150 active:scale-[0.97]',
              filtro === f.id
                ? 'border-foreground bg-foreground text-background'
                : 'border-border bg-card/60 text-foreground hover:border-foreground/30',
            )}
          >
            {f.texto}
          </button>
        ))}
      </Reveal>

      {cargando ? (
        <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i}>
              <div className="aspect-4/5 animate-pulse rounded-[1.75rem] bg-muted" />
              <div className="mt-3.5 h-3 w-24 animate-pulse rounded bg-muted" />
              <div className="mt-2 h-4 w-40 animate-pulse rounded bg-muted" />
            </div>
          ))}
        </div>
      ) : visibles.length === 0 ? (
        <p className="mt-16 text-center text-muted-foreground">
          {eventos.length === 0 ? 'Todavía no hay eventos publicados.' : 'No hay eventos que coincidan con tu búsqueda.'}
        </p>
      ) : (
        <div key={`${filtro}-${busqueda}-${pag}`} className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4">
          {visibles.map((e, i) => (
            <Reveal key={e.slug} delay={(i % 4) * 0.06}>
              <EventoCard evento={e} />
            </Reveal>
          ))}
        </div>
      )}

      {paginas > 1 && (
        <nav className="mt-14 flex items-center justify-center gap-6" aria-label="Paginación">
          <button
            type="button"
            disabled={pag === 0}
            onClick={() => cambiarPagina(pag - 1)}
            className="inline-flex h-11 items-center gap-1 rounded-full border border-border bg-card/60 px-4 text-sm font-medium transition-[opacity,background-color] hover:bg-card disabled:opacity-40"
          >
            <ChevronLeft className="size-4" /> Anterior
          </button>
          <span className="text-sm text-muted-foreground tabular-nums">
            {pag + 1} de {paginas}
          </span>
          <button
            type="button"
            disabled={pag >= paginas - 1}
            onClick={() => cambiarPagina(pag + 1)}
            className="inline-flex h-11 items-center gap-1 rounded-full border border-border bg-card/60 px-4 text-sm font-medium transition-[opacity,background-color] hover:bg-card disabled:opacity-40"
          >
            Siguiente <ChevronRight className="size-4" />
          </button>
        </nav>
      )}
    </section>
  )
}
