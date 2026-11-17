// Fechas en hora argentina para la cartelera pública (filtros y etiquetas).

const TZ = 'America/Argentina/Buenos_Aires'

/** "2026-11-21" en hora argentina. */
export function diaAR(fecha: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(fecha)
}

/** 0 = domingo … 6 = sábado, en hora argentina. */
function diaSemanaAR(fecha: Date): number {
  const d = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short' }).format(fecha)
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(d)
}

/** Suma `n` días a un día "YYYY-MM-DD". */
export function sumarDias(dia: string, n: number): string {
  const d = new Date(`${dia}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export type FiltroFecha = 'todos' | 'hoy' | 'finde' | 'proximo-finde'

/** Rango [desde, hasta] de días (inclusive) para cada filtro, relativo a `ahora`. */
export function rangoFiltro(filtro: FiltroFecha, ahora: Date): [string, string] | null {
  const hoy = diaAR(ahora)
  const dow = diaSemanaAR(ahora)
  if (filtro === 'todos') return null
  if (filtro === 'hoy') return [hoy, hoy]

  // "Este finde" = viernes a domingo de esta semana (si hoy ya es finde, desde hoy).
  const hastaViernes = dow === 0 ? -2 : 5 - dow
  const viernes = sumarDias(hoy, hastaViernes)
  const domingo = sumarDias(viernes, 2)
  if (filtro === 'finde') return [dow === 0 || dow === 6 ? hoy : viernes, domingo]
  return [sumarDias(viernes, 7), sumarDias(domingo, 7)]
}

export function enRango(fechaIso: string, rango: [string, string] | null): boolean {
  if (!rango) return true
  const d = diaAR(new Date(fechaIso))
  return d >= rango[0] && d <= rango[1]
}

const fmtKicker = new Intl.DateTimeFormat('es-AR', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short' })
const fmtHora = new Intl.DateTimeFormat('es-AR', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

/** "SÁB 21 NOV · 23:30" para las tarjetas. */
export function kickerFecha(iso: string, conHora = true): string {
  const d = new Date(iso)
  const base = fmtKicker.format(d).replace(/\./g, '').replace(/,/g, '').toUpperCase()
  return conHora ? `${base} · ${fmtHora.format(d)}` : base
}

/** { mes: "NOV", dia: "19" } para el mosaico de fecha. */
export function mosaicoFecha(iso: string): { mes: string; dia: string } {
  const d = new Date(iso)
  const mes = new Intl.DateTimeFormat('es-AR', { timeZone: TZ, month: 'short' }).format(d).replace('.', '').toUpperCase()
  const dia = new Intl.DateTimeFormat('es-AR', { timeZone: TZ, day: 'numeric' }).format(d)
  return { mes, dia }
}
