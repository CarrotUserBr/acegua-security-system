begin;

alter table public.financial_transactions
  add column if not exists client_id text;

alter table public.financial_transactions
  alter column client_id drop not null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'financial_transactions_client_id_fkey'
      and conrelid = 'public.financial_transactions'::regclass
  ) then
    alter table public.financial_transactions
      add constraint financial_transactions_client_id_fkey
      foreign key (client_id) references public.clients (id) on delete set null;
  end if;
end;
$$;

create index if not exists financial_transactions_client_id_idx
  on public.financial_transactions (client_id);

create or replace function public.enforce_financial_transaction_company()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  linked_client_id text;
begin
  if new.service_order_id is not null then
    select so.company, so.client_id into new.company, linked_client_id
    from public.service_orders as so
    where so.id = new.service_order_id;

    if not found then
      raise exception using errcode = '23503', message = 'The linked service order does not exist.';
    end if;

    if linked_client_id is not null then
      if tg_op = 'INSERT' then
        new.client_id := linked_client_id;
      elsif new.service_order_id is distinct from old.service_order_id then
        new.client_id := linked_client_id;
      end if;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists financial_transactions_enforce_company on public.financial_transactions;
create trigger financial_transactions_enforce_company
before insert or update on public.financial_transactions
for each row execute function public.enforce_financial_transaction_company();

create or replace function public.guard_financial_transaction_client_link()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  linked_client_id text;
begin
  if auth.uid() is null or coalesce(public.has_permission('clients.view'), false) then
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if new.client_id is not distinct from old.client_id then
      return new;
    end if;
  end if;

  if new.client_id is null then
    if tg_op = 'INSERT' then
      return new;
    end if;
    if tg_op = 'UPDATE' and pg_trigger_depth() > 1 then
      return new;
    end if;
  end if;

  if new.service_order_id is not null then
    select so.client_id into linked_client_id
    from public.service_orders as so
    where so.id = new.service_order_id;
  end if;

  if new.client_id is not null and new.client_id is not distinct from linked_client_id then
    return new;
  end if;

  raise exception using errcode = '42501', message = 'Permission denied: client link';
end;
$$;

drop trigger if exists financial_transactions_z_client_insert_permission_guard on public.financial_transactions;
create trigger financial_transactions_z_client_insert_permission_guard
before insert on public.financial_transactions
for each row execute function public.guard_financial_transaction_client_link();

drop trigger if exists financial_transactions_z_client_update_permission_guard on public.financial_transactions;
create trigger financial_transactions_z_client_update_permission_guard
before update of client_id, service_order_id on public.financial_transactions
for each row execute function public.guard_financial_transaction_client_link();

update public.financial_transactions as ft
set client_id = so.client_id
from public.service_orders as so
where ft.service_order_id = so.id
  and ft.client_id is null
  and so.client_id is not null;

revoke all on function public.enforce_financial_transaction_company() from public, anon, authenticated;
revoke all on function public.guard_financial_transaction_client_link() from public, anon, authenticated;

commit;
