begin;

alter table public.catalog_items add column if not exists minimum_stock numeric;
alter table public.catalog_items drop constraint if exists catalog_items_minimum_stock_check;
alter table public.catalog_items add constraint catalog_items_minimum_stock_check
  check (minimum_stock is null or (minimum_stock >= 0 and minimum_stock <= 999999999.999
    and minimum_stock <> 'NaN'::numeric and minimum_stock = round(minimum_stock, 3)));

create or replace function public.guard_catalog_item_update()
returns trigger language plpgsql security invoker set search_path = public, auth as $$
begin
  if not public.has_permission('finance.view') then
    if tg_op = 'INSERT' and new.cost_price <> 0 then
      raise exception using errcode = '42501', message = 'Permission denied: finance.view is required to set item cost.';
    elsif tg_op = 'UPDATE' and new.cost_price is distinct from old.cost_price then
      raise exception using errcode = '42501', message = 'Permission denied: finance.view is required to change item cost.';
    end if;
  end if;
  if tg_op = 'INSERT' then return new; end if;
  if public.has_permission('catalog.edit') then return new; end if;
  if public.has_permission('catalog.delete')
    and old.is_active and not new.is_active
    and (new.id, new.name, new.kind, new.category, new.price, new.description, new.image,
         new.company, new.unit, new.cost_price, new.reference, new.tracks_stock, new.minimum_stock)
      is not distinct from
        (old.id, old.name, old.kind, old.category, old.price, old.description, old.image,
         old.company, old.unit, old.cost_price, old.reference, old.tracks_stock, old.minimum_stock)
    and new.created_at is not distinct from old.created_at then
    return new;
  end if;
  raise exception using errcode = '42501', message = 'Permission denied: catalog edit';
end;
$$;

drop function if exists public.list_catalog_items();
create function public.list_catalog_items()
returns table (
  id text, name text, kind text, category text, price numeric, company text,
  unit text, cost_price numeric, reference text, is_active boolean,
  tracks_stock boolean, description text, image text, minimum_stock numeric,
  created_at timestamptz, updated_at timestamptz
)
language plpgsql stable security definer set search_path = public, auth, pg_temp as $$
begin
  if auth.uid() is null or not public.has_permission('catalog.view') then
    raise exception using errcode = '42501', message = 'Permission denied: catalog.view';
  end if;
  return query
  select item.id, item.name, item.kind, item.category, item.price, item.company,
         item.unit, case when public.has_permission('finance.view') then item.cost_price else null end,
         item.reference, item.is_active, item.tracks_stock, item.description,
         item.image, item.minimum_stock, item.created_at, item.updated_at
  from public.catalog_items item
  where item.deleted_at is null and public.has_company_access(item.company)
  order by item.name;
end;
$$;
do $$
begin
  execute format('alter function public.list_catalog_items() owner to %I',
    (select pg_get_userbyid(c.relowner) from pg_class c where c.oid = 'public.catalog_items'::regclass));
end;
$$;
revoke all on function public.list_catalog_items() from public, anon;
grant execute on function public.list_catalog_items() to authenticated;

drop function if exists public.list_stock_balances();
create function public.list_stock_balances()
returns table (catalog_item_id text, company text, name text, unit text, is_active boolean,
  quantity numeric, item_kind text, is_deleted boolean, minimum_stock numeric)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.has_permission('stock.view') then
    raise exception using errcode = '42501', message = 'Permission denied: stock.view';
  end if;
  return query
    select c.id, c.company, c.name, c.unit, c.is_active, coalesce(b.quantity, 0), c.kind,
      c.deleted_at is not null, c.minimum_stock
    from public.catalog_items c
    left join public.stock_balances b on b.catalog_item_id = c.id and b.company = c.company
    where c.tracks_stock and public.has_company_access(c.company)
    order by c.company, c.name, c.id;
end;
$$;
revoke all on function public.list_stock_balances() from public, anon;
grant execute on function public.list_stock_balances() to authenticated;

commit;
