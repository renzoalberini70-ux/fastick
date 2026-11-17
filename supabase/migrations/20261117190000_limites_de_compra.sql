-- Protección contra acaparar entradas.
--
-- 1. crear_orden ya no se puede llamar directo desde la API (anon/authenticated):
--    la única entrada es la Edge Function crear-orden, que aplica límites y captcha.
-- 2. Contador de intentos por clave (IP o email) en una ventana de tiempo, usado por
--    esa Edge Function para frenar a quien repite pedidos para dejar el evento "agotado".

revoke execute on function public.crear_orden(text, integer, text) from public, anon, authenticated;
grant execute on function public.crear_orden(text, integer, text) to service_role;

create table private.intentos_compra (
  id bigint generated always as identity primary key,
  clave text not null,
  created_at timestamptz not null default now()
);
create index intentos_compra_clave_idx on private.intentos_compra (clave, created_at);

-- Registra un intento y devuelve false si la clave ya llegó al máximo en la ventana.
create or replace function public.registrar_intento_compra(p_clave text, p_max integer, p_ventana_segundos integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_intentos integer;
begin
  -- Serializa los intentos de la misma clave para que dos pedidos simultáneos no pasen ambos.
  perform pg_advisory_xact_lock(hashtext('intento:' || p_clave));

  select count(*) into v_intentos
  from private.intentos_compra
  where clave = p_clave
    and created_at > now() - make_interval(secs => p_ventana_segundos);

  if v_intentos >= p_max then
    return false;
  end if;

  insert into private.intentos_compra (clave) values (p_clave);
  return true;
end;
$$;

revoke execute on function public.registrar_intento_compra(text, integer, integer) from public, anon, authenticated;
grant execute on function public.registrar_intento_compra(text, integer, integer) to service_role;

-- Los intentos viejos no sirven para nada: se borran cada hora.
select cron.schedule(
  'fasttick-limpiar-intentos',
  '17 * * * *',
  $$delete from private.intentos_compra where created_at < now() - interval '1 day'$$
);
