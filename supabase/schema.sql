create table if not exists public.clients (
  id text primary key,
  name text not null,
  kind text not null check (kind in ('pf', 'pj')),
  phone text not null default '',
  email text not null default '',
  address text not null default '',
  company text not null check (company in ('cenoura_tech_solutions', 'acegua_security')),
  is_active boolean not null default true,
  document_number text not null default '',
  city text not null default '',
  recovery_status text not null default 'nao_contatado',
  recovery_notes text not null default '',
  recovery_updated_at timestamptz,
  recovery_history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.clients
  add column if not exists company text,
  add column if not exists is_active boolean not null default true,
  add column if not exists document_number text not null default '',
  add column if not exists city text not null default '',
  add column if not exists recovery_status text not null default 'nao_contatado',
  add column if not exists recovery_notes text not null default '',
  add column if not exists recovery_updated_at timestamptz,
  add column if not exists recovery_history jsonb not null default '[]'::jsonb;
update public.clients set company = 'cenoura_tech_solutions' where company is null;
alter table public.clients alter column company set not null;

create table if not exists public.catalog_items (
  id text primary key,
  name text not null,
  kind text not null check (kind in ('servico', 'produto', 'material', 'ferramenta')),
  category text not null,
  price numeric(12, 2) not null default 0 check (price >= 0),
  company text not null default 'acegua_security' check (company in ('cenoura_tech_solutions', 'acegua_security')),
  unit text not null default 'un' check (length(btrim(unit)) between 1 and 30),
  cost_price numeric(12, 2) not null default 0 check (cost_price >= 0),
  reference text not null default '' check (length(reference) <= 80),
  is_active boolean not null default true,
  deleted_at timestamptz,
  tracks_stock boolean not null default false,
  minimum_stock numeric,
  description text not null default '',
  image text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.catalog_items
  add column if not exists company text not null default 'acegua_security',
  add column if not exists unit text not null default 'un',
  add column if not exists cost_price numeric(12, 2) not null default 0,
  add column if not exists reference text not null default '',
  add column if not exists is_active boolean not null default true,
  add column if not exists deleted_at timestamptz,
  add column if not exists tracks_stock boolean not null default false,
  add column if not exists minimum_stock numeric;

alter table public.catalog_items
  drop constraint if exists catalog_items_kind_check,
  drop constraint if exists catalog_items_company_check,
  drop constraint if exists catalog_items_unit_check,
  drop constraint if exists catalog_items_cost_price_check,
  drop constraint if exists catalog_items_reference_check,
  drop constraint if exists catalog_items_stock_type_check,
  drop constraint if exists catalog_items_minimum_stock_check;

alter table public.catalog_items
  add constraint catalog_items_kind_check
    check (kind in ('servico', 'produto', 'material', 'ferramenta')),
  add constraint catalog_items_company_check
    check (company in ('cenoura_tech_solutions', 'acegua_security')),
  add constraint catalog_items_unit_check
    check (length(btrim(unit)) between 1 and 30),
  add constraint catalog_items_cost_price_check
    check (cost_price >= 0),
  add constraint catalog_items_reference_check
    check (length(reference) <= 80),
  add constraint catalog_items_stock_type_check
    check (kind <> 'servico' or not tracks_stock),
  add constraint catalog_items_minimum_stock_check
    check (minimum_stock is null or (minimum_stock >= 0 and minimum_stock <= 999999999.999
      and minimum_stock <> 'NaN'::numeric and minimum_stock = round(minimum_stock, 3)));

create table if not exists public.service_orders (
  id text primary key,
  client text not null,
  client_id text references public.clients (id) on delete set null,
  service text not null,
  date date not null,
  scheduled_time time,
  value numeric(12, 2) not null default 0 check (value >= 0),
  status text not null check (status in ('agendada', 'andamento', 'orcamento', 'concluida')),
  company text not null default 'acegua_security' check (company in ('cenoura_tech_solutions', 'acegua_security')),
  quote_items jsonb not null default '[]'::jsonb check (jsonb_typeof(quote_items) = 'array'),
  quote_discount numeric(12, 2) not null default 0 check (quote_discount >= 0),
  quote_validity_days integer not null default 15 check (quote_validity_days between 1 and 365),
  quote_notes text not null default '',
  source_quote_id text references public.service_orders (id) on delete restrict,
  service_address text not null default '',
  assigned_technician text not null default '',
  arrival_notes text not null default '',
  work_performed text not null default '',
  arrival_photos jsonb not null default '[]'::jsonb check (jsonb_typeof(arrival_photos) = 'array'),
  exit_photos jsonb not null default '[]'::jsonb check (jsonb_typeof(exit_photos) = 'array'),
  completion_override_reason text not null default '' check (length(completion_override_reason) <= 500),
  client_signature text not null default '',
  client_signer_name text not null default '',
  client_signed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.service_order_items (
  id text primary key,
  service_order_id text not null references public.service_orders (id) on delete restrict,
  catalog_item_id text references public.catalog_items (id) on delete set null,
  source_quote_line_id text,
  name text not null,
  description text not null default '',
  kind text not null check (kind in ('servico', 'produto', 'material')),
  unit text not null check (length(btrim(unit)) between 1 and 30),
  planned_quantity numeric(12, 3) not null check (planned_quantity > 0),
  executed_quantity numeric(12, 3) not null default 0 check (executed_quantity >= 0),
  status text not null default 'pending'
    check (status in ('pending', 'in_progress', 'completed', 'not_executed')),
  notes text not null default '' check (length(notes) <= 1000),
  is_internal_use boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'completed' or executed_quantity > 0),
  check (status <> 'not_executed' or executed_quantity = 0),
  check (not is_internal_use or kind = 'material')
);

create unique index if not exists service_order_items_source_quote_line_uidx
  on public.service_order_items (service_order_id, source_quote_line_id)
  where source_quote_line_id is not null;
create index if not exists service_order_items_order_idx
  on public.service_order_items (service_order_id, created_at);

create table if not exists public.service_order_item_financials (
  service_order_item_id text primary key
    references public.service_order_items (id) on delete cascade,
  cost_unit_price numeric(12, 2) default 0 check (cost_unit_price >= 0),
  sale_unit_price numeric(12, 2) not null default 0 check (sale_unit_price >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.service_order_item_financials
  alter column cost_unit_price drop not null;

alter table public.service_orders
  add column if not exists client_id text,
  add column if not exists quote_items jsonb not null default '[]'::jsonb check (jsonb_typeof(quote_items) = 'array'),
  add column if not exists quote_discount numeric(12, 2) not null default 0 check (quote_discount >= 0),
  add column if not exists quote_validity_days integer not null default 15 check (quote_validity_days between 1 and 365),
  add column if not exists quote_notes text not null default '',
  add column if not exists source_quote_id text,
  add column if not exists service_address text not null default '',
  add column if not exists assigned_technician text not null default '',
  add column if not exists company text not null default 'acegua_security' check (company in ('cenoura_tech_solutions', 'acegua_security')),
  add column if not exists scheduled_time time,
  add column if not exists completion_override_reason text not null default '' check (length(completion_override_reason) <= 500),
  add column if not exists client_signature text not null default '',
  add column if not exists client_signer_name text not null default '',
  add column if not exists client_signed_at timestamptz;

alter table public.service_orders alter column client_id drop not null;

alter table public.service_orders
  drop constraint if exists service_orders_client_signature_check,
  drop constraint if exists service_orders_client_signer_name_check,
  drop constraint if exists service_orders_client_signature_consistency_check;

alter table public.service_orders
  add constraint service_orders_client_signature_check
    check (
      client_signature = ''
      or (
        length(client_signature) <= 500
        and client_signature like 'storage:%/signature/%'
      )
    ),
  add constraint service_orders_client_signer_name_check
    check (length(client_signer_name) <= 120),
  add constraint service_orders_client_signature_consistency_check
    check (
      (
        client_signature = ''
        and client_signer_name = ''
        and client_signed_at is null
      )
      or (
        client_signature <> ''
        and length(btrim(client_signer_name)) > 0
        and client_signed_at is not null
      )
    );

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
    and not exists (
      select 1
      from public.service_orders as converted_order
      where converted_order.source_quote_id = service_order.id
    )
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

create table if not exists public.service_order_completion_overrides (
  id bigint generated by default as identity primary key,
  service_order_id text not null,
  company text not null check (company in ('cenoura_tech_solutions', 'acegua_security')),
  actor_user_id uuid references auth.users (id) on delete set null,
  actor_name text not null,
  reason text not null check (length(btrim(reason)) between 10 and 500),
  skipped_requirements text[] not null default array[]::text[] check (
    skipped_requirements <@ array['arrival_notes', 'work_performed', 'arrival_photos', 'exit_photos']::text[]
  ),
  created_at timestamptz not null default now()
);

create table if not exists public.financial_transactions (
  id text primary key,
  kind text not null check (kind in ('receita', 'despesa')),
  description text not null check (length(btrim(description)) > 0),
  category text not null check (length(btrim(category)) > 0),
  amount numeric(12, 2) not null check (amount > 0),
  company text not null default 'acegua_security' check (company in ('cenoura_tech_solutions', 'acegua_security')),
  transaction_date date not null,
  service_order_id text references public.service_orders (id) on delete set null,
  client_id text references public.clients (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.financial_transactions
  add column if not exists company text not null default 'acegua_security' check (company in ('cenoura_tech_solutions', 'acegua_security'));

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

update public.financial_transactions as ft
set client_id = so.client_id
from public.service_orders as so
where ft.service_order_id = so.id
  and ft.client_id is null
  and so.client_id is not null;

update public.financial_transactions as ft
set company = so.company
from public.service_orders as so
where ft.service_order_id = so.id
  and ft.company is distinct from so.company;

create table if not exists public.roles (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text not null default '',
  permissions jsonb not null default '{}'::jsonb check (jsonb_typeof(permissions) = 'object'),
  hierarchy integer not null default 1 check (hierarchy between 0 and 1000),
  is_system boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.roles
  add column if not exists hierarchy integer not null default 1 check (hierarchy between 0 and 1000);

create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  email text not null,
  role_id uuid not null references public.roles (id) on delete restrict,
  companies text[] not null default array['cenoura_tech_solutions', 'acegua_security']::text[],
  can_complete_orders_with_exception boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.user_profiles
  add column if not exists companies text[] not null default array['cenoura_tech_solutions', 'acegua_security']::text[],
  add column if not exists can_complete_orders_with_exception boolean not null default false;

alter table public.user_profiles drop constraint if exists user_profiles_companies_valid_check;
alter table public.user_profiles add constraint user_profiles_companies_valid_check
check (
  cardinality(companies) > 0
  and companies <@ array['cenoura_tech_solutions', 'acegua_security']::text[]
);

create index if not exists service_orders_date_idx on public.service_orders (date desc);
create index if not exists service_orders_status_idx on public.service_orders (status);
create index if not exists service_orders_client_id_idx on public.service_orders (client_id);
create index if not exists service_order_completion_overrides_order_idx on public.service_order_completion_overrides (service_order_id, created_at desc);
create index if not exists financial_transactions_date_idx on public.financial_transactions (transaction_date desc);
create index if not exists financial_transactions_order_idx on public.financial_transactions (service_order_id);
create index if not exists financial_transactions_client_id_idx on public.financial_transactions (client_id);
create index if not exists catalog_items_company_active_idx on public.catalog_items (company, is_active, kind);
create unique index if not exists user_profiles_email_lower_idx on public.user_profiles (lower(email));

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.set_service_order_item_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.guard_catalog_item_update()
returns trigger
language plpgsql
security invoker
set search_path = public, auth
as $$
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

  if tg_op = 'INSERT' then
    return new;
  end if;

  if public.has_permission('catalog.edit') then
    return new;
  end if;

  if public.has_permission('catalog.delete')
    and old.is_active
    and not new.is_active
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

create or replace function public.prevent_catalog_item_delete()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if public.is_developer() then
    return old;
  end if;

  raise exception using errcode = '42501', message = 'Permission denied: only Developer can delete catalog items.';
end;
$$;

drop trigger if exists clients_set_updated_at on public.clients;
create trigger clients_set_updated_at before update on public.clients
for each row execute function public.set_updated_at();

drop trigger if exists catalog_items_set_updated_at on public.catalog_items;
create trigger catalog_items_set_updated_at before update on public.catalog_items
for each row execute function public.set_updated_at();

drop trigger if exists catalog_items_permission_guard on public.catalog_items;
create trigger catalog_items_permission_guard before insert or update on public.catalog_items
for each row execute function public.guard_catalog_item_update();

drop trigger if exists catalog_items_prevent_delete on public.catalog_items;
create trigger catalog_items_prevent_delete before delete on public.catalog_items
for each row execute function public.prevent_catalog_item_delete();

drop trigger if exists service_order_items_set_updated_at on public.service_order_items;
create trigger service_order_items_set_updated_at before update on public.service_order_items
for each row execute function public.set_service_order_item_updated_at();

drop trigger if exists service_order_item_financials_set_updated_at on public.service_order_item_financials;
create trigger service_order_item_financials_set_updated_at before update on public.service_order_item_financials
for each row execute function public.set_service_order_item_updated_at();

drop trigger if exists service_orders_set_updated_at on public.service_orders;
create trigger service_orders_set_updated_at before update on public.service_orders
for each row execute function public.set_updated_at();

drop trigger if exists financial_transactions_set_updated_at on public.financial_transactions;
create trigger financial_transactions_set_updated_at before update on public.financial_transactions
for each row execute function public.set_updated_at();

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
create trigger financial_transactions_enforce_company before insert or update on public.financial_transactions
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

create or replace function public.sync_financial_transactions_company()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.company is distinct from old.company then
    update public.financial_transactions
    set company = new.company
    where service_order_id = new.id
      and company is distinct from new.company;
  end if;
  return new;
end;
$$;

drop trigger if exists service_orders_sync_financial_company on public.service_orders;
create trigger service_orders_sync_financial_company after update of company on public.service_orders
for each row execute function public.sync_financial_transactions_company();

drop trigger if exists roles_set_updated_at on public.roles;
create trigger roles_set_updated_at before update on public.roles
for each row execute function public.set_updated_at();

insert into public.roles (id, name, description, permissions, hierarchy, is_system)
values (
  '00000000-0000-4000-8000-000000000001',
  'Developer',
  'Acesso completo ao sistema.',
  '{
    "dashboard.view": true,
    "orders.view": true,
    "orders.create": true,
    "orders.edit": true,
    "orders.complete": true,
    "orders.delete": true,
    "clients.view": true,
    "clients.create": true,
    "clients.edit": true,
    "clients.delete": true,
    "catalog.view": true,
    "catalog.create": true,
    "catalog.edit": true,
    "catalog.delete": true,
    "finance.view": true,
    "finance.create": true,
    "finance.edit": true,
    "finance.delete": true,
    "team.view": true,
    "users.manage": true,
    "roles.manage": true
  }'::jsonb,
  1000,
  true
)
on conflict (id) do update
set name = excluded.name,
    description = excluded.description,
    permissions = excluded.permissions,
    hierarchy = excluded.hierarchy,
    is_system = excluded.is_system;

create or replace function public.role_permissions_valid(candidate jsonb)
returns boolean
language sql
immutable
set search_path = public
as $$
  select case
    when jsonb_typeof(candidate) <> 'object' then false
    else
      candidate - array[
        'dashboard.view',
        'orders.view', 'orders.create', 'orders.edit', 'orders.complete', 'orders.complete_with_exception', 'orders.delete',
        'clients.view', 'clients.create', 'clients.edit', 'clients.delete',
        'catalog.view', 'catalog.create', 'catalog.edit', 'catalog.delete',
        'stock.view', 'stock.move',
        'finance.view', 'finance.create', 'finance.edit', 'finance.delete',
        'team.view', 'users.manage', 'users.delete', 'roles.manage', 'roles.delete'
      ] = '{}'::jsonb
      and exists (
        select 1 from jsonb_each(candidate) permission
        where permission.value = 'true'::jsonb
      )
      and (
        candidate -> 'orders.view' = 'true'::jsonb
        or not exists (
          select 1 from jsonb_each(candidate) permission
          where permission.key = any (array['orders.create', 'orders.edit', 'orders.complete', 'orders.complete_with_exception', 'orders.delete'])
            and permission.value = 'true'::jsonb
        )
      )
      and (
        candidate -> 'orders.complete' = 'true'::jsonb
        or candidate -> 'orders.complete_with_exception' is distinct from 'true'::jsonb
      )
      and (
        candidate -> 'clients.view' = 'true'::jsonb
        or not exists (
          select 1 from jsonb_each(candidate) permission
          where permission.key = any (array['clients.create', 'clients.edit', 'clients.delete'])
            and permission.value = 'true'::jsonb
        )
      )
      and (
        candidate -> 'catalog.view' = 'true'::jsonb
        or not exists (
          select 1 from jsonb_each(candidate) permission
          where permission.key = any (array['catalog.create', 'catalog.edit', 'catalog.delete'])
            and permission.value = 'true'::jsonb
        )
      )
      and (
        candidate -> 'stock.view' is not distinct from 'true'::jsonb
        or candidate -> 'stock.move' is distinct from 'true'::jsonb
      )
      and (
        candidate -> 'finance.view' = 'true'::jsonb
        or not exists (
          select 1 from jsonb_each(candidate) permission
          where permission.key = any (array['finance.create', 'finance.edit', 'finance.delete'])
            and permission.value = 'true'::jsonb
        )
      )
  end;
$$;

alter table public.roles drop constraint if exists roles_permissions_valid_check;
alter table public.roles add constraint roles_permissions_valid_check
check (public.role_permissions_valid(permissions));

update public.roles
set permissions = permissions || '{"users.delete": true, "roles.delete": true}'::jsonb
where id = '00000000-0000-4000-8000-000000000001'::uuid
  and (
    (permissions -> 'users.delete') is distinct from 'true'::jsonb
    or (permissions -> 'roles.delete') is distinct from 'true'::jsonb
  );

update public.roles
set permissions = permissions || '{"orders.complete_with_exception": true}'::jsonb
where id = '00000000-0000-4000-8000-000000000001'::uuid
  and (permissions -> 'orders.complete_with_exception') is distinct from 'true'::jsonb;

create or replace function public.has_permission(permission_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'must_change_password', 'false') <> 'true'
    and coalesce((
      select (r.permissions -> permission_name) = 'true'::jsonb
        or r.id = '00000000-0000-4000-8000-000000000001'::uuid
        or (
          permission_name = 'orders.complete_with_exception'
          and up.can_complete_orders_with_exception
          and (r.permissions -> 'orders.complete') = 'true'::jsonb
        )
      from public.user_profiles up
      join public.roles r on r.id = up.role_id
      where up.user_id = auth.uid()
    ), false);
$$;

create or replace function public.is_developer()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_profiles up
    where up.user_id = auth.uid()
      and up.role_id = '00000000-0000-4000-8000-000000000001'::uuid
  );
$$;

create or replace function public.has_company_access(company_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_profiles up
    where up.user_id = auth.uid()
      and (
        up.role_id = '00000000-0000-4000-8000-000000000001'::uuid
        or company_name = any(up.companies)
      )
  );
$$;

drop function if exists public.list_catalog_items();
create function public.list_catalog_items()
returns table (
  id text, name text, kind text, category text, price numeric, company text,
  unit text, cost_price numeric, reference text, is_active boolean,
  tracks_stock boolean, description text, image text, minimum_stock numeric,
  created_at timestamptz, updated_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public, auth, pg_temp
as $$
begin
  if auth.uid() is null or not public.has_permission('catalog.view') then
    raise exception using errcode = '42501', message = 'Permission denied: catalog.view';
  end if;

  return query
  select item.id, item.name, item.kind, item.category, item.price, item.company,
         item.unit,
         case when public.has_permission('finance.view') then item.cost_price else null end,
         item.reference, item.is_active, item.tracks_stock, item.description,
         item.image, item.minimum_stock, item.created_at, item.updated_at
  from public.catalog_items item
  where item.deleted_at is null and public.has_company_access(item.company)
  order by item.name;
end;
$$;

do $$
declare
  catalog_table_owner name;
begin
  select pg_get_userbyid(relowner)
  into catalog_table_owner
  from pg_class
  where oid = 'public.catalog_items'::regclass;

  execute format(
    'alter function public.list_catalog_items() owner to %I',
    catalog_table_owner
  );
end
$$;

create or replace function public.list_service_order_items()
returns table (
  id text, service_order_id text, catalog_item_id text, source_quote_line_id text,
  name text, description text, kind text, unit text, planned_quantity numeric,
  executed_quantity numeric, status text, notes text, is_internal_use boolean, cost_unit_price numeric,
  sale_unit_price numeric, created_at timestamptz, updated_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public, auth, pg_temp
as $$
begin
  if auth.uid() is null or not public.has_permission('orders.view') then
    raise exception using errcode = '42501', message = 'Permission denied: orders.view';
  end if;

  return query
  select item.id, item.service_order_id, item.catalog_item_id, item.source_quote_line_id,
         item.name, item.description, item.kind, item.unit, item.planned_quantity,
         item.executed_quantity, item.status, item.notes, item.is_internal_use,
         case when public.has_permission('finance.view') then financial.cost_unit_price else null end,
         case when public.has_permission('finance.view') then financial.sale_unit_price else null end,
         item.created_at, item.updated_at
  from public.service_order_items item
  join public.service_orders service_order on service_order.id = item.service_order_id
  left join public.service_order_item_financials financial
    on financial.service_order_item_id = item.id
  where public.has_company_access(service_order.company)
  order by item.created_at, item.id;
end;
$$;

create or replace function public.add_service_order_item(
  p_id text, p_service_order_id text, p_catalog_item_id text,
  p_planned_quantity numeric, p_notes text default ''
)
returns text
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_order public.service_orders%rowtype;
  v_catalog_item public.catalog_items%rowtype;
  v_existing public.service_order_items%rowtype;
begin
  if auth.uid() is null
    or not public.has_permission('orders.view')
    or not public.has_permission('orders.edit') then
    raise exception using errcode = '42501', message = 'Permission denied: orders.edit';
  end if;
  if p_id is null or length(btrim(p_id)) = 0
    or p_planned_quantity is null or p_planned_quantity <= 0
    or p_planned_quantity > 999999999.999 or p_planned_quantity <> round(p_planned_quantity, 3)
    or length(coalesce(p_notes, '')) > 1000 then
    raise exception 'Invalid service order item.';
  end if;

  select * into v_order from public.service_orders
  where id = p_service_order_id for update;
  if not found or not public.has_company_access(v_order.company) then
    raise exception using errcode = '42501', message = 'Service order is not available.';
  end if;
  if v_order.status = 'concluida' then
    raise exception 'Items cannot be added to a completed service order.';
  end if;
  if v_order.source_quote_id is null and jsonb_array_length(v_order.quote_items) > 0 then
    raise exception 'Items cannot be added to a quote record.';
  end if;

  select * into v_existing from public.service_order_items where id = p_id;
  if found then
    if v_existing.service_order_id <> p_service_order_id
      or v_existing.catalog_item_id <> p_catalog_item_id then
      raise exception 'The item request ID has already been used.';
    end if;
    return p_id;
  end if;
  if not public.has_permission('catalog.view') then
    raise exception using errcode = '42501', message = 'Permission denied: catalog.view';
  end if;

  select * into v_catalog_item from public.catalog_items
  where id = p_catalog_item_id and company = v_order.company and is_active;
  if not found then
    raise exception 'The selected active catalog item is not available for this company.';
  end if;

  insert into public.service_order_items (
    id, service_order_id, catalog_item_id, name, description, kind, unit,
    planned_quantity, status, notes
  ) values (
    p_id, p_service_order_id, v_catalog_item.id, v_catalog_item.name,
    v_catalog_item.description, v_catalog_item.kind, v_catalog_item.unit,
    p_planned_quantity, 'pending', coalesce(p_notes, '')
  );
  insert into public.service_order_item_financials (
    service_order_item_id, cost_unit_price, sale_unit_price
  ) values (p_id, v_catalog_item.cost_price, v_catalog_item.price);
  return p_id;
end;
$$;

create or replace function public.update_service_order_item(
  p_id text, p_executed_quantity numeric, p_status text, p_notes text
)
returns void
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_order public.service_orders%rowtype;
  v_item public.service_order_items%rowtype;
begin
  if auth.uid() is null
    or not public.has_permission('orders.view')
    or not public.has_permission('orders.edit') then
    raise exception using errcode = '42501', message = 'Permission denied: orders.edit';
  end if;
  if p_executed_quantity is null or p_executed_quantity < 0
    or p_executed_quantity > 999999999.999 or p_executed_quantity <> round(p_executed_quantity, 3)
    or p_status is null or p_status not in ('pending', 'in_progress', 'completed', 'not_executed')
    or length(coalesce(p_notes, '')) > 1000 then
    raise exception 'Invalid service order item progress.';
  end if;
  if p_status = 'completed' and p_executed_quantity <= 0 then
    raise exception 'A completed item must have a positive executed quantity.';
  end if;
  if p_status in ('pending', 'not_executed') and p_executed_quantity <> 0 then
    raise exception 'Pending or unexecuted items must have zero executed quantity.';
  end if;

  select * into v_item from public.service_order_items where id = p_id for update;
  if not found then raise exception 'Service order item was not found.'; end if;
  select * into v_order from public.service_orders where id = v_item.service_order_id;
  if not found or not public.has_company_access(v_order.company) then
    raise exception using errcode = '42501', message = 'Service order is not available.';
  end if;
  if v_order.status = 'concluida' then
    raise exception 'Items cannot be changed after the service order is completed.';
  end if;

  update public.service_order_items
  set executed_quantity = p_executed_quantity,
      status = p_status,
      notes = coalesce(p_notes, '')
  where id = p_id;
end;
$$;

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

create or replace function public.restore_service_order_item_snapshot(
  p_id text,
  p_service_order_id text,
  p_catalog_item_id text,
  p_source_quote_line_id text,
  p_name text,
  p_description text,
  p_kind text,
  p_unit text,
  p_planned_quantity numeric,
  p_executed_quantity numeric,
  p_status text,
  p_notes text,
  p_cost_unit_price numeric,
  p_sale_unit_price numeric
)
returns void
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_order public.service_orders%rowtype;
  v_catalog_item public.catalog_items%rowtype;
  v_existing public.service_order_items%rowtype;
  v_inserted_id text;
begin
  if auth.uid() is null
    or not public.has_permission('orders.view')
    or not public.has_permission('orders.edit') then
    raise exception using errcode = '42501', message = 'Permission denied: orders.edit';
  end if;
  if p_id is null or length(btrim(p_id)) = 0
    or p_name is null or length(btrim(p_name)) = 0
    or p_kind is null or p_kind not in ('servico', 'produto', 'material')
    or p_unit is null or length(btrim(p_unit)) not between 1 and 30
    or p_planned_quantity is null or p_planned_quantity <= 0
    or p_planned_quantity > 999999999.999 or p_planned_quantity <> round(p_planned_quantity, 3)
    or p_executed_quantity is null or p_executed_quantity < 0
    or p_executed_quantity > 999999999.999 or p_executed_quantity <> round(p_executed_quantity, 3)
    or p_status is null or p_status not in ('pending', 'in_progress', 'completed', 'not_executed')
    or length(coalesce(p_notes, '')) > 1000
    or p_sale_unit_price is null or p_sale_unit_price < 0
    or p_sale_unit_price > 9999999999.99 or p_sale_unit_price <> round(p_sale_unit_price, 2)
    or (p_cost_unit_price is not null and (
      p_cost_unit_price < 0 or p_cost_unit_price > 9999999999.99
      or p_cost_unit_price <> round(p_cost_unit_price, 2)
    ))
    or (p_status = 'completed' and p_executed_quantity <= 0)
    or (p_status in ('pending', 'not_executed') and p_executed_quantity <> 0) then
    raise exception 'Invalid service order item snapshot.';
  end if;

  select * into v_order from public.service_orders
  where id = p_service_order_id;
  if not found or not public.has_company_access(v_order.company) then
    raise exception using errcode = '42501', message = 'Service order is not available.';
  end if;
  if v_order.source_quote_id is null and jsonb_array_length(v_order.quote_items) > 0 then
    raise exception 'Items cannot be restored to a quote record.';
  end if;

  select * into v_existing from public.service_order_items where id = p_id;
  if found then
    if v_existing.service_order_id <> p_service_order_id then
      raise exception 'The item snapshot ID already belongs to another order.';
    end if;
    return;
  end if;
  if p_source_quote_line_id is not null and exists (
    select 1 from public.service_order_items
    where service_order_id = p_service_order_id
      and source_quote_line_id = p_source_quote_line_id
  ) then
    return;
  end if;

  if p_catalog_item_id is not null then
    select * into v_catalog_item from public.catalog_items
    where id = p_catalog_item_id and company = v_order.company;
    if not found then
      p_catalog_item_id := null;
    end if;
  end if;

  insert into public.service_order_items (
    id, service_order_id, catalog_item_id, source_quote_line_id,
    name, description, kind, unit, planned_quantity, executed_quantity, status, notes
  ) values (
    p_id, p_service_order_id, p_catalog_item_id, p_source_quote_line_id,
    p_name, coalesce(p_description, ''), p_kind, p_unit,
    p_planned_quantity, p_executed_quantity, p_status, coalesce(p_notes, '')
  )
  on conflict do nothing
  returning id into v_inserted_id;

  if v_inserted_id is not null then
    insert into public.service_order_item_financials (
      service_order_item_id, cost_unit_price, sale_unit_price
    ) values (
      v_inserted_id,
      case when public.has_permission('finance.view') then p_cost_unit_price else null end,
      p_sale_unit_price
    );
  end if;
end;
$$;

create or replace function public.materialize_service_order_quote_items()
returns trigger
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_quote public.service_orders%rowtype;
  v_line jsonb;
  v_index bigint;
  v_item_id text;
  v_catalog_id text;
  v_kind text;
  v_unit text;
  v_catalog_item public.catalog_items%rowtype;
  v_cost numeric(12, 2);
  v_sale numeric(12, 2);
  v_quantity numeric(12, 3);
begin
  if new.source_quote_id is null then return new; end if;
  select * into v_quote from public.service_orders where id = new.source_quote_id;
  if not found then raise exception 'The source quote was not found while creating service order items.'; end if;

  for v_line, v_index in
    select value, ordinality from jsonb_array_elements(v_quote.quote_items) with ordinality
  loop
    v_item_id := 'QUOTE-' || v_quote.id || '-' || v_index::text;
    v_catalog_id := nullif(v_line ->> 'catalogItemId', '');
    v_kind := case when v_line ->> 'kind' in ('servico', 'produto', 'material') then v_line ->> 'kind' else 'servico' end;
    v_unit := case when length(btrim(coalesce(v_line ->> 'unit', ''))) between 1 and 30 then v_line ->> 'unit' else 'un' end;
    v_cost := 0;
    v_sale := case when coalesce(v_line ->> 'unitPrice', '') ~ '^[0-9]+([.][0-9]+)?$' then (v_line ->> 'unitPrice')::numeric else 0 end;
    v_quantity := case when coalesce(v_line ->> 'quantity', '') ~ '^[0-9]+([.][0-9]+)?$' then (v_line ->> 'quantity')::numeric else 1 end;
    if v_quantity <= 0 then v_quantity := 1; end if;

    if v_catalog_id is not null then
      select * into v_catalog_item from public.catalog_items where id = v_catalog_id and company = new.company;
      if not found then
        v_catalog_id := null;
      else
        if coalesce(v_line ->> 'kind', '') not in ('servico', 'produto', 'material') then v_kind := v_catalog_item.kind; end if;
        if length(btrim(coalesce(v_line ->> 'unit', ''))) not between 1 and 30 then v_unit := v_catalog_item.unit; end if;
        v_cost := v_catalog_item.cost_price;
      end if;
    end if;

    insert into public.service_order_items (
      id, service_order_id, catalog_item_id, source_quote_line_id, name,
      description, kind, unit, planned_quantity, executed_quantity, status
    ) values (
      v_item_id, new.id, v_catalog_id,
      coalesce(nullif(v_line ->> 'id', ''), v_quote.id || ':' || v_index::text),
      coalesce(nullif(v_line ->> 'description', ''), 'Item do orçamento'),
      coalesce(v_line ->> 'catalogDescription', ''),
      v_kind, v_unit, v_quantity, 0, 'pending'
    )
    on conflict (service_order_id, source_quote_line_id) where source_quote_line_id is not null do nothing;

    if found then
      insert into public.service_order_item_financials (
        service_order_item_id, cost_unit_price, sale_unit_price
      ) values (v_item_id, v_cost, v_sale)
      on conflict (service_order_item_id) do nothing;
    end if;
  end loop;
  return new;
end;
$$;

create or replace function public.permissions_are_subset(candidate jsonb)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_permission('roles.manage')
    and jsonb_typeof(candidate) = 'object'
    and public.role_permissions_valid(candidate)
    and not exists (
      select 1
      from jsonb_each(candidate) permission
      where permission.value = 'true'::jsonb
        and not public.has_permission(permission.key)
    );
$$;

create or replace function public.can_assign_role(candidate_role_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_permission('users.manage')
    and exists (
      select 1
      from public.roles r
      where r.id = candidate_role_id
        and (
          r.id <> '00000000-0000-4000-8000-000000000001'::uuid
          or exists (
            select 1
            from public.user_profiles actor
            where actor.user_id = auth.uid()
              and actor.role_id = '00000000-0000-4000-8000-000000000001'::uuid
          )
        )
        and not exists (
          select 1
          from jsonb_each(r.permissions) permission
          where permission.value = 'true'::jsonb
            and not public.has_permission(permission.key)
        )
    );
$$;

create or replace function public.can_assign_companies(
  candidate_companies text[],
  candidate_role_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_permission('users.manage')
    and candidate_companies is not null
    and cardinality(candidate_companies) > 0
    and array_position(candidate_companies, null) is null
    and candidate_companies <@ array['cenoura_tech_solutions', 'acegua_security']::text[]
    and case
      when candidate_role_id = '00000000-0000-4000-8000-000000000001'::uuid then
        cardinality(candidate_companies) = 2
        and candidate_companies @> array['cenoura_tech_solutions', 'acegua_security']::text[]
        and exists (
          select 1
          from public.user_profiles actor
          where actor.user_id = auth.uid()
            and actor.role_id = '00000000-0000-4000-8000-000000000001'::uuid
        )
      else exists (
        select 1
        from public.user_profiles actor
        where actor.user_id = auth.uid()
          and (
            actor.role_id = '00000000-0000-4000-8000-000000000001'::uuid
            or candidate_companies <@ actor.companies
          )
      )
    end;
$$;

create or replace function public.can_assign_user_exception_access(
  candidate_role_id uuid,
  candidate_access boolean
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_permission('users.manage')
    and (
      not candidate_access
      or (
        public.has_permission('orders.complete')
        and public.has_permission('orders.complete_with_exception')
        and exists (
          select 1
          from public.roles r
          where r.id = candidate_role_id
            and (r.permissions -> 'orders.complete') = 'true'::jsonb
        )
      )
    );
$$;

drop function if exists public.create_team_user_profile(uuid, text, text, uuid, uuid);
drop function if exists public.create_team_user_profile(uuid, text, text, uuid, text[], uuid);
create or replace function public.create_team_user_profile(
  p_user_id uuid,
  p_full_name text,
  p_email text,
  p_role_id uuid,
  p_companies text[],
  p_can_complete_orders_with_exception boolean,
  p_actor_user_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_role_id uuid;
  actor_permissions jsonb;
  actor_companies text[];
  actor_can_complete_with_exception boolean;
  target_permissions jsonb;
begin
  select r.id, r.permissions, up.companies, up.can_complete_orders_with_exception
  into actor_role_id, actor_permissions, actor_companies, actor_can_complete_with_exception
  from public.user_profiles up
  join public.roles r on r.id = up.role_id
  where up.user_id = p_actor_user_id;

  if actor_permissions is null
    or (
      actor_role_id is distinct from '00000000-0000-4000-8000-000000000001'::uuid
      and (actor_permissions -> 'users.manage') is distinct from 'true'::jsonb
    ) then
    raise exception using errcode = '42501', message = 'Permission denied: users.manage';
  end if;

  select permissions into target_permissions
  from public.roles
  where id = p_role_id;

  if target_permissions is null then
    raise exception 'The selected role does not exist.';
  end if;

  if actor_role_id is distinct from '00000000-0000-4000-8000-000000000001'::uuid
    and p_role_id = '00000000-0000-4000-8000-000000000001'::uuid then
    raise exception using errcode = '42501', message = 'Only Developer can assign the Developer role.';
  end if;

  if p_companies is null
    or cardinality(p_companies) = 0
    or array_position(p_companies, null) is not null
    or not (p_companies <@ array['cenoura_tech_solutions', 'acegua_security']::text[])
    or (
      p_role_id = '00000000-0000-4000-8000-000000000001'::uuid
      and (
        cardinality(p_companies) <> 2
        or not (p_companies @> array['cenoura_tech_solutions', 'acegua_security']::text[])
      )
    )
    or (
      actor_role_id is distinct from '00000000-0000-4000-8000-000000000001'::uuid
      and not (p_companies <@ actor_companies)
    ) then
    raise exception using errcode = '42501', message = 'The selected companies are not assignable by this user.';
  end if;

  if exists (
    select 1
    from jsonb_each(target_permissions) permission
    where permission.value = 'true'::jsonb
      and actor_role_id is distinct from '00000000-0000-4000-8000-000000000001'::uuid
      and (actor_permissions -> permission.key) is distinct from 'true'::jsonb
      and not (
        permission.key = 'orders.complete_with_exception'
        and (actor_permissions -> 'orders.complete') = 'true'::jsonb
        and actor_can_complete_with_exception
      )
  ) then
    raise exception using errcode = '42501', message = 'Cannot assign permissions the creator does not have.';
  end if;

  if coalesce(p_can_complete_orders_with_exception, false)
    and (
      (target_permissions -> 'orders.complete') is distinct from 'true'::jsonb
      or (
        actor_role_id is distinct from '00000000-0000-4000-8000-000000000001'::uuid
        and (
          (actor_permissions -> 'orders.complete') is distinct from 'true'::jsonb
          or (
            (actor_permissions -> 'orders.complete_with_exception') is distinct from 'true'::jsonb
            and not actor_can_complete_with_exception
          )
        )
      )
    ) then
    raise exception using errcode = '42501', message = 'Cannot assign individual order completion exceptions.';
  end if;

  insert into public.user_profiles (
    user_id, full_name, email, role_id, companies, can_complete_orders_with_exception
  )
  values (
    p_user_id, p_full_name, p_email, p_role_id, p_companies,
    coalesce(p_can_complete_orders_with_exception, false)
  );
end;
$$;

create or replace function public.guard_service_order_update()
returns trigger
language plpgsql
security invoker
set search_path = public, auth
as $$
declare
  completion_transition boolean;
  override_requested boolean := false;
  signature_changed boolean;
  signature_only_change boolean;
begin
  completion_transition := old.status is distinct from 'concluida' and new.status = 'concluida';
  signature_changed :=
    (new.client_signature, new.client_signer_name, new.client_signed_at)
      is distinct from
    (old.client_signature, old.client_signer_name, old.client_signed_at);

  if signature_changed then
    if new.client_signature <> ''
      and (
        not starts_with(
          new.client_signature,
          'storage:' || new.company || '/' || new.id || '/signature/'
        )
        or split_part(new.client_signature, '/', 5) <> ''
        or split_part(new.client_signature, '/', 4) = ''
      ) then
      raise exception 'Client signature path does not belong to this service order.';
    end if;

    if old.client_signature <> '' and not public.has_permission('orders.edit') then
      raise exception using errcode = '42501',
        message = 'Permission denied: orders.edit is required to replace or remove a client signature';
    end if;

    if old.client_signature = ''
      and not public.has_permission('orders.edit')
      and not public.has_permission('orders.complete') then
      raise exception using errcode = '42501',
        message = 'Permission denied: orders.complete is required to collect a client signature';
    end if;
  end if;

  if completion_transition then
    if not public.has_permission('orders.complete') then
      raise exception using errcode = '42501', message = 'Permission denied: orders.complete';
    end if;

    override_requested := length(btrim(new.completion_override_reason)) > 0;
    if override_requested then
      if not public.has_permission('orders.complete_with_exception') then
        raise exception using errcode = '42501', message = 'Permission denied: orders.complete_with_exception';
      end if;
      if length(btrim(new.completion_override_reason)) < 10 then
        raise exception 'An exception justification must contain at least 10 characters.';
      end if;
    elsif length(btrim(new.work_performed)) = 0 then
      raise exception 'Service report is required to complete an order.';
    end if;
  elsif new.status = 'concluida' then
    new.completion_override_reason := old.completion_override_reason;
  else
    new.completion_override_reason := '';
  end if;

  if public.has_permission('orders.edit') then
    return new;
  end if;

  if public.has_permission('orders.complete')
    and completion_transition
    and (new.id, new.client, new.service, new.date, new.scheduled_time, new.value, new.arrival_notes, new.arrival_photos)
      is not distinct from
      (old.id, old.client, old.service, old.date, old.scheduled_time, old.value, old.arrival_notes, old.arrival_photos)
    and (override_requested or length(btrim(new.work_performed)) > 0) then
    return new;
  end if;

  -- Quem conclui OS pode coletar a primeira assinatura mesmo depois da
  -- conclusão, desde que nenhum outro dado da ordem seja alterado.
  signature_only_change := signature_changed
    and old.client_signature = ''
    and (to_jsonb(new)
      - 'client_signature' - 'client_signer_name' - 'client_signed_at'
      - 'completion_override_reason' - 'updated_at')
      is not distinct from
      (to_jsonb(old)
      - 'client_signature' - 'client_signer_name' - 'client_signed_at'
      - 'completion_override_reason' - 'updated_at');

  if public.has_permission('orders.complete') and signature_only_change then
    return new;
  end if;

  raise exception 'Permission denied: order edit';
end;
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
      and (new.service_address, new.assigned_technician, new.scheduled_time)
        is distinct from (old.service_address, old.assigned_technician, old.scheduled_time) then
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

create or replace function public.reject_service_order_override_on_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if length(btrim(new.completion_override_reason)) > 0 then
    raise exception 'Completion exceptions can only be recorded while completing an existing order.';
  end if;
  return new;
end;
$$;

create or replace function public.reject_client_signature_on_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.client_signature <> ''
    or new.client_signer_name <> ''
    or new.client_signed_at is not null then
    raise exception 'Client signature can only be collected on an existing service order.';
  end if;
  return new;
end;
$$;

create or replace function public.record_service_order_completion_override()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_name text;
  skipped text[];
begin
  if new.status <> 'concluida'
    or old.status is not distinct from new.status
    or length(btrim(new.completion_override_reason)) = 0 then
    return new;
  end if;

  select coalesce(nullif(up.full_name, ''), nullif(up.email, ''), auth.uid()::text)
  into actor_name
  from public.user_profiles up
  where up.user_id = auth.uid();
  if actor_name is null then
    raise exception 'Could not identify the Developer recording this completion exception.';
  end if;

  select coalesce(array_agg(requirement), array[]::text[])
  into skipped
  from (values
    ('arrival_notes', length(btrim(new.arrival_notes)) = 0),
    ('work_performed', length(btrim(new.work_performed)) = 0),
    ('arrival_photos', jsonb_array_length(new.arrival_photos) = 0),
    ('exit_photos', jsonb_array_length(new.exit_photos) = 0)
  ) as requirements(requirement, is_missing)
  where is_missing;

  insert into public.service_order_completion_overrides (
    service_order_id, company, actor_user_id, actor_name, reason, skipped_requirements
  )
  values (
    new.id, new.company, auth.uid(), actor_name, btrim(new.completion_override_reason), skipped
  );
  return new;
end;
$$;

drop trigger if exists service_orders_reject_override_on_insert on public.service_orders;
create trigger service_orders_reject_override_on_insert before insert on public.service_orders
for each row execute function public.reject_service_order_override_on_insert();

drop trigger if exists service_orders_reject_client_signature_on_insert
  on public.service_orders;
create trigger service_orders_reject_client_signature_on_insert
before insert on public.service_orders
for each row execute function public.reject_client_signature_on_insert();

drop trigger if exists service_orders_permission_guard on public.service_orders;
create trigger service_orders_permission_guard before update on public.service_orders
for each row execute function public.guard_service_order_update();

drop trigger if exists service_orders_quote_conversion_guard on public.service_orders;
create trigger service_orders_quote_conversion_guard
before insert or update or delete on public.service_orders
for each row execute function public.guard_service_order_quote_conversion();

drop trigger if exists service_orders_materialize_quote_items on public.service_orders;
create trigger service_orders_materialize_quote_items
after insert on public.service_orders
for each row execute function public.materialize_service_order_quote_items();

drop trigger if exists service_orders_client_insert_permission_guard on public.service_orders;
create trigger service_orders_client_insert_permission_guard before insert on public.service_orders
for each row execute function public.guard_service_order_client_link();

drop trigger if exists service_orders_client_update_permission_guard on public.service_orders;
create trigger service_orders_client_update_permission_guard before update of client_id on public.service_orders
for each row execute function public.guard_service_order_client_link();

drop trigger if exists service_orders_completion_override_audit on public.service_orders;
create trigger service_orders_completion_override_audit after update of status on public.service_orders
for each row execute function public.record_service_order_completion_override();

alter table public.clients enable row level security;
alter table public.catalog_items enable row level security;
alter table public.service_order_items enable row level security;
alter table public.service_order_item_financials enable row level security;
alter table public.service_orders enable row level security;
alter table public.service_order_completion_overrides enable row level security;
alter table public.financial_transactions enable row level security;
alter table public.roles enable row level security;
alter table public.user_profiles enable row level security;

drop policy if exists "Team members can manage clients" on public.clients;
drop policy if exists "Clients are viewable by permitted team members" on public.clients;
create policy "Clients are viewable by permitted team members" on public.clients
for select to authenticated using (public.has_permission('clients.view') and public.has_company_access(company));
drop policy if exists "Permitted team members can create clients" on public.clients;
create policy "Permitted team members can create clients" on public.clients
for insert to authenticated with check (public.has_permission('clients.create') and public.has_company_access(company));
drop policy if exists "Permitted team members can edit clients" on public.clients;
create policy "Permitted team members can edit clients" on public.clients
for update to authenticated using (public.has_permission('clients.edit') and public.has_company_access(company))
with check (public.has_permission('clients.edit') and public.has_company_access(company));
drop policy if exists "Permitted team members can delete clients" on public.clients;
create policy "Permitted team members can delete clients" on public.clients
for delete to authenticated using (public.has_permission('clients.delete') and public.has_company_access(company));

drop policy if exists "Team members can manage catalog" on public.catalog_items;
drop policy if exists "Catalog is viewable by permitted team members" on public.catalog_items;
create policy "Catalog is viewable by permitted team members" on public.catalog_items
for select to authenticated using (
  public.has_permission('catalog.view')
  and public.has_company_access(company)
);
drop policy if exists "Permitted team members can create catalog items" on public.catalog_items;
create policy "Permitted team members can create catalog items" on public.catalog_items
for insert to authenticated with check (
  public.has_permission('catalog.create')
  and public.has_company_access(company)
);
drop policy if exists "Permitted team members can edit catalog items" on public.catalog_items;
create policy "Permitted team members can edit catalog items" on public.catalog_items
for update to authenticated using (
  (public.has_permission('catalog.edit') or public.has_permission('catalog.delete'))
  and public.has_company_access(company)
)
with check (
  (public.has_permission('catalog.edit') or public.has_permission('catalog.delete'))
  and public.has_company_access(company)
);
drop policy if exists "Permitted team members can delete catalog items" on public.catalog_items;
drop policy if exists "Only Developers can delete catalog items" on public.catalog_items;
create policy "Only Developers can delete catalog items" on public.catalog_items
for delete to authenticated using (
  public.is_developer()
  and public.has_company_access(company)
);

drop policy if exists "Team members can manage service orders" on public.service_orders;
drop policy if exists "Orders are viewable by permitted team members" on public.service_orders;
create policy "Orders are viewable by permitted team members" on public.service_orders
for select to authenticated using (
  public.has_permission('orders.view')
  and public.has_company_access(company)
);
drop policy if exists "Permitted team members can create orders" on public.service_orders;
create policy "Permitted team members can create orders" on public.service_orders
for insert to authenticated with check (
  public.has_permission('orders.create')
  and public.has_company_access(company)
  and (status <> 'concluida' or (public.has_permission('orders.complete') and length(btrim(work_performed)) > 0))
);
drop policy if exists "Permitted team members can edit orders" on public.service_orders;
create policy "Permitted team members can edit orders" on public.service_orders
for update to authenticated using (
  (public.has_permission('orders.edit') or public.has_permission('orders.complete'))
  and public.has_company_access(company)
)
with check (
  (public.has_permission('orders.edit') or public.has_permission('orders.complete'))
  and public.has_company_access(company)
);
drop policy if exists "Permitted team members can delete orders" on public.service_orders;
create policy "Permitted team members can delete orders" on public.service_orders
for delete to authenticated using (
  public.has_permission('orders.delete')
  and public.has_company_access(company)
);

drop policy if exists "Order completion exception history is viewable by permitted team members" on public.service_order_completion_overrides;
create policy "Order completion exception history is viewable by permitted team members" on public.service_order_completion_overrides
for select to authenticated using (
  public.has_permission('orders.view')
  and public.has_company_access(company)
);

drop policy if exists "Financial transactions are viewable by permitted team members" on public.financial_transactions;
create policy "Financial transactions are viewable by permitted team members" on public.financial_transactions
for select to authenticated using (
  public.has_permission('finance.view')
  and public.has_company_access(company)
);
drop policy if exists "Permitted team members can create financial transactions" on public.financial_transactions;
create policy "Permitted team members can create financial transactions" on public.financial_transactions
for insert to authenticated with check (
  public.has_permission('finance.create')
  and public.has_company_access(company)
);
drop policy if exists "Permitted team members can edit financial transactions" on public.financial_transactions;
create policy "Permitted team members can edit financial transactions" on public.financial_transactions
for update to authenticated using (
  public.has_permission('finance.edit')
  and public.has_company_access(company)
)
with check (
  public.has_permission('finance.edit')
  and public.has_company_access(company)
);
drop policy if exists "Permitted team members can delete financial transactions" on public.financial_transactions;
create policy "Permitted team members can delete financial transactions" on public.financial_transactions
for delete to authenticated using (
  public.has_permission('finance.delete')
  and public.has_company_access(company)
);

drop policy if exists "Team members can view roles" on public.roles;
create policy "Team members can view roles" on public.roles
for select to authenticated using (
  public.is_developer()
  or (
    id <> '00000000-0000-4000-8000-000000000001'::uuid
    and (
      id in (select up.role_id from public.user_profiles up where up.user_id = auth.uid())
      or public.has_permission('team.view')
      or public.has_permission('users.manage')
      or public.has_permission('users.delete')
      or public.has_permission('roles.manage')
      or public.has_permission('roles.delete')
    )
  )
);
drop policy if exists "Permitted team members can create roles" on public.roles;
create policy "Permitted team members can create roles" on public.roles
for insert to authenticated with check (
  not is_system and public.permissions_are_subset(permissions)
);
drop policy if exists "Permitted team members can edit non-system roles" on public.roles;
create policy "Permitted team members can edit non-system roles" on public.roles
for update to authenticated using (
  not is_system
  and public.has_permission('roles.manage')
  and not exists (
    select 1 from public.user_profiles up
    where up.role_id = roles.id and up.user_id = auth.uid()
  )
)
with check (
  not is_system and public.permissions_are_subset(permissions)
);
drop policy if exists "Permitted team members can delete non-system roles" on public.roles;
create policy "Permitted team members can delete non-system roles" on public.roles
for delete to authenticated using (
  not is_system and public.has_permission('roles.delete')
);

drop policy if exists "Team members can view permitted profiles" on public.user_profiles;
create policy "Team members can view permitted profiles" on public.user_profiles
for select to authenticated using (
  (
    user_id = auth.uid()
    or public.has_permission('team.view')
    or public.has_permission('users.manage')
    or public.has_permission('users.delete')
  )
  and (
    role_id <> '00000000-0000-4000-8000-000000000001'::uuid
    or public.is_developer()
  )
);
drop policy if exists "Permitted team members can assign roles" on public.user_profiles;
create policy "Permitted team members can assign roles" on public.user_profiles
for update to authenticated using (
  user_id <> auth.uid()
  and public.has_permission('users.manage')
  and (role_id <> '00000000-0000-4000-8000-000000000001'::uuid or public.is_developer())
)
with check (
  public.can_assign_role(role_id)
  and public.can_assign_companies(companies, role_id)
  and public.can_assign_user_exception_access(role_id, can_complete_orders_with_exception)
);

revoke all on public.roles, public.user_profiles from anon, authenticated;
revoke all on public.financial_transactions from anon;
revoke all on public.service_order_completion_overrides from public, anon, authenticated;
revoke all on public.service_order_items, public.service_order_item_financials from public, anon, authenticated;
revoke select on public.catalog_items from public, anon, authenticated;
grant select, insert, update, delete on public.roles to authenticated;
grant select, update on public.user_profiles to authenticated;
grant select on public.roles, public.user_profiles to service_role;
grant select, insert, update, delete on public.clients, public.service_orders to authenticated;
grant insert, update, delete on public.catalog_items to authenticated;
revoke select (cost_price) on public.catalog_items from public, anon, authenticated;
grant select (id, company) on public.catalog_items to authenticated;
grant select, insert, update, delete on public.financial_transactions to authenticated;
grant select on public.service_order_completion_overrides to authenticated;
revoke all on function public.has_permission(text) from public, anon;
revoke all on function public.is_developer() from public, anon;
revoke all on function public.has_company_access(text) from public, anon;
revoke all on function public.guard_service_order_client_link() from public, anon, authenticated;
revoke all on function public.guard_catalog_item_update() from public, anon, authenticated;
revoke all on function public.prevent_catalog_item_delete() from public, anon, authenticated;
revoke all on function public.list_catalog_items() from public, anon;
revoke all on function public.list_service_order_items() from public, anon;
revoke all on function public.add_service_order_item(text, text, text, numeric, text) from public, anon;
revoke all on function public.update_service_order_item(text, numeric, text, text) from public, anon;
revoke all on function public.delete_service_order_item(text) from public, anon, authenticated;
revoke all on function public.restore_service_order_item_snapshot(text, text, text, text, text, text, text, text, numeric, numeric, text, text, numeric, numeric) from public, anon;
revoke all on function public.materialize_service_order_quote_items() from public, anon, authenticated;
revoke all on function public.set_service_order_item_updated_at() from public, anon, authenticated;
revoke all on function public.guard_service_order_quote_conversion() from public, anon, authenticated;
revoke all on function public.guard_financial_transaction_client_link() from public, anon, authenticated;
revoke all on function public.reject_service_order_override_on_insert() from public, anon, authenticated;
revoke all on function public.record_service_order_completion_override() from public, anon, authenticated;
revoke all on function public.enforce_financial_transaction_company() from public, anon, authenticated;
revoke all on function public.sync_financial_transactions_company() from public, anon, authenticated;
revoke all on function public.permissions_are_subset(jsonb) from public, anon;
revoke all on function public.can_assign_role(uuid) from public, anon;
revoke all on function public.can_assign_companies(text[], uuid) from public, anon;
revoke all on function public.can_assign_user_exception_access(uuid, boolean) from public, anon;
revoke all on function public.create_team_user_profile(uuid, text, text, uuid, text[], boolean, uuid) from public, anon, authenticated;
grant execute on function public.has_permission(text) to authenticated;
grant execute on function public.is_developer() to authenticated;
grant execute on function public.has_company_access(text) to authenticated;
grant execute on function public.list_catalog_items() to authenticated;
grant execute on function public.list_service_order_items() to authenticated;
grant execute on function public.add_service_order_item(text, text, text, numeric, text) to authenticated;
grant execute on function public.update_service_order_item(text, numeric, text, text) to authenticated;
grant execute on function public.delete_service_order_item(text) to authenticated;
grant execute on function public.restore_service_order_item_snapshot(text, text, text, text, text, text, text, text, numeric, numeric, text, text, numeric, numeric) to authenticated;
grant execute on function public.permissions_are_subset(jsonb) to authenticated;
grant execute on function public.can_assign_role(uuid) to authenticated;
grant execute on function public.can_assign_companies(text[], uuid) to authenticated;
grant execute on function public.can_assign_user_exception_access(uuid, boolean) to authenticated;

create table if not exists public.financial_wallets (
  id text primary key,
  company text not null check (company in ('cenoura_tech_solutions', 'acegua_security')),
  name text not null check (length(btrim(name)) between 1 and 80),
  description text not null default '' check (length(description) <= 200),
  kind text not null default '' check (length(kind) <= 40),
  currency text not null check (currency in ('BRL', 'UYU')),
  icon text not null default '' check (length(icon) <= 8),
  color text not null default '#a40a10' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  opening_balance numeric(14, 2) not null default 0,
  opening_date date not null,
  status text not null default 'active' check (status in ('active', 'archived')),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, company, currency)
);

create table if not exists public.financial_exchange_rates (
  id text primary key,
  company text not null check (company in ('cenoura_tech_solutions', 'acegua_security')),
  source_currency text not null default 'BRL' check (source_currency = 'BRL'),
  target_currency text not null default 'UYU' check (target_currency = 'UYU'),
  rate numeric(14, 6) not null check (rate > 0),
  effective_at date not null,
  created_by_name text not null default '',
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.financial_transfers (
  id text primary key,
  request_id uuid not null unique,
  company text not null check (company in ('cenoura_tech_solutions', 'acegua_security')),
  transfer_type text not null default 'transfer' check (transfer_type in ('transfer', 'reversal')),
  source_wallet_id text not null,
  destination_wallet_id text not null,
  source_currency text not null check (source_currency in ('BRL', 'UYU')),
  destination_currency text not null check (destination_currency in ('BRL', 'UYU')),
  source_amount numeric(14, 2) not null check (source_amount > 0),
  destination_amount numeric(14, 2) not null check (destination_amount > 0),
  fee_amount numeric(14, 2) not null default 0 check (fee_amount >= 0),
  fx_snapshot_rate numeric(14, 6),
  fx_snapshot_effective_at date,
  fx_rate_overridden boolean not null default false,
  fx_override_reason text not null default '' check (length(fx_override_reason) <= 500),
  transfer_date date not null,
  transferred_at timestamptz not null,
  description text not null check (length(btrim(description)) between 1 and 500),
  status text not null default 'completed' check (status in ('completed', 'reversed')),
  reversal_of text unique references public.financial_transfers (id) on delete restrict,
  reversal_id text references public.financial_transfers (id) on delete restrict,
  reversal_reason text not null default '' check (length(reversal_reason) <= 500),
  reversed_at timestamptz,
  reversed_by uuid references auth.users (id) on delete set null,
  reversed_by_name text not null default '',
  created_by uuid references auth.users (id) on delete set null,
  created_by_name text not null default '',
  created_at timestamptz not null default now(),
  check (source_wallet_id <> destination_wallet_id),
  constraint financial_transfers_source_wallet_company_currency_fkey
    foreign key (source_wallet_id, company, source_currency)
    references public.financial_wallets (id, company, currency) on delete restrict,
  constraint financial_transfers_destination_wallet_company_currency_fkey
    foreign key (destination_wallet_id, company, destination_currency)
    references public.financial_wallets (id, company, currency) on delete restrict,
  check (
    (transfer_type = 'transfer' and reversal_of is null)
    or (
      transfer_type = 'reversal'
      and reversal_of is not null
      and fee_amount = 0
      and length(btrim(reversal_reason)) between 10 and 500
    )
  ),
  constraint financial_transfers_reversal_status_check check (
    (
      status = 'completed'
      and reversal_id is null
      and reversed_at is null
      and reversed_by is null
      and (transfer_type = 'reversal' or reversal_reason = '')
    )
    or (
      status = 'reversed'
      and transfer_type = 'transfer'
      and reversal_id is not null
      and reversed_at is not null
      and length(btrim(reversed_by_name)) > 0
      and length(btrim(reversal_reason)) between 10 and 500
    )
  ),
  check (
    (transfer_type = 'reversal' and not fx_rate_overridden and fx_override_reason = '')
    or (
      transfer_type = 'transfer'
      and (
        (fx_rate_overridden and length(btrim(fx_override_reason)) between 10 and 500)
        or (not fx_rate_overridden and fx_override_reason = '')
      )
    )
  ),
  check (
    (
      source_currency = destination_currency
      and source_amount = destination_amount
      and fx_snapshot_rate is null
      and fx_snapshot_effective_at is null
      and not fx_rate_overridden
    )
    or (
      source_currency <> destination_currency
      and fx_snapshot_rate is not null
      and fx_snapshot_rate > 0
      and fx_snapshot_effective_at is not null
      and (
        transfer_type = 'reversal'
        or destination_amount = round(
          case
            when source_currency = 'BRL' then source_amount * fx_snapshot_rate
            else source_amount / fx_snapshot_rate
          end,
          2
        )
      )
    )
  )
);

create index if not exists financial_wallets_company_status_idx
  on public.financial_wallets (company, status, name);
create index if not exists financial_exchange_rates_company_effective_idx
  on public.financial_exchange_rates (company, effective_at desc, created_at desc);
create index if not exists financial_transfers_company_date_idx
  on public.financial_transfers (company, transfer_date desc, transferred_at desc);
create index if not exists financial_transfers_source_wallet_idx
  on public.financial_transfers (source_wallet_id, transfer_date desc);
create index if not exists financial_transfers_destination_wallet_idx
  on public.financial_transfers (destination_wallet_id, transfer_date desc);

alter table if exists public.accounts_receivable_payments
  add column if not exists wallet_id text references public.financial_wallets (id) on delete restrict;

alter table public.financial_transactions
  add column if not exists financial_transfer_id text references public.financial_transfers (id) on delete restrict,
  add column if not exists wallet_id text,
  add column if not exists currency text not null default 'BRL',
  add column if not exists fx_snapshot_rate numeric(14, 6),
  add column if not exists fx_snapshot_effective_at date;

alter table public.financial_transactions
  drop constraint if exists financial_transactions_currency_check,
  drop constraint if exists financial_transactions_fx_snapshot_check,
  drop constraint if exists financial_transactions_wallet_company_currency_fkey,
  add constraint financial_transactions_currency_check check (currency in ('BRL', 'UYU')),
  add constraint financial_transactions_fx_snapshot_check check (
    (currency = 'BRL' and fx_snapshot_rate is null and fx_snapshot_effective_at is null)
    or (
      currency = 'UYU'
      and wallet_id is not null
      and fx_snapshot_rate is not null
      and fx_snapshot_rate > 0
      and fx_snapshot_effective_at is not null
    )
  ),
  add constraint financial_transactions_wallet_company_currency_fkey
    foreign key (wallet_id, company, currency)
    references public.financial_wallets (id, company, currency)
    on delete restrict;

create index if not exists financial_transactions_wallet_date_idx
  on public.financial_transactions (wallet_id, transaction_date desc);
create unique index if not exists financial_transactions_transfer_fee_unique_idx
  on public.financial_transactions (financial_transfer_id)
  where financial_transfer_id is not null;

create or replace function public.guard_active_financial_wallet()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  wallet_status text;
  applied_rate numeric(14, 6);
  applied_rate_date date;
begin
  if new.wallet_id is null then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.wallet_id is not distinct from old.wallet_id then
    return new;
  end if;
  select status into wallet_status
  from public.financial_wallets
  where id = new.wallet_id and company = new.company and currency = new.currency;
  if wallet_status is distinct from 'active' then
    raise exception 'A carteira não existe, está arquivada ou pertence a outra empresa/moeda.'
      using errcode = '23514';
  end if;
  if new.currency = 'UYU' and new.financial_transfer_id is null then
    select rate, effective_at into applied_rate, applied_rate_date
    from public.financial_exchange_rates
    where company = new.company
      and effective_at <= new.transaction_date
    order by effective_at desc, created_at desc
    limit 1;
    if applied_rate is null
      or new.fx_snapshot_rate is distinct from applied_rate
      or new.fx_snapshot_effective_at is distinct from applied_rate_date then
      raise exception 'O snapshot cambial não corresponde à cotação vigente na data do lançamento.'
        using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists financial_transactions_require_active_wallet on public.financial_transactions;
create trigger financial_transactions_require_active_wallet
before insert or update of wallet_id, company, currency, transaction_date, fx_snapshot_rate, fx_snapshot_effective_at
on public.financial_transactions
for each row execute function public.guard_active_financial_wallet();
drop trigger if exists financial_wallets_set_updated_at on public.financial_wallets;
create trigger financial_wallets_set_updated_at before update on public.financial_wallets
for each row execute function public.set_updated_at();

alter table public.financial_wallets enable row level security;
alter table public.financial_exchange_rates enable row level security;
alter table public.financial_transfers enable row level security;
drop policy if exists "Financial transfers are viewable by permitted team members" on public.financial_transfers;
create policy "Financial transfers are viewable by permitted team members" on public.financial_transfers
for select to authenticated using (
  public.has_permission('finance.view') and public.has_company_access(company)
);
drop policy if exists "Financial wallets are viewable by permitted team members" on public.financial_wallets;
create policy "Financial wallets are viewable by permitted team members" on public.financial_wallets
for select to authenticated using (public.has_permission('finance.view') and public.has_company_access(company));
drop policy if exists "Permitted team members can create financial wallets" on public.financial_wallets;
create policy "Permitted team members can create financial wallets" on public.financial_wallets
for insert to authenticated with check (
  public.has_permission('finance.create')
  and public.has_company_access(company)
  and (created_by is null or created_by = auth.uid())
);
drop policy if exists "Permitted team members can edit financial wallets" on public.financial_wallets;
create policy "Permitted team members can edit financial wallets" on public.financial_wallets
for update to authenticated using (
  public.has_permission('finance.edit') and public.has_company_access(company)
) with check (
  public.has_permission('finance.edit') and public.has_company_access(company)
);
drop policy if exists "Exchange rates are viewable by permitted team members" on public.financial_exchange_rates;
create policy "Exchange rates are viewable by permitted team members" on public.financial_exchange_rates
for select to authenticated using (
  public.has_permission('finance.view') and public.has_company_access(company)
);
drop policy if exists "Permitted team members can add exchange rates" on public.financial_exchange_rates;
create policy "Permitted team members can add exchange rates" on public.financial_exchange_rates
for insert to authenticated with check (
  public.has_permission('finance.edit')
  and public.has_company_access(company)
  and (created_by is null or created_by = auth.uid())
);

revoke all on public.financial_wallets, public.financial_exchange_rates, public.financial_transfers from public, anon, authenticated;
grant select, insert, update on public.financial_wallets to authenticated;
grant select, insert on public.financial_exchange_rates to authenticated;
grant select on public.financial_transfers to authenticated;
revoke all on function public.guard_active_financial_wallet() from public, anon, authenticated;
grant execute on function public.has_permission(text) to service_role;
grant execute on function public.permissions_are_subset(jsonb) to service_role;
grant execute on function public.can_assign_role(uuid) to service_role;
grant execute on function public.create_team_user_profile(uuid, text, text, uuid, text[], boolean, uuid) to service_role;

-- Fotos das ordens de serviço no Supabase Storage (v1.16.0).
-- Antes: base64 dentro de service_orders.arrival_photos/exit_photos (jsonb).
-- Agora: arquivo no bucket privado abaixo e referência "storage:<caminho>"
-- no mesmo campo jsonb. Caminho: <empresa>/<ordem>/<arrival|exit>/<arquivo>.jpg
-- A primeira pasta é a chave da empresa (cenoura_tech_solutions /
-- acegua_security), o que permite amarrar as políticas ao acesso por
-- empresa e às permissões de ordens já existentes. Nada público: a
-- exibição usa URL assinada gerada pelo cliente autenticado.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'service-order-photos',
  'service-order-photos',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Order photos are viewable by permitted team members" on storage.objects;
create policy "Order photos are viewable by permitted team members" on storage.objects
for select to authenticated using (
  bucket_id = 'service-order-photos'
  and public.has_permission('orders.view')
  and public.has_company_access(split_part(name, '/', 1))
);

drop policy if exists "Permitted team members can upload order photos" on storage.objects;
create policy "Permitted team members can upload order photos" on storage.objects
for insert to authenticated with check (
  bucket_id = 'service-order-photos'
  and (public.has_permission('orders.edit') or public.has_permission('orders.complete'))
  and public.has_company_access(split_part(name, '/', 1))
);

drop policy if exists "Permitted team members can replace order photos" on storage.objects;
create policy "Permitted team members can replace order photos" on storage.objects
for update to authenticated using (
  bucket_id = 'service-order-photos'
  and (public.has_permission('orders.edit') or public.has_permission('orders.complete'))
  and public.has_company_access(split_part(name, '/', 1))
) with check (
  bucket_id = 'service-order-photos'
  and (public.has_permission('orders.edit') or public.has_permission('orders.complete'))
  and public.has_company_access(split_part(name, '/', 1))
);

drop policy if exists "Permitted team members can delete order photos" on storage.objects;
create policy "Permitted team members can delete order photos" on storage.objects
for delete to authenticated using (
  bucket_id = 'service-order-photos'
  and (public.has_permission('orders.edit') or public.has_permission('orders.complete'))
  and public.has_company_access(split_part(name, '/', 1))
);
-- Fotos dos itens do catálogo/estoque no Supabase Storage (v1.17.0).
-- Antes: base64 dentro de catalog_items.image (text).
-- Agora: arquivo no bucket privado abaixo e referência "storage:<caminho>"
-- no mesmo campo. Caminho: <empresa>/<item>/<arquivo>.jpg
-- A primeira pasta é a chave da empresa (cenoura_tech_solutions /
-- acegua_security), o que permite amarrar as políticas ao acesso por
-- empresa e às permissões de catálogo já existentes. Nada público: a
-- exibição usa URL assinada gerada pelo cliente autenticado. Fotos antigas
-- em base64 continuam exibindo e migram no primeiro acesso de quem tem
-- catalog.edit (ou no próximo salvamento do item).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'catalog-item-photos',
  'catalog-item-photos',
  false,
  1048576,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Catalog photos are viewable by permitted team members" on storage.objects;
create policy "Catalog photos are viewable by permitted team members" on storage.objects
for select to authenticated using (
  bucket_id = 'catalog-item-photos'
  and public.has_permission('catalog.view')
  and public.has_company_access(split_part(name, '/', 1))
);

drop policy if exists "Permitted team members can upload catalog photos" on storage.objects;
create policy "Permitted team members can upload catalog photos" on storage.objects
for insert to authenticated with check (
  bucket_id = 'catalog-item-photos'
  and (public.has_permission('catalog.create') or public.has_permission('catalog.edit'))
  and public.has_company_access(split_part(name, '/', 1))
);

drop policy if exists "Permitted team members can replace catalog photos" on storage.objects;
create policy "Permitted team members can replace catalog photos" on storage.objects
for update to authenticated using (
  bucket_id = 'catalog-item-photos'
  and public.has_permission('catalog.edit')
  and public.has_company_access(split_part(name, '/', 1))
) with check (
  bucket_id = 'catalog-item-photos'
  and public.has_permission('catalog.edit')
  and public.has_company_access(split_part(name, '/', 1))
);

drop policy if exists "Permitted team members can delete catalog photos" on storage.objects;
create policy "Permitted team members can delete catalog photos" on storage.objects
for delete to authenticated using (
  bucket_id = 'catalog-item-photos'
  and (public.has_permission('catalog.edit') or public.has_permission('catalog.delete'))
  and public.has_company_access(split_part(name, '/', 1))
);

-- Assinatura do cliente da OS no Supabase Storage (v1.18.0).
-- Imagem no bucket privado abaixo; no banco fica somente a referência
-- "storage:<empresa>/<ordem>/signature/<arquivo>" em client_signature,
-- com client_signer_name e client_signed_at na própria OS.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'service-order-signatures',
  'service-order-signatures',
  false,
  1048576,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Order signatures are viewable by permitted team members" on storage.objects;
create policy "Order signatures are viewable by permitted team members" on storage.objects
for select to authenticated using (
  bucket_id = 'service-order-signatures'
  and public.has_permission('orders.view')
  and public.has_company_access(split_part(name, '/', 1))
);

drop policy if exists "Permitted team members can upload order signatures" on storage.objects;
create policy "Permitted team members can upload order signatures" on storage.objects
for insert to authenticated with check (
  bucket_id = 'service-order-signatures'
  and (public.has_permission('orders.edit') or public.has_permission('orders.complete'))
  and public.has_company_access(split_part(name, '/', 1))
  and split_part(name, '/', 3) = 'signature'
);

drop policy if exists "Permitted team members can replace order signatures" on storage.objects;
create policy "Permitted team members can replace order signatures" on storage.objects
for update to authenticated using (
  bucket_id = 'service-order-signatures'
  and public.has_permission('orders.edit')
  and public.has_company_access(split_part(name, '/', 1))
) with check (
  bucket_id = 'service-order-signatures'
  and public.has_permission('orders.edit')
  and public.has_company_access(split_part(name, '/', 1))
  and split_part(name, '/', 3) = 'signature'
);

drop policy if exists "Permitted team members can delete order signatures" on storage.objects;
create policy "Permitted team members can delete order signatures" on storage.objects
for delete to authenticated using (
  bucket_id = 'service-order-signatures'
  and public.has_permission('orders.edit')
  and public.has_company_access(split_part(name, '/', 1))
);
