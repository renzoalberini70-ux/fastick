import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { ArrowLeft, Ban, CameraOff, CheckCircle2, CircleAlert, Keyboard, RotateCcw, Users } from 'lucide-react'
import { useAuth } from '@/app/auth-context'
import { Medidor } from '@/components/graficos/BarraSegmentada'
import { PantallaCarga } from '@/components/PantallaCarga'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useCamaraQr, type EstadoCamara } from '@/hooks/useCamaraQr'
import { formatNumero } from '@/lib/format'
import { resumenEscaneo, validarEntrada, type ResultadoEscaneo } from '@/services/escaneo'
import type { Rol } from '@/types'

type Pantalla = { tipo: 'resultado'; r: ResultadoEscaneo } | { tipo: 'sin-conexion' }

const hora = new Intl.DateTimeFormat('es-AR', { timeStyle: 'short', hourCycle: 'h23', timeZone: 'America/Argentina/Buenos_Aires' })
const PAUSA_VALIDA_MS = 1800
const IGNORAR_REPETIDO_MS = 3000

function volverA(rol: Rol | undefined, eventId: string): string {
  if (rol === 'PRODUCTORA') return `/panel/eventos/${eventId}`
  if (rol === 'VENDEDOR') return `/vendedor/eventos/${eventId}`
  return '/escaner'
}

