import { useEffect, useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router'
import { Calendar, MapPin, Minus, Plus } from 'lucide-react'
import { PantallaCarga } from '@/components/PantallaCarga'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { formatARS, formatFecha } from '@/lib/format'
import { crearOrden, obtenerEventoPublico } from '@/services/public'
import { mensajeRechazo } from '@/types/compra'
import { NotFoundPage } from '../NotFoundPage'

const EMAIL_REGEX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

/** Ruta pública /e/:slug — el comprador no necesita cuenta. */
export function EventPage() {
  const { slug = '' } = useParams()
  const { data, isPending, error } = useQuery({
    queryKey: ['evento-publico', slug],
    queryFn: () => obtenerEventoPublico(slug),
    refetchInterval: 30_000,
  })

  useEffect(() => {
    if (data) document.title = `${data.evento.nombre} · FastTick`
  }, [data])

  if (isPending) return <PantallaCarga />
  if (error) return <p className="p-6 text-center text-destructive">No pudimos cargar el evento. Recargá la página.</p>
  if (!data) return <NotFoundPage />

  const { evento, tanda, disponible } = data
  const agotado = !tanda || disponible <= 0

  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-xl pb-12 sm:px-4 sm:pt-8">
        {evento.imagen_url && (
          <img
            src={evento.imagen_url}
            alt={`Flyer de ${evento.nombre}`}
            className="w-full object-cover sm:rounded-3xl sm:border sm:shadow-[0_24px_60px_-28px_rgba(0,0,0,0.8)]"
          />
        )}

        <div className="space-y-6 px-4 pt-6 sm:px-0">
          <div className="space-y-3">
            <h1 className="text-4xl leading-[1.05] font-extrabold sm:text-5xl">{evento.nombre}</h1>
            <div className="flex flex-wrap gap-2 text-sm">
              <span className="inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1.5">
                <Calendar className="size-4 shrink-0 text-uv" /> <span className="first-letter:uppercase">{formatFecha(evento.fecha)}</span>
              </span>
              {evento.lugar && (
                <span className="inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1.5">
                  <MapPin className="size-4 shrink-0 text-uv" /> {evento.lugar}
                </span>
              )}
            </div>
          </div>

          {agotado ? (
            <Card className="py-0">
              <CardContent className="py-8 text-center">
                <p className="font-heading text-3xl font-extrabold">Agotado</p>
                <p className="mt-1 text-sm text-muted-foreground">No hay entradas disponibles en este momento.</p>
              </CardContent>
            </Card>
          ) : (
            <FormularioCompra slug={slug} tandaNombre={tanda.nombre} precio={tanda.precio} disponible={disponible} />
          )}

          {evento.descripcion && (
            <div className="space-y-2">
              <h2 className="text-lg font-bold">Sobre el evento</h2>
              <p className="text-sm leading-relaxed whitespace-pre-line text-muted-foreground">{evento.descripcion}</p>
            </div>
          )}
        </div>

        <p className="mt-12 text-center text-xs text-muted-foreground">
          Entradas por <span className="font-heading font-extrabold text-foreground">FastTick</span>
        </p>
      </div>
    </main>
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

  const max = disponible
  const cant = Math.min(cantidad, max)
  const emailsDistintos = email2.length > 0 && email.trim().toLowerCase() !== email2.trim().toLowerCase()

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!EMAIL_REGEX.test(email.trim())) return setError('Revisá el email: no parece válido.')
    if (emailsDistintos) return setError('Los emails no coinciden.')

    setEnviando(true)
    const res = await crearOrden(slug, cant, email.trim())
    if (!res.ok) {
      setEnviando(false)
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
    <Card className="gap-0 overflow-hidden py-0 shadow-[0_24px_60px_-28px_rgba(0,0,0,0.8)]">
      {/* Cabecera tipo entrada: tanda + precio */}
      <div className="flex items-end justify-between gap-4 px-5 pt-5 pb-4">
        <div>
          <p className="text-xs font-bold tracking-widest text-acento-claro uppercase">{tandaNombre}</p>
          <p className="mt-1.5 font-heading text-4xl leading-none font-extrabold">{formatARS(precio)}</p>
        </div>
        {max <= 10 && (
          <span className="rounded-full bg-acento px-2.5 py-1 text-xs font-bold text-acento-foreground">¡Quedan pocas! Máximo {max}.</span>
        )}
      </div>
      <div className="relative" aria-hidden="true">
        <span className="absolute top-0 -left-3 size-6 -translate-y-1/2 rounded-full bg-background" />
        <span className="absolute top-0 -right-3 size-6 -translate-y-1/2 rounded-full bg-background" />
        <div className="talon mx-5" />
      </div>
      <CardContent className="py-5">
        <form onSubmit={onSubmit} className="space-y-5">
          <div className="flex items-center justify-between gap-4">
            <p className="font-semibold">Cantidad</p>
            <div className="flex items-center gap-1 rounded-full border bg-background p-1" role="group" aria-label="Cantidad de entradas">
              <Button
                type="button"
                variant="ghost"
                size="icon-lg"
                className="rounded-full"
                aria-label="Menos entradas"
                disabled={cant <= 1}
                onClick={() => setCantidad(Math.max(1, cant - 1))}
              >
                <Minus />
              </Button>
              <span className="w-10 text-center font-heading text-2xl font-extrabold tabular-nums" aria-live="polite" data-testid="cantidad">
                {cant}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon-lg"
                className="rounded-full"
                aria-label="Más entradas"
                disabled={cant >= max}
                onClick={() => setCantidad(Math.min(max, cant + 1))}
              >
                <Plus />
              </Button>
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
              value={email2}
              onChange={(e) => setEmail2(e.target.value)}
              onPaste={(e) => e.preventDefault()}
            />
            {emailsDistintos && <p className="text-xs text-destructive">Los emails no coinciden.</p>}
            <p className="text-xs text-muted-foreground">Te mandamos las entradas a este email.</p>
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={enviando}>
            {enviando ? 'Reservando…' : `Comprar ${cant} ${cant === 1 ? 'entrada' : 'entradas'} · ${formatARS(precio * cant)}`}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
