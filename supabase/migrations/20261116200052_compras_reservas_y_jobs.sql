-- =============================================================================
-- FastTick — Migración 5: compras, reservas, ventas manuales y jobs
--
-- Orden de bloqueo (igual que migración 4):
--   events  →  orders (si aplica)  →  price_tiers  →  profiles
--
-- Las RPC públicas devuelven jsonb { ok: boolean, motivo?: text, ... } para que
-- el frontend muestre mensajes claros sin depender de textos de error.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Configuración global (una sola fila). Editable por el dueño de la base.
-- -----------------------------------------------------------------------------
create table private.configuracion (
  id                      boolean primary key default true check (id),
  reserva_minutos         integer not null default 15 check (reserva_minutos between 1 and 120),
  max_entradas_por_compra integer not null default 20 check (max_entradas_por_compra > 0)
);
insert into private.configuracion default values;
revoke all on private.configuracion from public, anon, authenticated;

-- Marca de envío del email de entradas (para reenvíos controlados).
alter table public.orders add column entradas_enviadas_at timestamptz;

-- -----------------------------------------------------------------------------
-- Disponibilidad
-- -----------------------------------------------------------------------------
-- Créditos disponibles = saldo − créditos reservados por órdenes online vigentes.
create function private.creditos_disponibles(p_productora_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select p.credit_balance - coalesce((
           select sum(o.cantidad_entradas)
             from public.orders o
             join public.events e on e.id = o.event_id
            where e.productora_id = p_productora_id
              and o.estado_pago = 'PENDIENTE'
              and o.reservada_hasta > now()
         ), 0)::integer
    from public.profiles p
   where p.id = p_productora_id;
$$;

-- Stock disponible = límite − vendidas − reservadas vigentes.
create function private.stock_disponible(p_tier_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select t.cantidad_total - t.cantidad_vendida - private.reservas_activas_tanda(t.id)
    from public.price_tiers t
   where t.id = p_tier_id;
$$;

create function private.email_valido(p_email text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(p_email) <= 254;
$$;

-- -----------------------------------------------------------------------------
-- Pone al día la tanda vigente de un evento:
--   vigente vencida → CERRADA; vigente sin stock → AGOTADA; y activa la siguiente.
-- Precondición: el llamador bloqueó la fila del evento (FOR UPDATE).
-- Devuelve el id de la tanda vigente resultante (o null).
-- -----------------------------------------------------------------------------
create function private.refrescar_tandas(p_event_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tier public.price_tiers%rowtype;
begin
  select * into v_tier
    from public.price_tiers
   where event_id = p_event_id and estado = 'VIGENTE'
   for update;

  if found then
    if v_tier.fecha_limite is not null and v_tier.fecha_limite <= now() then
      update public.price_tiers set estado = 'CERRADA' where id = v_tier.id;
    elsif v_tier.cantidad_vendida >= v_tier.cantidad_total then
      update public.price_tiers set estado = 'AGOTADA' where id = v_tier.id;
    else
      return v_tier.id;
    end if;
  end if;

  if exists (select 1 from public.events where id = p_event_id and estado = 'PUBLICADO') then
    return private.activar_siguiente_tanda(p_event_id);
  end if;
  return null;
end;
$$;

-- -----------------------------------------------------------------------------
-- Aplica una venta confirmada: suma vendidas (y agota/avanza tanda), descuenta
-- créditos y genera los tickets. Precondición: locks de evento, tanda y perfil.
-- -----------------------------------------------------------------------------
create function private.aplicar_venta(
  p_order_id      uuid,
  p_tier_id       uuid,
  p_productora_id uuid,
  p_cantidad      integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tier public.price_tiers%rowtype;
begin
  update public.price_tiers
     set cantidad_vendida = cantidad_vendida + p_cantidad
   where id = p_tier_id
  returning * into v_tier;

  -- Última entrada vendida → AGOTADA y pasa la siguiente (misma transacción).
  if v_tier.estado = 'VIGENTE' and v_tier.cantidad_vendida >= v_tier.cantidad_total then
    update public.price_tiers set estado = 'AGOTADA' where id = p_tier_id;
    if exists (select 1 from public.events where id = v_tier.event_id and estado = 'PUBLICADO') then
      perform private.activar_siguiente_tanda(v_tier.event_id);
    end if;
  end if;

  -- 1 crédito = 1 QR. El CHECK (credit_balance >= 0) es la última barrera.
  update public.profiles
     set credit_balance = credit_balance - p_cantidad
   where id = p_productora_id;

  insert into public.tickets (order_id)
  select p_order_id from generate_series(1, p_cantidad);
end;
$$;

-- -----------------------------------------------------------------------------
-- RPC pública: datos del evento para /e/:slug
-- -----------------------------------------------------------------------------
create function public.obtener_evento_publico(p_slug text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_evento  record;
  v_tier    public.price_tiers%rowtype;
  v_max     integer;
  v_disp    integer := 0;
  v_refresh boolean;
begin
  select e.id, e.slug, e.nombre, e.descripcion, e.fecha, e.lugar, e.imagen_url, e.productora_id
    into v_evento
    from public.events e
    join public.profiles p on p.id = e.productora_id
   where e.slug = p_slug and e.estado = 'PUBLICADO' and p.activo;

  if not found then
    return null;
  end if;

  select * into v_tier from public.price_tiers where event_id = v_evento.id and estado = 'VIGENTE';

  -- Solo bloqueamos si hace falta un cambio de tanda (caso poco frecuente).
  v_refresh := case
    when not found then exists (
      select 1 from public.price_tiers where event_id = v_evento.id and estado = 'PENDIENTE')
    else (v_tier.fecha_limite is not null and v_tier.fecha_limite <= now())
         or v_tier.cantidad_vendida >= v_tier.cantidad_total
  end;

  if v_refresh then
    perform 1 from public.events where id = v_evento.id for update;
    perform private.refrescar_tandas(v_evento.id);
    select * into v_tier from public.price_tiers where event_id = v_evento.id and estado = 'VIGENTE';
  end if;

  select max_entradas_por_compra into v_max from private.configuracion;

  if v_tier.id is not null then
    v_disp := greatest(0, least(
      private.stock_disponible(v_tier.id),
      private.creditos_disponibles(v_evento.productora_id),
      v_max
    ));
  end if;

  return jsonb_build_object(
    'evento', jsonb_build_object(
      'id', v_evento.id,
      'slug', v_evento.slug,
      'nombre', v_evento.nombre,
      'descripcion', v_evento.descripcion,
      'fecha', v_evento.fecha,
      'lugar', v_evento.lugar,
      'imagen_url', v_evento.imagen_url
    ),
    'tanda', case when v_tier.id is null then null else jsonb_build_object(
      'id', v_tier.id,
      'nombre', v_tier.nombre,
      'precio', v_tier.precio
    ) end,
    'disponible', v_disp
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- RPC pública: iniciar compra online → orden PENDIENTE con reserva
-- -----------------------------------------------------------------------------
create function public.crear_orden(p_slug text, p_cantidad integer, p_email text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_email     text := lower(trim(p_email));
  v_cfg       private.configuracion%rowtype;
  v_event_id  uuid;
  v_prod_id   uuid;
  v_tier_id   uuid;
  v_tier      public.price_tiers%rowtype;
  v_disp      integer;
  v_order     public.orders%rowtype;
begin
  select * into v_cfg from private.configuracion;

  if v_email is null or not private.email_valido(v_email) then
    return jsonb_build_object('ok', false, 'motivo', 'EMAIL_INVALIDO');
  end if;
  if p_cantidad is null or p_cantidad < 1 or p_cantidad > v_cfg.max_entradas_por_compra then
    return jsonb_build_object('ok', false, 'motivo', 'CANTIDAD_INVALIDA', 'maximo', v_cfg.max_entradas_por_compra);
  end if;

  select e.id, e.productora_id into v_event_id, v_prod_id
    from public.events e
    join public.profiles p on p.id = e.productora_id
   where e.slug = p_slug and e.estado = 'PUBLICADO' and p.activo
   for update of e;

  if not found then
    return jsonb_build_object('ok', false, 'motivo', 'EVENTO_NO_DISPONIBLE');
  end if;

  v_tier_id := private.refrescar_tandas(v_event_id);
  if v_tier_id is null then
    return jsonb_build_object('ok', false, 'motivo', 'AGOTADO', 'disponible', 0);
  end if;

  select * into v_tier from public.price_tiers where id = v_tier_id for update;
  perform 1 from public.profiles where id = v_prod_id for update;

  v_disp := greatest(0, least(private.stock_disponible(v_tier_id), private.creditos_disponibles(v_prod_id)));

  if p_cantidad > v_disp then
    return jsonb_build_object(
      'ok', false,
      'motivo', case when v_disp = 0 then 'AGOTADO' else 'SIN_DISPONIBILIDAD' end,
      'disponible', v_disp
    );
  end if;

  insert into public.orders (
    event_id, price_tier_id, email, cantidad_entradas, monto_total,
    estado_pago, reservada_hasta, canal
  ) values (
    v_event_id, v_tier_id, v_email, p_cantidad, v_tier.precio * p_cantidad,
    'PENDIENTE', now() + make_interval(mins => v_cfg.reserva_minutos), 'ONLINE'
  )
  returning * into v_order;

  return jsonb_build_object(
    'ok', true,
    'order_id', v_order.id,
    'access_token', v_order.access_token,
    'monto_total', v_order.monto_total,
    'reservada_hasta', v_order.reservada_hasta
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- Solo backend (service_role): confirmar una orden online pagada.
-- Idempotente por pago_externo_id. Maneja pagos tardíos (orden EXPIRADO).
-- -----------------------------------------------------------------------------
create function public.confirmar_orden_pagada(p_order_id uuid, p_pago_externo_id text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_otra_orden uuid;
  v_event_id   uuid;
  v_prod_id    uuid;
  v_order      public.orders%rowtype;
  v_tier       public.price_tiers%rowtype;
  v_saldo      integer;
  v_con_reserva boolean;
  v_stock_ok   boolean;
  v_cred_ok    boolean;
begin
  if p_pago_externo_id is null or length(trim(p_pago_externo_id)) = 0 then
    raise exception 'pago_externo_id requerido';
  end if;

  select id into v_otra_orden from public.orders where pago_externo_id = p_pago_externo_id;
  if found and v_otra_orden <> p_order_id then
    return jsonb_build_object('ok', false, 'motivo', 'PAGO_DE_OTRA_ORDEN');
  end if;

  select event_id into v_event_id from public.orders where id = p_order_id;
  if not found then
    return jsonb_build_object('ok', false, 'motivo', 'ORDEN_INEXISTENTE');
  end if;

  select productora_id into v_prod_id from public.events where id = v_event_id for update;
  select * into v_order from public.orders where id = p_order_id for update;

  if v_order.estado_pago = 'PAGADO' then
    return jsonb_build_object('ok', true, 'ya_confirmada', true, 'order_id', v_order.id,
                              'access_token', v_order.access_token, 'email', v_order.email);
  end if;
  if v_order.canal <> 'ONLINE' or v_order.estado_pago not in ('PENDIENTE', 'EXPIRADO') then
    return jsonb_build_object('ok', false, 'motivo', 'ESTADO_' || v_order.estado_pago);
  end if;

  select * into v_tier from public.price_tiers where id = v_order.price_tier_id for update;
  select credit_balance into v_saldo from public.profiles where id = v_prod_id for update;

  v_con_reserva := v_order.estado_pago = 'PENDIENTE' and v_order.reservada_hasta > now();

  if v_con_reserva then
    -- Su propia reserva ya está contada: alcanza con el saldo real.
    v_stock_ok := v_tier.cantidad_total - v_tier.cantidad_vendida >= v_order.cantidad_entradas;
    v_cred_ok  := v_saldo >= v_order.cantidad_entradas;
  else
    -- Pago tardío: compite con las reservas vigentes de otros.
    v_stock_ok := private.stock_disponible(v_tier.id) >= v_order.cantidad_entradas;
    v_cred_ok  := private.creditos_disponibles(v_prod_id) >= v_order.cantidad_entradas;
  end if;

  if not (v_stock_ok and v_cred_ok) then
    update public.orders
       set estado_pago = 'REEMBOLSO_PENDIENTE', pago_externo_id = p_pago_externo_id
     where id = v_order.id;
    return jsonb_build_object(
      'ok', false,
      'motivo', 'REEMBOLSO_PENDIENTE',
      'sin_stock', not v_stock_ok,
      'sin_creditos', not v_cred_ok,
      'order_id', v_order.id,
      'email', v_order.email,
      'productora_id', v_prod_id
    );
  end if;

  update public.orders
     set estado_pago = 'PAGADO', paid_at = now(), pago_externo_id = p_pago_externo_id
   where id = v_order.id;

  perform private.aplicar_venta(v_order.id, v_tier.id, v_prod_id, v_order.cantidad_entradas);

  return jsonb_build_object('ok', true, 'order_id', v_order.id,
                            'access_token', v_order.access_token, 'email', v_order.email);
end;
$$;

-- -----------------------------------------------------------------------------
-- RPC vendedor: venta manual (sin pasarela) → PAGADO en la misma transacción
-- -----------------------------------------------------------------------------
create function public.crear_venta_manual(p_event_id uuid, p_cantidad integer, p_email text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_email   text := lower(trim(p_email));
  v_prod_id uuid;
  v_tier_id uuid;
  v_tier    public.price_tiers%rowtype;
  v_disp    integer;
  v_order   public.orders%rowtype;
begin
  if not private.es_vendedor_de_evento(p_event_id) then
    raise exception 'No sos vendedor de este evento' using errcode = '42501';
  end if;
  if v_email is null or not private.email_valido(v_email) then
    return jsonb_build_object('ok', false, 'motivo', 'EMAIL_INVALIDO');
  end if;
  if p_cantidad is null or p_cantidad < 1 or p_cantidad > 1000 then
    return jsonb_build_object('ok', false, 'motivo', 'CANTIDAD_INVALIDA', 'maximo', 1000);
  end if;

  select e.productora_id into v_prod_id
    from public.events e
    join public.profiles p on p.id = e.productora_id
   where e.id = p_event_id and e.estado = 'PUBLICADO' and p.activo
   for update of e;

  if not found then
    return jsonb_build_object('ok', false, 'motivo', 'EVENTO_NO_DISPONIBLE');
  end if;

  v_tier_id := private.refrescar_tandas(p_event_id);
  if v_tier_id is null then
    return jsonb_build_object('ok', false, 'motivo', 'AGOTADO', 'disponible', 0);
  end if;

  select * into v_tier from public.price_tiers where id = v_tier_id for update;
  perform 1 from public.profiles where id = v_prod_id for update;

  v_disp := greatest(0, least(private.stock_disponible(v_tier_id), private.creditos_disponibles(v_prod_id)));
  if p_cantidad > v_disp then
    return jsonb_build_object(
      'ok', false,
      'motivo', case when v_disp = 0 then 'AGOTADO' else 'SIN_DISPONIBILIDAD' end,
      'disponible', v_disp
    );
  end if;

  insert into public.orders (
    event_id, price_tier_id, email, cantidad_entradas, monto_total,
    estado_pago, paid_at, canal, vendedor_id
  ) values (
    p_event_id, v_tier_id, v_email, p_cantidad, v_tier.precio * p_cantidad,
    'PAGADO', now(), 'MANUAL', auth.uid()
  )
  returning * into v_order;

  perform private.aplicar_venta(v_order.id, v_tier_id, v_prod_id, p_cantidad);

  return jsonb_build_object(
    'ok', true,
    'order_id', v_order.id,
    'access_token', v_order.access_token,
    'monto_total', v_order.monto_total
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- RPC pública: "mis entradas" por token aleatorio
-- -----------------------------------------------------------------------------
create function public.obtener_entradas(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v record;
begin
  if p_token is null or length(p_token) <> 64 then
    return null;
  end if;

  select o.id, o.email, o.cantidad_entradas, o.monto_total, o.estado_pago, o.reservada_hasta,
         o.created_at, o.paid_at,
         e.nombre as evento_nombre, e.fecha, e.lugar, e.imagen_url, e.slug,
         t.nombre as tanda_nombre, t.precio
    into v
    from public.orders o
    join public.events e on e.id = o.event_id
    join public.price_tiers t on t.id = o.price_tier_id
   where o.access_token = p_token;

  if not found then
    return null;
  end if;

  return jsonb_build_object(
    'estado_pago', v.estado_pago,
    'email', v.email,
    'cantidad_entradas', v.cantidad_entradas,
    'monto_total', v.monto_total,
    'reservada_hasta', v.reservada_hasta,
    'paid_at', v.paid_at,
    'evento', jsonb_build_object(
      'nombre', v.evento_nombre, 'fecha', v.fecha, 'lugar', v.lugar,
      'imagen_url', v.imagen_url, 'slug', v.slug
    ),
    'tanda', jsonb_build_object('nombre', v.tanda_nombre, 'precio', v.precio),
    'tickets', case when v.estado_pago = 'PAGADO' then coalesce((
      select jsonb_agg(jsonb_build_object('codigo_qr', tk.codigo_qr, 'estado', tk.estado) order by tk.created_at, tk.id)
        from public.tickets tk
       where tk.order_id = v.id
    ), '[]'::jsonb) else '[]'::jsonb end
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- Jobs (cada uno en su propia transacción para no mezclar órdenes de bloqueo)
-- -----------------------------------------------------------------------------
create function private.expirar_reservas()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_n integer;
begin
  update public.orders
     set estado_pago = 'EXPIRADO'
   where id in (
           select id from public.orders
            where estado_pago = 'PENDIENTE' and reservada_hasta <= now()
            for update skip locked
         );
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

create function private.cerrar_tandas_vencidas()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  r   record;
  v_n integer := 0;
begin
  for r in
    select distinct event_id
      from public.price_tiers
     where estado = 'VIGENTE' and fecha_limite is not null and fecha_limite <= now()
  loop
    perform 1 from public.events where id = r.event_id for update;
    perform private.refrescar_tandas(r.event_id);
    v_n := v_n + 1;
  end loop;
  return v_n;
end;
$$;

create extension if not exists pg_cron;

select cron.schedule('fasttick-expirar-reservas', '* * * * *', 'select private.expirar_reservas()');
select cron.schedule('fasttick-cerrar-tandas',    '* * * * *', 'select private.cerrar_tandas_vencidas()');

-- -----------------------------------------------------------------------------
-- Privilegios
-- -----------------------------------------------------------------------------
revoke all on function private.creditos_disponibles(uuid)                      from public;
revoke all on function private.stock_disponible(uuid)                          from public;
revoke all on function private.email_valido(text)                              from public;
revoke all on function private.refrescar_tandas(uuid)                          from public;
revoke all on function private.aplicar_venta(uuid, uuid, uuid, integer)        from public;
revoke all on function private.expirar_reservas()                              from public;
revoke all on function private.cerrar_tandas_vencidas()                        from public;

revoke all on function public.obtener_evento_publico(text)                     from public;
revoke all on function public.crear_orden(text, integer, text)                 from public;
revoke all on function public.obtener_entradas(text)                           from public;
revoke all on function public.crear_venta_manual(uuid, integer, text)          from public;
revoke all on function public.confirmar_orden_pagada(uuid, text)               from public, anon, authenticated;

grant execute on function public.obtener_evento_publico(text)                  to anon, authenticated;
grant execute on function public.crear_orden(text, integer, text)              to anon, authenticated;
grant execute on function public.obtener_entradas(text)                        to anon, authenticated;
grant execute on function public.crear_venta_manual(uuid, integer, text)       to authenticated;
grant execute on function public.confirmar_orden_pagada(uuid, text)            to service_role;
