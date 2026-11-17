import { formatPorcentaje, useAncho } from './utilidades'

export type Parte = {
  nombre: string
  valor: number
  /** Detalle para la leyenda y el nombre accesible ("12 entradas · $ 120.000"). */
  detalle: string
  /** Clases de color del bloque y de su texto (texto blanco o casi negro según la luminancia del relleno). */
  claseFondo: string
  claseTexto: string
}

/**
 * Una totalidad partida en pocas partes (≤ 6): bloques de 28px con su porcentaje adentro si entra,
 * separados por un hueco de 2px, y leyenda con los nombres en el mismo orden.
 */
export function BarraSegmentada({ partes, descripcion }: { partes: Parte[]; descripcion: string }) {
  const [ref, ancho] = useAncho<HTMLDivElement>()
  const total = partes.reduce((a, p) => a + p.valor, 0)
  const visibles = partes.filter((p) => p.valor > 0)
  const resumen = partes
    .map((p) => `${p.nombre}: ${p.detalle} (${formatPorcentaje(total ? p.valor / total : 0)})`)
    .join('; ')

  return (
    <div className="space-y-3">
      <div ref={ref} role="img" aria-label={`${descripcion}. ${resumen}.`} className="flex h-7 gap-0.5">
        {total === 0 ? (
          <div className="h-full w-full rounded bg-muted" />
        ) : (
          visibles.map((p) => {
            const share = p.valor / total
            const texto = formatPorcentaje(share)
            const entra = ancho * share >= texto.length * 7.5 + 16
            return (
              <div
                key={p.nombre}
                title={`${p.nombre}: ${p.detalle} (${texto})`}
                className={`flex h-full items-center rounded px-2 text-xs font-semibold tabular-nums ${p.claseFondo} ${p.claseTexto}`}
                style={{ width: `${share * 100}%` }}
              >
                {entra ? texto : null}
              </div>
            )
          })
        )}
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
        {partes.map((p) => (
          <li key={p.nombre} className="flex items-center gap-2">
            <span className={`size-2.5 rounded-sm ${p.claseFondo}`} aria-hidden="true" />
            <span>{p.nombre}</span>
            <span className="text-muted-foreground">{p.detalle}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Medidor: una proporción contra su límite. La pista es un tono más claro del mismo color. */
export function Medidor({ valor, total, etiqueta, className = 'bg-primary', pista = 'bg-primary/20' }: {
  valor: number
  total: number
  etiqueta: string
  className?: string
  pista?: string
}) {
  const share = total > 0 ? Math.min(1, valor / total) : 0
  return (
    <div
      role="meter"
      aria-label={etiqueta}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={valor}
      className={`h-2 w-full overflow-hidden rounded-full ${pista}`}
    >
      {share > 0 && <div className={`h-full rounded-full ${className}`} style={{ width: `${Math.max(share * 100, 1.5)}%` }} />}
    </div>
  )
}
