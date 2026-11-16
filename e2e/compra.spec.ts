import { expect, test } from '@playwright/test'
import { crearEventoPublicado, sql, ultimoEmail } from './helpers'

test('comprador: compra 3 entradas sin registrarse y recibe los QR', async ({ page }) => {
  const { slug, productoraId } = crearEventoPublicado({ creditos: 50, stock: 100, precio: 4000 })
  const email = `comprador-${Date.now()}@e2e.fasttick`

  await page.goto(`/e/${slug}`)
  await expect(page.getByRole('heading', { level: 1, name: 'Fiesta E2E' })).toBeVisible()
  await expect(page.getByText('$ 4.000,00', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Comprar entradas' }).click()
  await page.getByRole('button', { name: 'Más entradas' }).click()
  await page.getByRole('button', { name: 'Más entradas' }).click()
  await expect(page.getByTestId('cantidad')).toHaveText('3')

  await page.getByLabel('Tu email', { exact: true }).fill(email)
  await page.getByLabel('Repetí tu email').fill(email.replace('comprador', 'comprado'))
  await expect(page.getByText('Los emails no coinciden.').first()).toBeVisible()
  await page.getByLabel('Repetí tu email').fill(email)

  await page.getByRole('button', { name: /Comprar 3 entradas/ }).click()

  // Checkout (simulado en desarrollo)
  await expect(page.getByText('Modo de prueba')).toBeVisible()
  await expect(page.getByText(/reservadas por 1[45]:/)).toBeVisible()
  await page.getByRole('button', { name: /Pagar/ }).click()

  // Mis entradas
  await expect(page).toHaveURL(/\/entradas\/[0-9a-f]{64}$/)
  await expect(page.getByText('Entrada 1 de 3')).toBeVisible()
  await expect(page.getByText('Entrada 3 de 3')).toBeVisible()
  await expect(page.getByRole('img', { name: 'QR de la entrada 1' })).toBeVisible()

  // Email con los QR y créditos descontados
  await expect.poll(async () => (await ultimoEmail(email))?.Subject).toBe('Tus entradas: Fiesta E2E')
  expect(sql(`select credit_balance from public.profiles where id = '${productoraId}'`)).toBe('47')
})

test('comprador: el selector no supera stock ni créditos, y sin créditos el evento se ve agotado', async ({ page }) => {
  const conPocos = crearEventoPublicado({ creditos: 2, stock: 100 })
  await page.goto(`/e/${conPocos.slug}`)
  await page.getByRole('button', { name: 'Comprar entradas' }).click()
  await page.getByRole('button', { name: 'Más entradas' }).click()
  await expect(page.getByTestId('cantidad')).toHaveText('2')
  await expect(page.getByRole('button', { name: 'Más entradas' })).toBeDisabled()
  await expect(page.getByText('¡Quedan pocas! Máximo 2.')).toBeVisible()

  const sinCreditos = crearEventoPublicado({ creditos: 0, stock: 100 })
  await page.goto(`/e/${sinCreditos.slug}`)
  await expect(page.getByText('Agotado', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: /Comprar/ })).toHaveCount(0)
})

test('link de evento inexistente muestra 404', async ({ page }) => {
  await page.goto('/e/no-existe-este-evento')
  await expect(page.getByText('Página no encontrada')).toBeVisible()
})
