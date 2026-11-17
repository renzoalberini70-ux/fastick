import { useState, type KeyboardEvent } from 'react'
import { escalaRedonda, formatEje, useAncho } from './utilidades'

export type PuntoSerie = {
  /** Etiqueta corta del eje X ("16/11", "20 h"). */
  etiqueta: string
  /** Etiqueta del tooltip y de la tabla ("lunes 16 de noviembre"). */
  etiquetaLarga: string
  valor: number
}

type Props = {
  datos: PuntoSerie[]
  tipo: 'columnas' | 'linea'
  /** Nombre de la serie: encabeza la tabla y el tooltip. */
  nombreSerie: string
  formatearValor: (n: number) => string
  /** Prefijo de las marcas del eje Y (ej. "$ "). */
  prefijoEje?: string
  /** Muestra la etiqueta del eje X en esta posición (por defecto, ~6 repartidas). */
  mostrarEtiqueta?: (i: number, total: number) => boolean
  alto?: number
  /** Resumen accesible del gráfico (lector de pantalla). */
  descripcion: string
}

const M = { arriba: 12, derecha: 12, abajo: 26 }
const COLOR = 'var(--primary)'

/**
 * Serie única (sin leyenda: el título de la card la nombra). Columnas o línea con área.
 * Hover / teclado (flechas) muestran el valor; la tabla debajo tiene todos los datos.
 */
