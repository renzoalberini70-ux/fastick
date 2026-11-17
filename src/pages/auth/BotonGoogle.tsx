import { cn } from '@/lib/utils'

/** Botón blanco "Continuar con Google" de las pantallas de acceso. */
export function BotonGoogle({ onClick, disabled, children = 'Continuar con Google' }: { onClick: () => void; disabled?: boolean; children?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'flex h-12 w-full items-center justify-center gap-2.5 rounded-2xl bg-white text-[15px] font-semibold text-[#111] transition-[background-color,scale] hover:bg-white/90 active:scale-[0.98]',
        'focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50',
      )}
    >
      <svg viewBox="0 0 24 24" className="size-[18px]" aria-hidden="true">
        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" />
        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
        <path fill="#FBBC05" d="M5.84 14.1A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.44.34-2.1V7.06H2.18A11 11 0 0 0 1 12c0 1.78.43 3.45 1.18 4.94l3.66-2.84z" />
        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.3 9.14 5.38 12 5.38z" />
      </svg>
      {children}
    </button>
  )
}

/** Separador "o con tu email". */
export function SeparadorAuth({ texto }: { texto: string }) {
  return (
    <div className="my-6 flex items-center gap-3 text-sm text-white/50">
      <span className="h-px flex-1 bg-white/10" />
      {texto}
      <span className="h-px flex-1 bg-white/10" />
    </div>
  )
}
