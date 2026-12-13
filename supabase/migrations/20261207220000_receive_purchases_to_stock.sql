begin;

alter table public.catalog_items drop constraint if exists catalog_items_kind_check;
alter table public.catalog_items add constraint catalog_items_kind_check
  check (kind in ('servico', 'produto', 'material', 'ferramenta'));

alter table public.purchase_list_items
  add column if not exists item_kind text check (item_kind in ('produto', 'material', 'ferramenta')),
  add column if not exists received_quantity numeric(12,3) not null default 0
    check (received_quantity >= 0 and received_quantity <> 'NaN'::numeric and received_quantity <= quantity),
  add column if not exists catalog_item_id text;
alter table public.stock_movements add column if not exists purchase_item_id uuid
  references public.purchase_list_items(id) on delete restrict;

revoke update on public.purchase_list_items from authenticated;
revoke update (status) on public.purchase_list_items from authenticated;
grant insert (item_kind) on public.purchase_list_items to authenticated;

drop function if exists public.list_stock_balances();
create function public.list_stock_balances()
returns table (catalog_item_id text, company text, name text, unit text, is_active boolean, quantity numeric, item_kind text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not public.has_permission('stock.view') then
    raise exception using errcode = '42501', message = 'Permission denied: stock.view';
  end if;
  return query
    select c.id, c.company, c.name, c.unit, c.is_active, coalesce(b.quantity, 0), c.kind
    from public.catalog_items c
    left join public.stock_balances b on b.catalog_item_id = c.id and b.company = c.company
    where c.tracks_stock and public.has_company_access(c.company)
    order by c.company, c.name, c.id;
end;
$$;
revoke all on function public.list_stock_balances() from public, anon;
grant execute on function public.list_stock_balances() to authenticated;

create or replace function public.receive_purchase_item(
  p_request_id uuid, p_purchase_id uuid, p_catalog_item_id text, p_quantity numeric
)
returns public.purchase_list_items
language plpgsql security definer set search_path = ''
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
    or p_quantity > 999999999.999 or p_quantity <> round(p_quantity, 3) then
    raise exception 'Recebimento inválido.';
  end if;
  select * into v_purchase from public.purchase_list_items where id = p_purchase_id for update;
  if not found or not public.has_company_access(v_purchase.company) then
    raise exception using errcode = '42501', message = 'Compra indisponível nesta empresa.';
  end if;
  select * into v_existing from public.stock_movements where id = p_request_id;
  if found then
    if v_existing.purchase_item_id is distinct from p_purchase_id
      or v_existing.catalog_item_id <> p_catalog_item_id or v_existing.quantity <> p_quantity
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
  update public.stock_movements set purchase_item_id = p_purchase_id where id = p_request_id;
  update public.purchase_list_items
    set received_quantity = received_quantity + p_quantity,
        status = case when received_quantity + p_quantity = quantity then 'purchased' else 'pending' end,
        item_kind = v_catalog.kind, catalog_item_id = v_catalog.id
    where id = p_purchase_id returning * into v_purchase;
  return v_purchase;
end;
$$;
revoke all on function public.receive_purchase_item(uuid, uuid, text, numeric) from public, anon;
grant execute on function public.receive_purchase_item(uuid, uuid, text, numeric) to authenticated;

create or replace function public.reopen_legacy_purchase_item(p_purchase_id uuid)
returns public.purchase_list_items
language plpgsql security definer set search_path = ''
as $$
declare
  v_purchase public.purchase_list_items%rowtype;
begin
  if auth.uid() is null or not public.has_permission('stock.view') or not public.has_permission('stock.move') then
    raise exception using errcode = '42501', message = 'Permission denied: stock.move';
  end if;
  select * into v_purchase from public.purchase_list_items where id = p_purchase_id for update;
  if not found or not public.has_company_access(v_purchase.company) then
    raise exception using errcode = '42501', message = 'Compra indisponível nesta empresa.';
  end if;
  if v_purchase.status <> 'purchased' or v_purchase.received_quantity <> 0 then
    raise exception 'Somente compras anteriores sem recebimento podem ser reabertas.';
  end if;
  update public.purchase_list_items set status = 'pending'
    where id = p_purchase_id returning * into v_purchase;
  return v_purchase;
end;
$$;
revoke all on function public.reopen_legacy_purchase_item(uuid) from public, anon;
grant execute on function public.reopen_legacy_purchase_item(uuid) to authenticated;

commit;
