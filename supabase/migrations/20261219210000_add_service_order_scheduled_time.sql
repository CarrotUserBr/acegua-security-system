begin;

-- Horário opcional do atendimento da ordem de serviço.
-- Coluna anulável: ordens existentes e ordens sem horário definido continuam
-- válidas (scheduled_time null). Não altera políticas RLS nem permissões;
-- apenas inclui a nova coluna nas proteções que já exigem orders.edit para
-- alterar os dados do atendimento.
alter table public.service_orders
  add column if not exists scheduled_time time;

create or replace function public.guard_service_order_update()
returns trigger
language plpgsql
security invoker
set search_path = public, auth
as $$
declare
  completion_transition boolean;
  override_requested boolean := false;
begin
  completion_transition := old.status is distinct from 'concluida' and new.status = 'concluida';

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

  raise exception 'Permission denied: order edit';
end;
$$;

create or replace function public.guard_service_order_quote_conversion()
returns trigger
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_quote public.service_orders%rowtype;
begin
  if tg_op = 'INSERT' then
    if new.source_quote_id is null then
      return new;
    end if;
    if not public.has_permission('orders.view')
      or not public.has_permission('orders.create')
      or not public.has_company_access(new.company) then
      raise exception using errcode = '42501', message = 'Permission denied: quote conversion';
    end if;
    if new.client_id is not null and not public.has_permission('clients.view') then
      raise exception using errcode = '42501', message = 'Permission denied: clients.view is required to preserve the quote client.';
    end if;

    select * into v_quote
    from public.service_orders
    where id = new.source_quote_id
    for update;
    if not found
      or v_quote.status <> 'agendada'
      or v_quote.source_quote_id is not null
      or jsonb_array_length(v_quote.quote_items) = 0 then
      raise exception 'Only an approved quote can be converted into a service order.';
    end if;
    if new.status <> 'agendada'
      or new.client is distinct from v_quote.client
      or new.client_id is distinct from v_quote.client_id
      or new.company is distinct from v_quote.company
      or new.service is distinct from v_quote.service
      or new.value is distinct from v_quote.value
      or new.quote_items is distinct from v_quote.quote_items
      or new.quote_discount is distinct from v_quote.quote_discount
      or new.quote_validity_days is distinct from v_quote.quote_validity_days
      or new.quote_notes is distinct from v_quote.quote_notes then
      raise exception 'The service order must preserve the approved quote data.';
    end if;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if old.client_id is not null and new.client_id is null and pg_trigger_depth() > 1 then
      return new;
    end if;
    if old.source_quote_id is distinct from new.source_quote_id then
      raise exception 'A service order quote link cannot be changed after creation.';
    end if;
    if exists (
      select 1
      from public.service_orders converted_order
      where converted_order.source_quote_id = old.id
    ) then
      raise exception 'A quote converted to a service order is read-only.';
    end if;
    if not public.has_permission('orders.edit')
      and (new.service_address, new.assigned_technician, new.scheduled_time)
        is distinct from (old.service_address, old.assigned_technician, old.scheduled_time) then
      raise exception using errcode = '42501', message = 'Permission denied: order edit';
    end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    if old.source_quote_id is not null
      or exists (
        select 1
        from public.service_orders converted_order
        where converted_order.source_quote_id = old.id
      ) then
      raise exception 'A quote conversion and its service order cannot be deleted.';
    end if;
    return old;
  end if;

  return null;
end;
$$;

commit;
