-- =============================================================================
-- FastTick — Migración 10: datos públicos extra para la cartelera y el evento
-- * eventos_publicos suma el nombre de la productora (quien firma el evento) y
--   el precio de la tanda vigente (para mostrar "Desde $X").
-- * obtener_evento_publico devuelve también el nombre de la productora.
-- Ningún dato sensible: solo lo que ya se muestra públicamente en el evento.
-- =============================================================================

create or replace view public.eventos_publicos
with (security_barrier = true)
as
select
  e.id,
  e.slug,
  e.nombre,
  e.descripcion,
  e.fecha,
  e.lugar,
  e.imagen_url,
  coalesce(p.nombre, 'Productora') as productora,
  (select t.precio from public.price_tiers t where t.event_id = e.id and t.estado = 'VIGENTE') as precio_vigente
from public.events e
join public.profiles p on p.id = e.productora_id
where e.estado = 'PUBLICADO'
  and p.activo;

revoke all on public.eventos_publicos from anon, authenticated;
grant select on public.eventos_publicos to anon, authenticated;

create or replace function public.obtener_evento_publico(p_slug text)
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
  select e.id, e.slug, e.nombre, e.descripcion, e.fecha, e.lugar, e.imagen_url, e.productora_id,
         coalesce(p.nombre, 'Productora') as productora
    into v_evento
    from public.events e
    join public.profiles p on p.id = e.productora_id
   where e.slug = p_slug and e.estado = 'PUBLICADO' and p.activo;

  if not found then
    return null;
  end if;

  select * into v_tier from public.price_tiers where event_id = v_evento.id and estado = 'VIGENTE';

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
      'imagen_url', v_evento.imagen_url,
      'productora', v_evento.productora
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
