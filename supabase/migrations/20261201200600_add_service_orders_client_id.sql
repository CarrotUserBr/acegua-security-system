begin;

alter table public.service_orders
  add column if not exists client_id text;

alter table public.service_orders
  alter column client_id drop not null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'service_orders_client_id_fkey'
      and conrelid = 'public.service_orders'::regclass
  ) then
    alter table public.service_orders
      add constraint service_orders_client_id_fkey
      foreign key (client_id) references public.clients (id) on delete set null;
  end if;
end
$$;

create or replace function public.guard_service_order_client_link()
returns trigger
language plpgsql
security invoker
set search_path = public, auth
as $$
begin
  if current_user in ('postgres', 'service_role', 'supabase_admin') then
    return new;
  end if;

  if not coalesce(public.has_permission('clients.view'), false) then
    if tg_op = 'INSERT' and new.client_id is not null then
      raise exception using errcode = '42501', message = 'Permission denied: clients.view is required to link a client.';
    elsif tg_op = 'UPDATE' and new.client_id is distinct from old.client_id then
      -- Keep the ON DELETE SET NULL foreign-key action working for client deletion.
      if new.client_id is null and pg_trigger_depth() > 1 then
        return new;
      end if;
      raise exception using errcode = '42501', message = 'Permission denied: clients.view is required to change a client link.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists service_orders_client_insert_permission_guard on public.service_orders;
create trigger service_orders_client_insert_permission_guard before insert on public.service_orders
for each row execute function public.guard_service_order_client_link();

drop trigger if exists service_orders_client_update_permission_guard on public.service_orders;
create trigger service_orders_client_update_permission_guard before update of client_id on public.service_orders
for each row execute function public.guard_service_order_client_link();

create index if not exists service_orders_client_id_idx
  on public.service_orders (client_id);

do $$
declare
  permission_guard_state "char";
begin
  select tgenabled into permission_guard_state
  from pg_trigger
  where tgrelid = 'public.service_orders'::regclass
    and tgname = 'service_orders_permission_guard'
    and not tgisinternal;

  if permission_guard_state is not null and permission_guard_state <> 'D' then
    execute 'alter table public.service_orders disable trigger service_orders_permission_guard';
  end if;

  with unique_client_names as (
    select name collate "C" as exact_name, min(id) as client_id
    from public.clients
    group by name collate "C"
    having count(*) = 1
  )
  update public.service_orders as service_order
  set client_id = unique_client_names.client_id
  from unique_client_names
  where service_order.client_id is null
    and service_order.client collate "C" = unique_client_names.exact_name;

  if permission_guard_state = 'O' then
    execute 'alter table public.service_orders enable trigger service_orders_permission_guard';
  elsif permission_guard_state = 'R' then
    execute 'alter table public.service_orders enable replica trigger service_orders_permission_guard';
  elsif permission_guard_state = 'A' then
    execute 'alter table public.service_orders enable always trigger service_orders_permission_guard';
  end if;
end
$$;

revoke all on function public.guard_service_order_client_link() from public, anon, authenticated;

commit;