export function GraficoSerie({
  datos,
  tipo,
  nombreSerie,
  formatearValor,
  prefijoEje = '',
  mostrarEtiqueta,
  alto = 220,
  descripcion,
}: Props) {
  const [ref, ancho] = useAncho<HTMLDivElement>()
  const [activo, setActivo] = useState<number | null>(null)

  const n = datos.length
  const { tope, paso } = escalaRedonda(Math.max(0, ...datos.map((d) => d.valor)))
  const marcas = Array.from({ length: Math.round(tope / paso) + 1 }, (_, i) => i * paso)
  const etiquetasEje = marcas.map((m) => `${prefijoEje}${formatEje(m)}`)
  const izquierda = Math.max(28, ...etiquetasEje.map((t) => t.length * 6.6 + 10))

  const plotW = Math.max(0, ancho - izquierda - M.derecha)
  const plotH = alto - M.arriba - M.abajo
  const slot = n > 0 ? plotW / n : 0
  const x = (i: number) => izquierda + slot * i + slot / 2
  const y = (v: number) => M.arriba + plotH - (v / tope) * plotH
  const base = M.arriba + plotH

  const cada = Math.max(1, Math.ceil(n / Math.max(1, Math.floor(plotW / 64))))
  const verEtiqueta = mostrarEtiqueta ?? ((i: number, total: number) => i % cada === 0 || i === total - 1)

  function onKeyDown(e: KeyboardEvent) {
    if (n === 0) return
    if (e.key === 'ArrowRight') setActivo((a) => Math.min(n - 1, (a ?? -1) + 1))
    else if (e.key === 'ArrowLeft') setActivo((a) => Math.max(0, (a ?? n) - 1))
    else if (e.key === 'Home') setActivo(0)
    else if (e.key === 'End') setActivo(n - 1)
    else return
    e.preventDefault()
  }

  const ancho_col = Math.max(1, Math.min(24, slot - 2, slot * 0.72))
  const ultimo = n - 1
  const puntos = datos.map((d, i) => `${x(i)},${y(d.valor)}`).join(' ')

  return (
    <div className="space-y-3">
      <div
        ref={ref}
        className="relative rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        style={{ height: alto }}
        tabIndex={0}
        role="img"
        aria-label={`${descripcion} Usá las flechas para recorrer los valores.`}
        onKeyDown={onKeyDown}
        onFocus={() => setActivo((a) => a ?? ultimo)}
        onBlur={() => setActivo(null)}
        onPointerLeave={() => setActivo(null)}
      >
        {ancho > 0 && (
          <svg width={ancho} height={alto} className="block overflow-visible" aria-hidden="true">
            {/* Guías y eje Y: líneas finas, sólidas y apagadas. */}
            {marcas.map((m, i) => (
              <g key={m}>
                <line x1={izquierda} x2={ancho - M.derecha} y1={y(m)} y2={y(m)} stroke="var(--border)" strokeWidth={1} />
                <text
                  x={izquierda - 8}
                  y={y(m)}
                  dy="0.32em"
                  textAnchor="end"
                  className="fill-muted-foreground text-[11px] tabular-nums"
                >
                  {etiquetasEje[i]}
                </text>
              </g>
            ))}

            {/* Eje X */}
            {datos.map((d, i) =>
              verEtiqueta(i, n) ? (
                <text
                  key={`x${i}`}
                  x={x(i)}
                  y={base + 18}
                  // Centrada en su punto; en los extremos, solo si no se sale del gráfico.
                  textAnchor={
                    x(i) + d.etiqueta.length * 3.4 > ancho ? 'end' : x(i) - d.etiqueta.length * 3.4 < izquierda - 8 ? 'start' : 'middle'
                  }
                  className="fill-muted-foreground text-[11px] tabular-nums"
                >
                  {d.etiqueta}
                </text>
              ) : null,
            )}

            {tipo === 'columnas' &&
              datos.map((d, i) => {
                if (d.valor <= 0) return null
                const h = base - y(d.valor)
                const r = Math.min(4, ancho_col / 2, h)
                const x0 = x(i) - ancho_col / 2
                const x1 = x0 + ancho_col
                const y0 = base - h
                // Extremo de dato redondeado (4px), base recta.
                const path = `M${x0},${base} V${y0 + r} Q${x0},${y0} ${x0 + r},${y0} H${x1 - r} Q${x1},${y0} ${x1},${y0 + r} V${base} Z`
                return <path key={i} d={path} fill={COLOR} opacity={activo === null || activo === i ? 1 : 0.55} />
              })}

            {tipo === 'linea' && n > 0 && (
              <>
                {n > 1 && (
                  <>
                    <polygon points={`${x(0)},${base} ${puntos} ${x(ultimo)},${base}`} fill={COLOR} opacity={0.1} />
                    <polyline points={puntos} fill="none" stroke={COLOR} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                  </>
                )}
                {activo !== null && (
                  <line x1={x(activo)} x2={x(activo)} y1={M.arriba} y2={base} stroke="var(--muted-foreground)" strokeWidth={1} />
                )}
                {/* Punto final (o el activo) con anillo del color de la superficie. */}
                <circle
                  cx={x(activo ?? ultimo)}
                  cy={y(datos[activo ?? ultimo].valor)}
                  r={4}
                  fill={COLOR}
                  stroke="var(--card)"
                  strokeWidth={2}
                />
              </>
            )}

            {/* Zonas de hover: toda la franja de cada punto (más grande que la marca). */}
            {datos.map((_, i) => (
              <rect
                key={`h${i}`}
                x={izquierda + slot * i}
                y={M.arriba}
                width={slot}
                height={plotH}
                fill="transparent"
                onPointerEnter={() => setActivo(i)}
                onPointerMove={() => setActivo(i)}
              />
            ))}
          </svg>
        )}

        {activo !== null && ancho > 0 && datos[activo] && (
          <Tooltip
            x={x(activo)}
            ancho={ancho}
            valor={formatearValor(datos[activo].valor)}
            etiqueta={datos[activo].etiquetaLarga}
          />
        )}
      </div>

      <details className="group text-sm">
        <summary className="cursor-pointer text-muted-foreground select-none hover:text-foreground">Ver datos en tabla</summary>
        <div className="mt-2 max-h-64 overflow-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-card">
              <tr className="border-b text-left">
                <th className="px-3 py-2 font-medium">Período</th>
                <th className="px-3 py-2 text-right font-medium">{nombreSerie}</th>
              </tr>
            </thead>
            <tbody>
              {datos.map((d) => (
                <tr key={d.etiquetaLarga} className="border-b last:border-0">
                  <td className="px-3 py-1.5">{d.etiquetaLarga}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{formatearValor(d.valor)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}

function Tooltip({ x, ancho, valor, etiqueta }: { x: number; ancho: number; valor: string; etiqueta: string }) {
  const W = 180
  const left = Math.min(Math.max(0, x - W / 2), Math.max(0, ancho - W))
  return (
    <div
      className="pointer-events-none absolute top-0 z-10 rounded-lg border bg-popover px-3 py-2 text-popover-foreground shadow-lg"
      style={{ left, width: W }}
    >
      <p className="font-semibold tabular-nums">{valor}</p>
      <p className="text-xs text-muted-foreground first-letter:uppercase">{etiqueta}</p>
    </div>
  )
}
