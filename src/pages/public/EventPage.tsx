import { useEffect, useState, type CSSProperties, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router'
import { ArrowUpRight, BadgeCheck, MapPin, Minus, Plus, Share } from 'lucide-react'
import { toast } from 'sonner'
import { PantallaCarga } from '@/components/PantallaCarga'
import { Reveal } from '@/components/motion/Reveal'
import { Turnstile } from '@/components/Turnstile'
import { EventoCard, FlyerPlaceholder } from '@/components/public/EventoCard'
import { PublicFooter } from '@/components/public/PublicFooter'
import { PublicHeader } from '@/components/public/PublicHeader'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { TURNSTILE_SITE_KEY } from '@/lib/captcha'
import { mosaicoFecha } from '@/lib/fechas'
import { formatARS, formatFecha } from '@/lib/format'
import { cn } from '@/lib/utils'
import { crearOrden, listarEventosPublicos, obtenerEventoPublico } from '@/services/public'
import { mensajeRechazo } from '@/types/compra'
import { NotFoundPage } from '../NotFoundPage'

const EMAIL_REGEX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/
const v = (vars: Record<string, string>) => vars as CSSProperties

/** Ruta pública /e/:slug — el comprador no necesita cuenta. */
export function EventPage() {
  const { slug = '' } = useParams()
  const [comprando, setComprando] = useState(false)
  const { data, isPending, error } = useQuery({
    queryKey: ['evento-publico', slug],
    queryFn: () => obtenerEventoPublico(slug),
    refetchInterval: 30_000,
  })
  const { data: otros = [] } = useQuery({ queryKey: ['cartelera'], queryFn: listarEventosPublicos })

  useEffect(() => {
    if (data) document.title = `${data.evento.nombre} · FastTick`
  }, [data])

  if (isPending) return <PantallaCarga />
  if (error) return <p className="p-6 text-center text-destructive">No pudimos cargar el evento. Recargá la página.</p>
  if (!data) return <NotFoundPage />

  const { evento, tanda, disponible } = data
  const agotado = !tanda || disponible <= 0
  const { mes, dia } = mosaicoFecha(evento.fecha)
  const sugeridos = otros.filter((e) => e.slug !== evento.slug).slice(0, 10)

  async function compartir() {
    const url = window.location.href
    if (navigator.share) {
      await navigator.share({ title: evento.nombre, url }).catch(() => undefined)
    } else {
      await navigator.clipboard.writeText(url)
      toast.success('Link copiado')
    }
  }

  return (
    <div className="relative min-h-screen overflow-x-clip bg-background pb-28 lg:pb-0">
      {/* Fondo ambiente con el flyer */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-[80vh] overflow-hidden">
        {evento.imagen_url ? (
          <img src={evento.imagen_url} alt="" className="anim-fade size-full scale-125 object-cover opacity-45 blur-[80px] saturate-150" />
        ) : (
          <div className="anim-fade size-full bg-[radial-gradient(50%_60%_at_30%_20%,var(--primary),transparent_70%)] opacity-35 blur-3xl" />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-background/20 via-background/50 to-background" />
      </div>

      <div className="relative">
        <PublicHeader centrado />

        <main className="mx-auto grid max-w-6xl gap-8 px-4 pt-4 sm:px-5 lg:grid-cols-[minmax(0,30rem)_minmax(0,1fr)] lg:gap-16 lg:pt-10">
          <div className="anim-reveal">
            <div className="aspect-4/5 overflow-hidden rounded-[1.75rem] bg-muted shadow-[0_40px_80px_-40px_rgba(0,0,0,0.85)] [container-type:inline-size] lg:rounded-[2rem]">
              {evento.imagen_url ? (
                <img src={evento.imagen_url} alt={`Flyer de ${evento.nombre}`} className="size-full object-cover" />
              ) : (
                <FlyerPlaceholder nombre={evento.nombre} />
              )}
            </div>
          </div>

          <div>
            <div className="anim-reveal flex items-start justify-between gap-4" style={v({ '--d': '0.06s' })}>
              <h1 className="font-heading text-[2.6rem] leading-[1.05] font-bold tracking-[-0.03em] text-balance sm:text-6xl lg:text-7xl">
                {evento.nombre}
              </h1>
              <button
                type="button"
                onClick={() => void compartir()}
                aria-label="Compartir"
                className="mt-2 grid size-11 shrink-0 place-items-center rounded-full border border-foreground/15 bg-background/40 backdrop-blur transition-[background-color,scale] hover:bg-foreground/10 active:scale-95"
              >
                <Share className="size-4" />
              </button>
            </div>

            <div className="mt-7 space-y-4">
              <div className="anim-reveal flex items-center gap-4" style={v({ '--d': '0.12s' })}>
                <div className="grid size-12 shrink-0 place-items-center rounded-2xl border border-foreground/10 bg-card/70 leading-none">
                  <span className="text-[10px] font-semibold tracking-[0.12em] text-muted-foreground">{mes}</span>
                  <span className="-mt-2 font-heading text-lg font-bold">{dia}</span>
                </div>
                <p className="text-[17px] first-letter:uppercase">{formatFecha(evento.fecha)}</p>
              </div>
              {evento.lugar && (
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(evento.lugar)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="anim-reveal group flex items-center gap-4"
                  style={v({ '--d': '0.16s' })}
                >
                  <div className="grid size-12 shrink-0 place-items-center rounded-2xl border border-foreground/10 bg-card/70">
                    <MapPin className="size-5" />
                  </div>
                  <p className="flex-1 text-[17px]">{evento.lugar}</p>
                  <ArrowUpRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </a>
              )}
            </div>

            {/* Barra de compra: fija abajo en celular */}
            <div
              className="anim-reveal fixed inset-x-3 bottom-3 z-30 lg:static lg:mt-8"
              style={v({ '--d': '0.22s' })}
            >
              <div className="flex items-center justify-between gap-4 rounded-[1.75rem] border border-foreground/10 bg-card/85 p-2.5 pl-6 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.8)] backdrop-blur-xl">
                {agotado ? (
                  <>
                    <div>
                      <p className="text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">Entradas</p>
                      <p className="font-heading text-2xl font-bold">Agotado</p>
                    </div>
                    <span className="rounded-full bg-foreground/10 px-5 py-3 text-sm font-semibold text-muted-foreground">No disponible</span>
                  </>
                ) : (
                  <>
                    <div>
                      <p className="text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">{tanda.nombre}</p>
                      <p className="font-heading text-2xl font-bold tabular-nums">{formatARS(tanda.precio)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setComprando(true)}
                      className="h-14 rounded-full bg-foreground px-7 text-[15px] font-bold text-background transition-[opacity,scale] duration-150 hover:opacity-90 active:scale-[0.97]"
                    >
                      Comprar entradas
                    </button>
                  </>
                )}
              </div>
            </div>

            <div
              className="anim-reveal mt-4 flex items-center gap-3.5 rounded-[1.5rem] border border-foreground/10 bg-card/50 p-3.5"
              style={v({ '--d': '0.28s' })}
            >
              <span className="grid size-11 place-items-center rounded-full bg-primary font-heading text-lg font-bold text-primary-foreground">
                {evento.productora.charAt(0).toUpperCase()}
              </span>
              <div>
                <p className="flex items-center gap-1.5 font-semibold uppercase">
                  {evento.productora} <BadgeCheck className="size-4 text-primary" aria-label="Productora verificada" />
                </p>
                <p className="text-sm text-muted-foreground">Organizador</p>
              </div>
            </div>
          </div>
        </main>

        <section className="mx-auto mt-14 max-w-6xl space-y-12 px-4 sm:px-5 lg:mt-20">
          {evento.descripcion && (
            <Reveal className="max-w-3xl">
              <p className="text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">Sobre el evento</p>
              <p className="mt-3 text-[17px] leading-relaxed whitespace-pre-line text-foreground/85">{evento.descripcion}</p>
            </Reveal>
          )}
          {evento.lugar && (
            <Reveal>
              <p className="text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">Ubicación</p>
              <p className="mt-2 text-lg">{evento.lugar}</p>
            </Reveal>
          )}
        </section>

        {sugeridos.length > 0 && (
          <section className="mt-16 pb-16">
            <Reveal as="h2" className="mx-auto max-w-6xl px-4 font-heading text-3xl font-bold tracking-[-0.025em] sm:px-5">
              Te puede interesar
            </Reveal>
            <div className="scrollbar-oculta mx-auto mt-6 flex max-w-6xl snap-x snap-mandatory gap-4 overflow-x-auto px-4 sm:px-5">
              {sugeridos.map((e, i) => (
                <Reveal key={e.slug} delay={Math.min(i, 4) * 0.06} className="w-[44vw] max-w-[15rem] shrink-0 snap-start sm:w-56">
                  <EventoCard evento={e} />
                </Reveal>
              ))}
            </div>
          </section>
        )}

        <PublicFooter />
      </div>

      {tanda && !agotado && (
        <Dialog open={comprando} onOpenChange={setComprando}>
          <DialogContent
            className={cn(
              'gap-0 p-6 sm:max-w-md sm:rounded-[1.75rem]',
              'max-sm:top-auto max-sm:bottom-0 max-sm:left-0 max-sm:max-w-full max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-t-[1.75rem] max-sm:rounded-b-none max-sm:pb-8 max-sm:data-open:slide-in-from-bottom',
            )}
          >
            <FormularioCompra slug={slug} tandaNombre={tanda.nombre} precio={tanda.precio} disponible={disponible} />
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}

function FormularioCompra({
  slug,
  tandaNombre,
  precio,
  disponible,
}: {
  slug: string
  tandaNombre: string
  precio: number
  disponible: number
}) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [cantidad, setCantidad] = useState(1)
  const [email, setEmail] = useState('')
  const [email2, setEmail2] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [captcha, setCaptcha] = useState<string | null>(null)
  const [reinicioCaptcha, setReinicioCaptcha] = useState(0)

  const max = disponible
  const cant = Math.min(cantidad, max)
  const emailsDistintos = email2.length > 0 && email.trim().toLowerCase() !== email2.trim().toLowerCase()

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!EMAIL_REGEX.test(email.trim())) return setError('Revisá el email: no parece válido.')
    if (emailsDistintos) return setError('Los emails no coinciden.')
    if (TURNSTILE_SITE_KEY && !captcha) return setError('Esperá a que se complete la verificación de seguridad.')

    setEnviando(true)
    const res = await crearOrden(slug, cant, email.trim(), captcha ?? undefined)
    if (!res.ok) {
      setEnviando(false)
      // Cada token del captcha sirve una sola vez.
      setReinicioCaptcha((n) => n + 1)
      setError(mensajeRechazo(res.motivo, res))
      if (res.disponible !== undefined) {
        setCantidad(Math.max(1, res.disponible))
        await queryClient.invalidateQueries({ queryKey: ['evento-publico', slug] })
      }
      return
    }
    // Checkout externo (pasarela) o interno (mock en desarrollo).
    const destino = res.checkout_url ?? `/checkout/${res.access_token}`
    if (destino.startsWith(window.location.origin)) navigate(destino.slice(window.location.origin.length))
    else window.location.href = destino
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <DialogHeader>
        <DialogTitle className="font-heading text-2xl font-bold tracking-[-0.02em]">Comprar entradas</DialogTitle>
        <DialogDescription>
          {tandaNombre} · {formatARS(precio)} c/u
        </DialogDescription>
      </DialogHeader>

      <div className="flex items-center justify-between gap-4 rounded-2xl border border-foreground/10 bg-background/50 p-2 pl-4">
        <div>
          <p className="font-semibold">Cantidad</p>
          {max <= 10 && <p className="text-xs font-semibold text-acento-claro">¡Quedan pocas! Máximo {max}.</p>}
        </div>
        <div className="flex items-center gap-1" role="group" aria-label="Cantidad de entradas">
          <button
            type="button"
            aria-label="Menos entradas"
            disabled={cant <= 1}
            onClick={() => setCantidad(Math.max(1, cant - 1))}
            className="grid size-11 place-items-center rounded-full transition-[background-color,scale] hover:bg-foreground/10 active:scale-90 disabled:opacity-30"
          >
            <Minus className="size-4" />
          </button>
          <span className="w-9 text-center font-heading text-2xl font-bold tabular-nums" aria-live="polite" data-testid="cantidad">
            {cant}
          </span>
          <button
            type="button"
            aria-label="Más entradas"
            disabled={cant >= max}
            onClick={() => setCantidad(Math.min(max, cant + 1))}
            className="grid size-11 place-items-center rounded-full transition-[background-color,scale] hover:bg-foreground/10 active:scale-90 disabled:opacity-30"
          >
            <Plus className="size-4" />
          </button>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="email">Tu email</Label>
        <Input
          id="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          placeholder="nombre@email.com"
          className="h-12 rounded-xl px-4 text-base"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="email2">Repetí tu email</Label>
        <Input
          id="email2"
          type="email"
          inputMode="email"
          autoComplete="off"
          required
          aria-invalid={emailsDistintos}
          className="h-12 rounded-xl px-4 text-base"
          value={email2}
          onChange={(e) => setEmail2(e.target.value)}
          onPaste={(e) => e.preventDefault()}
        />
        {emailsDistintos && <p className="text-xs text-destructive">Los emails no coinciden.</p>}
        <p className="text-xs text-muted-foreground">Te mandamos las entradas a este email.</p>
      </div>

      <Turnstile onToken={setCaptcha} reinicio={reinicioCaptcha} />

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <button
        type="submit"
        disabled={enviando}
        className="h-14 w-full rounded-full bg-foreground text-base font-bold text-background transition-[opacity,scale] duration-150 hover:opacity-90 active:scale-[0.98] disabled:opacity-60"
      >
        {enviando ? 'Reservando…' : `Comprar ${cant} ${cant === 1 ? 'entrada' : 'entradas'} · ${formatARS(precio * cant)}`}
      </button>
      <p className="text-center text-xs text-muted-foreground">
        Al comprar aceptás los{' '}
        <a href="/terminos" target="_blank" rel="noreferrer" className="underline underline-offset-4 hover:text-foreground">
          términos y condiciones
        </a>
        .
      </p>
    </form>
  )
}
