-- Ajuste manual de créditos por el superadmin (pgTAP).
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (id, email) values
  ('30000000-0000-0000-0000-000000000001', 'admin-ajuste@test.local'),
  ('30000000-0000-0000-0000-000000000002', 'prod-ajuste@test.local');
select private.promover_a_superadmin('admin-ajuste@test.local');

-- Una productora no puede darse créditos.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"30000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
select throws_ok(
  $$select public.admin_ajustar_creditos('30000000-0000-0000-0000-000000000002', 500, 'me regalo')$$,
  '42501', null, 'una productora no puede darse créditos');
select throws_ok(
  $$select public.admin_ajustes_creditos('30000000-0000-0000-0000-000000000002')$$,
  '42501', null, 'una productora no ve el historial de ajustes');
reset role;

-- Anónimo tampoco.
set local role anon;
select throws_ok(
  $$select public.admin_ajustar_creditos('30000000-0000-0000-0000-000000000002', 500, 'x')$$,
  '42501', null, 'anon no puede ajustar créditos');
reset role;

-- El superadmin sí.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"30000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is(public.admin_ajustar_creditos('30000000-0000-0000-0000-000000000002', 500, 'Bonificación lanzamiento') ->> 'saldo', '500',
  'el superadmin da 500 créditos');
select is(public.admin_ajustar_creditos('30000000-0000-0000-0000-000000000002', -200, 'Corrección') ->> 'saldo', '300',
  'el superadmin quita 200');
select is(public.admin_ajustar_creditos('30000000-0000-0000-0000-000000000002', -1000, 'Demasiado') ->> 'motivo', 'SALDO_INSUFICIENTE',
  'no deja el saldo en negativo');
select is(public.admin_ajustar_creditos('30000000-0000-0000-0000-000000000002', 10, '') ->> 'motivo', 'MOTIVO_INVALIDO',
  'exige un motivo');
select is(jsonb_array_length(public.admin_ajustes_creditos('30000000-0000-0000-0000-000000000002')), 2,
  'el historial guarda los dos ajustes válidos');
reset role;

select is((select credit_balance from public.profiles where id = '30000000-0000-0000-0000-000000000002'), 300,
  'el saldo final es 300');

select * from finish();
rollback;
