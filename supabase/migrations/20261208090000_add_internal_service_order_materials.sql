begin;

alter table public.service_order_items
  add column if not exists is_internal_use boolean not null default false;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'service_order_items_internal_use_kind_check'
      and conrelid = 'public.service_order_items'::regclass
  ) then
    alter table public.service_order_items
      add constraint service_order_items_internal_use_kind_check
      check (not is_internal_use or kind = 'material');
  end if;
end
$$;

drop function if exists public.list_service_order_items();
create function public.list_service_order_items()
returns table (
  id text, service_order_id text, catalog_item_id text, source_quote_line_id text,
  name text, description text, kind text, unit text, planned_quantity numeric,
  executed_quantity numeric, status text, notes text, is_internal_use boolean,
  cost_unit_price numeric, sale_unit_price numeric, created_at timestamptz, updated_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public, auth, pg_temp
as $$
begin
  if auth.uid() is null or not public.has_permission('orders.view') then
    raise exception using errcode = '42501', message = 'Permission denied: orders.view';
  end if;

  return query
  select item.id, item.service_order_id, item.catalog_item_id, item.source_quote_line_id,
         item.name, item.description, item.kind, item.unit, item.planned_quantity,
         item.executed_quantity, item.status, item.notes, item.is_internal_use,
         case when public.has_permission('finance.view') then financial.cost_unit_price else null end,
         case when public.has_permission('finance.view') then financial.sale_unit_price else null end,
         item.created_at, item.updated_at
  from public.service_order_items item
  join public.service_orders service_order on service_order.id = item.service_order_id
  left join public.service_order_item_financials financial
    on financial.service_order_item_id = item.id
  where public.has_company_access(service_order.company)
  order by item.created_at, item.id;
end;
$$;

create or replace function public.add_used_service_order_material(
  p_id text, p_service_order_id text, p_catalog_item_id text,
  p_quantity numeric, p_notes text default ''
)
returns text
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_order public.service_orders%rowtype;
  v_catalog_item public.catalog_items%rowtype;
  v_existing public.service_order_items%rowtype;
begin
  if auth.uid() is null
    or not public.has_permission('orders.view')
    or not public.has_permission('orders.edit')
    or not public.has_permission('catalog.view')
    or not public.has_permission('stock.view')
    or not public.has_permission('stock.move') then
    raise exception using errcode = '42501', message = 'Permission denied: internal stock use';
  end if;
  if p_id is null or length(btrim(p_id)) = 0
    or p_service_order_id is null or p_catalog_item_id is null
    or p_quantity is null or p_quantity = 'NaN'::numeric or p_quantity <= 0
    or p_quantity > 999999999.999 or p_quantity <> round(p_quantity, 3)
    or length(coalesce(p_notes, '')) > 1000 then
    raise exception 'Invalid internal service order material.';
  end if;

  select * into v_order from public.service_orders
  where id = p_service_order_id for update;
  if not found or not public.has_company_access(v_order.company) then
    raise exception using errcode = '42501', message = 'Service order is not available.';
  end if;
  if v_order.status = 'concluida' then
    raise exception 'Materials cannot be added to a completed service order.';
  end if;
  if v_order.source_quote_id is null and jsonb_array_length(v_order.quote_items) > 0 then
    raise exception 'Materials cannot be added to a quote record.';
  end if;

  select * into v_existing from public.service_order_items where id = p_id for update;
  if found then
    if v_existing.service_order_id <> p_service_order_id
      or v_existing.catalog_item_id is distinct from p_catalog_item_id
      or not v_existing.is_internal_use
      or v_existing.planned_quantity <> p_quantity
      or v_existing.notes <> coalesce(p_notes, '') then
      raise exception 'The internal material request ID has already been used.';
    end if;
    return p_id;
  end if;

  select * into v_catalog_item from public.catalog_items
  where id = p_catalog_item_id and company = v_order.company and is_active
    and kind = 'material' and tracks_stock
  for update;
  if not found then
    raise exception 'The selected active stock material is not available for this company.';
  end if;

  insert into public.service_order_items (
    id, service_order_id, catalog_item_id, name, description, kind, unit,
    planned_quantity, executed_quantity, status, notes, is_internal_use
  ) values (
    p_id, p_service_order_id, v_catalog_item.id, v_catalog_item.name,
    v_catalog_item.description, v_catalog_item.kind, v_catalog_item.unit,
    p_quantity, 0, 'pending', coalesce(p_notes, ''), true
  );
  insert into public.service_order_item_financials (
    service_order_item_id, cost_unit_price, sale_unit_price
  ) values (p_id, v_catalog_item.cost_price, 0);

  update public.service_order_items
  set executed_quantity = p_quantity, status = 'completed'
  where id = p_id;
  return p_id;
end;
$$;

revoke all on function public.list_service_order_items() from public, anon;
revoke all on function public.add_used_service_order_material(text, text, text, numeric, text) from public, anon;
grant execute on function public.list_service_order_items() to authenticated;
grant execute on function public.add_used_service_order_material(text, text, text, numeric, text) to authenticated;

commit;
