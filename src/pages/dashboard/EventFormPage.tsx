import { useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router'
import { ImagePlus, RefreshCw, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/app/auth-context'
import { ButtonLink } from '@/components/ButtonLink'
import { PantallaCarga } from '@/components/PantallaCarga'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { mensajeError } from '@/lib/errors'
import { inputLocalToIso, isoToInputLocal } from '@/lib/format'
import { generarSlug, SLUG_REGEX } from '@/lib/slug'
import { actualizarEvento, crearEvento, obtenerEvento } from '@/services/events'
import { borrarFlyer, subirFlyer } from '@/services/flyers'
import type { Evento } from '@/types'

/** Alta (/panel/eventos/nuevo) y edición (/panel/eventos/:id/editar) de un evento. */
export function EventFormPage() {
  const { id } = useParams()
  const { data: evento, isPending } = useQuery({
    queryKey: ['evento', id],
    queryFn: () => obtenerEvento(id!),
    enabled: Boolean(id),
  })

  if (id && isPending) return <PantallaCarga />
  return <EventForm key={evento?.id ?? 'nuevo'} evento={evento} />
}

function EventForm({ evento }: { evento?: Evento }) {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const esNuevo = !evento

  const [nombre, setNombre] = useState(evento?.nombre ?? '')
  const [descripcion, setDescripcion] = useState(evento?.descripcion ?? '')
  const [fecha, setFecha] = useState(isoToInputLocal(evento?.fecha ?? null))
  const [lugar, setLugar] = useState(evento?.lugar ?? '')
  const [slug, setSlug] = useState(evento?.slug ?? '')
  const [slugEditado, setSlugEditado] = useState(!esNuevo)
  const [imagenUrl, setImagenUrl] = useState(evento?.imagen_url ?? null)
  const [archivo, setArchivo] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(evento?.imagen_url ?? null)
  const [error, setError] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)

  function onNombre(valor: string) {
    setNombre(valor)
    if (!slugEditado) setSlug(valor.trim() ? generarSlug(valor) : '')
  }

  function onArchivo(input: HTMLInputElement) {
    const file = input.files?.[0]
    // Limpiamos el input para que volver a elegir el mismo archivo también funcione.
    input.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) return setError('El flyer tiene que ser una imagen (JPG, PNG o WebP).')
    setError(null)
    setArchivo(file)
    setPreview(URL.createObjectURL(file))
  }

  function quitarFlyer() {
    setArchivo(null)
    setImagenUrl(null)
    setPreview(null)
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!profile) return
    setError(null)

    const fechaIso = inputLocalToIso(fecha)
    if (!fechaIso) return setError('Indicá la fecha y hora del evento.')
    if (!SLUG_REGEX.test(slug)) {
      return setError('El link solo puede tener minúsculas, números y guiones (ej.: fiesta-de-verano).')
    }

    setGuardando(true)
    try {
      let url = imagenUrl
      if (archivo) {
        url = await subirFlyer(profile.id, archivo)
        setImagenUrl(url)
        setArchivo(null)
      }
      const datos = {
        nombre: nombre.trim(),
        descripcion: descripcion.trim() || null,
        fecha: fechaIso,
        lugar: lugar.trim() || null,
        imagen_url: url,
        slug,
      }
      if (esNuevo) {
        const creado = await crearEvento({ ...datos, productora_id: profile.id })
        toast.success('Evento creado. Ahora cargá sus tandas de precio.')
        await queryClient.invalidateQueries({ queryKey: ['eventos'] })
        navigate(`/panel/eventos/${creado.id}`, { replace: true })
      } else {
        await actualizarEvento(evento.id, datos)
        // Si el flyer se quitó o se reemplazó, borramos la imagen vieja del almacenamiento.
        if (evento.imagen_url && evento.imagen_url !== url) await borrarFlyer(evento.imagen_url)
        toast.success('Cambios guardados')
        await queryClient.invalidateQueries({ queryKey: ['evento', evento.id] })
        await queryClient.invalidateQueries({ queryKey: ['eventos'] })
        navigate(`/panel/eventos/${evento.id}`)
      }
    } catch (err) {
      setError(mensajeError(err))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Card className="mx-auto max-w-2xl">
      <CardHeader>
        <CardTitle className="text-xl">{esNuevo ? 'Nuevo evento' : 'Editar evento'}</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="nombre">Nombre</Label>
            <Input id="nombre" required maxLength={120} value={nombre} onChange={(e) => onNombre(e.target.value)} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="descripcion">Descripción</Label>
            <Textarea id="descripcion" rows={4} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="fecha">Fecha y hora</Label>
              <Input id="fecha" type="datetime-local" required value={fecha} onChange={(e) => setFecha(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="lugar">Lugar</Label>
              <Input id="lugar" maxLength={200} value={lugar} onChange={(e) => setLugar(e.target.value)} />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="slug">Link del evento</Label>
            <div className="flex items-center rounded-lg border focus-within:ring-3 focus-within:ring-ring/50">
              <span className="pl-2.5 text-sm text-muted-foreground">{window.location.host}/e/</span>
              <input
                id="slug"
                required
                className="h-8 min-w-0 flex-1 bg-transparent pr-2.5 text-sm outline-none"
                value={slug}
                onChange={(e) => {
                  setSlugEditado(true)
                  setSlug(e.target.value.toLowerCase())
                }}
              />
            </div>
            {!esNuevo && evento.estado === 'PUBLICADO' && (
              <p className="text-xs text-amber-700">Ojo: si cambiás el link de un evento publicado, el link viejo deja de funcionar.</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="flyer">Flyer</Label>
            {preview ? (
              <div className="flex flex-col items-center gap-3 rounded-lg border p-4 sm:flex-row sm:items-end">
                <img src={preview} alt="Vista previa del flyer" className="max-h-72 rounded-md object-contain" />
                <div className="flex gap-2 sm:flex-col">
                  <label
                    htmlFor="flyer"
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold transition-colors hover:bg-muted"
                  >
                    <RefreshCw className="size-4" /> Cambiar
                  </label>
                  <Button type="button" variant="destructive" onClick={quitarFlyer}>
                    <Trash2 /> Quitar
                  </Button>
                </div>
              </div>
            ) : (
              <label
                htmlFor="flyer"
                className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed p-8 text-sm text-muted-foreground transition-colors hover:bg-muted/50"
              >
                <ImagePlus className="size-6" />
                Subí una imagen (se optimiza automáticamente)
                {!esNuevo && evento.imagen_url && (
                  <span className="text-xs">El flyer anterior se va a borrar al guardar.</span>
                )}
              </label>
            )}
            <input
              id="flyer"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(e) => onArchivo(e.currentTarget)}
            />
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="flex justify-end gap-2">
            <ButtonLink variant="outline" to={esNuevo ? '/panel/eventos' : `/panel/eventos/${evento.id}`}>
              Cancelar
            </ButtonLink>
            <Button type="submit" disabled={guardando}>
              {guardando ? 'Guardando…' : esNuevo ? 'Crear evento' : 'Guardar cambios'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
