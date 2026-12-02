begin;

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

revoke all on function public.is_developer() from public, anon;
grant execute on function public.is_developer() to authenticated;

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

revoke all on function public.prevent_catalog_item_delete() from public, anon, authenticated;

drop policy if exists "Permitted team members can delete catalog items" on public.catalog_items;
drop policy if exists "Only Developers can delete catalog items" on public.catalog_items;
create policy "Only Developers can delete catalog items" on public.catalog_items
for delete to authenticated using (
  public.is_developer()
  and public.has_company_access(company)
);

commit;
