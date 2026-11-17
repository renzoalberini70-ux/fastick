import { useLayoutEffect, useRef, useState } from 'react'

/** Ancho real de un contenedor (los gráficos se dibujan en píxeles para que el texto no se deforme). */
export function useAncho<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [ancho, setAncho] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    setAncho(el.clientWidth)
    const ro = new ResizeObserver(([entrada]) => setAncho(entrada.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, ancho] as const
}

/** Máximo "redondo" del eje y su paso, para ~`marcas` líneas de guía (0 / 2.500 / 5.000 …). */
export function escalaRedonda(max: number, marcas = 4): { tope: number; paso: number } {
  if (max <= 0) return { tope: 1, paso: 1 }
  const crudo = max / marcas
  const pot = 10 ** Math.floor(Math.log10(crudo))
  const paso = [1, 2, 2.5, 5, 10].map((m) => m * pot).find((p) => p >= crudo) ?? 10 * pot
  return { tope: Math.ceil(max / paso) * paso, paso }
}

const compacto = new Intl.NumberFormat('es-AR', { notation: 'compact', maximumFractionDigits: 1 })
const entero = new Intl.NumberFormat('es-AR')

/** Para ejes: completo debajo de 10.000, compacto arriba (12 mil, 1,2 M). */
export function formatEje(n: number): string {
  return Math.abs(n) < 10_000 ? entero.format(n) : compacto.format(n)
}

export function formatPorcentaje(tasa: number): string {
  return new Intl.NumberFormat('es-AR', { style: 'percent', maximumFractionDigits: tasa > 0 && tasa < 0.1 ? 1 : 0 }).format(tasa)
}
