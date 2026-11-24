import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { ChevronRight } from 'lucide-react'
import { EstadoBadge } from '@/components/EstadoBadge'
import { PantallaCarga } from '@/components/PantallaCarga'
import { SumarProductora } from '@/components/SumarProductora'
import { Card, CardContent } from '@/components/ui/card'
import { formatFechaCorta } from '@/lib/format'
import { listarEventosVendedor } from '@/services/vendedor'

export function VendedorEventosPage() {
  const { data: eventos, isPending } = useQuery({ queryKey: ['vendedor-eventos'], queryFn: listarEventosVendedor })

  if (isPending) return <PantallaCarga />

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Mis eventos</h1>
      {!eventos?.length && (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            Todavía no tenés eventos asignados.
          </CardContent>
        </Card>
      )}
      {eventos?.map((ev) => (
        <Link key={ev.id} to={`/vendedor/eventos/${ev.id}`} className="block">
          <Card className="transition-colors hover:bg-muted/50">
            <CardContent className="flex items-center gap-3">
              <div className="flex-1">
                <p className="font-semibold">{ev.nombre}</p>
                <p className="text-sm text-muted-foreground">{formatFechaCorta(ev.fecha)}</p>
              </div>
              <EstadoBadge estado={ev.estado} />
              <ChevronRight className="size-4 text-muted-foreground" />
            </CardContent>
          </Card>
        </Link>
      ))}
      <SumarProductora />
    </div>
  )
}
