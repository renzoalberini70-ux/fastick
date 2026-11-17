import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router'
import { ArrowRight, Check, Mail, Minus, Plus, Zap } from 'lucide-react'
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
const pesos = (n: number) => formatARS(n).replace(/,00$/, '')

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

        <div ref={escenario} aria-hidden="true" className="relative mx-auto aspect-[1/1.02] w-full max-w-[40rem] [container-type:inline-size]">
          {activo && <Escenario eventos={eventos} />}
        </div>
      </div>
    </section>
  )
}

/** Superficie de vidrio de las tarjetas flotantes. */
const VIDRIO =
  'rounded-[3.2cqw] border border-white/10 bg-[#13131f]/80 shadow-[0_30px_60px_-25px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-xl'

interface Venta {
  evento: string
  cantidad: number
  monto: number
}

/** Rota las ventas de ejemplo de la notificación cada pocos segundos. */
function useVentas(eventos: EventoPublico[]): { venta: Venta; tick: number; usados: number } {
  const ventas: Venta[] = (() => {
    const base = eventos.filter((e) => e.precio_vigente != null).slice(0, 4)
    if (base.length === 0) {
      return [
        { evento: 'Noche de Verano', cantidad: 2, monto: 24000 },
        { evento: 'Festival Sur', cantidad: 4, monto: 72000 },
      ]
    }
    return base.map((e, i) => ({ evento: e.nombre, cantidad: [2, 4, 1, 3][i]!, monto: Number(e.precio_vigente) * [2, 4, 1, 3][i]! }))
  })()
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const id = window.setInterval(() => setTick((n) => n + 1), 3600)
    return () => window.clearInterval(id)
  }, [])
  // Créditos usados hasta ahora: 1 por cada entrada de las ventas ya mostradas.
  let usados = 0
  for (let k = 1; k <= tick; k++) usados += ventas[k % ventas.length]!.cantidad
  return { venta: ventas[tick % ventas.length]!, tick, usados }
}

