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
