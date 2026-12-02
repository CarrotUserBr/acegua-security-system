begin;

-- Run as the project owner; the trigger is restored before the transaction commits.
alter table public.catalog_items disable trigger catalog_items_permission_guard;

update public.catalog_items
set is_active = false,
    updated_at = now()
where is_active is true;

alter table public.catalog_items enable trigger catalog_items_permission_guard;

commit;
