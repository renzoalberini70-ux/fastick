import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { useNavigate } from 'react-router'
import { ArrowRight, BadgeCheck, ChevronLeft, ChevronRight } from 'lucide-react'
import { kickerFecha } from '@/lib/fechas'
import { cn } from '@/lib/utils'
import type { EventoPublico } from '@/types'
import { FlyerPlaceholder } from './EventoCard'

const DURACION_S = 6

/** Carrusel "Destacados": fondo ambiente con el flyer, título gigante, autoplay con progreso. */
export function HeroDestacados({ eventos }: { eventos: EventoPublico[] }) {
  const navigate = useNavigate()
  const [idx, setIdx] = useState(0)
  const [pausado, setPausado] = useState(false)
  const toque = useRef<number | null>(null)
  const total = eventos.length
  const actual = eventos[idx]

  const ir = useCallback((n: number) => setIdx(((n % total) + total) % total), [total])

  // Pausa si la pestaña no está visible.
  useEffect(() => {
    const onVis = () => setPausado(document.hidden)
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  if (!actual) return null

  return (
    <section
      aria-roledescription="carrusel"
      aria-label="Eventos destacados"
      className="relative -mt-16 overflow-hidden pt-16"
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => setPausado(false)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') ir(idx + 1)
        if (e.key === 'ArrowLeft') ir(idx - 1)
      }}
      onTouchStart={(e) => (toque.current = e.touches[0]?.clientX ?? null)}
      onTouchEnd={(e) => {
        const x0 = toque.current
        const x1 = e.changedTouches[0]?.clientX
        if (x0 != null && x1 != null && Math.abs(x1 - x0) > 40) ir(idx + (x1 < x0 ? 1 : -1))
        toque.current = null
      }}
    >
      {/* Fondo ambiente: el flyer actual muy desenfocado, con fundido hacia la página. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        {actual.imagen_url ? (
          <img
            key={actual.slug}
            src={actual.imagen_url}
            alt=""
            className="anim-fade absolute inset-0 size-full scale-125 object-cover opacity-50 blur-[70px] saturate-150"
          />
        ) : (
          <div key={actual.slug} className="anim-fade absolute inset-0 bg-[radial-gradient(60%_60%_at_30%_30%,var(--primary),transparent_70%)] opacity-40 blur-3xl" />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-background/30 via-background/40 to-background" />
      </div>

      <div className="mx-auto grid max-w-[1400px] items-center gap-6 px-4 pt-8 pb-14 sm:px-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-10 lg:pt-14 lg:pb-20">
        {/* Texto */}
        <div key={`txt-${actual.slug}`} className="order-2 mt-2 lg:order-1 lg:mt-0">
          <div className="anim-reveal flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-foreground/10 px-2.5 py-1 text-[11px] font-semibold tracking-[0.16em] uppercase">
              <span className="size-1.5 rounded-full bg-primary" /> Destacado
            </span>
            {actual.fecha && (
              <span className="text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">{kickerFecha(actual.fecha, false)}</span>
            )}
          </div>
          <h2
            className="anim-reveal mt-5 line-clamp-3 font-heading text-[2.6rem] leading-[1.1] font-bold tracking-[-0.025em] text-balance sm:text-6xl lg:text-7xl"
            style={{ '--d': '0.06s' } as CSSProperties}
          >
            {actual.nombre}
          </h2>
          <p className="anim-reveal mt-4 flex items-center gap-1.5 text-muted-foreground" style={{ '--d': '0.12s' } as CSSProperties}>
            por <span className="text-foreground">{actual.productora}</span>
            <BadgeCheck className="size-4 text-primary" aria-label="Productora verificada" />
          </p>
          <button
            type="button"
            onClick={() => navigate(`/e/${actual.slug}`)}
            className="anim-reveal mt-8 inline-flex h-12 items-center gap-2 rounded-full bg-foreground px-6 text-[15px] font-semibold text-background transition-[opacity,scale] duration-150 hover:opacity-90 active:scale-[0.97]"
            style={{ '--d': '0.18s' } as CSSProperties}
          >
            Ver evento <ArrowRight className="size-4" />
          </button>

          {total > 1 && (
            <div className="mt-12 flex items-center gap-6">
              <div className="flex items-center gap-1.5" role="tablist" aria-label="Elegir evento destacado">
                {eventos.map((e, i) => (
                  <button
                    key={e.slug}
                    type="button"
                    role="tab"
                    aria-selected={i === idx}
                    aria-label={`Ir a ${e.nombre}`}
                    onClick={() => ir(i)}
                    className={cn(
                      'relative h-[3px] overflow-hidden rounded-full bg-foreground/20 transition-[width] duration-500 ease-[var(--ease-out-strong)]',
                      i === idx ? 'w-8' : 'w-4 hover:bg-foreground/40',
                    )}
                  >
                    {i === idx && (
                      <span
                        key={`p-${idx}`}
                        className="anim-progress absolute inset-0 bg-foreground"
                        style={{ '--dur': `${DURACION_S}s`, animationPlayState: pausado ? 'paused' : 'running' } as CSSProperties}
                        onAnimationEnd={() => ir(idx + 1)}
                      />
                    )}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  aria-label="Anterior"
                  onClick={() => ir(idx - 1)}
                  className="grid size-10 place-items-center rounded-full border border-foreground/15 bg-background/40 backdrop-blur transition-[background-color,scale] hover:bg-foreground/10 active:scale-95"
                >
                  <ChevronLeft className="size-4" />
                </button>
                <button
                  type="button"
                  aria-label="Siguiente"
                  onClick={() => ir(idx + 1)}
                  className="grid size-10 place-items-center rounded-full border border-foreground/15 bg-background/40 backdrop-blur transition-[background-color,scale] hover:bg-foreground/10 active:scale-95"
                >
                  <ChevronRight className="size-4" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Flyers: el actual grande y el siguiente asomando a la derecha. */}
        <div className="anim-reveal order-1 -mr-4 overflow-hidden [--flyer-gap:1rem] [--flyer-w:min(72vw,20rem)] sm:-mr-5 sm:[--flyer-gap:1.5rem] sm:[--flyer-w:22rem] lg:order-2 lg:-mr-[calc((100vw-min(100vw,1400px))/2+1.25rem)] lg:[--flyer-w:min(30vw,25rem)]">
          <div
            className="flex gap-4 transition-transform duration-700 ease-[var(--ease-out-strong)] sm:gap-6"
            style={{ transform: `translateX(calc(-${idx} * (var(--flyer-w) + var(--flyer-gap))))` } as CSSProperties}
          >
            {eventos.map((e, i) => (
              <button
                key={e.slug}
                type="button"
                tabIndex={-1}
                aria-hidden={i !== idx}
                onClick={() => (i === idx ? navigate(`/e/${e.slug}`) : ir(i))}
                className={cn(
                  'relative aspect-4/5 w-[var(--flyer-w)] shrink-0 overflow-hidden rounded-[1.5rem] bg-muted shadow-[0_30px_60px_-30px_rgba(0,0,0,0.6)] [container-type:inline-size] transition-[opacity,scale] duration-700 ease-[var(--ease-out-strong)] sm:rounded-[1.75rem]',
                  i === idx ? 'scale-100 opacity-100' : 'scale-[0.94] opacity-60 hover:opacity-80',
                )}
              >
                {e.imagen_url ? (
                  <img src={e.imagen_url} alt={i === idx ? `Flyer de ${e.nombre}` : ''} className="size-full object-cover" />
                ) : (
                  <FlyerPlaceholder nombre={e.nombre ?? ''} />
                )}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
