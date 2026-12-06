begin;

create or replace function public.role_permissions_valid(candidate jsonb)
returns boolean language sql immutable set search_path = public
as $$
  select case when jsonb_typeof(candidate) <> 'object' then false else
    candidate - array[
      'dashboard.view',
      'orders.view', 'orders.create', 'orders.edit', 'orders.complete', 'orders.complete_with_exception', 'orders.delete',
      'clients.view', 'clients.create', 'clients.edit', 'clients.delete',
      'catalog.view', 'catalog.create', 'catalog.edit', 'catalog.delete',
      'stock.view', 'stock.move',
      'finance.view', 'finance.create', 'finance.edit', 'finance.delete',
      'team.view', 'users.manage', 'users.delete', 'roles.manage', 'roles.delete'
    ] = '{}'::jsonb
    and exists (select 1 from jsonb_each(candidate) p where p.value = 'true'::jsonb)
    and (candidate -> 'orders.view' = 'true'::jsonb or not exists (
      select 1 from jsonb_each(candidate) p
      where p.key = any (array['orders.create', 'orders.edit', 'orders.complete', 'orders.complete_with_exception', 'orders.delete'])
        and p.value = 'true'::jsonb))
    and (candidate -> 'orders.complete' = 'true'::jsonb or candidate -> 'orders.complete_with_exception' is distinct from 'true'::jsonb)
    and (candidate -> 'clients.view' = 'true'::jsonb or not exists (
      select 1 from jsonb_each(candidate) p
      where p.key = any (array['clients.create', 'clients.edit', 'clients.delete']) and p.value = 'true'::jsonb))
    and (candidate -> 'catalog.view' = 'true'::jsonb or not exists (
      select 1 from jsonb_each(candidate) p
      where p.key = any (array['catalog.create', 'catalog.edit', 'catalog.delete']) and p.value = 'true'::jsonb))
    and (candidate -> 'stock.view' is not distinct from 'true'::jsonb or candidate -> 'stock.move' is distinct from 'true'::jsonb)
    and (candidate -> 'finance.view' = 'true'::jsonb or not exists (
      select 1 from jsonb_each(candidate) p
      where p.key = any (array['finance.create', 'finance.edit', 'finance.delete']) and p.value = 'true'::jsonb))
  end
$$;

create unique index if not exists catalog_items_id_company_stock_uidx on public.catalog_items (id, company);

create table if not exists public.stock_balances (
  catalog_item_id text primary key,
  company text not null,
  quantity numeric(12,3) not null default 0 check (quantity >= 0),
  updated_at timestamptz not null default now(),
  foreign key (catalog_item_id, company) references public.catalog_items (id, company) on delete restrict
);

create table if not exists public.stock_movements (
  id uuid primary key,
  catalog_item_id text not null,
  company text not null,
  kind text not null check (kind in ('entrada', 'saida')),
  quantity numeric(12,3) not null check (quantity > 0),
  balance_after numeric(12,3) not null check (balance_after >= 0),
  reason text not null check (length(btrim(reason)) between 1 and 500),
  actor_id uuid not null,
  actor_name text not null,
  created_at timestamptz not null default now(),
  foreign key (catalog_item_id, company) references public.catalog_items (id, company) on delete restrict
);
create index if not exists stock_movements_company_item_date_idx
  on public.stock_movements (company, catalog_item_id, created_at desc, id);

create or replace function public.prevent_stock_tracking_removal()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if (old.tracks_stock and not new.tracks_stock or old.unit is distinct from new.unit or old.kind is distinct from new.kind) and exists (
    select 1 from public.stock_movements where catalog_item_id = old.id
  ) then
    raise exception 'Não é possível alterar unidade, tipo ou desativar o controle de um item com movimentações.';
  end if;
  return new;
end;
$$;
drop trigger if exists catalog_items_prevent_stock_tracking_removal on public.catalog_items;
create trigger catalog_items_prevent_stock_tracking_removal before update of tracks_stock, unit, kind on public.catalog_items
for each row execute function public.prevent_stock_tracking_removal();
revoke all on function public.prevent_stock_tracking_removal() from public, anon, authenticated;

alter table public.stock_balances enable row level security;
alter table public.stock_movements enable row level security;
drop policy if exists "Stock balances visible to permitted users" on public.stock_balances;
create policy "Stock balances visible to permitted users" on public.stock_balances
  for select to authenticated using (public.has_permission('stock.view') and public.has_company_access(company));
