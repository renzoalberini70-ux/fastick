import { Link } from 'react-router'
import { cn } from '@/lib/utils'

/**
 * Isotipo de FastTick: monograma FT.
 * - Una T cuya mitad derecha, con el brazo medio, forma una F: Fast + Tick en un solo signo.
 * - Inclinado (velocidad) y con una muesca de entrada en el fuste, alineada con el brazo de la F
 *   (el troquel de un ticket, como si el brazo atravesara el fuste).
 * Usa `currentColor`: se pinta con clases de texto (`text-primary`, `text-foreground`, etc.).
 * El mismo trazo está en public/favicon.svg y public/brand/*.svg, generados por scripts/generar-marca.py:
 * si cambia el trazo, cambiarlo en ese script también y volver a correrlo.
 */
export function LogoMark({ className, title }: { className?: string; title?: string }) {
  return (
    <svg
      viewBox="4 10 92 80"
      className={cn('h-7 w-auto shrink-0', className)}
      fill="currentColor"
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
    >
      {title && <title>{title}</title>}
      <path transform="translate(5 0) skewX(-12)" d="M10 14H90V34H58V46H80V64H58V86H36V61A6 6 0 0 0 36 49V34H10Z" />
    </svg>
  )
}

/** Logo horizontal: isotipo violeta + "FastTick" en Outfit. Siempre lleva al home. El tamaño sigue al font-size (`text-xl` por defecto). */
export function Logo({ className, sufijo }: { className?: string; sufijo?: string }) {
  return (
    <Link
      to="/"
      aria-label="FastTick, ir al inicio"
      className={cn('inline-flex items-center gap-[0.36em] font-heading text-xl font-extrabold tracking-[-0.035em]', className)}
    >
      {/* Proporción del sistema de marca: el trazo del isotipo mide 1.3 × la altura de mayúscula. */}
      <LogoMark className="h-[0.95em] text-primary" />
      <span>FastTick</span>
      {sufijo && <span className="font-sans text-sm font-normal tracking-normal text-muted-foreground">· {sufijo}</span>}
    </Link>
  )
}
