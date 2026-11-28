create table if not exists public.clients (
  id text primary key,
  name text not null,
  kind text not null check (kind in ('pf', 'pj')),
  phone text not null default '',
  email text not null default '',
  address text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.catalog_items (
  id text primary key,
  name text not null,
  kind text not null check (kind in ('servico', 'produto')),
  category text not null,
  price numeric(12, 2) not null default 0 check (price >= 0),
  description text not null default '',
  image text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.service_orders (
  id text primary key,
  client text not null,
  service text not null,
  date date not null,
  value numeric(12, 2) not null default 0 check (value >= 0),
  status text not null check (status in ('agendada', 'andamento', 'orcamento', 'concluida')),
  arrival_notes text not null default '',
  work_performed text not null default '',
  arrival_photos jsonb not null default '[]'::jsonb check (jsonb_typeof(arrival_photos) = 'array'),
  exit_photos jsonb not null default '[]'::jsonb check (jsonb_typeof(exit_photos) = 'array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists service_orders_date_idx on public.service_orders (date desc);
create index if not exists service_orders_status_idx on public.service_orders (status);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists clients_set_updated_at on public.clients;
create trigger clients_set_updated_at before update on public.clients
for each row execute function public.set_updated_at();

drop trigger if exists catalog_items_set_updated_at on public.catalog_items;
create trigger catalog_items_set_updated_at before update on public.catalog_items
for each row execute function public.set_updated_at();

drop trigger if exists service_orders_set_updated_at on public.service_orders;
create trigger service_orders_set_updated_at before update on public.service_orders
for each row execute function public.set_updated_at();

alter table public.clients enable row level security;
alter table public.catalog_items enable row level security;
alter table public.service_orders enable row level security;

drop policy if exists "Team members can manage clients" on public.clients;
create policy "Team members can manage clients" on public.clients
for all to authenticated using (true) with check (true);

drop policy if exists "Team members can manage catalog" on public.catalog_items;
create policy "Team members can manage catalog" on public.catalog_items
for all to authenticated using (true) with check (true);

drop policy if exists "Team members can manage service orders" on public.service_orders;
create policy "Team members can manage service orders" on public.service_orders
for all to authenticated using (true) with check (true);

grant select, insert, update, delete on public.clients to authenticated;
grant select, insert, update, delete on public.catalog_items to authenticated;
grant select, insert, update, delete on public.service_orders to authenticated;
