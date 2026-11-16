import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Cartelera } from '@/components/public/Cartelera'
import { HeroDestacados } from '@/components/public/HeroDestacados'
import { PublicFooter } from '@/components/public/PublicFooter'
import { PublicHeader } from '@/components/public/PublicHeader'
import { SeccionOrganizadores } from '@/components/public/SeccionOrganizadores'
import { listarEventosPublicos } from '@/services/public'

/** Inicio público: destacados, cartelera de eventos y sección para productoras. */
export function HomePage() {
  const { data: eventos = [], isPending } = useQuery({ queryKey: ['cartelera'], queryFn: listarEventosPublicos })

  useEffect(() => {
    document.title = 'FastTick · Entradas con QR en segundos'
  }, [])

  // Destacados: los próximos 8, priorizando los que tienen flyer.
  const destacados = [...eventos]
    .sort((a, b) => Number(Boolean(b.imagen_url)) - Number(Boolean(a.imagen_url)))
    .slice(0, 8)
    .sort((a, b) => (a.fecha ?? '').localeCompare(b.fecha ?? ''))

  return (
    <div className="min-h-screen overflow-x-clip bg-background">
      <PublicHeader />
      <main>
        {destacados.length > 0 ? <HeroDestacados eventos={destacados} /> : <div className="h-8" />}
        <Cartelera eventos={eventos} cargando={isPending} />
        <SeccionOrganizadores eventos={eventos.slice(0, 12)} />
      </main>
      <PublicFooter />
    </div>
  )
}
