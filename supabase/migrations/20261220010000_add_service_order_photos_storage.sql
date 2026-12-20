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