/** Ruta /escanear/:eventId — control de entradas en la puerta (productora, vendedor o escáner del evento). */
export function EscanearPage() {
  const { eventId = '' } = useParams()
  const { profile } = useAuth()
  const queryClient = useQueryClient()
  const [pantalla, setPantalla] = useState<Pantalla | null>(null)
  const [procesando, setProcesando] = useState(false)
  const [manual, setManual] = useState(false)
  const [codigoManual, setCodigoManual] = useState('')
  const ultimo = useRef<{ codigo: string; t: number } | null>(null)

  const resumen = useQuery({
    queryKey: ['resumen-escaneo', eventId],
    queryFn: () => resumenEscaneo(eventId),
    refetchInterval: 15_000,
  })

  const procesar = useCallback(
    async (codigo: string) => {
      const ahora = Date.now()
      if (ultimo.current && ultimo.current.codigo === codigo && ahora - ultimo.current.t < IGNORAR_REPETIDO_MS) return
      ultimo.current = { codigo, t: ahora }
      setProcesando(true)
      try {
        const r = await validarEntrada(eventId, codigo)
        setPantalla({ tipo: 'resultado', r })
        avisar(r.ok && r.resultado === 'VALIDA')
        if (r.ok && r.resultado === 'VALIDA') void queryClient.invalidateQueries({ queryKey: ['resumen-escaneo', eventId] })
      } catch {
        setPantalla({ tipo: 'sin-conexion' })
        avisar(false)
      } finally {
        setProcesando(false)
      }
    },
    [eventId, queryClient],
  )

  const siguiente = useCallback(() => {
    setPantalla(null)
    // Al volver, el mismo QR todavía puede estar frente a la cámara: se ignora unos segundos.
    if (ultimo.current) ultimo.current.t = Date.now()
  }, [])

  const { videoRef, estado, reintentar } = useCamaraQr((t) => void procesar(t), procesando || pantalla !== null || manual)

  // Una entrada válida sigue sola; un rechazo espera un toque (que nadie se lo pierda).
  useEffect(() => {
    if (pantalla?.tipo === 'resultado' && pantalla.r.ok && pantalla.r.resultado === 'VALIDA') {
      const t = window.setTimeout(siguiente, PAUSA_VALIDA_MS)
      return () => window.clearTimeout(t)
    }
  }, [pantalla, siguiente])

  async function onManual(e: FormEvent) {
    e.preventDefault()
    if (!codigoManual.trim()) return
    ultimo.current = null
    await procesar(codigoManual.trim())
    setCodigoManual('')
  }

  if (resumen.isPending) return <PantallaCarga />
  const info = resumen.data
  if (!info || !info.ok) {
    return (
      <main className="grid min-h-dvh place-items-center bg-background p-6 text-center">
        <div className="max-w-sm space-y-4">
          <Ban className="mx-auto size-10 text-muted-foreground" aria-hidden="true" />
          <h1 className="text-xl font-bold">No tenés acceso para escanear este evento</h1>
          <p className="text-sm text-muted-foreground">Pedile a la productora que te invite como personal de escaneo.</p>
          <Link to={volverA(profile?.rol, eventId)} className="text-sm underline underline-offset-4">
            Volver
          </Link>
        </div>
      </main>
    )
  }

  return (
    <main className="flex h-dvh flex-col bg-black text-white">
      {/* Encabezado: evento + contador de ingresos */}
      <header className="flex items-center gap-3 bg-background/95 px-4 py-3 text-foreground">
        <Link
          to={volverA(profile?.rol, eventId)}
          aria-label="Salir del escáner"
          className="grid size-10 shrink-0 place-items-center rounded-full hover:bg-muted"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="truncate font-heading font-bold">{info.nombre}</p>
          <div className="mt-1 flex items-center gap-2">
            <Medidor valor={info.ingresadas} total={info.total} etiqueta="Entradas ingresadas" />
            <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground tabular-nums" aria-live="polite">
              <Users className="size-3.5" aria-hidden="true" />
              {formatNumero(info.ingresadas)} / {formatNumero(info.total)}
            </span>
          </div>
        </div>
      </header>

      {/* Cámara */}
      <section className="relative flex-1 overflow-hidden" aria-label="Cámara">
        <video ref={videoRef} className="absolute inset-0 size-full object-cover" muted playsInline aria-hidden="true" />
        {estado === 'activa' && !manual && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center" aria-hidden="true">
            <div className="aspect-square w-[min(72vw,320px)] rounded-3xl border-4 border-white/80 shadow-[0_0_0_100vmax_rgba(0,0,0,0.45)]" />
          </div>
        )}
        {estado === 'activa' && !manual && (
          <p className="absolute inset-x-0 bottom-6 text-center text-sm font-medium text-white/90">
            {procesando ? 'Validando…' : 'Apuntá al QR de la entrada'}
          </p>
        )}
        {estado !== 'activa' && !manual && <AvisoCamara estado={estado} reintentar={reintentar} cargarAMano={() => setManual(true)} />}

        {manual && (
          <form onSubmit={(e) => void onManual(e)} className="absolute inset-0 flex flex-col justify-center gap-3 bg-background p-6 text-foreground">
            <label htmlFor="codigo-manual" className="font-semibold">
              Código de la entrada
            </label>
            <Input
              id="codigo-manual"
              autoFocus
              autoComplete="off"
              placeholder="Ej.: 3F2A-9C1E"
              value={codigoManual}
              onChange={(e) => setCodigoManual(e.target.value)}
              className="h-12 font-mono"
            />
            <p className="text-sm text-muted-foreground">Está debajo del QR en el email o en la página de entradas del comprador.</p>
            <Button type="submit" size="lg" className="h-12" disabled={procesando || !codigoManual.trim()}>
              {procesando ? 'Validando…' : 'Validar entrada'}
            </Button>
          </form>
        )}

        {pantalla && <Resultado pantalla={pantalla} onSiguiente={siguiente} />}
      </section>

      <footer className="flex justify-center bg-background/95 px-4 py-3">
        <Button variant="ghost" onClick={() => setManual((m) => !m)}>
          <Keyboard /> {manual ? 'Volver a la cámara' : 'Cargar código a mano'}
        </Button>
      </footer>
    </main>
  )
}

