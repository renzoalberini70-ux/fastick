import { expect, test } from '@playwright/test'

test('productora: compra un paquete de créditos y se acredita el saldo', async ({ page }) => {
  const email = `creditos-${Date.now()}@e2e.fasttick`
  await page.goto('/registro')
  await page.getByLabel('Nombre de la productora').fill('Productora Créditos')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Contraseña', { exact: true }).fill('Clave-segura-123')
  await page.getByLabel('Repetí la contraseña').fill('Clave-segura-123')
  await page.getByRole('button', { name: 'Crear cuenta' }).click()
  await expect(page.getByText('0 créditos')).toBeVisible()

  await page.getByRole('link', { name: 'Comprar créditos' }).click()
  await expect(page.getByRole('heading', { name: 'Créditos' })).toBeVisible()

  // Paquete de 500 a $175 = $87.500
  const paquete = page.locator('[data-slot="card"]', { hasText: '500 créditos' })
  await expect(paquete.getByText('$ 87.500,00', { exact: true })).toBeVisible()
  await paquete.getByRole('button', { name: 'Comprar' }).click()

  await expect(page.getByText('Modo de prueba')).toBeVisible()
  await page.getByRole('button', { name: /Pagar/ }).click()

  await expect(page.getByText('¡Listo! Se acreditaron 500 créditos.')).toBeVisible()
  await expect(page.getByRole('link', { name: '500 créditos' })).toBeVisible()
  await expect(page.getByText('No tenés créditos')).toHaveCount(0)
  await expect(page.getByRole('row', { name: /500.*87\.500,00.*Pagado/ })).toBeVisible()
})
