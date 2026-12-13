begin;

alter table public.catalog_items add column if not exists deleted_at timestamptz;

create or replace function public.guard_catalog_item_archival()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.deleted_at is not null then
    if new.deleted_at is distinct from old.deleted_at or new.is_active then
      raise exception 'Um item excluído não pode ser reativado ou alterado.';
    end if;
    return new;
  end if;
  if new.deleted_at is null then
    return new;
  end if;
  if not public.is_developer() or not public.has_company_access(old.company) then
    raise exception using errcode = '42501', message = 'Somente Developer pode excluir itens do catálogo.';
  end if;
  if new.is_active then raise exception 'Um item excluído deve estar inativo.'; end if;
  if exists (select 1 from public.stock_balances where catalog_item_id = old.id and quantity <> 0) then
    raise exception 'O saldo de estoque deve ser zero antes de excluir o item.';
  end if;
  if exists (select 1 from public.service_order_items where catalog_item_id = old.id and stock_accounted_quantity > 0) then
    raise exception 'O item possui material baixado em ordens de serviço; uma devolução poderia gerar saldo.';
  end if;
  if exists (select 1 from public.purchase_list_items where catalog_item_id = old.id
    and removed_at is null and status = 'pending') then
    raise exception 'Conclua ou exclua a compra pendente vinculada antes de excluir o item.';
  end if;
  return new;
end;
$$;

drop trigger if exists catalog_items_guard_archival on public.catalog_items;
create trigger catalog_items_guard_archival
before update of deleted_at, is_active on public.catalog_items
for each row execute function public.guard_catalog_item_archival();
revoke all on function public.guard_catalog_item_archival() from public, anon, authenticated;

create or replace function public.archive_catalog_item(p_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.is_developer() then
    raise exception using errcode = '42501', message = 'Somente Developer pode excluir itens do catálogo.';
  end if;
  update public.catalog_items set is_active = false, deleted_at = now()
  where id = p_id and deleted_at is null and public.has_company_access(company);
  if not found then raise exception 'Item de catálogo indisponível.'; end if;
end;
$$;
revoke all on function public.archive_catalog_item(text) from public, anon;
grant execute on function public.archive_catalog_item(text) to authenticated;

do $migration$
begin
if not exists (
  select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'list_catalog_items'
    and p.pronargs = 0 and 'minimum_stock' = any(p.proargnames)
) then
execute $definition$
create or replace function public.list_catalog_items()
returns table (
  id text, name text, kind text, category text, price numeric, company text,
  unit text, cost_price numeric, reference text, is_active boolean,
  tracks_stock boolean, description text, image text,
  created_at timestamptz, updated_at timestamptz
)
language plpgsql stable security definer set search_path = public, auth, pg_temp
as $$
begin
  if auth.uid() is null or not public.has_permission('catalog.view') then
    raise exception using errcode = '42501', message = 'Permission denied: catalog.view';
  end if;
  return query
  select item.id, item.name, item.kind, item.category, item.price, item.company,
         item.unit, case when public.has_permission('finance.view') then item.cost_price else null end,
         item.reference, item.is_active, item.tracks_stock, item.description,
         item.image, item.created_at, item.updated_at
  from public.catalog_items item
  where item.deleted_at is null and public.has_company_access(item.company)
  order by item.name;
end;
$$
$definition$;
end if;
end;
$migration$;

do $migration$
begin
if not exists (
  select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'list_stock_balances'
    and p.pronargs = 0 and 'minimum_stock' = any(p.proargnames)
) then
drop function if exists public.list_stock_balances();
execute $definition$
create function public.list_stock_balances()
returns table (catalog_item_id text, company text, name text, unit text, is_active boolean,
  quantity numeric, item_kind text, is_deleted boolean)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not public.has_permission('stock.view') then
    raise exception using errcode = '42501', message = 'Permission denied: stock.view';
  end if;
  return query
    select c.id, c.company, c.name, c.unit, c.is_active, coalesce(b.quantity, 0), c.kind, c.deleted_at is not null
    from public.catalog_items c
    left join public.stock_balances b on b.catalog_item_id = c.id and b.company = c.company
    where c.tracks_stock and public.has_company_access(c.company)
    order by c.company, c.name, c.id;
end;
$$
$definition$;
end if;
end;
$migration$;
revoke all on function public.list_stock_balances() from public, anon;
grant execute on function public.list_stock_balances() to authenticated;

commit;
