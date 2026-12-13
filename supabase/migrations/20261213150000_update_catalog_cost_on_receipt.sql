begin;

create or replace function public.guard_catalog_item_update()
returns trigger language plpgsql security invoker set search_path = public, auth as $$
begin
  -- Apenas uma operação privilegiada de estoque pode alterar exclusivamente o custo.
  if tg_op = 'UPDATE' and auth.uid() is not null
    and current_user = pg_get_userbyid((select c.relowner from pg_catalog.pg_class c where c.oid = 'public.catalog_items'::regclass))
    and public.has_permission('stock.view') and public.has_permission('stock.move')
    and public.has_company_access(old.company)
    and new.cost_price is distinct from old.cost_price
    and (to_jsonb(new) - 'cost_price' - 'updated_at') is not distinct from
        (to_jsonb(old) - 'cost_price' - 'updated_at') then
    return new;
  end if;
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
  update public.catalog_items set cost_price = p_unit_cost
    where id = v_catalog.id and cost_price is distinct from p_unit_cost;
  update public.purchase_list_items
    set received_quantity = received_quantity + p_quantity,
        status = case when received_quantity + p_quantity = quantity then 'purchased' else 'pending' end,
        item_kind = v_catalog.kind, catalog_item_id = v_catalog.id
    where id = p_purchase_id returning * into v_purchase;
  return v_purchase;
end;
$$;

do $$
begin
  execute format('alter function public.receive_purchase_item(uuid, uuid, text, numeric, numeric) owner to %I',
    (select pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid = 'public.catalog_items'::regclass));
end;
$$;
revoke all on function public.receive_purchase_item(uuid, uuid, text, numeric, numeric) from public, anon;
grant execute on function public.receive_purchase_item(uuid, uuid, text, numeric, numeric) to authenticated;

commit;
