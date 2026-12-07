begin;

create table if not exists public.purchase_list_items (
  id uuid primary key,
  company text not null check (company in ('cenoura_tech_solutions', 'acegua_security')),
  name text not null check (length(btrim(name)) between 1 and 200),
  quantity numeric(12,3) not null check (quantity > 0 and quantity <> 'NaN'::numeric),
  unit text not null check (length(btrim(unit)) between 1 and 30),
  notes text not null default '' check (length(notes) <= 500),
  status text not null default 'pending' check (status in ('pending', 'purchased')),
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);

create index if not exists purchase_list_items_company_created_idx
  on public.purchase_list_items (company, created_at desc, id);

alter table public.purchase_list_items enable row level security;
drop policy if exists "Purchase list visible to stock users" on public.purchase_list_items;
create policy "Purchase list visible to stock users" on public.purchase_list_items
  for select to authenticated using (public.has_permission('stock.view') and public.has_company_access(company));
drop policy if exists "Purchase list insert by stock users" on public.purchase_list_items;
create policy "Purchase list insert by stock users" on public.purchase_list_items
  for insert to authenticated with check (
    public.has_permission('stock.view') and public.has_permission('stock.move')
    and public.has_company_access(company) and created_by = auth.uid() and status = 'pending'
  );
drop policy if exists "Purchase list status by stock users" on public.purchase_list_items;
create policy "Purchase list status by stock users" on public.purchase_list_items
  for update to authenticated using (
    public.has_permission('stock.view') and public.has_permission('stock.move') and public.has_company_access(company)
  ) with check (
    public.has_permission('stock.view') and public.has_permission('stock.move') and public.has_company_access(company)
  );

revoke all on public.purchase_list_items from public, anon, authenticated;
grant select on public.purchase_list_items to authenticated;
grant insert (id, company, name, quantity, unit, notes) on public.purchase_list_items to authenticated;
grant update (status) on public.purchase_list_items to authenticated;

commit;
