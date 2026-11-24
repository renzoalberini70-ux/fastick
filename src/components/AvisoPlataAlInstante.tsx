import { useState } from 'react'
import { ExternalLink, Zap } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

// El plazo en que Mercado Pago libera la plata (al instante / 10 / 18 / 35 días) es una
// configuración de la cuenta de cada productora: FastTick no puede elegirlo por ella.
// Por eso, al conectar, le explicamos cómo ponerlo "al instante".

const PASOS = [
  'Entrá a tu cuenta de Mercado Pago, mejor desde la computadora.',
  'En el menú, abrí Soluciones para vender → Costos y cuotas.',
  'Elegí la pestaña Checkout y tocá Configurar costos por cobro.',
  'Marcá "Al instante" en cada medio de pago y guardá.',
]

function clave(cuentaMp: string) {
  return `fasttick:aviso-plazo-mp:${cuentaMp}`
}

function leerOculto(cuentaMp: string): boolean {
  try {
    return localStorage.getItem(clave(cuentaMp)) === '1'
  } catch {
    return false
  }
}

/** Aviso para que la productora reciba la plata de sus entradas al instante. */
export function AvisoPlataAlInstante({ cuentaMp }: { cuentaMp: string }) {
  const [oculto, setOculto] = useState(() => leerOculto(cuentaMp))

  function guardar(valor: boolean) {
    setOculto(valor)
    try {
      if (valor) localStorage.setItem(clave(cuentaMp), '1')
      else localStorage.removeItem(clave(cuentaMp))
    } catch {
      // Sin almacenamiento: el aviso vuelve a aparecer la próxima vez, no pasa nada.
    }
  }

  if (oculto) {
    return (
      <button type="button" onClick={() => guardar(false)} className="flex items-center gap-1.5 text-sm text-uv underline-offset-4 hover:underline">
        <Zap className="size-4" aria-hidden="true" /> ¿Cómo recibir la plata de tus entradas al instante?
      </button>
    )
  }

  return (
    <Card className="border-primary/40">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Zap className="size-5 text-uv" aria-hidden="true" /> Recibí la plata al instante
        </CardTitle>
        <CardDescription>
          Por defecto, Mercado Pago deja el dinero de cada venta "a liquidar" durante algunos días. Podés tenerlo disponible apenas se vende la
          entrada, con una comisión un poco mayor. Se configura una sola vez en tu cuenta de Mercado Pago:
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <ol className="space-y-2.5">
          {PASOS.map((paso, i) => (
            <li key={paso} className="flex gap-3 text-sm">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary/15 text-xs font-bold text-uv">{i + 1}</span>
              <span className="pt-0.5">{paso}</span>
            </li>
          ))}
        </ol>
        <p className="text-xs text-muted-foreground">
          En esa pantalla vas a ver cuánto cobra Mercado Pago por cada plazo. El cambio aplica a las ventas nuevas.
        </p>
        <div className="flex flex-wrap gap-2">
          <a
            href="https://www.mercadopago.com.ar/home"
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Abrir Mercado Pago <ExternalLink className="size-4" aria-hidden="true" />
          </a>
          <Button variant="outline" onClick={() => guardar(true)}>
            Ya lo configuré
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
