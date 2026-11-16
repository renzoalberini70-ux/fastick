import { useEffect, useState } from 'react'

function segundosHasta(hasta: string | null | undefined): number {
  return hasta ? Math.max(0, Math.floor((new Date(hasta).getTime() - Date.now()) / 1000)) : 0
}

/** Segundos que faltan hasta `hasta` (ISO). Se actualiza cada segundo. */
export function useCuentaRegresiva(hasta: string | null | undefined): number {
  const [ahora, setAhora] = useState(() => Date.now())

  useEffect(() => {
    const id = setInterval(() => setAhora(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  void ahora // fuerza el recálculo en cada tick
  return segundosHasta(hasta)
}

export function formatMinutos(segundos: number): string {
  const m = Math.floor(segundos / 60)
  const s = segundos % 60
  return `${m}:${String(s).padStart(2, '0')}`
}