function Escenario({ eventos }: { eventos: EventoPublico[] }) {
  const destacado = eventos.find((e) => e.imagen_url) ?? eventos[0]
  const { venta, tick: cobradas, usados } = useVentas(eventos)

  return (
    <>
      {/* Fondo: grilla de puntos y el flyer destacado difuminado como luz ambiente */}
      <div className="anim-fade profundidad pointer-events-none absolute -inset-[8cqw] [--z:-0.4] [background-image:radial-gradient(rgba(255,255,255,0.13)_1px,transparent_1.3px)] [background-size:3.2cqw_3.2cqw] [mask-image:radial-gradient(55%_55%_at_50%_48%,#000_20%,transparent_100%)]" />
      {destacado?.imagen_url && (
        <img
          src={destacado.imagen_url}
          alt=""
          className="anim-fade profundidad pointer-events-none absolute top-[14cqw] left-[24cqw] w-[52cqw] rounded-full opacity-35 blur-[9cqw] saturate-150 [--z:-0.2]"
        />
      )}
      {/* Anillos concéntricos alrededor del celular */}
      <div className="anim-fade pointer-events-none absolute top-1/2 left-1/2 size-[86cqw] -translate-1/2 rounded-full border border-white/[0.06]" />
      <div className="anim-fade pointer-events-none absolute top-1/2 left-1/2 size-[62cqw] -translate-1/2 rounded-full border border-dashed border-primary/25" style={v({ '--d': '0.2s' })} />

      {/* Celular con el checkout */}
      <div className="anim-rise profundidad absolute top-[5cqw] left-[27cqw] w-[44cqw] [--z:1]" style={v({ '--d': '0.15s', '--rise': '40px' })}>
        <div className="anim-float" style={v({ '--dur': '9s', '--amp': '-8px' })}>
          <Celular evento={destacado} />
        </div>
      </div>

      {/* Chip: velocidad de compra */}
      <div className="anim-rise profundidad absolute top-[0cqw] left-[0cqw] [--z:2.2]" style={v({ '--d': '0.9s' })}>
        <div className="anim-float" style={v({ '--dur': '7s', '--d': '1s', '--amp': '-5px' })}>
          <div className={cn(VIDRIO, 'flex items-center gap-[2cqw] rounded-full py-[1.8cqw] pr-[3.4cqw] pl-[2cqw]')}>
            <span className="grid size-[5.6cqw] place-items-center rounded-full bg-primary text-white">
              <Zap className="size-[3cqw]" />
            </span>
            <span className="text-[2.3cqw] leading-tight">
              <span className="block font-semibold text-white">Compra en 12 segundos</span>
              <span className="block text-white/55">Sin registro ni contraseña</span>
            </span>
          </div>
        </div>
      </div>

      {/* Notificación de pago acreditado (rota entre ventas) */}
      <div className="anim-rise profundidad absolute top-[24cqw] left-[67cqw] w-[33cqw] [--z:2.6]" style={v({ '--d': '0.6s' })}>
        <div className="anim-float" style={v({ '--dur': '8s', '--d': '0.5s', '--amp': '-6px' })}>
          <div className={cn(VIDRIO, 'p-[3cqw]')}>
            <div className="flex items-center justify-between text-[2.3cqw] text-white/50">
              <span className="flex items-center gap-[1.2cqw] font-semibold tracking-[0.12em] uppercase">
                <span className="relative flex size-[1.6cqw]">
                  <span className="absolute inset-0 animate-ping rounded-full bg-[#22c55e]/60" />
                  <span className="relative size-full rounded-full bg-[#22c55e]" />
                </span>
                En vivo
              </span>
              <span>ahora</span>
            </div>
            <div key={cobradas} className="anim-rise mt-[2cqw] flex items-center gap-[2.4cqw]" style={v({ '--rise': '8px' })}>
              <span className="grid size-[7cqw] shrink-0 place-items-center rounded-[2cqw] bg-[#22c55e]/15 text-[#4ade80]">
                <Check className="size-[4cqw]" strokeWidth={3} />
              </span>
              <span className="min-w-0">
                <span className="block font-heading text-[3.6cqw] leading-none font-bold whitespace-nowrap text-white">+ {pesos(venta.monto)}</span>
                <span className="mt-[0.8cqw] block truncate text-[2.2cqw] text-white/55">
                  {venta.cantidad} {venta.cantidad === 1 ? 'entrada' : 'entradas'} · {venta.evento}
                </span>
              </span>
            </div>
            <div className="mt-[2.4cqw] border-t border-white/8 pt-[2cqw] text-[2.1cqw] text-white/45">Directo a tu Mercado Pago</div>
          </div>
        </div>
      </div>

      {/* Saldo de créditos */}
      <div className="anim-rise profundidad absolute top-[68cqw] left-[0cqw] w-[30cqw] [--z:2]" style={v({ '--d': '0.8s' })}>
        <div className="anim-float" style={v({ '--dur': '7.5s', '--d': '1.4s', '--amp': '-7px' })}>
          <div className={cn(VIDRIO, 'p-[3cqw]')}>
            <p className="text-[2.3cqw] font-semibold tracking-[0.12em] text-white/50 uppercase">Créditos</p>
            <p className="mt-[1cqw] flex items-baseline gap-[1.2cqw] text-white">
              <span className="font-heading text-[4.6cqw] leading-none font-bold tabular-nums">{Math.max(0, 2480 - usados).toLocaleString('es-AR')}</span>
              <span className="text-[2.1cqw] text-white/50">disponibles</span>
            </p>
            <div className="mt-[2.2cqw] h-[1.4cqw] overflow-hidden rounded-full bg-white/8">
              <div className="anim-progress h-full w-[72%] rounded-full bg-[linear-gradient(90deg,var(--primary),var(--uv))]" style={v({ '--dur': '1.6s' })} />
            </div>
            <p className="mt-[2.2cqw] flex items-center justify-between text-[2.2cqw] text-white/55">
              <span>1 crédito</span>
              <span className="text-white/25">=</span>
              <span className="font-semibold text-uv">1 entrada</span>
            </p>
          </div>
        </div>
      </div>

      {/* Pase digital con el QR */}
      <div className="anim-rise profundidad absolute top-[56cqw] left-[69cqw] w-[30cqw] [--z:3]" style={v({ '--d': '1s', '--rise': '30px' })}>
        <div className="anim-float" style={v({ '--dur': '8.5s', '--d': '2s', '--amp': '-8px' })}>
          <PaseDigital nombre={destacado?.nombre ?? 'Noche de Verano'} detalle={destacado?.fecha ? kickerFecha(destacado.fecha) : 'SÁB · 23:30'} />
        </div>
      </div>
    </>
  )
}

