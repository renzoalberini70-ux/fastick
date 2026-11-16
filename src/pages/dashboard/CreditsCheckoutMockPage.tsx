import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Navigate, useNavigate, useParams } from 'react-router'
import { FlaskConical } from 'lucide-react'
import { PantallaCarga } from '@/components/PantallaCarga'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatARS, formatNumero } from '@/lib/format'
import { obtenerCompra, pagarCreditosMock } from '@/services/creditos'

/** Checkout SIMULADO de créditos (solo desarrollo, sin Mercado Pago configurado). */
export function CreditsCheckoutMockPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [pagando, setPagando] = useState(false)
  const { data: compra, isPending } = useQuery({ queryKey: ['compra-creditos', id], queryFn: () => obtenerCompra(id) })

  if (isPending) return <PantallaCarga />
  if (!compra || compra.estado_pago !== 'PENDIENTE') return <Navigate to="/panel/creditos" replace />

  async function onPagar() {
    setPagando(true)
    await pagarCreditosMock(id)
    navigate(`/panel/creditos?compra=${id}`, { replace: true })
  }

  return (
    <Card className="mx-auto max-w-md">
      <CardHeader>
        <CardTitle className="text-xl">Pagar créditos</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <Alert>
          <FlaskConical />
          <AlertTitle>Modo de prueba</AlertTitle>
          <AlertDescription>Mercado Pago no está configurado: este pago es simulado.</AlertDescription>
        </Alert>
        <div>
          <p className="font-semibold">{formatNumero(compra.cantidad_creditos)} créditos</p>
          <p className="pt-1 text-2xl font-bold">{formatARS(compra.monto_pagado)}</p>
        </div>
        <Button className="h-11 w-full" onClick={() => void onPagar()} disabled={pagando}>
          {pagando ? 'Procesando…' : `Pagar ${formatARS(compra.monto_pagado)}`}
        </Button>
      </CardContent>
    </Card>
  )
}
