-- =============================================================================
-- FastTick — Migración 1: esquema base
-- Tipos, tablas, claves foráneas, restricciones e índices.
-- RLS se habilita acá (sin políticas = nadie accede vía API) y las políticas
-- se definen en la migración de RLS.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Tipos enumerados
-- -----------------------------------------------------------------------------
create type public.rol_usuario        as enum ('SUPERADMIN', 'PRODUCTORA', 'VENDEDOR');
create type public.proveedor_pago     as enum ('MERCADOPAGO', 'STRIPE', 'MANUAL');
create type public.estado_evento      as enum ('BORRADOR', 'PUBLICADO', 'FINALIZADO');
create type public.estado_invitacion  as enum ('PENDIENTE', 'ACEPTADA', 'REVOCADA');
create type public.estado_tanda       as enum ('PENDIENTE', 'VIGENTE', 'AGOTADA', 'CERRADA');
create type public.tipo_activacion    as enum ('AUTOMATICA', 'MANUAL');
create type public.estado_pago_orden  as enum ('PENDIENTE', 'PAGADO', 'RECHAZADO', 'EXPIRADO', 'REEMBOLSO_PENDIENTE');
create type public.canal_venta        as enum ('ONLINE', 'MANUAL');
create type public.estado_ticket      as enum ('VALIDO', 'USADO');
create type public.estado_pago_credito as enum ('PENDIENTE', 'PAGADO', 'RECHAZADO');

-- Token aleatorio de 32 bytes en hex (64 caracteres), difícil de adivinar.
create function public.generar_token()
returns text
language sql
volatile
set search_path = ''
as $$
  select encode(extensions.gen_random_bytes(32), 'hex');
$$;

