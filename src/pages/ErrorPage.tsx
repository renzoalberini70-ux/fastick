import { useEffect, useState } from 'react'
import { useRouteError } from 'react-router'
import { RefreshCw } from 'lucide-react'
import { Logo } from '@/components/Logo'
import { PantallaCarga } from '@/components/PantallaCarga'
import { esErrorDeVersion, recargarPorVersionNueva } from '@/lib/versionNueva'

/** Error inesperado de una ruta. Si es por una versión nueva publicada, recarga sola. */
export function ErrorPage() {
  const error = useRouteError()
  const deVersion = esErrorDeVersion(error)
  // Si es por una versión nueva, recarga una sola vez (si ya lo intentó hace poco, muestra el mensaje).
  const [recargando] = useState(() => deVersion && recargarPorVersionNueva())

  useEffect(() => {
    if (!deVersion) console.error(error)
  }, [deVersion, error])

  if (recargando) return <PantallaCarga />

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-background px-4 text-center">
      <Logo className="mb-10 text-2xl" />
      <h1 className="font-heading text-3xl font-extrabold tracking-[-0.03em] sm:text-4xl">
        {deVersion ? 'Hay una versión nueva' : 'Algo salió mal'}
      </h1>
      <p className="mt-3 max-w-sm text-muted-foreground">
        {deVersion
          ? 'Actualizamos FastTick mientras tenías la página abierta. Recargala para seguir.'
          : 'Tuvimos un problema al mostrar esta página. Probá recargarla.'}
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={() => window.location.reload()} className="cta bg-primary text-primary-foreground">
          <RefreshCw className="size-4" aria-hidden="true" /> Recargar
        </button>
        <a href="/" className="cta border border-border bg-card hover:bg-muted">
          Ir al inicio
        </a>
      </div>
    </main>
  )
}
