begin;

create or replace function public.delete_service_order_item(p_id text)
returns void
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_item public.service_order_items%rowtype;
  v_order public.service_orders%rowtype;
begin
  if auth.uid() is null
    or not public.has_permission('orders.view')
    or not public.has_permission('orders.edit') then
    raise exception using errcode = '42501', message = 'Permission denied: orders.edit';
  end if;
  if p_id is null or length(btrim(p_id)) = 0 then
    raise exception 'Invalid service order item ID.';
  end if;

  select * into v_item from public.service_order_items where id = p_id for update;
  if not found then raise exception 'Service order item was not found.'; end if;
  select * into v_order from public.service_orders where id = v_item.service_order_id for update;
  if not found or not public.has_company_access(v_order.company) then
    raise exception using errcode = '42501', message = 'Service order is not available.';
  end if;
  if v_order.status = 'concluida' then
    raise exception 'Items cannot be removed from a completed service order.';
  end if;
  if v_order.source_quote_id is null
    and coalesce(jsonb_array_length(v_order.quote_items), 0) > 0 then
    raise exception 'Items cannot be removed from a quote record.';
  end if;

  delete from public.service_order_items where id = v_item.id;
end;
$$;

revoke all on function public.delete_service_order_item(text) from public, anon, authenticated;
grant execute on function public.delete_service_order_item(text) to authenticated;

commit;
