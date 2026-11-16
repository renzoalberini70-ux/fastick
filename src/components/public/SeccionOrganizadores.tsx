import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router'
import { ArrowRight } from 'lucide-react'
import { useAuth } from '@/app/auth-context'
import { LogoMark } from '@/components/Logo'
import { QrImagen } from '@/components/QrImagen'
import { useParallax } from '@/hooks/useParallax'
import { kickerFecha } from '@/lib/fechas'
import { formatARS } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { EventoPublico } from '@/types'
import { FlyerPlaceholder } from './EventoCard'

const v = (vars: Record<string, string | number>) => vars as CSSProperties

/** Estrella de 18 puntas para el sticker "estampado". */
const ESTRELLA = (() => {
  const puntas = 18
  const pts: string[] = []
  for (let i = 0; i < puntas * 2; i++) {
    const r = i % 2 === 0 ? 50 : 41
    const a = (Math.PI * i) / puntas - Math.PI / 2
    pts.push(`${(50 + r * Math.cos(a)).toFixed(2)}% ${(50 + r * Math.sin(a)).toFixed(2)}%`)
  }
  return `polygon(${pts.join(',')})`
})()

/** Activa las animaciones de la sección cuando entra en pantalla. */
function useActivo<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [activo, setActivo] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const obs = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) {
          setActivo(true)
          obs.disconnect()
        }
      },
      { threshold: 0.25 },
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [])
  return { ref, activo }
}

export function SeccionOrganizadores({ eventos }: { eventos: EventoPublico[] }) {
  const { session } = useAuth()
  const { ref, activo } = useActivo<HTMLElement>()
  const escenario = useRef<HTMLDivElement>(null)
  useParallax(escenario)

  const anim = (clase: string) => (activo ? clase : 'opacity-0')

  return (
    <section id="organizadores" ref={ref} className="relative scroll-mt-16 overflow-hidden bg-black text-white">
      {/* Halo de color detrás del escenario */}
      <div aria-hidden="true" className="pointer-events-none absolute top-1/2 right-[-10%] size-[60rem] -translate-y-1/2 rounded-full bg-primary/20 blur-[140px]" />

      <div className="relative mx-auto grid max-w-[1400px] items-center gap-12 px-4 py-20 sm:px-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-6 lg:py-24">
        <div className="lg:pl-[4.5rem]">
          <p className={cn('flex items-center gap-2 text-[11px] font-semibold tracking-[0.18em] text-white/60 uppercase sm:text-xs', anim('anim-rise'))}>
            <span className="size-1.5 rounded-full bg-primary" /> ¿Producís eventos?
          </p>
          <h2 className="mt-5 font-heading text-[2.9rem] leading-[0.98] font-bold tracking-[-0.035em] sm:text-6xl lg:text-[4.25rem]">
            <span className={cn('block', anim('anim-rise'))} style={v({ '--d': '0.08s' })}>
              Vendé entradas.
            </span>
            <span className={cn('block', anim('anim-rise'))} style={v({ '--d': '0.16s' })}>
              Cobrá al instante,
            </span>
            <span className={cn('block', anim('anim-rise'))} style={v({ '--d': '0.24s' })}>
              {activo ? (
                <span className="resaltador" style={v({ '--d': '0.75s' })}>
                  sin vueltas.
                </span>
              ) : (
                'sin vueltas.'
              )}
            </span>
          </h2>
          <p className={cn('mt-6 max-w-[33rem] text-[17px] leading-relaxed text-white/65 sm:text-lg', anim('anim-rise'))} style={v({ '--d': '0.32s' })}>
            Tu público compra en segundos, <strong className="font-semibold text-white">sin registrarse</strong>, y la plata entra{' '}
            <strong className="font-semibold text-white">directo a tu Mercado Pago</strong>. Pagás solo por las entradas que vendés.
          </p>
          <div className={cn('mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row', anim('anim-rise'))} style={v({ '--d': '0.4s' })}>
            <Link
              to={session ? '/inicio' : '/registro'}
              className="cta bg-primary text-primary-foreground shadow-[0_10px_40px_-10px_var(--primary)] hover:shadow-[0_14px_50px_-8px_var(--primary)]"
            >
              {session ? 'Ir a mi panel' : 'Crear mi cuenta'} <ArrowRight className="size-4" />
            </Link>
            {!session && (
              <Link to="/login" className="cta border border-white/15 bg-white/5 hover:border-white/25 hover:bg-white/10">
                Ya tengo cuenta
              </Link>
            )}
          </div>
          <p className={cn('mt-6 text-sm text-white/55 sm:text-[15px]', anim('anim-rise'))} style={v({ '--d': '0.48s' })}>
            <strong className="font-semibold text-white">1 crédito = 1 entrada.</strong> Sin abonos ni costos fijos.
          </p>
        </div>

        <div ref={escenario} className="relative mx-auto aspect-[1/1.02] w-full max-w-[40rem] [container-type:inline-size]">
          {activo && <Escenario eventos={eventos} />}
        </div>
      </div>
    </section>
  )
}

