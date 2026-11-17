interface ErrorConCodigo {
  code?: string
  message?: string
}

/** Traduce errores de Supabase/Postgres a mensajes entendibles para el usuario. */
export function mensajeError(error: unknown): string {
  const e = (error ?? {}) as ErrorConCodigo
  const msg = e.message ?? ''

  if (e.code === '23505') {
    if (msg.includes('slug')) return 'Ese link ya está en uso por otro evento. Probá con otro.'
    if (msg.includes('event_id_email')) return 'Ese email ya fue invitado a este evento.'
    if (msg.includes('event_id_orden')) return 'Ya hay una tanda con ese orden.'
    return 'Ya existe un registro con esos datos.'
  }
  if (e.code === '42501' || msg.includes('row-level security') || msg.includes('permission denied')) {
    return 'No tenés permisos para hacer esto.'
  }
  if (e.code === '23503') return 'No se puede borrar porque tiene datos asociados (por ejemplo, ventas).'
  if (msg === 'Invalid login credentials') return 'Email o contraseña incorrectos.'
  if (msg.includes('User already registered')) return 'Ya existe una cuenta con ese email.'
  if (msg.includes('Password should be')) return 'La contraseña debe tener al menos 8 caracteres.'
  if (msg.includes('should be different from the old password')) return 'La contraseña nueva tiene que ser distinta de la anterior.'
  if (e.code === 'over_email_send_rate_limit' || msg.toLowerCase().includes('rate limit')) {
    return 'Mandamos demasiados emails en poco tiempo. Esperá unos minutos y probá de nuevo.'
  }
  if (msg.includes('Failed to fetch')) return 'No pudimos conectarnos. Revisá tu conexión e intentá de nuevo.'
  return msg || 'Ocurrió un error inesperado.'
}
