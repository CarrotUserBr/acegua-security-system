begin;

alter table public.service_order_items
  add column if not exists stock_accounted_quantity numeric(12,3) not null default 0
    check (stock_accounted_quantity >= 0 and stock_accounted_quantity <= executed_quantity);

alter table public.stock_movements
  add column if not exists service_order_id text,
  add column if not exists service_order_item_id text;

create or replace function public.apply_order_item_stock()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_order public.service_orders%rowtype;
  v_catalog public.catalog_items%rowtype;
  v_current numeric;
  v_accounted numeric;
  v_delta numeric;
  v_after numeric;
  v_actor text;
begin
  if tg_op = 'UPDATE' then
    if new.stock_accounted_quantity is distinct from old.stock_accounted_quantity then
      raise exception 'A quantidade baixada de estoque não pode ser alterada diretamente.';
    end if;
    if old.stock_accounted_quantity > 0 and
      (new.catalog_item_id, new.service_order_id, new.kind, new.unit)
        is distinct from (old.catalog_item_id, old.service_order_id, old.kind, old.unit) then
      raise exception 'Não é possível alterar o vínculo de um item com estoque baixado.';
    end if;
    if new.executed_quantity is not distinct from old.executed_quantity then return new; end if;
    v_current := new.executed_quantity;
  else
    v_current := 0;
  end if;
  v_accounted := old.stock_accounted_quantity;
  if old.catalog_item_id is null or old.kind = 'servico' then
    if v_accounted > 0 then raise exception 'Item com estoque baixado não possui vínculo válido.'; end if;
    if tg_op = 'UPDATE' then return new; end if;
    return old;
  end if;

  select * into v_order from public.service_orders where id = old.service_order_id for share;
  if not found or not public.has_company_access(v_order.company) then
    raise exception using errcode = '42501', message = 'Ordem de serviço indisponível nesta empresa.';
  end if;
  select * into v_catalog from public.catalog_items where id = old.catalog_item_id for update;
  if not found then raise exception 'O item vinculado não existe no catálogo.'; end if;
  if not v_catalog.tracks_stock then
    if v_accounted > 0 then raise exception 'O controle de estoque do item foi desativado indevidamente.'; end if;
    if tg_op = 'UPDATE' then return new; end if;
    return old;
  end if;
  if v_catalog.company <> v_order.company or v_catalog.kind <> old.kind or v_catalog.unit <> old.unit then
    raise exception 'O item da OS não corresponde ao catálogo desta empresa e unidade.';
  end if;

  v_delta := case when v_current > old.executed_quantity then -(v_current - old.executed_quantity)
    else least(old.executed_quantity - v_current, v_accounted) end;
  if v_delta = 0 then
    if tg_op = 'UPDATE' then return new; end if;
    return old;
  end if;
  if v_delta < 0 and not v_catalog.is_active then
    raise exception 'O item de estoque está inativo; não é possível registrar nova utilização.';
  end if;
  if auth.uid() is null or not public.has_permission('orders.view') or not public.has_permission('orders.edit') then
    raise exception using errcode = '42501', message = 'Permission denied: orders.edit';
  end if;
  insert into public.stock_balances(catalog_item_id, company) values (v_catalog.id, v_order.company)
    on conflict (catalog_item_id) do nothing;
  select quantity into v_after from public.stock_balances
    where catalog_item_id = v_catalog.id and company = v_order.company for update;
  if not found then raise exception 'Saldo não pertence à empresa do item.'; end if;
  v_after := v_after + v_delta;
  if v_after < 0 then raise exception 'Saldo de estoque insuficiente para esta OS.'; end if;
  if v_after > 999999999.999 then raise exception 'Saldo de estoque excede o limite.'; end if;
  select coalesce(nullif(btrim(full_name), ''), nullif(btrim(email), ''), auth.uid()::text)
    into v_actor from public.user_profiles where user_id = auth.uid();
  if v_actor is null then raise exception 'Perfil do responsável não encontrado.'; end if;
  update public.stock_balances set quantity = v_after, updated_at = now()
    where catalog_item_id = v_catalog.id and company = v_order.company;
  insert into public.stock_movements
    (id, catalog_item_id, company, kind, quantity, balance_after, reason, actor_id, actor_name, service_order_id, service_order_item_id)
    values (pg_catalog.gen_random_uuid(), v_catalog.id, v_order.company,
      case when v_delta < 0 then 'saida' else 'entrada' end, abs(v_delta), v_after,
      case when tg_op = 'DELETE' then 'Devolução por remoção de item da OS'
        when v_delta < 0 then 'Utilização em ordem de serviço' else 'Devolução por ajuste de ordem de serviço' end,
      auth.uid(), v_actor, v_order.id, old.id);
  if tg_op = 'UPDATE' then
    new.stock_accounted_quantity := v_accounted - v_delta;
    return new;
  end if;
  return old;
end;
$$;

drop trigger if exists service_order_item_apply_stock on public.service_order_items;
create trigger service_order_item_apply_stock before update or delete on public.service_order_items
for each row execute function public.apply_order_item_stock();
revoke all on function public.apply_order_item_stock() from public, anon, authenticated;

create or replace function public.prevent_order_stock_company_change()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if old.company is distinct from new.company and exists (
    select 1 from public.stock_movements where service_order_id = old.id
  ) then
    raise exception 'Não é possível mudar a empresa de uma OS com movimentações de estoque.';
  end if;
  return new;
end;
$$;
drop trigger if exists service_orders_prevent_stock_company_change on public.service_orders;
create trigger service_orders_prevent_stock_company_change before update of company on public.service_orders
for each row execute function public.prevent_order_stock_company_change();
revoke all on function public.prevent_order_stock_company_change() from public, anon, authenticated;

create or replace function public.change_order_item_with_stock(
  p_id text, p_expected_quantity numeric, p_expected_status text, p_expected_notes text,
  p_quantity numeric, p_status text, p_notes text, p_remove boolean default false
)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_item public.service_order_items%rowtype;
  v_order public.service_orders%rowtype;
begin
  if auth.uid() is null or not public.has_permission('orders.view') or not public.has_permission('orders.edit') then
    raise exception using errcode = '42501', message = 'Permission denied: orders.edit';
  end if;
  select * into v_item from public.service_order_items where id = p_id for update;
  if not found then raise exception 'Item da OS não encontrado.'; end if;
  select * into v_order from public.service_orders where id = v_item.service_order_id for update;
  if not found or not public.has_company_access(v_order.company) then
    raise exception using errcode = '42501', message = 'Ordem de serviço indisponível nesta empresa.';
  end if;
  if v_item.executed_quantity is distinct from p_expected_quantity
    or v_item.status is distinct from p_expected_status
    or v_item.notes is distinct from coalesce(p_expected_notes, '') then
    raise exception 'O item foi alterado em outra aba. Recarregue antes de salvar.';
  end if;
  if p_remove is null then raise exception 'Operação inválida.'; end if;
  if p_remove then
    perform public.delete_service_order_item(p_id);
  else
    perform public.update_service_order_item(p_id, p_quantity, p_status, p_notes);
  end if;
end;
$$;
revoke all on function public.change_order_item_with_stock(text, numeric, text, text, numeric, text, text, boolean) from public, anon;
grant execute on function public.change_order_item_with_stock(text, numeric, text, text, numeric, text, text, boolean) to authenticated;

commit;
