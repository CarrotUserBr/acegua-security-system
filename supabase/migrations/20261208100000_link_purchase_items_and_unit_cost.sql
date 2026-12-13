begin;

alter table public.stock_movements
  add column if not exists unit_cost numeric(12,2);
alter table public.stock_movements
  drop constraint if exists stock_movements_unit_cost_check;
alter table public.stock_movements
  add constraint stock_movements_unit_cost_check
  check (unit_cost is null or (
    unit_cost >= 0 and unit_cost <> 'NaN'::numeric and unit_cost <= 9999999999.99
  ));

create or replace function public.add_purchase_list_item_from_catalog(
  p_id uuid, p_company text, p_catalog_item_id text, p_quantity numeric, p_notes text default ''
)
returns public.purchase_list_items
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_catalog public.catalog_items%rowtype;
  v_existing public.purchase_list_items%rowtype;
  v_purchase public.purchase_list_items%rowtype;
begin
  if auth.uid() is null or not public.has_permission('stock.view')
    or not public.has_permission('stock.move') or not public.has_permission('catalog.view')
    or not public.has_company_access(p_company) then
    raise exception using errcode = '42501', message = 'Permission denied: stock.move';
  end if;
  if p_id is null or p_company not in ('cenoura_tech_solutions', 'acegua_security')
    or p_catalog_item_id is null or p_quantity is null or p_quantity = 'NaN'::numeric
    or p_quantity <= 0 or p_quantity > 999999999.999 or p_quantity <> round(p_quantity, 3)
    or length(coalesce(p_notes, '')) > 500 then
    raise exception 'Item de compra inválido.';
  end if;

  select * into v_catalog from public.catalog_items
  where id = p_catalog_item_id and company = p_company and is_active and tracks_stock
    and kind in ('produto', 'material', 'ferramenta')
  for update;
  if not found then
    raise exception 'Selecione um item ativo de estoque desta empresa.';
  end if;

  select * into v_existing from public.purchase_list_items where id = p_id for update;
  if found then
    if v_existing.company <> p_company or v_existing.catalog_item_id is distinct from v_catalog.id
      or v_existing.quantity <> p_quantity or v_existing.notes <> coalesce(p_notes, '')
      or v_existing.created_by <> auth.uid() then
      raise exception 'Identificador de compra já utilizado.';
    end if;
    return v_existing;
  end if;

  insert into public.purchase_list_items (
    id, company, name, quantity, unit, notes, item_kind, catalog_item_id
  ) values (
    p_id, p_company, v_catalog.name, p_quantity, v_catalog.unit, coalesce(p_notes, ''),
    v_catalog.kind, v_catalog.id
  ) returning * into v_purchase;
  return v_purchase;
end;
$$;

create or replace function public.prevent_linked_purchase_item_detachment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.catalog_item_id is not null and (
    new.catalog_item_id is distinct from old.catalog_item_id
    or new.company is distinct from old.company
    or new.name is distinct from old.name
    or new.item_kind is distinct from old.item_kind
    or new.unit is distinct from old.unit
  ) then
    raise exception 'Os dados de um item vinculado ao catálogo não podem ser alterados.';
  end if;
  return new;
end;
$$;
drop trigger if exists purchase_list_items_prevent_linked_detachment on public.purchase_list_items;
create trigger purchase_list_items_prevent_linked_detachment
before update on public.purchase_list_items
for each row execute function public.prevent_linked_purchase_item_detachment();

drop function if exists public.receive_purchase_item(uuid, uuid, text, numeric);
create or replace function public.receive_purchase_item(
  p_request_id uuid, p_purchase_id uuid, p_catalog_item_id text,
  p_quantity numeric, p_unit_cost numeric
)
returns public.purchase_list_items
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_purchase public.purchase_list_items%rowtype;
  v_catalog public.catalog_items%rowtype;
  v_existing public.stock_movements%rowtype;
begin
  if auth.uid() is null or not public.has_permission('stock.view') or not public.has_permission('stock.move') then
    raise exception using errcode = '42501', message = 'Permission denied: stock.move';
  end if;
  if p_request_id is null or p_purchase_id is null or p_catalog_item_id is null
    or p_quantity is null or p_quantity = 'NaN'::numeric or p_quantity <= 0
    or p_quantity > 999999999.999 or p_quantity <> round(p_quantity, 3)
    or p_unit_cost is null or p_unit_cost = 'NaN'::numeric or p_unit_cost < 0
    or p_unit_cost > 9999999999.99 or p_unit_cost <> round(p_unit_cost, 2) then
    raise exception 'Recebimento ou valor unitário inválido.';
  end if;
  select * into v_purchase from public.purchase_list_items where id = p_purchase_id for update;
  if not found or not public.has_company_access(v_purchase.company) then
    raise exception using errcode = '42501', message = 'Compra indisponível nesta empresa.';
  end if;
  select * into v_existing from public.stock_movements where id = p_request_id;
  if found then
    if v_existing.purchase_item_id is distinct from p_purchase_id
      or v_existing.catalog_item_id <> p_catalog_item_id or v_existing.quantity <> p_quantity
      or v_existing.unit_cost is distinct from p_unit_cost
      or v_existing.actor_id <> auth.uid() then
      raise exception 'Identificador de recebimento já utilizado.';
    end if;
    return v_purchase;
  end if;
  if v_purchase.status <> 'pending' or p_quantity > v_purchase.quantity - v_purchase.received_quantity then
    raise exception 'Quantidade supera o saldo pendente ou a compra já foi concluída.';
  end if;
  select * into v_catalog from public.catalog_items
    where id = p_catalog_item_id and company = v_purchase.company for update;
  if not found or not v_catalog.is_active or not v_catalog.tracks_stock
    or v_catalog.kind not in ('produto', 'material', 'ferramenta')
    or v_catalog.unit <> v_purchase.unit
    or (v_purchase.item_kind is not null and v_catalog.kind <> v_purchase.item_kind)
    or (v_purchase.catalog_item_id is not null and v_catalog.id <> v_purchase.catalog_item_id) then
    raise exception 'Selecione um item ativo da mesma empresa, categoria e unidade.';
  end if;
  perform public.record_stock_movement(p_request_id, v_catalog.id, v_purchase.company,
    'entrada', p_quantity, 'Recebimento de compra ' || p_purchase_id::text);
  update public.stock_movements
    set purchase_item_id = p_purchase_id, unit_cost = p_unit_cost
    where id = p_request_id;
  update public.purchase_list_items
    set received_quantity = received_quantity + p_quantity,
        status = case when received_quantity + p_quantity = quantity then 'purchased' else 'pending' end,
        item_kind = v_catalog.kind, catalog_item_id = v_catalog.id
    where id = p_purchase_id returning * into v_purchase;
  return v_purchase;
end;
$$;

revoke all on function public.add_purchase_list_item_from_catalog(uuid, text, text, numeric, text) from public, anon;
revoke all on function public.prevent_linked_purchase_item_detachment() from public, anon, authenticated;
revoke all on function public.receive_purchase_item(uuid, uuid, text, numeric, numeric) from public, anon;
grant execute on function public.add_purchase_list_item_from_catalog(uuid, text, text, numeric, text) to authenticated;
grant execute on function public.receive_purchase_item(uuid, uuid, text, numeric, numeric) to authenticated;

commit;
