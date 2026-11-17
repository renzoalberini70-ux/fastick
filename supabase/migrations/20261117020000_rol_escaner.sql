-- =============================================================================
-- FastTick — Migración 11: rol ESCANER
-- Va sola porque un valor nuevo de enum no se puede usar en la misma transacción
-- en la que se agrega. La lógica de escaneo está en la migración siguiente.
-- =============================================================================

alter type public.rol_usuario add value if not exists 'ESCANER';