function Escenario({ eventos }: { eventos: EventoPublico[] }) {
  const flyers = eventos.length > 0 ? eventos : Array.from({ length: 6 }, (_, i) => ({ slug: `x${i}`, nombre: ['Noche', 'Festival', 'Sunset', 'Club', 'Live', 'Fiesta'][i], imagen_url: null }))
  const columna = (desfase: number) => {
    const lista = Array.from({ length: 5 }, (_, i) => flyers[(i + desfase) % flyers.length]!)
    return [...lista, ...lista] // duplicado → loop sin cortes
  }
  const destacado = eventos.find((e) => e.imagen_url) ?? eventos[0]

  return (
    <>
      {/* Columnas de flyers que suben en loop, con fundido en los bordes */}
      <div
        aria-hidden="true"
        className="anim-fade profundidad pointer-events-none absolute -inset-x-[20cqw] -inset-y-[4cqw] grid grid-cols-3 gap-[3.4cqw] opacity-50 [--z:-0.6] [mask-image:radial-gradient(62%_58%_at_52%_50%,#000_30%,transparent_100%)]"
      >
        {[0, 2, 4].map((desfase, c) => (
          <div key={c} className="overflow-hidden">
            <div
              className="anim-marquee-y flex flex-col gap-[3.4cqw]"
              style={v({ '--dur': ['64s', '78s', '58s'][c]!, animationDirection: c === 1 ? 'reverse' : 'normal' })}
            >
              {columna(desfase).map((f, i) => (
                <Tile key={i}>{f.imagen_url ? <img src={f.imagen_url} alt="" className="size-full object-cover" /> : <FlyerPlaceholder nombre={f.nombre ?? ''} />}</Tile>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Celular con la compra */}
      <div className="anim-rise profundidad absolute top-[3cqw] left-[13cqw] w-[45cqw] rotate-[-4deg] [--z:1]" style={v({ '--d': '0.2s', '--rise': '40px' })}>
        <div className="anim-float" style={v({ '--dur': '8s', '--amp': '-10px' })}>
          <Celular evento={destacado} />
        </div>
      </div>

      {/* Entrada repartida sobre la mesa */}
      <div className="anim-deal profundidad absolute top-[44cqw] left-[55cqw] w-[38cqw] [--r:7deg] [--z:2]" style={v({ '--d': '0.55s' })}>
        <div className="anim-float" style={v({ '--dur': '9s', '--d': '1.5s', '--amp': '-7px' })}>
          <EntradaMuestra nombre={destacado?.nombre ?? 'Noche de Verano'} detalle={destacado?.fecha ? kickerFecha(destacado.fecha) : 'SÁB · 23:30'} />
        </div>
      </div>

      {/* Sticker con texto circular que gira */}
      <div className="anim-pop profundidad absolute top-[1cqw] left-[5cqw] w-[24cqw] [--z:2.4]" style={v({ '--d': '1s' })}>
        <div className="anim-float" style={v({ '--dur': '6s', '--amp': '-6px' })}>
          <StickerGiratorio />
        </div>
      </div>

      {/* Estrella "estampada" */}
      <div className="anim-slap profundidad absolute top-[62cqw] left-[4cqw] w-[26cqw] [--r:-9deg] [--throw:22deg] [--z:2.8]" style={v({ '--d': '1.3s' })}>
        <div className="anim-float" style={v({ '--dur': '7s', '--d': '2s', '--amp': '-8px' })}>
          <div
            className="grid aspect-square place-items-center bg-acento text-center text-acento-foreground shadow-[0_20px_40px_-15px_rgba(0,0,0,0.7)]"
            style={{ clipPath: ESTRELLA }}
          >
            <p className="font-heading leading-[0.9] font-extrabold tracking-[-0.03em]">
              <span className="block text-[6.5cqw]">1 = 1</span>
              <span className="mt-[0.6cqw] block text-[2.6cqw] font-bold tracking-normal">crédito · entrada</span>
            </p>
          </div>
        </div>
      </div>
    </>
  )
}

function Tile({ children }: { children: ReactNode }) {
  return <div className="aspect-4/5 overflow-hidden rounded-[2.4cqw] bg-white/5 [container-type:inline-size]">{children}</div>
}

function Celular({ evento }: { evento?: EventoPublico }) {
  return (
    <div className="aspect-[9/19.2] [container-type:inline-size]">
      <div className="h-full rounded-[15cqw] bg-[linear-gradient(160deg,#2a2a2a,#0d0d0d_45%,#1c1c1c)] p-[3.2cqw] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.1),0_40px_80px_-30px_rgba(0,0,0,0.95)]">
        <div className="relative isolate h-full overflow-hidden rounded-[11.8cqw] bg-[#0b0b12] shadow-[0_0_0_2.4cqw_#050505]">
          <div className="absolute top-[2.6cqw] left-1/2 z-20 h-[8.4cqw] w-[30cqw] -translate-x-1/2 rounded-full bg-black" />
          <div className="flex items-center justify-between px-[8cqw] pt-[4.4cqw] text-[3.6cqw] font-semibold text-white/90">
            <span>23:41</span>
            <span className="tracking-[0.3em]">•••</span>
          </div>
          <div className="mt-[7cqw] flex items-center gap-[1.6cqw] px-[7cqw] font-heading text-[5cqw] font-extrabold text-white">
            <LogoMark className="h-[4.6cqw] text-primary" /> FastTick
          </div>
          <div className="mx-[6cqw] mt-[4cqw] aspect-4/5 overflow-hidden rounded-[6cqw] [container-type:inline-size]">
            {evento?.imagen_url ? (
              <img src={evento.imagen_url} alt="" className="anim-kenburns size-full object-cover" />
            ) : (
              <FlyerPlaceholder nombre={evento?.nombre ?? 'Noche de Verano'} />
            )}
          </div>
          <div className="px-[7cqw] pt-[4.5cqw] text-white">
            <p className="text-[3.2cqw] font-semibold tracking-[0.14em] text-white/55 uppercase">{evento?.fecha ? kickerFecha(evento.fecha) : 'SÁB · 23:30'}</p>
            <p className="mt-[1cqw] line-clamp-2 font-heading text-[7cqw] leading-[1.05] font-bold">{evento?.nombre ?? 'Noche de Verano'}</p>
          </div>
          <div className="absolute inset-x-[5cqw] bottom-[6cqw] flex items-center justify-between rounded-[5cqw] bg-white/8 p-[3cqw] pl-[5cqw] backdrop-blur">
            <div className="text-white">
              <p className="text-[2.6cqw] tracking-[0.14em] text-white/55 uppercase">Desde</p>
              <p className="font-heading text-[5.2cqw] leading-none font-bold">{evento?.precio_vigente != null ? formatARS(evento.precio_vigente).replace(/,00$/, '') : '$ 12.000'}</p>
            </div>
            <span className="rounded-full bg-white px-[4cqw] py-[2.4cqw] text-[3.4cqw] font-bold text-black">Comprar</span>
          </div>
        </div>
      </div>
    </div>
  )
}

function EntradaMuestra({ nombre, detalle }: { nombre: string; detalle: string }) {
  return (
    <div className="[container-type:inline-size] drop-shadow-[0_30px_40px_rgba(0,0,0,0.6)]">
    <div className="entrada-muesca rounded-[3.4cqw] bg-[#f6f5f2] p-[5cqw] text-[#111] [--tear:73%]">
      <div className="flex items-start justify-between">
        <span className="flex items-center gap-[1.5cqw] font-heading text-[6.5cqw] font-extrabold">
          <LogoMark className="h-[5.6cqw] text-primary" /> FastTick
        </span>
        <span className="text-right text-[4cqw] leading-tight font-semibold tracking-[0.12em] uppercase">
          Entrada
          <br />
          general
        </span>
      </div>
      <p className="mt-[5cqw] line-clamp-2 font-heading text-[11cqw] leading-[0.95] font-bold tracking-[-0.02em]">{nombre}</p>
      <p className="mt-[2cqw] text-[4.6cqw] text-black/55">{detalle}</p>
      <div className="mt-[4cqw] rounded-[3cqw] bg-white p-[2.4cqw]">
        <QrImagen valor="FASTTICK-DEMO-ENTRADA-0001" alt="" fluido />
      </div>
      <div className="mt-[4cqw] border-t-2 border-dashed border-black/15 pt-[3cqw]">
        <div className="flex justify-between text-[4.4cqw] text-black/55">
          <span className="font-mono">FT·8K2Q·41</span>
          <span className="font-semibold text-black">Admite 1</span>
        </div>
      </div>
    </div>
    </div>
  )
}

function StickerGiratorio() {
  const texto = 'SIN REGISTRO · QR AL INSTANTE · '
  return (
    <div className="relative aspect-square rounded-full bg-primary text-primary-foreground shadow-[0_20px_40px_-15px_rgba(0,0,0,0.7)] ring-[1.2cqw] ring-white/90">
      <svg viewBox="0 0 100 100" className="anim-spin absolute inset-0 size-full" style={v({ '--dur': '16s' })} aria-hidden="true">
        <defs>
          <path id="circulo-sticker" d="M50,50 m-36,0 a36,36 0 1,1 72,0 a36,36 0 1,1 -72,0" />
        </defs>
        {/* textLength = circunferencia (2π·36): el texto cierra la vuelta justo, sin superponerse. */}
        <text className="fill-current font-sans text-[9px] font-bold">
          <textPath href="#circulo-sticker" textLength="226" lengthAdjust="spacing">
            {texto}
          </textPath>
        </text>
      </svg>
      <span className="absolute inset-0 grid place-items-center font-heading text-[7cqw] font-extrabold tracking-[-0.04em]">QR</span>
    </div>
  )
}
