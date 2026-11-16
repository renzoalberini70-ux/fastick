import { expect, test } from '@playwright/test'
import { crearEventoPublicado, sql } from './helpers'

test('superadmin: métricas, edita un paquete y suspende una productora', async ({ page }) => {
  // Superadmin: se registra como cualquiera y se promueve por SQL (proceso administrativo).
  const email = `admin-${Date.now()}@e2e.fasttick`
  await page.goto('/registro')
  await page.getByLabel('Nombre de la productora').fill('Admin E2E')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Contraseña', { exact: true }).fill('Clave-segura-123')
  await page.getByLabel('Repetí la contraseña').fill('Clave-segura-123')
  await page.getByRole('button', { name: 'Crear cuenta' }).click()
  await expect(page).toHaveURL(/\/panel\/eventos$/)
  sql(`select private.promover_a_superadmin('${email}')`)

  const { slug, productoraId } = crearEventoPublicado({ creditos: 5, stock: 10 })

  await page.goto('/inicio')
  await expect(page).toHaveURL(/\/admin$/)
  await expect(page.getByText('Ingresos por créditos')).toBeVisible()

  // Paquete nuevo
  await page.getByRole('link', { name: 'Paquetes de crédito' }).click()
  const creditos = String(Date.now() % 100000)
  await page.getByRole('button', { name: 'Nuevo paquete' }).click()
  await page.getByLabel('Nombre').fill(`E2E ${creditos}`)
  await page.getByLabel('Créditos').fill(creditos)
  await page.getByLabel('Precio por crédito (ARS)').fill('99')
  await page.getByLabel('Visible para las productoras').uncheck()
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('row', { name: new RegExp(`E2E ${creditos}.*Oculto`) })).toBeVisible()

  // Suspender la productora → su evento deja de estar disponible
  await page.getByRole('link', { name: 'Productoras' }).click()
  await page.getByPlaceholder('Buscar por nombre o email').fill(`${slug}@e2e.fasttick`)
  page.once('dialog', (d) => void d.accept())
  await page.getByRole('button', { name: 'Suspender' }).click()
  await expect(page.getByText('Suspendida', { exact: true })).toBeVisible()
  expect(sql(`select activo from public.profiles where id = '${productoraId}'`)).toBe('f')

  await page.goto(`/e/${slug}`)
  await expect(page.getByText('Página no encontrada')).toBeVisible()

  // Limpieza del paquete de prueba
  sql(`delete from public.credit_packages where nombre = 'E2E ${creditos}'`)
})
