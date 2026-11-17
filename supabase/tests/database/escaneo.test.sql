-- Tests del escaneo de entradas y del rol ESCANER (pgTAP). Correr con: pnpm test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(35);

-- ---------------------------------------------------------------------------
-- Datos
--   P  = productora dueña del evento E      O = otra productora (evento E2)
--   V  = vendedor aceptado en E              S = escáner invitado a E
--   X  = escáner invitado solo a E2
-- ---------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-0000000000a1', 'p@scan.local'),
  ('a0000000-0000-0000-0000-0000000000a2', 'o@scan.local');
insert into auth.users (id, email, email_confirmed_at, raw_app_meta_data) values
  ('a0000000-0000-0000-0000-0000000000a3', 'v@scan.local', now(), '{"provider":"google","providers":["google"]}'),
  ('a0000000-0000-0000-0000-0000000000a4', 's@scan.local', now(), '{"provider":"google","providers":["google"]}'),
  ('a0000000-0000-0000-0000-0000000000a5', 'x@scan.local', now(), '{"provider":"google","providers":["google"]}');
update public.profiles set credit_balance = 50 where id in ('a0000000-0000-0000-0000-0000000000a1', 'a0000000-0000-0000-0000-0000000000a2');

insert into public.events (id, productora_id, nombre, fecha, slug) values
  ('b0000000-0000-0000-0000-0000000000e1', 'a0000000-0000-0000-0000-0000000000a1', 'Evento E', now() + interval '2 days', 'scan-e'),
  ('b0000000-0000-0000-0000-0000000000e2', 'a0000000-0000-0000-0000-0000000000a2', 'Evento E2', now() + interval '2 days', 'scan-e2');
insert into public.price_tiers (id, event_id, nombre, precio, cantidad_total, orden) values
  ('c0000000-0000-0000-0000-0000000000f1', 'b0000000-0000-0000-0000-0000000000e1', 'General', 1000, 100, 1),
  ('c0000000-0000-0000-0000-0000000000f2', 'b0000000-0000-0000-0000-0000000000e2', 'General', 1000, 100, 1);

-- Órdenes con tickets (insertadas directo: el flujo de compra ya tiene sus tests).
insert into public.orders (id, event_id, price_tier_id, email, cantidad_entradas, monto_total, estado_pago, access_token, canal, created_at, paid_at) values
  ('d0000000-0000-0000-0000-0000000000d1', 'b0000000-0000-0000-0000-0000000000e1', 'c0000000-0000-0000-0000-0000000000f1', 'comprador@x.com', 3, 3000, 'PAGADO', 'scan-tok-1', 'ONLINE', now(), now()),
  ('d0000000-0000-0000-0000-0000000000d2', 'b0000000-0000-0000-0000-0000000000e2', 'c0000000-0000-0000-0000-0000000000f2', 'otro@x.com', 1, 1000, 'PAGADO', 'scan-tok-2', 'ONLINE', now(), now()),
  ('d0000000-0000-0000-0000-0000000000d3', 'b0000000-0000-0000-0000-0000000000e1', 'c0000000-0000-0000-0000-0000000000f1', 'tarde@x.com', 1, 1000, 'REEMBOLSO_PENDIENTE', 'scan-tok-3', 'ONLINE', now(), now());
update public.orders set reservada_hasta = now() where id = 'd0000000-0000-0000-0000-0000000000d3';
insert into public.tickets (order_id, codigo_qr, created_at) values
  ('d0000000-0000-0000-0000-0000000000d1', 'e0000000-0000-0000-0000-000000000001', now() - interval '3 seconds'),
  ('d0000000-0000-0000-0000-0000000000d1', 'e0000000-0000-0000-0000-000000000002', now() - interval '2 seconds'),
  ('d0000000-0000-0000-0000-0000000000d1', 'e0000000-0000-0000-0000-000000000003', now() - interval '1 second'),
  ('d0000000-0000-0000-0000-0000000000d2', 'e0000000-0000-0000-0000-000000000004', now()),
  ('d0000000-0000-0000-0000-0000000000d3', 'e0000000-0000-0000-0000-000000000005', now());

update public.events set estado = 'PUBLICADO';

-- Vendedor V ya aceptado en E; S invitado como escáner a E; X invitado como escáner a E2.
insert into public.profiles (id, email, rol, credit_balance) values ('a0000000-0000-0000-0000-0000000000a3', 'v@scan.local', 'VENDEDOR', 0);
insert into public.event_vendedores (event_id, email, user_id, estado, accepted_at)
  values ('b0000000-0000-0000-0000-0000000000e1', 'v@scan.local', 'a0000000-0000-0000-0000-0000000000a3', 'ACEPTADA', now());
