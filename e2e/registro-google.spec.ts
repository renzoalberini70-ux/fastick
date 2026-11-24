import { expect, test } from '@playwright/test'
import { crearEventoPublicado, sesionGoogle, sql, STORAGE_KEY_SESION } from './helpers'

test('una misma cuenta: vendedora de otra productora y después con su propia productora, elige panel', async ({ page }) => {
  const { eventId } = crearEventoPublicado({ creditos: 10, stock: 100, nombre: 'Fiesta Ajena' })
  const email = `doble-${Date.now()}@e2e.fasttick`
  sql(`insert into public.event_vendedores (event_id, email) values ('${eventId}', '${email}')`)
  const sesion = await sesionGoogle(email)
  await page.addInitScript(
    ([key, value]) => window.localStorage.setItem(key, value),
    [STORAGE_KEY_SESION, JSON.stringify(sesion)] as const,
  )

  // Primero entra como vendedora (un solo panel → directo)
  await page.goto('/vendedor/aceptar')
  await expect(page).toHaveURL(/\/vendedor$/)
  await expect(page.getByText('Fiesta Ajena')).toBeVisible()

  // Registra su propia productora con la misma cuenta
  await page.getByRole('link', { name: 'Registrá tu productora con esta cuenta' }).click()
  await expect(page.getByText('Con esta cuenta ya vendés entradas para otras productoras.', { exact: false })).toBeVisible()
  await page.getByLabel('Nombre de la productora').fill('Mi Productora Propia')
  await page.getByRole('button', { name: 'Crear mi productora' }).click()
  await expect(page).toHaveURL(/\/panel\/eventos$/)
  // El evento ajeno no aparece entre los suyos
  await expect(page.getByText('Fiesta Ajena')).toHaveCount(0)

  // Al volver a entrar elige panel
  await page.goto('/vendedor/aceptar')
  await expect(page).toHaveURL(/\/elegir$/)
  await expect(page.getByRole('link', { name: /Mi Productora Propia/ })).toBeVisible()
  await page.getByRole('link', { name: /Vendedor/ }).click()
  await expect(page).toHaveURL(/\/vendedor$/)
  await expect(page.getByText('Fiesta Ajena')).toBeVisible()
  await page.getByRole('link', { name: 'Cambiar de panel' }).click()
  await expect(page).toHaveURL(/\/elegir$/)
})

test('productora: se registra con Google, pone el nombre y entra a su panel', async ({ page }) => {
  const email = `prod-google-${Date.now()}@e2e.fasttick`
  const sesion = await sesionGoogle(email)
  await page.addInitScript(
    ([key, value]) => window.localStorage.setItem(key, value),
    [STORAGE_KEY_SESION, JSON.stringify(sesion)] as const,
  )

  // Vuelta del OAuth desde /registro → pide el nombre de la productora
  await page.goto('/registro/google')
  await expect(page.getByText(email)).toBeVisible()
  await page.getByLabel('Nombre de la productora').fill('Productora Google E2E')
  await page.getByRole('button', { name: 'Crear cuenta' }).click()

  await expect(page).toHaveURL(/\/panel\/eventos$/)
  expect(sql(`select rol || '/' || credit_balance || '/' || nombre from public.profiles where email = '${email}'`)).toBe(
    'PRODUCTORA/0/Productora Google E2E',
  )

  // Un nuevo login con Google la lleva directo a su panel (no pasa por invitaciones)
  await page.goto('/vendedor/aceptar')
  await expect(page).toHaveURL(/\/panel\/eventos$/)
})

test('google sin invitación: ofrece registrar la productora con esa cuenta', async ({ page }) => {
  const sesion = await sesionGoogle(`google-nuevo-${Date.now()}@e2e.fasttick`)
  await page.addInitScript(
    ([key, value]) => window.localStorage.setItem(key, value),
    [STORAGE_KEY_SESION, JSON.stringify(sesion)] as const,
  )
  await page.goto('/vendedor/aceptar')
  await expect(page.getByText('No encontramos invitaciones para tu email.')).toBeVisible()
  await page.getByRole('link', { name: 'Registrar mi productora' }).click()
  await expect(page).toHaveURL(/\/registro\/google$/)
  await expect(page.getByLabel('Nombre de la productora')).toBeVisible()
})
