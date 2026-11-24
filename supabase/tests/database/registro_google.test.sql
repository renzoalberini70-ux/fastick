-- Tests del alta de productora con Google y de cuentas con varios paneles (pgTAP).
-- Correr con: pnpm test:db
begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

-- ---------------------------------------------------------------------------
-- Datos
--   P = productora con email + contraseña, dueña del evento E
--   G = cuenta de Google nueva (verificada)      N = Google sin email verificado
--   V = vendedor (Google) aceptado en E          S = escáner (Google) aceptado en E
--   A = superadmin que entró con Google
-- ---------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('f0000000-0000-0000-0000-0000000000a1', 'p@reg.local');
insert into auth.users (id, email, email_confirmed_at, raw_app_meta_data) values
  ('f0000000-0000-0000-0000-0000000000a2', 'g@reg.local', now(), '{"provider":"google","providers":["google"]}'),
  ('f0000000-0000-0000-0000-0000000000a4', 'v@reg.local', now(), '{"provider":"google","providers":["google"]}'),
  ('f0000000-0000-0000-0000-0000000000a5', 'a@reg.local', now(), '{"provider":"google","providers":["google"]}'),
  ('f0000000-0000-0000-0000-0000000000a6', 's@reg.local', now(), '{"provider":"google","providers":["google"]}');
insert into auth.users (id, email, raw_app_meta_data) values
  ('f0000000-0000-0000-0000-0000000000a3', 'n@reg.local', '{"provider":"google","providers":["google"]}');
insert into public.profiles (id, email, nombre, rol, credit_balance) values
  ('f0000000-0000-0000-0000-0000000000a4', 'v@reg.local', 'Vale Vendedora', 'VENDEDOR', 0),
  ('f0000000-0000-0000-0000-0000000000a5', 'a@reg.local', 'Admin', 'SUPERADMIN', 0),
  ('f0000000-0000-0000-0000-0000000000a6', 's@reg.local', 'Seba Escáner', 'ESCANER', 0);

insert into public.events (id, productora_id, nombre, fecha, slug) values
  ('f1000000-0000-0000-0000-0000000000e1', 'f0000000-0000-0000-0000-0000000000a1', 'Evento de P', now() + interval '2 days', 'reg-e');
insert into public.event_vendedores (event_id, email, user_id, estado, accepted_at) values
  ('f1000000-0000-0000-0000-0000000000e1', 'v@reg.local', 'f0000000-0000-0000-0000-0000000000a4', 'ACEPTADA', now());
insert into public.event_escaneres (event_id, email, user_id, estado, accepted_at) values
  ('f1000000-0000-0000-0000-0000000000e1', 's@reg.local', 'f0000000-0000-0000-0000-0000000000a6', 'ACEPTADA', now());

select is((select count(*)::int from public.profiles where id = 'f0000000-0000-0000-0000-0000000000a2'), 0,
  'un login con Google no crea perfil por sí solo');