-- -----------------------------------------------------------------------------
-- profiles — perfil 1:1 con auth.users
-- -----------------------------------------------------------------------------
create table public.profiles (
  id             uuid primary key references auth.users (id) on delete cascade,
  email          text not null unique check (email = lower(email)),
  nombre         text,
  rol            public.rol_usuario not null default 'PRODUCTORA',
  credit_balance integer not null default 0 check (credit_balance >= 0),
  activo         boolean not null default true,
  created_at     timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- payment_configs — método de cobro de cada productora
-- Las credenciales NO se guardan en texto plano: se referencian a un secreto de
-- Supabase Vault (se completa en la etapa de integración de pagos).
-- -----------------------------------------------------------------------------
create table public.payment_configs (
  id                     uuid primary key default gen_random_uuid(),
  user_id                uuid not null references public.profiles (id) on delete cascade,
  proveedor              public.proveedor_pago not null,
  credenciales_secret_id uuid,
  activo                 boolean not null default true,
  created_at             timestamptz not null default now(),
  unique (user_id, proveedor)
);

-- -----------------------------------------------------------------------------
-- events
-- -----------------------------------------------------------------------------
create table public.events (
  id            uuid primary key default gen_random_uuid(),
  productora_id uuid not null references public.profiles (id) on delete restrict,
  nombre        text not null check (length(trim(nombre)) > 0),
  descripcion   text,
  fecha         timestamptz not null,
  lugar         text,
  imagen_url    text,
  slug          text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  estado        public.estado_evento not null default 'BORRADOR',
  created_at    timestamptz not null default now()
);

create index events_productora_id_idx on public.events (productora_id);

-- -----------------------------------------------------------------------------
-- event_vendedores — invitación/membresía de un vendedor a un evento
-- -----------------------------------------------------------------------------
create table public.event_vendedores (
  id          uuid primary key default gen_random_uuid(),
  event_id    uuid not null references public.events (id) on delete cascade,
  email       text not null check (email = lower(email)),
  user_id     uuid references public.profiles (id) on delete set null,
  estado      public.estado_invitacion not null default 'PENDIENTE',
  token       text not null unique default public.generar_token(),
  invited_at  timestamptz not null default now(),
  accepted_at timestamptz,
  unique (event_id, email),
  -- Una invitación aceptada siempre tiene usuario y fecha de aceptación.
  check (estado <> 'ACEPTADA' or (user_id is not null and accepted_at is not null))
);

create index event_vendedores_user_id_idx on public.event_vendedores (user_id);
create index event_vendedores_email_idx   on public.event_vendedores (email);

-- -----------------------------------------------------------------------------
-- price_tiers — tandas de precio
-- -----------------------------------------------------------------------------
create table public.price_tiers (
  id               uuid primary key default gen_random_uuid(),
  event_id         uuid not null references public.events (id) on delete cascade,
  nombre           text not null check (length(trim(nombre)) > 0),
  precio           numeric(12, 2) not null check (precio >= 0),
  cantidad_total   integer not null check (cantidad_total > 0),
  cantidad_vendida integer not null default 0 check (cantidad_vendida >= 0),
  orden            integer not null,
  estado           public.estado_tanda not null default 'PENDIENTE',
  fecha_limite     timestamptz,
  activada_at      timestamptz,
  activacion       public.tipo_activacion,
  check (cantidad_vendida <= cantidad_total),
  -- Si la tanda llegó a activarse, sabemos cuándo y cómo.
  check ((activada_at is null) = (activacion is null)),
  check (estado = 'PENDIENTE' or activada_at is not null or estado = 'CERRADA'),
  unique (event_id, orden),
  -- Permite que orders referencie (tanda, evento) y garantice que coinciden.
  unique (id, event_id)
);

-- Una sola tanda VIGENTE por evento.
create unique index price_tiers_una_vigente_por_evento
  on public.price_tiers (event_id)
  where estado = 'VIGENTE';

-- Para el job que cierra tandas por fecha límite.
create index price_tiers_fecha_limite_vigente_idx
  on public.price_tiers (fecha_limite)
  where estado = 'VIGENTE' and fecha_limite is not null;

-- -----------------------------------------------------------------------------
-- orders — compras (online y manuales)
-- -----------------------------------------------------------------------------
create table public.orders (
  id                uuid primary key default gen_random_uuid(),
  event_id          uuid not null references public.events (id) on delete restrict,
  price_tier_id     uuid not null,
  email             text not null check (email = lower(email)),
  cantidad_entradas integer not null check (cantidad_entradas > 0),
  monto_total       numeric(12, 2) not null check (monto_total >= 0),
  estado_pago       public.estado_pago_orden not null default 'PENDIENTE',
  reservada_hasta   timestamptz,
  access_token      text not null unique default public.generar_token(),
  canal             public.canal_venta not null default 'ONLINE',
  vendedor_id       uuid references public.profiles (id) on delete restrict,
  pago_externo_id   text unique,
  created_at        timestamptz not null default now(),
  paid_at           timestamptz,
  -- La tanda tiene que pertenecer al mismo evento de la orden.
  foreign key (price_tier_id, event_id)
    references public.price_tiers (id, event_id) on delete restrict,
  -- Venta manual: siempre tiene vendedor y nunca usa reserva.
  -- Venta online: nunca tiene vendedor.
  check (
    (canal = 'MANUAL' and vendedor_id is not null and reservada_hasta is null)
    or (canal = 'ONLINE' and vendedor_id is null)
  ),
  -- Una orden online pendiente siempre tiene vencimiento de reserva.
  check (not (canal = 'ONLINE' and estado_pago = 'PENDIENTE') or reservada_hasta is not null),
  -- Una orden pagada siempre tiene fecha de pago.
  check (estado_pago <> 'PAGADO' or paid_at is not null)
);

create index orders_event_id_idx    on public.orders (event_id);
create index orders_vendedor_id_idx on public.orders (vendedor_id) where vendedor_id is not null;
-- Para calcular reservas activas por tanda (stock disponible).
create index orders_reservas_activas_idx
  on public.orders (price_tier_id, reservada_hasta)
  where estado_pago = 'PENDIENTE';

-- -----------------------------------------------------------------------------
-- tickets — 1 ticket = 1 QR
-- -----------------------------------------------------------------------------
create table public.tickets (
  id         uuid primary key default gen_random_uuid(),
  order_id   uuid not null references public.orders (id) on delete restrict,
  codigo_qr  uuid not null unique default gen_random_uuid(),
  estado     public.estado_ticket not null default 'VALIDO',
  used_at    timestamptz,
  created_at timestamptz not null default now(),
  check ((estado = 'USADO') = (used_at is not null))
);

create index tickets_order_id_idx on public.tickets (order_id);

-- -----------------------------------------------------------------------------
-- credit_packages — paquetes de créditos (editables por Superadmin)
-- -----------------------------------------------------------------------------
create table public.credit_packages (
  id                 uuid primary key default gen_random_uuid(),
  nombre             text not null check (length(trim(nombre)) > 0),
  cantidad_creditos  integer not null check (cantidad_creditos > 0),
  precio_por_credito numeric(12, 2) not null check (precio_por_credito > 0),
  activo             boolean not null default true,
  created_at         timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- credit_transactions — compras de créditos de una productora
-- Guarda cantidad y monto al momento de la compra (el paquete puede cambiar).
-- -----------------------------------------------------------------------------
create table public.credit_transactions (
  id                uuid primary key default gen_random_uuid(),
  productora_id     uuid not null references public.profiles (id) on delete restrict,
  credit_package_id uuid references public.credit_packages (id) on delete set null,
  cantidad_creditos integer not null check (cantidad_creditos > 0),
  monto_pagado      numeric(12, 2) not null check (monto_pagado >= 0),
  estado_pago       public.estado_pago_credito not null default 'PENDIENTE',
  pago_externo_id   text unique,
  created_at        timestamptz not null default now(),
  paid_at           timestamptz,
  check (estado_pago <> 'PAGADO' or paid_at is not null)
);

create index credit_transactions_productora_id_idx on public.credit_transactions (productora_id);

-- -----------------------------------------------------------------------------
-- RLS habilitado en todas las tablas (sin políticas todavía = acceso denegado)
-- -----------------------------------------------------------------------------
alter table public.profiles            enable row level security;
alter table public.payment_configs     enable row level security;
alter table public.events              enable row level security;
alter table public.event_vendedores    enable row level security;
alter table public.price_tiers         enable row level security;
alter table public.orders              enable row level security;
alter table public.tickets             enable row level security;
alter table public.credit_packages     enable row level security;
alter table public.credit_transactions enable row level security;

-- -----------------------------------------------------------------------------
-- Paquetes de crédito iniciales (ARS). Editables luego desde el panel Superadmin.
-- -----------------------------------------------------------------------------
insert into public.credit_packages (nombre, cantidad_creditos, precio_por_credito) values
  ('Paquete 300',   300,   200.00),
  ('Paquete 500',   500,   175.00),
  ('Paquete 1000',  1000,  150.00),
  ('Paquete 10000', 10000, 100.00);
