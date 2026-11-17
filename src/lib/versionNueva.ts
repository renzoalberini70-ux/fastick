// Después de publicar una versión nueva, una pestaña que ya estaba abierta sigue pidiendo
// los archivos JS de la versión anterior, que ya no existen (el servidor devuelve el HTML
// de la app y el navegador falla con "Failed to fetch dynamically imported module").
// La solución es recargar la página una vez para traer la versión nueva.

const CLAVE = 'fasttick:recarga-por-version'
/** Si ya recargamos hace menos que esto, no volvemos a recargar (evita un bucle infinito). */
const ESPERA_MS = 15_000

/** ¿El error es por un archivo de una versión anterior que ya no existe? */
export function esErrorDeVersion(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error ?? '')
  return (
    msg.includes('Failed to fetch dynamically imported module') ||
    msg.includes('error loading dynamically imported module') ||
    msg.includes('Importing a module script failed') ||
    msg.includes('is not a valid JavaScript MIME type')
  )
}

/** Recarga la página para traer la versión nueva. Devuelve false si ya se intentó hace poco. */
export function recargarPorVersionNueva(): boolean {
  try {
    const ultima = Number(sessionStorage.getItem(CLAVE) ?? 0)
    if (Date.now() - ultima < ESPERA_MS) return false
    sessionStorage.setItem(CLAVE, String(Date.now()))
  } catch {
    // Sin sessionStorage (modo privado estricto): recargamos igual; el peor caso es un reintento.
  }
  window.location.reload()
  return true
}
