import { expect, test } from '@playwright/test'
import { crearEventoPublicado, sesionGoogle, sql, STORAGE_KEY_SESION, ultimoEmail } from './helpers'

test('vendedor: acepta la invitación con Google, carga una venta manual y solo ve sus ventas', async ({ page }) => {
  const { eventId, productoraId } = crearEventoPublicado({ creditos: 10, stock: 100, precio: 5000, nombre: 'Fiesta Vendedores' })
  const vendedor = `vend-${Date.now()}@e2e.fasttick`
  sql(`insert into public.event_vendedores (event_id, email) values ('${eventId}', '${vendedor}')`)
  // Venta online previa de otra persona: el vendedor NO debe verla.
  sql(`
    insert into public.orders (event_id, price_tier_id, email, cantidad_entradas, monto_total, estado_pago, paid_at, canal, reservada_hasta)
    select '${eventId}', id, 'ajeno@e2e.fasttick', 1, 5000, 'PAGADO', now(), 'ONLINE', now() from public.price_tiers where event_id = '${eventId}'`)

  const sesion = await sesionGoogle(vendedor)
  await page.addInitScript(
    ([key, value]) => window.localStorage.setItem(key, value),
    [STORAGE_KEY_SESION, JSON.stringify(sesion)] as const,
  )

  // Vuelta del OAuth → valida invitación en la base → panel del vendedor
  await page.goto('/vendedor/aceptar')
  await expect(page).toHaveURL(/\/vendedor$/)
  await page.getByText('Fiesta Vendedores').click()

  // Intl usa espacio no separable entre "$" y el número → \s en la regex.
  await expect(page.getByText(/General · \$\s5\.000,00 por entrada/)).toBeVisible()
  await expect(page.getByText('Todavía no cargaste ventas.')).toBeVisible()

  const comprador = `efectivo-${Date.now()}@e2e.fasttick`
  await page.getByLabel('Email del comprador').fill(comprador)
  await page.getByLabel('Repetí el email').fill(comprador)
  await page.getByLabel('Entradas').fill('2')
  page.once('dialog', (d) => void d.accept())
  await page.getByRole('button', { name: /Registrar venta/ }).click()

  await expect(page.getByRole('cell', { name: comprador })).toBeVisible()
  await expect(page.getByText('2 entradas · $ 10.000,00 cobrados por vos')).toBeVisible()
  await expect(page.getByRole('cell', { name: 'ajeno@e2e.fasttick' })).toHaveCount(0)

  // Orden MANUAL pagada, créditos descontados y email con QR
  expect(sql(`select canal || '/' || estado_pago from public.orders where email = '${comprador}'`)).toBe('MANUAL/PAGADO')
  expect(sql(`select credit_balance from public.profiles where id = '${productoraId}'`)).toBe('8')
  await expect.poll(async () => (await ultimoEmail(comprador))?.Subject).toBe('Tus entradas: Fiesta Vendedores')

  // La productora revoca el acceso → el vendedor deja de ver el evento
  sql(`update public.event_vendedores set estado = 'REVOCADA' where event_id = '${eventId}'`)
  await page.goto('/vendedor')
  await expect(page.getByText('Todavía no tenés eventos asignados.')).toBeVisible()
})

test('vendedor: un email sin invitación no obtiene acceso', async ({ page }) => {
  const sesion = await sesionGoogle(`sin-invitacion-${Date.now()}@e2e.fasttick`)
  await page.addInitScript(
    ([key, value]) => window.localStorage.setItem(key, value),
    [STORAGE_KEY_SESION, JSON.stringify(sesion)] as const,
  )
  await page.goto('/vendedor/aceptar')
  await expect(page.getByText('No encontramos invitaciones para tu email.')).toBeVisible()
  await page.goto('/vendedor')
  await expect(page).toHaveURL(/\/sin-acceso$/)
})
