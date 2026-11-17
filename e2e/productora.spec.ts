import { expect, test } from '@playwright/test'

/** Email único por corrida para no chocar con datos anteriores. */
const email = `prod-${Date.now()}@e2e.fasttick`
const password = 'Clave-segura-123'

test('productora: registro, evento, tandas, publicación y activación manual', async ({ page }) => {
  // Registro
  await page.goto('/registro')
  await page.getByLabel('Nombre de la productora').fill('Productora E2E')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Contraseña', { exact: true }).fill(password)
  await page.getByLabel('Repetí la contraseña').fill(password)
  await page.getByRole('button', { name: 'Crear cuenta' }).click()

  await expect(page).toHaveURL(/\/panel\/eventos$/)
  await expect(page.getByText('0 créditos')).toBeVisible()
  await expect(page.getByText('No tenés créditos')).toBeVisible()

  // Crear evento
  await page.getByRole('link', { name: 'Nuevo evento' }).click()
  await page.getByLabel('Nombre').fill('Fiesta de Prueba')
  await page.getByLabel('Descripción').fill('Una fiesta para probar FastTick')
  await page.getByLabel('Fecha y hora').fill('2027-03-20T23:30')
  await page.getByLabel('Lugar').fill('Club E2E')
  await page.getByRole('button', { name: 'Crear evento' }).click()

  await expect(page.getByRole('heading', { name: 'Fiesta de Prueba' })).toBeVisible()
  await expect(page.getByText('Borrador')).toBeVisible()

  // Tres tandas
  for (const [nombre, precio, cantidad] of [
    ['Preventa', '5000', '50'],
    ['1ra tanda', '7000', '100'],
    ['2da tanda', '9000', '100'],
  ]) {
    await page.getByRole('button', { name: 'Agregar tanda' }).click()
    await page.getByLabel('Nombre', { exact: true }).fill(nombre)
    await page.getByLabel('Precio (ARS)').fill(precio)
    await page.getByLabel('Límite de entradas').fill(cantidad)
    await page.getByRole('button', { name: 'Guardar' }).click()
    await expect(page.getByRole('cell', { name: nombre, exact: true })).toBeVisible()
  }

  // Publicar → la primera tanda queda vigente automáticamente
  await page.getByRole('button', { name: 'Publicar' }).click()
  await expect(page.getByText('/e/fiesta-de-prueba-')).toBeVisible()
  const filaPreventa = page.getByRole('row', { name: /Preventa/ })
  await expect(filaPreventa.getByText('Vigente')).toBeVisible()

  // Activación manual de la 2da tanda → la Preventa se cierra
  page.once('dialog', (d) => void d.accept())
  await page.getByRole('row', { name: /2da tanda/ }).getByRole('button', { name: 'Activar' }).click()
  await expect(page.getByRole('row', { name: /2da tanda/ }).getByText('Vigente')).toBeVisible()
  await expect(filaPreventa.getByText('Cerrada')).toBeVisible()

  // Invitar vendedor
  await page.getByLabel('Email del vendedor').fill('vendedor@e2e.fasttick')
  await page.getByRole('button', { name: 'Invitar vendedor' }).click()
  await expect(page.getByRole('cell', { name: 'vendedor@e2e.fasttick' })).toBeVisible()

  // Listado
  await page.getByRole('link', { name: 'Eventos' }).click()
  await expect(page.getByRole('link', { name: /Fiesta de Prueba/ }).getByText('2da tanda')).toBeVisible()
})
