begin;

alter table public.service_orders
  add column if not exists source_quote_id text,
  add column if not exists service_address text not null default '',
  add column if not exists assigned_technician text not null default '';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'service_orders_source_quote_id_fkey'
      and conrelid = 'public.service_orders'::regclass
  ) then
    alter table public.service_orders
      add constraint service_orders_source_quote_id_fkey
      foreign key (source_quote_id) references public.service_orders (id) on delete restrict;
  end if;
  if not exists (
    select 1
    from pg_constraint
    where conname = 'service_orders_source_quote_not_self_check'
      and conrelid = 'public.service_orders'::regclass
  ) then
    alter table public.service_orders
      add constraint service_orders_source_quote_not_self_check
      check (source_quote_id is null or source_quote_id <> id);
  end if;
  if not exists (
    select 1
    from pg_constraint
    where conname = 'service_orders_service_address_length_check'
      and conrelid = 'public.service_orders'::regclass
  ) then
    alter table public.service_orders
      add constraint service_orders_service_address_length_check
      check (length(service_address) <= 150);
  end if;
  if not exists (
    select 1
    from pg_constraint
    where conname = 'service_orders_assigned_technician_length_check'
      and conrelid = 'public.service_orders'::regclass
  ) then
    alter table public.service_orders
      add constraint service_orders_assigned_technician_length_check
      check (length(assigned_technician) <= 120);
  end if;
end
$$;

create unique index if not exists service_orders_source_quote_uidx
  on public.service_orders (source_quote_id)
  where source_quote_id is not null;

create or replace function public.guard_service_order_quote_conversion()
returns trigger
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_quote public.service_orders%rowtype;
begin
  if tg_op = 'INSERT' then
    if new.source_quote_id is null then
      return new;
    end if;
    if not public.has_permission('orders.view')
      or not public.has_permission('orders.create')
      or not public.has_company_access(new.company) then
      raise exception using errcode = '42501', message = 'Permission denied: quote conversion';
    end if;
    if new.client_id is not null and not public.has_permission('clients.view') then
      raise exception using errcode = '42501', message = 'Permission denied: clients.view is required to preserve the quote client.';
    end if;

    select * into v_quote
    from public.service_orders
    where id = new.source_quote_id
    for update;
    if not found
      or v_quote.status <> 'agendada'
      or v_quote.source_quote_id is not null
      or jsonb_array_length(v_quote.quote_items) = 0 then
      raise exception 'Only an approved quote can be converted into a service order.';
    end if;
    if new.status <> 'agendada'
      or new.client is distinct from v_quote.client
      or new.client_id is distinct from v_quote.client_id
      or new.company is distinct from v_quote.company
      or new.service is distinct from v_quote.service
      or new.value is distinct from v_quote.value
      or new.quote_items is distinct from v_quote.quote_items
      or new.quote_discount is distinct from v_quote.quote_discount
      or new.quote_validity_days is distinct from v_quote.quote_validity_days
      or new.quote_notes is distinct from v_quote.quote_notes then
      raise exception 'The service order must preserve the approved quote data.';
    end if;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if old.client_id is not null and new.client_id is null and pg_trigger_depth() > 1 then
      return new;
    end if;
    if old.source_quote_id is distinct from new.source_quote_id then
      raise exception 'A service order quote link cannot be changed after creation.';
    end if;
    if exists (
      select 1
      from public.service_orders converted_order
      where converted_order.source_quote_id = old.id
    ) then
      raise exception 'A quote converted to a service order is read-only.';
    end if;
    if not public.has_permission('orders.edit')
      and (new.service_address, new.assigned_technician)
        is distinct from (old.service_address, old.assigned_technician) then
      raise exception using errcode = '42501', message = 'Permission denied: order edit';
    end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    if old.source_quote_id is not null
      or exists (
        select 1
        from public.service_orders converted_order
        where converted_order.source_quote_id = old.id
      ) then
      raise exception 'A quote conversion and its service order cannot be deleted.';
    end if;
    return old;
  end if;

  return null;
end;
$$;

drop trigger if exists service_orders_quote_conversion_guard on public.service_orders;
create trigger service_orders_quote_conversion_guard
before insert or update or delete on public.service_orders
for each row execute function public.guard_service_order_quote_conversion();

revoke all on function public.guard_service_order_quote_conversion() from public, anon, authenticated;

commit;
