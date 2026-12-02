begin;

alter table public.catalog_items
  add column if not exists company text not null default 'acegua_security',
  add column if not exists unit text not null default 'un',
  add column if not exists cost_price numeric(12, 2) not null default 0,
  add column if not exists reference text not null default '',
  add column if not exists is_active boolean not null default true,
  add column if not exists tracks_stock boolean not null default false;

alter table public.catalog_items
  drop constraint if exists catalog_items_kind_check,
  drop constraint if exists catalog_items_company_check,
  drop constraint if exists catalog_items_unit_check,
  drop constraint if exists catalog_items_cost_price_check,
  drop constraint if exists catalog_items_reference_check,
  drop constraint if exists catalog_items_stock_type_check;

alter table public.catalog_items
  add constraint catalog_items_kind_check
    check (kind in ('servico', 'produto', 'material')),
  add constraint catalog_items_company_check
    check (company in ('cenoura_tech_solutions', 'acegua_security')),
  add constraint catalog_items_unit_check
    check (length(btrim(unit)) between 1 and 30),
  add constraint catalog_items_cost_price_check
    check (cost_price >= 0),
  add constraint catalog_items_reference_check
    check (length(reference) <= 80),
  add constraint catalog_items_stock_type_check
    check (kind <> 'servico' or not tracks_stock);

create index if not exists catalog_items_company_active_idx
  on public.catalog_items (company, is_active, kind);

create or replace function public.guard_catalog_item_update()
returns trigger
language plpgsql
security invoker
set search_path = public, auth
as $$
begin
  if not public.has_permission('finance.view') then
    if tg_op = 'INSERT' and new.cost_price <> 0 then
      raise exception using errcode = '42501', message = 'Permission denied: finance.view is required to set item cost.';
    elsif tg_op = 'UPDATE' and new.cost_price is distinct from old.cost_price then
      raise exception using errcode = '42501', message = 'Permission denied: finance.view is required to change item cost.';
    end if;
  end if;

  if tg_op = 'INSERT' then
    return new;
  end if;

  if public.has_permission('catalog.edit') then
    return new;
  end if;

  if public.has_permission('catalog.delete')
    and old.is_active
    and not new.is_active
    and (new.id, new.name, new.kind, new.category, new.price, new.description, new.image,
         new.company, new.unit, new.cost_price, new.reference, new.tracks_stock)
      is not distinct from
        (old.id, old.name, old.kind, old.category, old.price, old.description, old.image,
         old.company, old.unit, old.cost_price, old.reference, old.tracks_stock)
    and new.created_at is not distinct from old.created_at then
    return new;
  end if;

  raise exception using errcode = '42501', message = 'Permission denied: catalog edit';
end;
$$;

create or replace function public.prevent_catalog_item_delete()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  raise exception using errcode = '23514', message = 'Catalog items must be deactivated instead of deleted.';
end;
$$;

drop trigger if exists catalog_items_permission_guard on public.catalog_items;
create trigger catalog_items_permission_guard
before insert or update on public.catalog_items
for each row execute function public.guard_catalog_item_update();

drop trigger if exists catalog_items_prevent_delete on public.catalog_items;
create trigger catalog_items_prevent_delete
before delete on public.catalog_items
for each row execute function public.prevent_catalog_item_delete();

drop policy if exists "Team members can manage catalog" on public.catalog_items;
drop policy if exists "Catalog is viewable by permitted team members" on public.catalog_items;
create policy "Catalog is viewable by permitted team members" on public.catalog_items
for select to authenticated using (
  public.has_permission('catalog.view')
  and public.has_company_access(company)
);

drop policy if exists "Permitted team members can create catalog items" on public.catalog_items;
create policy "Permitted team members can create catalog items" on public.catalog_items
for insert to authenticated with check (
  public.has_permission('catalog.create')
  and public.has_company_access(company)
);

drop policy if exists "Permitted team members can edit catalog items" on public.catalog_items;
create policy "Permitted team members can edit catalog items" on public.catalog_items
for update to authenticated using (
  (public.has_permission('catalog.edit') or public.has_permission('catalog.delete'))
  and public.has_company_access(company)
)
with check (
  (public.has_permission('catalog.edit') or public.has_permission('catalog.delete'))
  and public.has_company_access(company)
);

drop policy if exists "Permitted team members can delete catalog items" on public.catalog_items;
create policy "Permitted team members can delete catalog items" on public.catalog_items
for delete to authenticated using (
  public.has_permission('catalog.delete')
  and public.has_company_access(company)
);

create or replace function public.list_catalog_items()
returns table (
  id text, name text, kind text, category text, price numeric, company text,
  unit text, cost_price numeric, reference text, is_active boolean,
  tracks_stock boolean, description text, image text,
  created_at timestamptz, updated_at timestamptz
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
  select item.id, item.name, item.kind, item.category, item.price, item.company,
         item.unit,
         case when public.has_permission('finance.view') then item.cost_price else null end,
         item.reference, item.is_active, item.tracks_stock, item.description,
         item.image, item.created_at, item.updated_at
  from public.catalog_items item
  where public.has_company_access(item.company)
  order by item.name;
end;
$$;

revoke select on public.catalog_items from public, anon, authenticated;
grant insert, update, delete on public.catalog_items to authenticated;
revoke all on function public.guard_catalog_item_update() from public, anon, authenticated;
revoke all on function public.prevent_catalog_item_delete() from public, anon, authenticated;
revoke all on function public.list_catalog_items() from public, anon;
grant execute on function public.list_catalog_items() to authenticated;

commit;
