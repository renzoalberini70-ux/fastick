-- Tests de reglas de negocio críticas (pgTAP). Correr con: pnpm exec supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(29);

-- ---------------------------------------------------------------------------
-- Datos
-- ---------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-000000000001', 'prod@test.local'),
  ('10000000-0000-0000-0000-000000000002', 'otra@test.local');
insert into auth.users (id, email, email_confirmed_at, raw_app_meta_data) values
  ('10000000-0000-0000-0000-000000000003', 'vend@test.local', now(), '{"provider":"google","providers":["google"]}');
update public.profiles set credit_balance = 5 where id = '10000000-0000-0000-0000-000000000001';

insert into public.events (id, productora_id, nombre, fecha, slug) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Test', now() + interval '5 days', 'evento-pgtap');
insert into public.price_tiers (event_id, nombre, precio, cantidad_total, orden) values
  ('20000000-0000-0000-0000-000000000001', 'Preventa', 1000, 3, 1),
  ('20000000-0000-0000-0000-000000000001', '1ra', 2000, 10, 2);
insert into public.event_vendedores (event_id, email) values ('20000000-0000-0000-0000-000000000001', 'vend@test.local');

-- ---------------------------------------------------------------------------
-- Alta de cuentas
-- ---------------------------------------------------------------------------
select is((select rol::text from public.profiles where id = '10000000-0000-0000-0000-000000000001'), 'PRODUCTORA',
  'registro con email crea perfil PRODUCTORA');
select is((select count(*)::int from public.profiles where id = '10000000-0000-0000-0000-000000000003'), 0,
  'login con Google no crea perfil');

-- ---------------------------------------------------------------------------
-- Tandas
-- ---------------------------------------------------------------------------
update public.events set estado = 'PUBLICADO' where id = '20000000-0000-0000-0000-000000000001';
select is((select estado::text from public.price_tiers where nombre = 'Preventa' and event_id = '20000000-0000-0000-0000-000000000001'), 'VIGENTE',
  'publicar activa la primera tanda');
select throws_ok(
  $$insert into public.price_tiers (event_id, nombre, precio, cantidad_total, orden, estado, activada_at, activacion)
    values ('20000000-0000-0000-0000-000000000001', 'X', 1, 1, 9, 'VIGENTE', now(), 'MANUAL')$$,
  '23505', null, 'no puede haber dos tandas VIGENTE');

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
select is((select count(*)::int from public.events), 0, 'una productora no ve eventos de otra');
select throws_ok($$update public.profiles set credit_balance = 999$$, '42501', null, 'no se puede cargar créditos desde el cliente');
select throws_ok($$update public.profiles set rol = 'SUPERADMIN'$$, '42501', null, 'no se puede cambiar el rol desde el cliente');
select throws_ok($$select public.admin_metricas()$$, '42501', null, 'una productora no accede a funciones de superadmin');
reset role;

set local role anon;
select throws_ok($$select * from public.events$$, '42501', null, 'anon no lee la tabla events');
select is((select count(*)::int from public.eventos_publicos where slug = 'evento-pgtap'), 1, 'anon ve el evento en la vista pública');
select throws_ok($$select public.confirmar_orden_pagada(gen_random_uuid(), 'x')$$, '42501', null, 'anon no puede confirmar pagos');

-- ---------------------------------------------------------------------------
-- Compra online con reserva
-- ---------------------------------------------------------------------------
select is(public.obtener_evento_publico('evento-pgtap') ->> 'disponible', '3', 'disponible = min(stock 3, créditos 5)');
select throws_ok($$select public.crear_orden('evento-pgtap', 1, 'a@b.com')$$, '42501', null, 'anon no puede reservar salteando la Edge Function');
reset role;
-- crear_orden solo la llama la Edge Function crear-orden (service_role).
set local role service_role;
select is(public.crear_orden('evento-pgtap', 4, 'a@b.com') ->> 'motivo', 'SIN_DISPONIBILIDAD', 'no se reserva más que el stock');
select is(public.crear_orden('evento-pgtap', 1, 'no-email') ->> 'motivo', 'EMAIL_INVALIDO', 'valida el email');
select is(public.crear_orden('evento-pgtap', 2, 'Comprador@B.com') ->> 'ok', 'true', 'reserva 2 entradas');
select is(public.obtener_evento_publico('evento-pgtap') ->> 'disponible', '1', 'la reserva descuenta disponibilidad');
reset role;

select is((select email from public.orders where event_id = '20000000-0000-0000-0000-000000000001' limit 1), 'comprador@b.com',
  'el email se guarda en minúsculas');

set local role service_role;
select is(public.confirmar_orden_pagada((select id from public.orders where email = 'comprador@b.com'), 'pago-1') ->> 'ok', 'true',
  'confirmar el pago');
select is(public.confirmar_orden_pagada((select id from public.orders where email = 'comprador@b.com'), 'pago-1') ->> 'ya_confirmada', 'true',
  'webhook repetido es idempotente');
reset role;

select is((select count(*)::int from public.tickets t join public.orders o on o.id = t.order_id where o.email = 'comprador@b.com'), 2,
  'se generan 2 tickets');
select is((select credit_balance from public.profiles where id = '10000000-0000-0000-0000-000000000001'), 3,
  'se descuentan 2 créditos');

-- Pago tardío sin stock → REEMBOLSO_PENDIENTE
set local role service_role;
select public.crear_orden('evento-pgtap', 1, 'tarde@b.com');
reset role;
update public.orders set reservada_hasta = now() - interval '1 minute' where email = 'tarde@b.com';
select private.expirar_reservas();
set local role service_role;
select public.crear_orden('evento-pgtap', 1, 'otro@b.com');
reset role;
set local role service_role;
select public.confirmar_orden_pagada((select id from public.orders where email = 'otro@b.com'), 'pago-2');
select is(public.confirmar_orden_pagada((select id from public.orders where email = 'tarde@b.com'), 'pago-3') ->> 'motivo', 'REEMBOLSO_PENDIENTE',
  'pago tardío sin stock queda para reembolso');
reset role;
select is((select string_agg(nombre || '=' || estado, ',' order by orden) from public.price_tiers where event_id = '20000000-0000-0000-0000-000000000001'),
  'Preventa=AGOTADA,1ra=VIGENTE', 'al agotarse la tanda se activa la siguiente');

-- ---------------------------------------------------------------------------
-- Vendedor
-- ---------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000003","role":"authenticated"}', true);
select is(public.aceptar_invitaciones() ->> 'aceptadas', '1', 'el vendedor invitado acepta con Google');
select is(public.crear_venta_manual('20000000-0000-0000-0000-000000000001', 5, 'x@y.com') ->> 'motivo', 'SIN_DISPONIBILIDAD',
  'venta manual bloqueada sin créditos suficientes');
select is(public.crear_venta_manual('20000000-0000-0000-0000-000000000001', 1, 'x@y.com') ->> 'ok', 'true',
  'venta manual con stock y créditos');
reset role;

-- ---------------------------------------------------------------------------
-- Límite de intentos de compra
-- ---------------------------------------------------------------------------
set local role service_role;
select public.registrar_intento_compra('ip:test', 2, 600);
select is(public.registrar_intento_compra('ip:test', 2, 600), true, 'el segundo intento pasa');
select is(public.registrar_intento_compra('ip:test', 2, 600), false, 'el tercer intento en la ventana se rechaza');
reset role;

select * from finish();
rollback;
