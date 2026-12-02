begin;

create table if not exists public.service_order_items (
  id text primary key,
  service_order_id text not null references public.service_orders (id) on delete restrict,
  catalog_item_id text references public.catalog_items (id) on delete set null,
  source_quote_line_id text,
  name text not null,
  description text not null default '',
  kind text not null check (kind in ('servico', 'produto', 'material')),
  unit text not null check (length(btrim(unit)) between 1 and 30),
  planned_quantity numeric(12, 3) not null check (planned_quantity > 0),
  executed_quantity numeric(12, 3) not null default 0 check (executed_quantity >= 0),
  status text not null default 'pending'
    check (status in ('pending', 'in_progress', 'completed', 'not_executed')),
  notes text not null default '' check (length(notes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'completed' or executed_quantity > 0),
  check (status <> 'not_executed' or executed_quantity = 0)
);

create unique index if not exists service_order_items_source_quote_line_uidx
  on public.service_order_items (service_order_id, source_quote_line_id)
  where source_quote_line_id is not null;
create index if not exists service_order_items_order_idx
  on public.service_order_items (service_order_id, created_at);

create table if not exists public.service_order_item_financials (
  service_order_item_id text primary key
    references public.service_order_items (id) on delete cascade,
  cost_unit_price numeric(12, 2) default 0 check (cost_unit_price >= 0),
  sale_unit_price numeric(12, 2) not null default 0 check (sale_unit_price >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.service_order_item_financials
  alter column cost_unit_price drop not null;

create or replace function public.set_service_order_item_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists service_order_items_set_updated_at on public.service_order_items;
create trigger service_order_items_set_updated_at
before update on public.service_order_items
for each row execute function public.set_service_order_item_updated_at();

drop trigger if exists service_order_item_financials_set_updated_at on public.service_order_item_financials;
create trigger service_order_item_financials_set_updated_at
before update on public.service_order_item_financials
for each row execute function public.set_service_order_item_updated_at();

alter table public.service_order_items enable row level security;
alter table public.service_order_item_financials enable row level security;
revoke all on public.service_order_items, public.service_order_item_financials from public, anon, authenticated;

create or replace function public.list_catalog_items()
returns table (
  id text,
  name text,
  kind text,
  category text,
  price numeric,
  company text,
  unit text,
  cost_price numeric,
  reference text,
  is_active boolean,
  tracks_stock boolean,
  description text,
  image text,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public, auth, pg_temp
as $$
begin
  if auth.uid() is null or not public.has_permission('catalog.view') then
    raise exception using errcode = '42501', message = 'Permission denied: catalog.view';
  end if;

  return query
  select
    item.id,
    item.name,
    item.kind,
    item.category,
    item.price,
    item.company,
    item.unit,
    case when public.has_permission('finance.view') then item.cost_price else null end,
    item.reference,
    item.is_active,
    item.tracks_stock,
    item.description,
    item.image,
    item.created_at,
    item.updated_at
  from public.catalog_items item
  where public.has_company_access(item.company)
  order by item.name;
end;
$$;

create or replace function public.list_service_order_items()
returns table (
  id text,
  service_order_id text,
  catalog_item_id text,
  source_quote_line_id text,
  name text,
  description text,
  kind text,
  unit text,
  planned_quantity numeric,
  executed_quantity numeric,
  status text,
  notes text,
  cost_unit_price numeric,
  sale_unit_price numeric,
  created_at timestamptz,
  updated_at timestamptz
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
  select
    item.id,
    item.service_order_id,
    item.catalog_item_id,
    item.source_quote_line_id,
    item.name,
    item.description,
    item.kind,
    item.unit,
    item.planned_quantity,
    item.executed_quantity,
    item.status,
    item.notes,
    case when public.has_permission('finance.view') then financial.cost_unit_price else null end,
    case when public.has_permission('finance.view') then financial.sale_unit_price else null end,
    item.created_at,
    item.updated_at
  from public.service_order_items item
  join public.service_orders service_order on service_order.id = item.service_order_id
  left join public.service_order_item_financials financial
    on financial.service_order_item_id = item.id
  where public.has_company_access(service_order.company)
  order by item.created_at, item.id;
end;
$$;

create or replace function public.add_service_order_item(
  p_id text,
  p_service_order_id text,
  p_catalog_item_id text,
  p_planned_quantity numeric,
  p_notes text default ''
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
    or not public.has_permission('orders.edit') then
    raise exception using errcode = '42501', message = 'Permission denied: orders.edit';
  end if;

  if p_id is null or length(btrim(p_id)) = 0
    or p_planned_quantity is null or p_planned_quantity <= 0
    or p_planned_quantity > 999999999.999 or p_planned_quantity <> round(p_planned_quantity, 3)
    or length(coalesce(p_notes, '')) > 1000 then
    raise exception 'Invalid service order item.';
  end if;

  select * into v_order
  from public.service_orders
  where id = p_service_order_id
  for update;
  if not found or not public.has_company_access(v_order.company) then
    raise exception using errcode = '42501', message = 'Service order is not available.';
  end if;
  if v_order.status = 'concluida' then
    raise exception 'Items cannot be added to a completed service order.';
  end if;
  if v_order.source_quote_id is null and jsonb_array_length(v_order.quote_items) > 0 then
    raise exception 'Items cannot be added to a quote record.';
  end if;

  select * into v_existing from public.service_order_items where id = p_id;
  if found then
    if v_existing.service_order_id <> p_service_order_id
      or v_existing.catalog_item_id <> p_catalog_item_id then
      raise exception 'The item request ID has already been used.';
    end if;
    return p_id;
  end if;

  if not public.has_permission('catalog.view') then
    raise exception using errcode = '42501', message = 'Permission denied: catalog.view';
  end if;
  select * into v_catalog_item
  from public.catalog_items
  where id = p_catalog_item_id
    and company = v_order.company
    and is_active;
  if not found then
    raise exception 'The selected active catalog item is not available for this company.';
  end if;

  insert into public.service_order_items (
    id, service_order_id, catalog_item_id, name, description, kind, unit,
    planned_quantity, status, notes
  ) values (
    p_id, p_service_order_id, v_catalog_item.id, v_catalog_item.name,
    v_catalog_item.description, v_catalog_item.kind, v_catalog_item.unit,
    p_planned_quantity, 'pending', coalesce(p_notes, '')
  );
  insert into public.service_order_item_financials (
    service_order_item_id, cost_unit_price, sale_unit_price
  ) values (p_id, v_catalog_item.cost_price, v_catalog_item.price);

  return p_id;
end;
$$;

create or replace function public.update_service_order_item(
  p_id text,
  p_executed_quantity numeric,
  p_status text,
  p_notes text
)
returns void
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_order public.service_orders%rowtype;
  v_item public.service_order_items%rowtype;
begin
  if auth.uid() is null
    or not public.has_permission('orders.view')
    or not public.has_permission('orders.edit') then
    raise exception using errcode = '42501', message = 'Permission denied: orders.edit';
  end if;
  if p_executed_quantity is null or p_executed_quantity < 0
    or p_executed_quantity > 999999999.999 or p_executed_quantity <> round(p_executed_quantity, 3)
    or p_status is null or p_status not in ('pending', 'in_progress', 'completed', 'not_executed')
    or length(coalesce(p_notes, '')) > 1000 then
    raise exception 'Invalid service order item progress.';
  end if;
  if p_status = 'completed' and p_executed_quantity <= 0 then
    raise exception 'A completed item must have a positive executed quantity.';
  end if;
  if p_status in ('pending', 'not_executed') and p_executed_quantity <> 0 then
    raise exception 'Pending or unexecuted items must have zero executed quantity.';
  end if;

  select * into v_item from public.service_order_items where id = p_id for update;
  if not found then
    raise exception 'Service order item was not found.';
  end if;
  select * into v_order from public.service_orders where id = v_item.service_order_id;
  if not found or not public.has_company_access(v_order.company) then
    raise exception using errcode = '42501', message = 'Service order is not available.';
  end if;
  if v_order.status = 'concluida' then
    raise exception 'Items cannot be changed after the service order is completed.';
  end if;

  update public.service_order_items
  set executed_quantity = p_executed_quantity,
      status = p_status,
      notes = coalesce(p_notes, '')
  where id = p_id;
end;
$$;

create or replace function public.restore_service_order_item_snapshot(
  p_id text,
  p_service_order_id text,
  p_catalog_item_id text,
  p_source_quote_line_id text,
  p_name text,
  p_description text,
  p_kind text,
  p_unit text,
  p_planned_quantity numeric,
  p_executed_quantity numeric,
  p_status text,
  p_notes text,
  p_cost_unit_price numeric,
  p_sale_unit_price numeric
)
returns void
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_order public.service_orders%rowtype;
  v_catalog_item public.catalog_items%rowtype;
  v_existing public.service_order_items%rowtype;
  v_inserted_id text;
begin
  if auth.uid() is null
    or not public.has_permission('orders.view')
    or not public.has_permission('orders.edit') then
    raise exception using errcode = '42501', message = 'Permission denied: orders.edit';
  end if;
  if p_id is null or length(btrim(p_id)) = 0
    or p_name is null or length(btrim(p_name)) = 0
    or p_kind is null or p_kind not in ('servico', 'produto', 'material')
    or p_unit is null or length(btrim(p_unit)) not between 1 and 30
    or p_planned_quantity is null or p_planned_quantity <= 0
    or p_planned_quantity > 999999999.999 or p_planned_quantity <> round(p_planned_quantity, 3)
    or p_executed_quantity is null or p_executed_quantity < 0
    or p_executed_quantity > 999999999.999 or p_executed_quantity <> round(p_executed_quantity, 3)
    or p_status is null or p_status not in ('pending', 'in_progress', 'completed', 'not_executed')
    or length(coalesce(p_notes, '')) > 1000
    or p_sale_unit_price is null or p_sale_unit_price < 0
    or p_sale_unit_price > 9999999999.99 or p_sale_unit_price <> round(p_sale_unit_price, 2)
    or (p_cost_unit_price is not null and (
      p_cost_unit_price < 0 or p_cost_unit_price > 9999999999.99
      or p_cost_unit_price <> round(p_cost_unit_price, 2)
    ))
    or (p_status = 'completed' and p_executed_quantity <= 0)
    or (p_status in ('pending', 'not_executed') and p_executed_quantity <> 0) then
    raise exception 'Invalid service order item snapshot.';
  end if;

  select * into v_order from public.service_orders
  where id = p_service_order_id;
  if not found or not public.has_company_access(v_order.company) then
    raise exception using errcode = '42501', message = 'Service order is not available.';
  end if;
  if v_order.source_quote_id is null and jsonb_array_length(v_order.quote_items) > 0 then
    raise exception 'Items cannot be restored to a quote record.';
  end if;

  select * into v_existing from public.service_order_items where id = p_id;
  if found then
    if v_existing.service_order_id <> p_service_order_id then
      raise exception 'The item snapshot ID already belongs to another order.';
    end if;
    return;
  end if;
  if p_source_quote_line_id is not null and exists (
    select 1 from public.service_order_items
    where service_order_id = p_service_order_id
      and source_quote_line_id = p_source_quote_line_id
  ) then
    return;
  end if;

  if p_catalog_item_id is not null then
    select * into v_catalog_item from public.catalog_items
    where id = p_catalog_item_id and company = v_order.company;
    if not found then
      p_catalog_item_id := null;
    end if;
  end if;

  insert into public.service_order_items (
    id, service_order_id, catalog_item_id, source_quote_line_id,
    name, description, kind, unit, planned_quantity, executed_quantity, status, notes
  ) values (
    p_id, p_service_order_id, p_catalog_item_id, p_source_quote_line_id,
    p_name, coalesce(p_description, ''), p_kind, p_unit,
    p_planned_quantity, p_executed_quantity, p_status, coalesce(p_notes, '')
  )
  on conflict do nothing
  returning id into v_inserted_id;

  if v_inserted_id is not null then
    insert into public.service_order_item_financials (
      service_order_item_id, cost_unit_price, sale_unit_price
    ) values (
      v_inserted_id,
      case when public.has_permission('finance.view') then p_cost_unit_price else null end,
      p_sale_unit_price
    );
  end if;
end;
$$;

create or replace function public.materialize_service_order_quote_items()
returns trigger
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_quote public.service_orders%rowtype;
  v_line jsonb;
  v_index bigint;
  v_item_id text;
  v_catalog_id text;
  v_kind text;
  v_unit text;
  v_catalog_item public.catalog_items%rowtype;
  v_cost numeric(12, 2);
  v_sale numeric(12, 2);
  v_quantity numeric(12, 3);
begin
  if new.source_quote_id is null then
    return new;
  end if;

  select * into v_quote from public.service_orders where id = new.source_quote_id;
  if not found then
    raise exception 'The source quote was not found while creating service order items.';
  end if;

  for v_line, v_index in
    select value, ordinality
    from jsonb_array_elements(v_quote.quote_items) with ordinality
  loop
    v_item_id := 'QUOTE-' || v_quote.id || '-' || v_index::text;
    v_catalog_id := nullif(v_line ->> 'catalogItemId', '');
    v_kind := case when v_line ->> 'kind' in ('servico', 'produto', 'material') then v_line ->> 'kind' else 'servico' end;
    v_unit := case when length(btrim(coalesce(v_line ->> 'unit', ''))) between 1 and 30 then v_line ->> 'unit' else 'un' end;
    v_cost := 0;
    v_sale := 0;
    v_quantity := 1;
    if coalesce(v_line ->> 'unitPrice', '') ~ '^[0-9]+([.][0-9]+)?$'
      and (v_line ->> 'unitPrice')::numeric <= 9999999999.99 then
      v_sale := (v_line ->> 'unitPrice')::numeric;
    end if;
    if coalesce(v_line ->> 'quantity', '') ~ '^[0-9]+([.][0-9]+)?$'
      and (v_line ->> 'quantity')::numeric between 0.001 and 999999999.999 then
      v_quantity := (v_line ->> 'quantity')::numeric;
    end if;

    if v_catalog_id is not null then
      select * into v_catalog_item from public.catalog_items
      where id = v_catalog_id and company = new.company;
      if not found then
        v_catalog_id := null;
      else
        if coalesce(v_line ->> 'kind', '') not in ('servico', 'produto', 'material') then v_kind := v_catalog_item.kind; end if;
        if length(btrim(coalesce(v_line ->> 'unit', ''))) not between 1 and 30 then v_unit := v_catalog_item.unit; end if;
      end if;
    end if;

    insert into public.service_order_items (
      id, service_order_id, catalog_item_id, source_quote_line_id, name,
      description, kind, unit, planned_quantity, executed_quantity, status
    ) values (
      v_item_id, new.id, v_catalog_id,
      coalesce(nullif(v_line ->> 'id', ''), v_quote.id || ':' || v_index::text),
      coalesce(nullif(v_line ->> 'description', ''), 'Item do orçamento'),
      coalesce(v_line ->> 'catalogDescription', ''),
      v_kind, v_unit,
      v_quantity,
      0, 'pending'
    )
    on conflict (service_order_id, source_quote_line_id) where source_quote_line_id is not null
      do nothing;

    if found then
      insert into public.service_order_item_financials (
        service_order_item_id, cost_unit_price, sale_unit_price
      ) values (v_item_id, v_cost, v_sale)
      on conflict (service_order_item_id) do nothing;
    end if;
  end loop;

  return new;
end;
$$;

drop trigger if exists service_orders_materialize_quote_items on public.service_orders;
create trigger service_orders_materialize_quote_items
after insert on public.service_orders
for each row execute function public.materialize_service_order_quote_items();

do $$
declare
  v_order record;
  v_line jsonb;
  v_index bigint;
  v_item_id text;
  v_catalog_id text;
  v_kind text;
  v_unit text;
  v_catalog_item public.catalog_items%rowtype;
  v_cost numeric(12, 2);
  v_sale numeric(12, 2);
  v_quantity numeric(12, 3);
begin
  for v_order in
    select converted.id, converted.company, quote.id as quote_id, quote.quote_items
    from public.service_orders converted
    join public.service_orders quote on quote.id = converted.source_quote_id
    where converted.source_quote_id is not null
  loop
    for v_line, v_index in
      select value, ordinality
      from jsonb_array_elements(v_order.quote_items) with ordinality
    loop
      v_item_id := 'QUOTE-' || v_order.quote_id || '-' || v_index::text;
      v_catalog_id := nullif(v_line ->> 'catalogItemId', '');
      v_kind := case when v_line ->> 'kind' in ('servico', 'produto', 'material') then v_line ->> 'kind' else 'servico' end;
      v_unit := case when length(btrim(coalesce(v_line ->> 'unit', ''))) between 1 and 30 then v_line ->> 'unit' else 'un' end;
      v_cost := null;
      v_sale := 0;
      v_quantity := 1;
      if coalesce(v_line ->> 'unitPrice', '') ~ '^[0-9]+([.][0-9]+)?$'
        and (v_line ->> 'unitPrice')::numeric <= 9999999999.99 then
        v_sale := (v_line ->> 'unitPrice')::numeric;
      end if;
      if coalesce(v_line ->> 'quantity', '') ~ '^[0-9]+([.][0-9]+)?$'
        and (v_line ->> 'quantity')::numeric between 0.001 and 999999999.999 then
        v_quantity := (v_line ->> 'quantity')::numeric;
      end if;

      if v_catalog_id is not null then
        select * into v_catalog_item from public.catalog_items
        where id = v_catalog_id and company = v_order.company;
        if not found then
          v_catalog_id := null;
        else
          if coalesce(v_line ->> 'kind', '') not in ('servico', 'produto', 'material') then v_kind := v_catalog_item.kind; end if;
          if length(btrim(coalesce(v_line ->> 'unit', ''))) not between 1 and 30 then v_unit := v_catalog_item.unit; end if;
        end if;
      end if;

      insert into public.service_order_items (
        id, service_order_id, catalog_item_id, source_quote_line_id, name,
        description, kind, unit, planned_quantity, executed_quantity, status
      ) values (
        v_item_id, v_order.id, v_catalog_id,
        coalesce(nullif(v_line ->> 'id', ''), v_order.quote_id || ':' || v_index::text),
        coalesce(nullif(v_line ->> 'description', ''), 'Item do orçamento'),
        coalesce(v_line ->> 'catalogDescription', ''),
        v_kind, v_unit,
        v_quantity,
        0, 'pending'
      )
      on conflict (service_order_id, source_quote_line_id) where source_quote_line_id is not null
        do nothing;

      if found then
        insert into public.service_order_item_financials (
          service_order_item_id, cost_unit_price, sale_unit_price
        ) values (v_item_id, v_cost, v_sale)
        on conflict (service_order_item_id) do nothing;
      end if;
    end loop;
  end loop;
end;
$$;

revoke all on function public.set_service_order_item_updated_at() from public, anon, authenticated;
revoke all on function public.list_catalog_items() from public, anon;
revoke all on function public.list_service_order_items() from public, anon;
revoke all on function public.add_service_order_item(text, text, text, numeric, text) from public, anon;
revoke all on function public.update_service_order_item(text, numeric, text, text) from public, anon;
revoke all on function public.restore_service_order_item_snapshot(text, text, text, text, text, text, text, text, numeric, numeric, text, text, numeric, numeric) from public, anon;
revoke all on function public.materialize_service_order_quote_items() from public, anon, authenticated;
grant execute on function public.list_catalog_items() to authenticated;
grant execute on function public.list_service_order_items() to authenticated;
grant execute on function public.add_service_order_item(text, text, text, numeric, text) to authenticated;
grant execute on function public.update_service_order_item(text, numeric, text, text) to authenticated;
grant execute on function public.restore_service_order_item_snapshot(text, text, text, text, text, text, text, text, numeric, numeric, text, text, numeric, numeric) to authenticated;

commit;
