begin;

alter table public.purchase_list_items
  add column if not exists removed_at timestamptz,
  add column if not exists revision bigint not null default 0;

create or replace function public.guard_purchase_list_update()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if old.removed_at is not null then
    raise exception 'Item removido da lista de compras.';
  end if;
  new.revision := old.revision + 1;
  return new;
end;
$$;
drop trigger if exists guard_purchase_list_update on public.purchase_list_items;
create trigger guard_purchase_list_update before update on public.purchase_list_items
  for each row execute function public.guard_purchase_list_update();

create or replace function public.edit_purchase_list_item(
  p_id uuid, p_revision bigint, p_company text, p_name text, p_kind text,
  p_quantity numeric, p_unit text, p_notes text
)
returns public.purchase_list_items
language plpgsql security definer set search_path = ''
as $$
declare
  v_item public.purchase_list_items%rowtype;
begin
  if auth.uid() is null or not public.has_permission('stock.view') or not public.has_permission('stock.move') then
    raise exception using errcode = '42501', message = 'Permission denied: stock.move';
  end if;
  select * into v_item from public.purchase_list_items where id = p_id for update;
  if not found or v_item.removed_at is not null or not public.has_company_access(v_item.company)
    or not public.has_company_access(p_company) then
    raise exception using errcode = '42501', message = 'Compra indisponível nesta empresa.';
  end if;
  if p_revision is null or v_item.revision <> p_revision then
    raise exception 'A compra foi alterada. Atualize a lista.';
  end if;
  if p_company is null or p_company not in ('cenoura_tech_solutions', 'acegua_security')
    or p_name is null or length(btrim(p_name)) not between 1 and 200
    or p_kind is null or p_kind not in ('produto', 'material', 'ferramenta')
    or p_unit is null or length(btrim(p_unit)) not between 1 and 30
    or p_notes is null or length(btrim(p_notes)) > 500
    or p_quantity is null or p_quantity = 'NaN'::numeric or p_quantity <= 0
    or p_quantity > 999999999.999 or p_quantity <> round(p_quantity, 3)
    or p_quantity < v_item.received_quantity then
    raise exception 'Confira os dados e a quantidade já recebida.';
  end if;
  if v_item.received_quantity > 0 and
    (p_company <> v_item.company or p_kind is distinct from v_item.item_kind or btrim(p_unit) <> v_item.unit) then
    raise exception 'Empresa, tipo e unidade não podem ser alterados após recebimento.';
  end if;
  update public.purchase_list_items set company = p_company, name = btrim(p_name), item_kind = p_kind,
    quantity = p_quantity, unit = btrim(p_unit), notes = btrim(p_notes),
    status = case when received_quantity > 0 then
      case when p_quantity = received_quantity then 'purchased' else 'pending' end
      else status end
    where id = p_id returning * into v_item;
  return v_item;
end;
$$;
revoke all on function public.edit_purchase_list_item(uuid, bigint, text, text, text, numeric, text, text) from public, anon;
grant execute on function public.edit_purchase_list_item(uuid, bigint, text, text, text, numeric, text, text) to authenticated;

create or replace function public.remove_purchase_list_item(p_id uuid, p_revision bigint)
returns public.purchase_list_items
language plpgsql security definer set search_path = ''
as $$
declare
  v_item public.purchase_list_items%rowtype;
begin
  if auth.uid() is null or not public.has_permission('stock.view') or not public.has_permission('stock.move') then
    raise exception using errcode = '42501', message = 'Permission denied: stock.move';
  end if;
  select * into v_item from public.purchase_list_items where id = p_id for update;
  if not found or v_item.removed_at is not null or not public.has_company_access(v_item.company) then
    raise exception using errcode = '42501', message = 'Compra indisponível nesta empresa.';
  end if;
  if p_revision is null or v_item.revision <> p_revision then
    raise exception 'A compra foi alterada. Atualize a lista.';
  end if;
  update public.purchase_list_items set removed_at = now() where id = p_id returning * into v_item;
  return v_item;
end;
$$;
revoke all on function public.remove_purchase_list_item(uuid, bigint) from public, anon;
grant execute on function public.remove_purchase_list_item(uuid, bigint) to authenticated;

commit;
