begin;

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
alter table public.clients drop constraint if exists clients_company_check;
alter table public.clients add constraint clients_company_check
  check (company in ('cenoura_tech_solutions', 'acegua_security'));
alter table public.clients drop constraint if exists clients_recovery_status_check;
alter table public.clients add constraint clients_recovery_status_check
  check (recovery_status in ('nao_contatado', 'contatado', 'aguardando_resposta',
    'interessado', 'recusou', 'sem_resposta', 'numero_invalido'));
alter table public.clients drop constraint if exists clients_recovery_history_check;
alter table public.clients add constraint clients_recovery_history_check
  check (jsonb_typeof(recovery_history) = 'array');
alter table public.clients drop constraint if exists clients_recovery_lengths_check;
alter table public.clients add constraint clients_recovery_lengths_check
  check (length(document_number) <= 24 and length(city) <= 100 and length(recovery_notes) <= 2000);

create index if not exists clients_company_active_idx on public.clients (company, is_active);

create or replace function public.audit_client_recovery()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_actor text;
  v_event text;
begin
  select coalesce(nullif(btrim(full_name), ''), nullif(btrim(email), ''), auth.uid()::text)
    into v_actor from public.user_profiles where user_id = auth.uid();
  v_actor := coalesce(v_actor, auth.uid()::text, 'Sistema');
  if tg_op = 'INSERT' then
    new.recovery_history := '[]'::jsonb;
    new.recovery_updated_at := null;
    if not new.is_active then
      v_event := 'inativado';
    end if;
  else
    if new.company is distinct from old.company then
      raise exception 'Não é permitido transferir o cadastro para outra empresa.';
    end if;
    new.recovery_history := old.recovery_history;
    new.recovery_updated_at := old.recovery_updated_at;
    if old.is_active is distinct from new.is_active then
      v_event := case when new.is_active then 'reativado' else 'inativado' end;
    elsif old.recovery_status is distinct from new.recovery_status
       or old.recovery_notes is distinct from new.recovery_notes then
      v_event := 'recuperacao';
    end if;
  end if;
  if v_event is not null then
    new.recovery_updated_at := now();
    new.recovery_history := new.recovery_history || jsonb_build_array(jsonb_build_object(
      'event', v_event, 'status', new.recovery_status, 'notes', new.recovery_notes,
      'at', now(), 'actor', v_actor, 'actorId', auth.uid()
    ));
  end if;
  return new;
end;
$$;

drop trigger if exists clients_recovery_audit on public.clients;
create trigger clients_recovery_audit before insert or update on public.clients
for each row execute function public.audit_client_recovery();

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

create or replace function public.import_inactive_clients(p_company text, p_rows jsonb)
returns integer language plpgsql security definer set search_path = ''
as $$
declare
  v_row jsonb;
  v_name text;
  v_document text;
  v_phone text;
  v_email text;
  v_count integer := 0;
begin
  if auth.uid() is null or not coalesce(public.has_permission('clients.create'), false)
    or not coalesce(public.has_permission('clients.view'), false) or not coalesce(public.has_company_access(p_company), false) then
    raise exception using errcode = '42501', message = 'Permission denied: client import';
  end if;
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 1 and 1000 then
    raise exception 'Importação deve conter entre 1 e 1000 clientes.';
  end if;
  lock table public.clients in share row exclusive mode;
  for v_row in select value from jsonb_array_elements(p_rows) loop
    v_name := btrim(coalesce(v_row->>'name', ''));
    v_document := regexp_replace(coalesce(v_row->>'documentNumber', ''), '[^0-9]', '', 'g');
    v_phone := regexp_replace(coalesce(v_row->>'phone', ''), '[^0-9]', '', 'g');
    v_email := lower(btrim(coalesce(v_row->>'email', '')));
    if length(v_name) not between 1 and 90 or (v_document <> '' and length(v_document) not in (11, 14))
      or length(coalesce(v_row->>'phone', '')) > 24 or length(v_email) > 120
      or length(coalesce(v_row->>'address', '')) > 150 or length(coalesce(v_row->>'city', '')) > 100
      or (v_email <> '' and v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')
      or coalesce(v_row->>'id', '') = '' then
      raise exception 'Dados inválidos na importação de clientes.';
    end if;
    if exists (select 1 from public.clients c where c.company = p_company and (
      (v_document <> '' and regexp_replace(c.document_number, '[^0-9]', '', 'g') = v_document)
      or (v_phone <> '' and regexp_replace(c.phone, '[^0-9]', '', 'g') = v_phone)
      or (v_email <> '' and lower(btrim(c.email)) = v_email)
      or lower(btrim(c.name)) = lower(v_name)
    )) then
      raise exception 'A importação contém cliente possivelmente duplicado. Atualize e revise a prévia.';
    end if;
    insert into public.clients (id, name, kind, phone, email, address, company, is_active, document_number, city)
    values (v_row->>'id', v_name, case when length(v_document) = 14 then 'pj' else 'pf' end,
      btrim(coalesce(v_row->>'phone', '')), v_email, btrim(coalesce(v_row->>'address', '')),
      p_company, false, v_document, btrim(coalesce(v_row->>'city', '')));
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;
revoke all on function public.import_inactive_clients(text, jsonb) from public, anon;
grant execute on function public.import_inactive_clients(text, jsonb) to authenticated;

commit;
