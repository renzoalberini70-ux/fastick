import { ButtonLink } from '@/components/ButtonLink'

export function NotFoundPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-2xl font-bold">Página no encontrada</h1>
      <p className="text-muted-foreground">El link que abriste no existe o ya no está disponible.</p>
      <ButtonLink variant="outline" to="/">
        Volver al inicio
      </ButtonLink>
    </main>
  )
}
