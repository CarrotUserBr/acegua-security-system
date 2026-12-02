begin;

revoke select (cost_price) on public.catalog_items from public, anon, authenticated;
grant select (id, company) on public.catalog_items to authenticated;

commit;
