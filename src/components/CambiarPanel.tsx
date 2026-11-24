import { ArrowLeftRight } from 'lucide-react'
import { usePaneles } from '@/app/usePaneles'
import { ButtonLink } from './ButtonLink'

/** Botón "Cambiar panel" de los encabezados: solo aparece si la cuenta tiene más de un panel. */
export function CambiarPanel() {
  const { paneles } = usePaneles()
  if (paneles.length < 2) return null
  return (
    <ButtonLink variant="ghost" size="sm" to="/elegir" title="Cambiar de panel" aria-label="Cambiar de panel">
      <ArrowLeftRight className="size-4" />
      <span className="hidden sm:inline">Cambiar panel</span>
    </ButtonLink>
  )
}
