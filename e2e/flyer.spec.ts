import { expect, test } from '@playwright/test'
import { sql } from './helpers'

test('productora: sube, cambia y quita el flyer de un evento', async ({ page }) => {
  // Imagen PNG real para simular un flyer: una captura de la propia página.
  await page.goto('/')
  const PNG = await page.screenshot({ clip: { x: 0, y: 0, width: 400, height: 500 } })

  const email = `flyer-${Date.now()}@e2e.fasttick`
  await page.goto('/registro')
  await page.getByLabel('Nombre de la productora').fill('Productora Flyer')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Contraseña', { exact: true }).fill('Clave-segura-123')
  await page.getByLabel('Repetí la contraseña').fill('Clave-segura-123')
  await page.getByRole('button', { name: 'Crear cuenta' }).click()
  await expect(page).toHaveURL(/\/panel\/eventos$/)

  // Crear evento con flyer
  await page.getByRole('link', { name: 'Nuevo evento' }).click()
  await page.getByLabel('Nombre').fill('Evento con flyer')
  await page.getByLabel('Fecha y hora').fill('2027-05-10T22:00')
  await page.locator('#flyer').setInputFiles({ name: 'flyer.png', mimeType: 'image/png', buffer: PNG })
  await expect(page.getByRole('button', { name: 'Quitar' })).toBeVisible()
  await page.getByRole('button', { name: 'Crear evento' }).click()
  await expect(page.getByRole('heading', { name: 'Evento con flyer' })).toBeVisible()

  const productoraId = sql(`select id from public.profiles where email = '${email}'`)
  const archivos = () => sql(`select count(*) from storage.objects where bucket_id = 'event-flyers' and name like '${productoraId}/%'`)
  expect(sql(`select imagen_url is not null from public.events where nombre = 'Evento con flyer' and productora_id = '${productoraId}'`)).toBe('t')
  expect(archivos()).toBe('1')

  // Cambiar el flyer → el anterior se borra
  await page.getByRole('link', { name: 'Editar' }).click()
  await page.locator('#flyer').setInputFiles({ name: 'otro.png', mimeType: 'image/png', buffer: PNG })
  await page.getByRole('button', { name: 'Guardar cambios' }).click()
  await expect(page.getByText('Cambios guardados')).toBeVisible()
  await expect.poll(archivos).toBe('1')

  // Quitar el flyer
  await page.getByRole('link', { name: 'Editar' }).click()
  await page.getByRole('button', { name: 'Quitar' }).click()
  await expect(page.getByText('Subí una imagen')).toBeVisible()
  await page.getByRole('button', { name: 'Guardar cambios' }).click()
  await expect(page.getByText('Cambios guardados')).toBeVisible()

  expect(sql(`select imagen_url is null from public.events where nombre = 'Evento con flyer' and productora_id = '${productoraId}'`)).toBe('t')
  await expect.poll(archivos).toBe('0')
})