insert into public.event_escaneres (event_id, email) values
  ('b0000000-0000-0000-0000-0000000000e1', 's@scan.local'),
  ('b0000000-0000-0000-0000-0000000000e2', 'x@scan.local');

create function pg_temp.como(p_uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
$$;

-- ---------------------------------------------------------------------------
-- Alta del escáner
-- ---------------------------------------------------------------------------
set local role authenticated;
select pg_temp.como('a0000000-0000-0000-0000-0000000000a4');
select is(public.aceptar_invitaciones() ->> 'rol', 'ESCANER', 'un invitado solo como escáner queda con rol ESCANER');
reset role;
select is((select estado::text from public.event_escaneres where email = 's@scan.local'), 'ACEPTADA', 'su invitación queda ACEPTADA');

-- ---------------------------------------------------------------------------
-- Escaneo
-- ---------------------------------------------------------------------------
set local role authenticated;
select pg_temp.como('a0000000-0000-0000-0000-0000000000a4');
select is(public.validar_entrada('b0000000-0000-0000-0000-0000000000e1', 'e0000000-0000-0000-0000-000000000002') ->> 'resultado', 'VALIDA',
  'el escáner valida una entrada de su evento');
select is(public.validar_entrada('b0000000-0000-0000-0000-0000000000e1', 'e0000000-0000-0000-0000-000000000002') ->> 'resultado', 'YA_USADA',
  'la misma entrada no pasa dos veces');
select is(public.validar_entrada('b0000000-0000-0000-0000-0000000000e1', 'e0000000-0000-0000-0000-000000000004') ->> 'resultado', 'OTRO_EVENTO',
  'una entrada de otro evento se rechaza');
select is(public.validar_entrada('b0000000-0000-0000-0000-0000000000e1', 'e0000000-0000-0000-0000-000000000005') ->> 'resultado', 'NO_PAGADA',
  'una entrada de una orden no pagada se rechaza');
select is(public.validar_entrada('b0000000-0000-0000-0000-0000000000e1', gen_random_uuid()::text) ->> 'resultado', 'NO_EXISTE',
  'un código inexistente se rechaza');
select is(public.validar_entrada('b0000000-0000-0000-0000-0000000000e1', 'hola') ->> 'resultado', 'CODIGO_INVALIDO',
  'un texto que no es un código se rechaza');
select is(public.validar_entrada('b0000000-0000-0000-0000-0000000000e1', 'https://x.com/e/E0000000-0000-0000-0000-000000000003?a=1') ->> 'resultado', 'VALIDA',
  'el código se extrae aunque venga dentro de un texto');
select is((public.validar_entrada('b0000000-0000-0000-0000-0000000000e2', 'e0000000-0000-0000-0000-000000000004')) ->> 'motivo', 'SIN_PERMISO',
  'el escáner no puede escanear un evento al que no lo invitaron');
reset role;

select is((select estado::text from public.tickets where codigo_qr = 'e0000000-0000-0000-0000-000000000002'), 'USADO', 'la entrada queda USADA');
select is((select escaneado_por::text from public.tickets where codigo_qr = 'e0000000-0000-0000-0000-000000000002'),
  'a0000000-0000-0000-0000-0000000000a4', 'queda registrado quién la escaneó');
select is((select estado::text from public.tickets where codigo_qr = 'e0000000-0000-0000-0000-000000000004'), 'VALIDO',
  'la entrada rechazada por ser de otro evento no se marca');

set local role authenticated;
select pg_temp.como('a0000000-0000-0000-0000-0000000000a4');
select is((public.validar_entrada('b0000000-0000-0000-0000-0000000000e1', 'e0000000-0000-0000-0000-000000000002')) ->> 'numero', '2',
  'informa el número de entrada dentro de la compra');
select is((public.resumen_escaneo('b0000000-0000-0000-0000-0000000000e1')) ->> 'ingresadas', '2', 'el resumen cuenta las ingresadas');
select is((public.resumen_escaneo('b0000000-0000-0000-0000-0000000000e1')) ->> 'total', '3', 'el total cuenta solo entradas pagadas');
select is(jsonb_array_length(public.eventos_para_escanear()), 1, 'el escáner ve solo el evento al que lo invitaron');

-- ---------------------------------------------------------------------------
-- El escáner no puede hacer NADA más
-- ---------------------------------------------------------------------------
select is((select count(*)::int from public.events), 0, 'el escáner no lee eventos');
select is((select count(*)::int from public.price_tiers), 0, 'el escáner no lee tandas');
select is((select count(*)::int from public.orders), 0, 'el escáner no lee órdenes');
select is((select count(*)::int from public.tickets), 0, 'el escáner no lee tickets');
select is((select count(*)::int from public.event_vendedores), 0, 'el escáner no lee vendedores');
select throws_ok($$select public.crear_venta_manual('b0000000-0000-0000-0000-0000000000e1', 1, 'a@b.com')$$, '42501', null,
  'el escáner no puede cargar ventas');
select throws_ok($$update public.tickets set estado = 'VALIDO', used_at = null$$, '42501', null,
  'el escáner no puede editar tickets directamente');
reset role;

-- Invitado como vendedor después: no se acepta (solo escaneo).
insert into public.event_vendedores (event_id, email) values ('b0000000-0000-0000-0000-0000000000e1', 's@scan.local');
set local role authenticated;
select pg_temp.como('a0000000-0000-0000-0000-0000000000a4');
select is(public.aceptar_invitaciones() ->> 'motivo', 'SOLO_ESCANEO', 'una cuenta de escaneo no puede aceptar invitaciones para vender');
reset role;
select is((select estado::text from public.event_vendedores where email = 's@scan.local'), 'PENDIENTE', 'esa invitación queda pendiente');

-- ---------------------------------------------------------------------------
-- Productora y vendedor también escanean (solo sus eventos)
-- ---------------------------------------------------------------------------
set local role authenticated;
select pg_temp.como('a0000000-0000-0000-0000-0000000000a1');
select is(public.validar_entrada('b0000000-0000-0000-0000-0000000000e1', 'e0000000-0000-0000-0000-000000000001') ->> 'resultado', 'VALIDA',
  'la productora escanea su evento');
select is(public.validar_entrada('b0000000-0000-0000-0000-0000000000e2', 'e0000000-0000-0000-0000-000000000004') ->> 'motivo', 'SIN_PERMISO',
  'la productora no escanea eventos ajenos');
reset role;

-- Código corto (carga a mano): primeros 8 caracteres, solo entre las entradas del evento.
insert into public.tickets (order_id, codigo_qr) values ('d0000000-0000-0000-0000-0000000000d1', 'f1a2b3c4-0000-0000-0000-000000000009');
set local role authenticated;
select pg_temp.como('a0000000-0000-0000-0000-0000000000a1');
select is(public.validar_entrada('b0000000-0000-0000-0000-0000000000e1', 'F1A2-B3C4') ->> 'resultado', 'VALIDA',
  'el código corto valida la entrada');
select is(public.validar_entrada('b0000000-0000-0000-0000-0000000000e1', 'e0000000') ->> 'resultado', 'NO_EXISTE',
  'un código corto ambiguo (dos entradas del evento empiezan igual) no se acepta');
select pg_temp.como('a0000000-0000-0000-0000-0000000000a3');
select is(public.validar_entrada('b0000000-0000-0000-0000-0000000000e1', 'e0000000-0000-0000-0000-000000000001') ->> 'resultado', 'YA_USADA',
  'el vendedor escanea su evento');
reset role;

-- Un vendedor también puede aceptar invitaciones de escáner a otros eventos.
insert into public.event_escaneres (event_id, email) values ('b0000000-0000-0000-0000-0000000000e2', 'v@scan.local');
set local role authenticated;
select pg_temp.como('a0000000-0000-0000-0000-0000000000a3');
select is((public.aceptar_invitaciones() ->> 'aceptadas')::int, 1, 'un vendedor acepta una invitación de escáner');
select is(public.validar_entrada('b0000000-0000-0000-0000-0000000000e2', 'e0000000-0000-0000-0000-000000000004') ->> 'resultado', 'VALIDA',
  'y puede escanear ese evento');
reset role;

-- Revocado: pierde el acceso.
update public.event_escaneres set estado = 'REVOCADA' where email = 's@scan.local';
set local role authenticated;
select pg_temp.como('a0000000-0000-0000-0000-0000000000a4');
select is(public.validar_entrada('b0000000-0000-0000-0000-0000000000e1', 'e0000000-0000-0000-0000-000000000003') ->> 'motivo', 'SIN_PERMISO',
  'un escáner revocado ya no puede escanear');
reset role;

set local role anon;
select throws_ok($$select public.validar_entrada('b0000000-0000-0000-0000-0000000000e1', 'x')$$, '42501', null, 'anon no puede escanear');
reset role;

select * from finish();
rollback;