function Celular({ evento }: { evento?: EventoPublico }) {
  const precio = evento?.precio_vigente != null ? Number(evento.precio_vigente) : 12000
  return (
    <div className="aspect-[9/19.2] [container-type:inline-size]">
      <div className="h-full rounded-[15cqw] bg-[linear-gradient(160deg,#2c2c38,#0d0d12_45%,#1d1d27)] p-[3.2cqw] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.12),0_50px_90px_-30px_rgba(0,0,0,0.95),0_0_80px_-20px_var(--primary)]">
        <div className="relative isolate flex h-full flex-col overflow-hidden rounded-[11.8cqw] bg-[#0b0b12] shadow-[0_0_0_2.4cqw_#050505]">
          <div className="absolute top-[2.6cqw] left-1/2 z-20 h-[8.4cqw] w-[30cqw] -translate-x-1/2 rounded-full bg-black" />
          <div className="flex items-center justify-between px-[8cqw] pt-[4.4cqw] text-[3.6cqw] font-semibold text-white/90">
            <span>23:41</span>
            <span className="tracking-[0.3em]">•••</span>
          </div>

          {/* Encabezado con el flyer */}
          <div className="relative mx-[5cqw] mt-[6cqw] aspect-[16/11] overflow-hidden rounded-[6cqw] [container-type:inline-size]">
            {evento?.imagen_url ? (
              <img src={evento.imagen_url} alt="" className="anim-kenburns size-full object-cover" />
            ) : (
              <FlyerPlaceholder nombre={evento?.nombre ?? 'Noche de Verano'} />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
            <div className="absolute inset-x-[6cqw] bottom-[5cqw] text-white">
              <p className="text-[5.4cqw] font-semibold tracking-[0.12em] text-white/70 uppercase">{evento?.fecha ? kickerFecha(evento.fecha) : 'SÁB · 23:30'}</p>
              <p className="mt-[1cqw] line-clamp-1 font-heading text-[11cqw] leading-none font-bold">{evento?.nombre ?? 'Noche de Verano'}</p>
            </div>
          </div>

          {/* Formulario de compra */}
          <div className="flex flex-1 flex-col px-[6cqw] pt-[5cqw] text-white">
            <div className="flex items-center justify-between">
              <span>
                <span className="block text-[3.8cqw] tracking-[0.12em] text-white/50 uppercase">Preventa</span>
                <span className="block font-heading text-[7.4cqw] leading-tight font-bold">{pesos(precio)}</span>
              </span>
              <span className="flex items-center gap-[2.6cqw] rounded-full border border-white/12 bg-white/5 p-[1.2cqw]">
                <span className="grid size-[8.4cqw] place-items-center rounded-full bg-white/8">
                  <Minus className="size-[4.4cqw]" />
                </span>
                <span className="w-[4cqw] text-center font-heading text-[6cqw] font-bold">2</span>
                <span className="grid size-[8.4cqw] place-items-center rounded-full bg-primary">
                  <Plus className="size-[4.4cqw]" />
                </span>
              </span>
            </div>

            <div className="mt-[4.5cqw] flex items-center gap-[2.4cqw] rounded-[3.6cqw] border border-white/12 bg-white/[0.04] px-[3.6cqw] py-[3.4cqw] text-[4.4cqw] text-white/80">
              <Mail className="size-[4.6cqw] text-white/45" /> sofi.m@gmail.com
            </div>
            <div className="mt-[2.2cqw] flex items-center gap-[2.4cqw] rounded-[3.6cqw] border border-primary/50 bg-white/[0.04] px-[3.6cqw] py-[3.4cqw] text-[4.4cqw] text-white/80">
              <Mail className="size-[4.6cqw] text-white/45" /> sofi.m@gmail.com
              <Check className="ml-auto size-[4.6cqw] text-[#4ade80]" strokeWidth={3} />
            </div>

            <div className="mt-[5cqw] space-y-[2cqw] border-t border-dashed border-white/10 pt-[4cqw] text-[3.8cqw]">
              <p className="flex justify-between text-white/55">
                <span>2 × Preventa</span>
                <span>{pesos(precio * 2)}</span>
              </p>
              <p className="flex justify-between text-white/55">
                <span>Cargo por servicio</span>
                <span>$ 0</span>
              </p>
              <p className="flex justify-between font-heading text-[4.6cqw] font-bold text-white">
                <span>Total</span>
                <span>{pesos(precio * 2)}</span>
              </p>
            </div>

            <div className="mt-auto mb-[7cqw]">
              <div className="relative overflow-hidden rounded-full bg-primary py-[4.2cqw] text-center text-[5cqw] font-bold shadow-[0_10px_30px_-10px_var(--primary)]">
                <span className="anim-progress absolute inset-0 bg-white/15" style={v({ '--dur': '3.6s' })} />
                <span className="relative">Pagar {pesos(precio * 2)}</span>
              </div>
              <p className="mt-[2.4cqw] text-center text-[3.6cqw] text-white/45">Tus QR llegan al instante por email</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function PaseDigital({ nombre, detalle }: { nombre: string; detalle: string }) {
  return (
    <div className="overflow-hidden rounded-[3.6cqw] bg-[#f8fafc] text-[#0b0b12] shadow-[0_35px_60px_-20px_rgba(0,0,0,0.85)] [container-type:inline-size]">
      <div className="bg-[linear-gradient(135deg,#7c3aed,#5b21b6)] px-[6cqw] pt-[5cqw] pb-[5.5cqw] text-white">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-[1.5cqw] font-heading text-[6cqw] font-extrabold">
            <LogoMark className="h-[5.4cqw]" /> FastTick
          </span>
          <span className="rounded-full bg-white/15 px-[2.6cqw] py-[1cqw] text-[3.6cqw] font-semibold">1 de 2</span>
        </div>
        <p className="mt-[4cqw] line-clamp-1 font-heading text-[9.5cqw] leading-none font-bold tracking-[-0.02em]">{nombre}</p>
        <p className="mt-[1.6cqw] text-[4.2cqw] text-white/75">{detalle}</p>
      </div>
      <div className="p-[5cqw]">
        <QrImagen valor="FASTTICK-DEMO-ENTRADA-0001" alt="" fluido />
        <div className="mt-[3.5cqw] flex items-center justify-between border-t border-dashed border-black/15 pt-[3cqw] text-[4cqw]">
          <span className="font-mono font-semibold tracking-wider">3F2A-9C1E</span>
          <span className="flex items-center gap-[1cqw] font-semibold text-[#15803d]">
            <Check className="size-[4cqw]" strokeWidth={3} /> Válida
          </span>
        </div>
      </div>
    </div>
  )
}