function AvisoCamara({ estado, reintentar, cargarAMano }: { estado: EstadoCamara; reintentar: () => void; cargarAMano: () => void }) {
  const textos: Record<Exclude<EstadoCamara, 'activa'>, string> = {
    iniciando: 'Abriendo la cámara…',
    'sin-permiso': 'No tenemos permiso para usar la cámara. Habilitalo en la configuración del navegador para este sitio y volvé a intentar.',
    'sin-camara': 'No encontramos una cámara en este dispositivo.',
    inseguro: 'La cámara solo funciona en una conexión segura (https).',
    error: 'No pudimos abrir la cámara.',
  }
  if (estado === 'activa') return null
  return (
    <div className="absolute inset-0 grid place-items-center bg-background p-6 text-center text-foreground">
      <div className="max-w-sm space-y-4">
        {estado !== 'iniciando' && <CameraOff className="mx-auto size-10 text-muted-foreground" aria-hidden="true" />}
        <p className="text-sm">{textos[estado]}</p>
        {estado !== 'iniciando' && (
          <div className="flex flex-wrap justify-center gap-2">
            <Button variant="outline" onClick={reintentar}>
              <RotateCcw /> Reintentar
            </Button>
            <Button onClick={cargarAMano}>
              <Keyboard /> Cargar código a mano
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}

function Resultado({ pantalla, onSiguiente }: { pantalla: Pantalla; onSiguiente: () => void }) {
  const r = pantalla.tipo === 'resultado' ? pantalla.r : null
  const valida = r?.ok && r.resultado === 'VALIDA'

  let titulo: string
  let detalle: string[] = []
  if (pantalla.tipo === 'sin-conexion') {
    titulo = 'Sin conexión'
    detalle = ['No se registró el ingreso. Revisá la conexión y escaneá de nuevo.']
  } else if (!r!.ok) {
    titulo = 'Sin acceso'
    detalle = ['Ya no tenés permiso para escanear este evento.']
  } else {
    switch (r!.resultado) {
      case 'VALIDA':
        titulo = 'Pasa'
        detalle = [`${r!.tanda} · Entrada ${r!.numero} de ${r!.de}`, r!.email_parcial]
        break
      case 'YA_USADA':
        titulo = 'Ya ingresó'
        detalle = [
          `Esta entrada se usó a las ${hora.format(new Date(r!.usada_at))}${r!.usada_por ? ` (escaneó ${r!.usada_por})` : ''}.`,
          `${r!.tanda} · Entrada ${r!.numero} de ${r!.de}`,
        ]
        break
      case 'OTRO_EVENTO':
        titulo = 'Es de otro evento'
        detalle = ['Esta entrada no es para este evento.']
        break
      case 'NO_PAGADA':
        titulo = 'No válida'
        detalle = ['La compra de esta entrada no está pagada.']
        break
      case 'NO_EXISTE':
        titulo = 'No encontrada'
        detalle = ['El código no corresponde a ninguna entrada.']
        break
      default:
        titulo = 'No es una entrada'
        detalle = ['Ese QR no es una entrada de FastTick.']
    }
  }

  const Icono = valida ? CheckCircle2 : pantalla.tipo === 'sin-conexion' ? CircleAlert : Ban
  const fondo = valida ? 'bg-exito' : pantalla.tipo === 'sin-conexion' ? 'bg-background text-foreground' : 'bg-rechazo'

  return (
    <div role="alert" className={`absolute inset-0 flex flex-col items-center justify-center gap-5 p-6 text-center ${fondo}`}>
      <Icono className="size-24" strokeWidth={1.75} aria-hidden="true" />
      <div className="space-y-2">
        <p className="font-heading text-5xl font-extrabold tracking-tight">{titulo}</p>
        {detalle.map((d) => (
          <p key={d} className="text-lg opacity-90">
            {d}
          </p>
        ))}
      </div>
      {valida ? (
        <p className="text-sm opacity-75">Siguiente en un momento…</p>
      ) : (
        <Button size="lg" variant="secondary" className="mt-2 h-14 min-w-56 text-base" onClick={onSiguiente} autoFocus>
          Escanear otra
        </Button>
      )}
    </div>
  )
}

/** Vibración y un pitido corto: agudo si pasa, grave y doble si no. */
function avisar(ok: boolean) {
  navigator.vibrate?.(ok ? 80 : [120, 80, 120, 80, 120])
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return
    const ctx = new Ctx()
    const tonos = ok ? [[880, 0, 0.12]] : [[220, 0, 0.15], [220, 0.22, 0.15]]
    for (const [freq, inicio, dur] of tonos) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.frequency.value = freq
      osc.type = ok ? 'sine' : 'square'
      gain.gain.value = 0.08
      osc.connect(gain).connect(ctx.destination)
      osc.start(ctx.currentTime + inicio)
      osc.stop(ctx.currentTime + inicio + dur)
    }
    window.setTimeout(() => void ctx.close(), 800)
  } catch {
    // Sin audio no pasa nada: queda la pantalla y la vibración.
  }
}