create function pg_temp.como(p_uid text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
$$;

-- ---------------------------------------------------------------------------
-- Rechazos del alta
-- ---------------------------------------------------------------------------
set local role anon;
select throws_ok($$ select public.registrar_productora_google('X') $$, '42501', null, 'anon no puede ejecutar la RPC');
select throws_ok($$ select public.mis_paneles() $$, '42501', null, 'anon no puede consultar paneles');
reset role;

set local role authenticated;
select pg_temp.como('f0000000-0000-0000-0000-0000000000a1');
select is(public.registrar_productora_google('Otra') ->> 'motivo', 'SOLO_GOOGLE', 'una cuenta con contraseña no usa este alta');

select pg_temp.como('f0000000-0000-0000-0000-0000000000a3');
select is(public.registrar_productora_google('Sin verificar') ->> 'motivo', 'EMAIL_NO_VERIFICADO', 'exige email de Google verificado');

select pg_temp.como('f0000000-0000-0000-0000-0000000000a5');
select is(public.registrar_productora_google('Admin SA') ->> 'motivo', 'ROL_INCOMPATIBLE', 'un superadmin no se convierte en productora');

select pg_temp.como('f0000000-0000-0000-0000-0000000000a2');
select is(public.registrar_productora_google('   ') ->> 'motivo', 'NOMBRE_INVALIDO', 'el nombre de la productora es obligatorio');

-- ---------------------------------------------------------------------------
-- Alta de una cuenta nueva
-- ---------------------------------------------------------------------------
select is(public.registrar_productora_google('  Noches del Sur  ') ->> 'creada', 'true', 'la cuenta de Google nueva se registra como productora');
reset role;
select results_eq(
  $$ select rol::text, credit_balance, nombre, email from public.profiles where id = 'f0000000-0000-0000-0000-0000000000a2' $$,
  $$ values ('PRODUCTORA', 0, 'Noches del Sur', 'g@reg.local') $$,
  'perfil PRODUCTORA con 0 créditos y el nombre sin espacios');

set local role authenticated;
select pg_temp.como('f0000000-0000-0000-0000-0000000000a2');
select is(public.registrar_productora_google('Otro nombre') ->> 'creada', 'false', 'llamarla de nuevo no cambia nada');
select is(public.mis_paneles(), '{"admin": false, "productora": true, "vendedor": false, "escaner": false}'::jsonb,
  'una productora sin invitaciones solo tiene su panel');
reset role;

-- ---------------------------------------------------------------------------
-- La productora G también vende y escanea para P
-- ---------------------------------------------------------------------------
insert into public.event_vendedores (event_id, email) values ('f1000000-0000-0000-0000-0000000000e1', 'g@reg.local');
insert into public.event_escaneres (event_id, email) values ('f1000000-0000-0000-0000-0000000000e1', 'g@reg.local');

set local role authenticated;
select pg_temp.como('f0000000-0000-0000-0000-0000000000a2');
select is(public.aceptar_invitaciones(), '{"ok": true, "aceptadas": 2, "rol": "PRODUCTORA"}'::jsonb,
  'una productora acepta invitaciones de vendedor y de escáner y sigue siendo productora');
select is(public.mis_paneles(), '{"admin": false, "productora": true, "vendedor": true, "escaner": true}'::jsonb,
  'ahora tiene los tres paneles');
select is((select count(*)::int from public.events where id = 'f1000000-0000-0000-0000-0000000000e1'), 1,
  've el evento al que la invitaron');
update public.events set nombre = 'Hackeado' where id = 'f1000000-0000-0000-0000-0000000000e1';
select is((select count(*)::int from public.events where productora_id = 'f0000000-0000-0000-0000-0000000000a2'), 0,
  'el evento ajeno no aparece como suyo');
reset role;
select is((select nombre from public.events where id = 'f1000000-0000-0000-0000-0000000000e1'), 'Evento de P',
  'no puede editar el evento de otra productora');

-- ---------------------------------------------------------------------------
-- Un vendedor arma su productora y conserva sus invitaciones
-- ---------------------------------------------------------------------------
set local role authenticated;
select pg_temp.como('f0000000-0000-0000-0000-0000000000a4');
select is(public.mis_paneles(), '{"admin": false, "productora": false, "vendedor": true, "escaner": false}'::jsonb,
  'un vendedor tiene solo su panel de vendedor');
select is(public.registrar_productora_google('La Productora de Vale') ->> 'creada', 'true', 'un vendedor puede registrar su productora');
reset role;
select results_eq(
  $$ select rol::text, nombre from public.profiles where id = 'f0000000-0000-0000-0000-0000000000a4' $$,
  $$ values ('PRODUCTORA', 'La Productora de Vale') $$,
  'pasa a PRODUCTORA con el nombre nuevo');
select is((select estado::text from public.event_vendedores where email = 'v@reg.local'), 'ACEPTADA', 'su invitación sigue aceptada');

set local role authenticated;
select pg_temp.como('f0000000-0000-0000-0000-0000000000a4');
select is(public.mis_paneles(), '{"admin": false, "productora": true, "vendedor": true, "escaner": false}'::jsonb,
  'tiene panel de productora y de vendedor');
select is((select count(*)::int from public.events where id = 'f1000000-0000-0000-0000-0000000000e1'), 1,
  'sigue viendo el evento donde vende');

-- ---------------------------------------------------------------------------
-- Escáner y superadmin
-- ---------------------------------------------------------------------------
select pg_temp.como('f0000000-0000-0000-0000-0000000000a6');
select is(public.mis_paneles(), '{"admin": false, "productora": false, "vendedor": false, "escaner": true}'::jsonb,
  'un escáner tiene solo el panel de escaneo');
select pg_temp.como('f0000000-0000-0000-0000-0000000000a5');
select is(public.aceptar_invitaciones() ->> 'motivo', 'ROL_INCOMPATIBLE', 'un superadmin no acepta invitaciones');
reset role;

select * from finish();
rollback;