drop policy if exists "Stock movements visible to permitted users" on public.stock_movements;
create policy "Stock movements visible to permitted users" on public.stock_movements
  for select to authenticated using (public.has_permission('stock.view') and public.has_company_access(company));
revoke all on public.stock_balances, public.stock_movements from public, anon, authenticated;
grant select on public.stock_balances, public.stock_movements to authenticated;

create or replace function public.list_stock_balances()
returns table (catalog_item_id text, company text, name text, unit text, is_active boolean, quantity numeric)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not public.has_permission('stock.view') then
    raise exception using errcode = '42501', message = 'Permission denied: stock.view';
  end if;
  return query
    select c.id, c.company, c.name, c.unit, c.is_active, coalesce(b.quantity, 0)
    from public.catalog_items c
    left join public.stock_balances b on b.catalog_item_id = c.id and b.company = c.company
    where c.tracks_stock and public.has_company_access(c.company)
    order by c.company, c.name, c.id;
end;
$$;

create or replace function public.record_stock_movement(
  p_request_id uuid, p_catalog_item_id text, p_company text,
  p_kind text, p_quantity numeric, p_reason text
)
returns public.stock_movements
language plpgsql security definer set search_path = ''
as $$
declare
  v_item public.catalog_items%rowtype;
  v_existing public.stock_movements%rowtype;
  v_balance numeric(12,3);
  v_after numeric;
  v_actor text;
  v_result public.stock_movements%rowtype;
begin
  if auth.uid() is null or not public.has_permission('stock.view') or not public.has_permission('stock.move')
    or not public.has_company_access(p_company) then
    raise exception using errcode = '42501', message = 'Permission denied: stock.move';
  end if;
  if p_request_id is null or p_catalog_item_id is null or length(btrim(p_catalog_item_id)) = 0
    or p_kind is null or p_kind not in ('entrada', 'saida')
    or p_quantity is null or p_quantity <= 0 or p_quantity > 999999999.999
    or p_quantity <> round(p_quantity, 3) or p_reason is null
    or length(btrim(p_reason)) not between 1 and 500 then
    raise exception 'Movimentação de estoque inválida.';
  end if;

  select * into v_item from public.catalog_items
    where id = p_catalog_item_id and company = p_company for update;
  if not found then raise exception 'Item de catálogo não encontrado nesta empresa.'; end if;
  select * into v_existing from public.stock_movements where id = p_request_id;
  if found then
    if v_existing.catalog_item_id <> p_catalog_item_id or v_existing.company <> p_company
      or v_existing.kind <> p_kind or v_existing.quantity <> p_quantity
      or v_existing.reason <> btrim(p_reason) or v_existing.actor_id <> auth.uid() then
      raise exception 'Identificador de movimentação já utilizado.';
    end if;
    return v_existing;
  end if;
  if not v_item.tracks_stock or not v_item.is_active or v_item.kind = 'servico' then
    raise exception 'O item deve estar ativo e controlar estoque.';
  end if;

  insert into public.stock_balances(catalog_item_id, company) values (v_item.id, v_item.company)
    on conflict (catalog_item_id) do nothing;
  select quantity into v_balance from public.stock_balances
    where catalog_item_id = v_item.id and company = v_item.company for update;
  if not found then raise exception 'Saldo não pertence à empresa do item.'; end if;
  v_after := v_balance + case when p_kind = 'entrada' then p_quantity else -p_quantity end;
  if v_after < 0 then raise exception 'Saldo de estoque insuficiente.'; end if;
  if v_after > 999999999.999 then raise exception 'Saldo de estoque excede o limite.'; end if;
  select coalesce(nullif(btrim(full_name), ''), nullif(btrim(email), ''), auth.uid()::text)
    into v_actor from public.user_profiles where user_id = auth.uid();
  if v_actor is null then raise exception 'Perfil do responsável não encontrado.'; end if;
  update public.stock_balances set quantity = v_after, updated_at = now()
    where catalog_item_id = v_item.id and company = v_item.company;
  insert into public.stock_movements
    (id, catalog_item_id, company, kind, quantity, balance_after, reason, actor_id, actor_name)
    values (p_request_id, v_item.id, v_item.company, p_kind, p_quantity, v_after, btrim(p_reason), auth.uid(), v_actor)
    returning * into v_result;
  return v_result;
end;
$$;
revoke all on function public.list_stock_balances() from public, anon;
revoke all on function public.record_stock_movement(uuid, text, text, text, numeric, text) from public, anon;
grant execute on function public.list_stock_balances() to authenticated;
grant execute on function public.record_stock_movement(uuid, text, text, text, numeric, text) to authenticated;

commit;
