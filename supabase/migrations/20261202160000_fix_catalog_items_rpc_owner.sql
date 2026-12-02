begin;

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

commit;
