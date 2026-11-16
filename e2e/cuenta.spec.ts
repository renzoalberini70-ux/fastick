import { expect, test } from '@playwright/test'
import { sql } from './helpers'

test('mi cuenta: la productora cambia su nombre público y su contraseña', async ({ page }) => {
  const email = `cuenta-${Date.now()}@e2e.fasttick`
  await page.goto('/registro')
  await page.getByLabel('Nombre de la productora').fill('Nombre Viejo')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Contraseña', { exact: true }).fill('Clave-segura-123')
  await page.getByLabel('Repetí la contraseña').fill('Clave-segura-123')
  await page.getByRole('button', { name: 'Crear cuenta' }).click()
  await expect(page).toHaveURL(/\/panel\/eventos$/)

  // Evento publicado de esta productora, para ver el nombre público
  const id = sql(`select id from public.profiles where email = '${email}'`)
  const slug = `cuenta-${Date.now()}`
  sql(`
    update public.profiles set credit_balance = 10 where id = '${id}';
    insert into public.events (productora_id, nombre, fecha, slug, estado)
      values ('${id}', 'Evento Cuenta', now() + interval '3 days', '${slug}', 'PUBLICADO');
  `)

  await page.getByRole('link', { name: 'Mi cuenta' }).click()
  await expect(page.getByRole('heading', { name: 'Mi cuenta' })).toBeVisible()
  await expect(page.locator('[aria-current="true"]')).toContainText('Productora')
  await expect(page.getByLabel('Email')).toHaveValue(email)

  await page.getByLabel('Nombre de la productora').fill('Producciones Nuevas')
  await page.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(page.getByText('Nombre actualizado')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Mi cuenta' })).toHaveAttribute('title', /Producciones Nuevas/)

  await page.getByLabel('Nueva contraseña').fill('Otra-clave-456')
  await page.getByLabel('Repetila').fill('Otra-clave-456')
  await page.getByRole('button', { name: 'Cambiar contraseña' }).click()
  await expect(page.getByText('Contraseña actualizada')).toBeVisible()

  // El nombre nuevo se ve en el evento público
  await page.goto(`/e/${slug}`)
  await expect(page.getByText('Producciones Nuevas', { exact: false }).first()).toBeVisible()

  // En la página pública, logueado: accesos a Mi panel y Mi cuenta
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'Mi panel' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Ir a mi panel' })).toBeVisible()
  await page.getByRole('link', { name: 'Mi cuenta', exact: true }).click()
  await expect(page).toHaveURL(/\/panel\/cuenta$/)

  // Login con la contraseña nueva
  await page.evaluate(() => localStorage.clear())
  await page.goto('/login')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Contraseña').fill('Otra-clave-456')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page).toHaveURL(/\/panel\/eventos$/)
})
