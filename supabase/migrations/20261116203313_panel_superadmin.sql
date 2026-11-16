-- =============================================================================
-- FastTick — Migración 8: operaciones del panel Superadmin
-- Todas verifican private.es_superadmin() del lado de la base.
-- (El CRUD de credit_packages ya está cubierto por RLS en la migración 3.)
-- =============================================================================

create function private.exigir_superadmin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.es_superadmin() then
    raise exception 'Solo superadmin' using errcode = '42501';
  end if;
end;
$$;

-- Productoras con saldo, eventos y ventas.
create function public.admin_listar_productoras()
returns table (
  id                uuid,
  email             text,
  nombre            text,
  activo            boolean,
  credit_balance    integer,
  created_at        timestamptz,
  eventos           bigint,
  entradas_vendidas bigint,
  recaudado_online  numeric,
  creditos_comprados bigint,
  pagado_creditos   numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.exigir_superadmin();
  return query
  select p.id, p.email, p.nombre, p.activo, p.credit_balance, p.created_at,
         (select count(*) from public.events e where e.productora_id = p.id),
         (select coalesce(sum(o.cantidad_entradas), 0) from public.orders o
            join public.events e on e.id = o.event_id
           where e.productora_id = p.id and o.estado_pago = 'PAGADO')::bigint,
         (select coalesce(sum(o.monto_total), 0) from public.orders o
            join public.events e on e.id = o.event_id
           where e.productora_id = p.id and o.estado_pago = 'PAGADO' and o.canal = 'ONLINE'),
         (select coalesce(sum(ct.cantidad_creditos), 0) from public.credit_transactions ct
           where ct.productora_id = p.id and ct.estado_pago = 'PAGADO')::bigint,
         (select coalesce(sum(ct.monto_pagado), 0) from public.credit_transactions ct
           where ct.productora_id = p.id and ct.estado_pago = 'PAGADO')
    from public.profiles p
   where p.rol = 'PRODUCTORA'
   order by p.created_at desc;
end;
$$;

-- Suspender / reactivar una productora (pierde acceso y sus eventos dejan de venderse).
create function public.admin_set_productora_activa(p_productora_id uuid, p_activo boolean)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform private.exigir_superadmin();
  update public.profiles
     set activo = p_activo
   where id = p_productora_id and rol = 'PRODUCTORA';
  if not found then
    raise exception 'Productora inexistente';
  end if;
end;
$$;

-- Métricas globales de la plataforma.
create function public.admin_metricas()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.exigir_superadmin();
  return jsonb_build_object(
    'productoras_activas', (select count(*) from public.profiles where rol = 'PRODUCTORA' and activo),
    'productoras_suspendidas', (select count(*) from public.profiles where rol = 'PRODUCTORA' and not activo),
    'eventos_publicados', (select count(*) from public.events where estado = 'PUBLICADO'),
    'entradas_vendidas', (select coalesce(sum(cantidad_entradas), 0) from public.orders where estado_pago = 'PAGADO'),
    'entradas_30_dias', (select coalesce(sum(cantidad_entradas), 0) from public.orders
                          where estado_pago = 'PAGADO' and paid_at > now() - interval '30 days'),
    'ingresos_creditos', (select coalesce(sum(monto_pagado), 0) from public.credit_transactions where estado_pago = 'PAGADO'),
    'ingresos_creditos_30_dias', (select coalesce(sum(monto_pagado), 0) from public.credit_transactions
                                   where estado_pago = 'PAGADO' and paid_at > now() - interval '30 days'),
    'creditos_en_circulacion', (select coalesce(sum(credit_balance), 0) from public.profiles where rol = 'PRODUCTORA'),
    'reembolsos_pendientes', (select count(*) from public.orders where estado_pago = 'REEMBOLSO_PENDIENTE')
  );
end;
$$;

-- Órdenes que requieren devolución de dinero (pago tardío sin stock/créditos).
create function public.admin_reembolsos_pendientes()
returns table (
  id              uuid,
  email           text,
  evento          text,
  productora      text,
  monto_total     numeric,
  pago_externo_id text,
  created_at      timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.exigir_superadmin();
  return query
  select o.id, o.email, e.nombre, coalesce(p.nombre, p.email), o.monto_total, o.pago_externo_id, o.created_at
    from public.orders o
    join public.events e on e.id = o.event_id
    join public.profiles p on p.id = e.productora_id
   where o.estado_pago = 'REEMBOLSO_PENDIENTE'
   order by o.created_at;
end;
$$;

revoke all on function private.exigir_superadmin()                          from public;
grant execute on function private.exigir_superadmin()                       to authenticated;

revoke all on function public.admin_listar_productoras()                    from public, anon;
revoke all on function public.admin_set_productora_activa(uuid, boolean)    from public, anon;
revoke all on function public.admin_metricas()                              from public, anon;
revoke all on function public.admin_reembolsos_pendientes()                 from public, anon;
grant execute on function public.admin_listar_productoras()                 to authenticated;
grant execute on function public.admin_set_productora_activa(uuid, boolean) to authenticated;
grant execute on function public.admin_metricas()                           to authenticated;
grant execute on function public.admin_reembolsos_pendientes()              to authenticated;
