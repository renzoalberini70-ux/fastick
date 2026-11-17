const ars = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' })
const fechaHora = new Intl.DateTimeFormat('es-AR', {
  dateStyle: 'full',
  timeStyle: 'short',
  hourCycle: 'h23',
  timeZone: 'America/Argentina/Buenos_Aires',
})
const fechaCorta = new Intl.DateTimeFormat('es-AR', {
  dateStyle: 'short',
  timeStyle: 'short',
  hourCycle: 'h23',
  timeZone: 'America/Argentina/Buenos_Aires',
})

export function formatARS(monto: number): string {
  return ars.format(monto)
}

export function formatFecha(iso: string): string {
  return fechaHora.format(new Date(iso))
}

export function formatFechaCorta(iso: string): string {
  return fechaCorta.format(new Date(iso))
}

/** ISO (UTC) → valor para <input type="datetime-local"> en hora local del navegador. */
export function isoToInputLocal(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  const offset = d.getTimezoneOffset() * 60_000
  return new Date(d.getTime() - offset).toISOString().slice(0, 16)
}

/** Valor de <input type="datetime-local"> → ISO (UTC). */
export function inputLocalToIso(value: string): string | null {
  return value ? new Date(value).toISOString() : null
}

export function formatNumero(n: number): string {
  return n.toLocaleString('es-AR')
}

/** Código corto de una entrada para cargarla a mano en la puerta: "3F2A-9C1E" (primeros 8 caracteres del QR). */
export function codigoCorto(codigoQr: string): string {
  const base = codigoQr.replace(/-/g, '').slice(0, 8).toUpperCase()
  return `${base.slice(0, 4)}-${base.slice(4)}`
}
