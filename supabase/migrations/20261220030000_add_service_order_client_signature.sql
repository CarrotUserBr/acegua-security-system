-- Assinatura do cliente na ordem de serviço (v1.18.0).
-- A imagem fica no bucket privado service-order-signatures e o banco guarda
-- somente a referência "storage:<empresa>/<ordem>/signature/<arquivo>".
-- Nome de quem assinou e data/hora ficam na própria OS. A assinatura é
-- opcional: OS antigas e conclusões sem assinatura continuam válidas.

alter table public.service_orders
  add column if not exists client_signature text not null default '',
  add column if not exists client_signer_name text not null default '',
  add column if not exists client_signed_at timestamptz;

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

drop trigger if exists service_orders_reject_client_signature_on_insert
  on public.service_orders;
create trigger service_orders_reject_client_signature_on_insert
before insert on public.service_orders
for each row execute function public.reject_client_signature_on_insert();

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
