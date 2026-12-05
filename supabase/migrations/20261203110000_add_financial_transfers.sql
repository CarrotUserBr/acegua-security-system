create table if not exists public.financial_transfers (
  id text primary key,
  request_id uuid not null unique,
  company text not null check (company in ('cenoura_tech_solutions', 'acegua_security')),
  transfer_type text not null default 'transfer' check (transfer_type in ('transfer', 'reversal')),
  source_wallet_id text not null,
  destination_wallet_id text not null,
  source_currency text not null check (source_currency in ('BRL', 'UYU')),
  destination_currency text not null check (destination_currency in ('BRL', 'UYU')),
  source_amount numeric(14, 2) not null check (source_amount > 0),
  destination_amount numeric(14, 2) not null check (destination_amount > 0),
  fee_amount numeric(14, 2) not null default 0 check (fee_amount >= 0),
  fx_snapshot_rate numeric(14, 6),
  fx_snapshot_effective_at date,
  fx_rate_overridden boolean not null default false,
  fx_override_reason text not null default '' check (length(fx_override_reason) <= 500),
  transfer_date date not null,
  transferred_at timestamptz not null,
  description text not null check (length(btrim(description)) between 1 and 500),
  status text not null default 'completed' check (status in ('completed', 'reversed')),
  reversal_of text unique references public.financial_transfers (id) on delete restrict,
  reversal_id text references public.financial_transfers (id) on delete restrict,
  reversal_reason text not null default '' check (length(reversal_reason) <= 500),
  reversed_at timestamptz,
  reversed_by uuid references auth.users (id) on delete set null,
  reversed_by_name text not null default '',
  created_by uuid references auth.users (id) on delete set null,
  created_by_name text not null default '',
  created_at timestamptz not null default now(),
  check (source_wallet_id <> destination_wallet_id),
  check (
    (transfer_type = 'transfer' and reversal_of is null)
    or (
      transfer_type = 'reversal'
      and reversal_of is not null
      and fee_amount = 0
      and length(btrim(reversal_reason)) between 10 and 500
    )
  ),
  constraint financial_transfers_reversal_status_check check (
    (
      status = 'completed'
      and reversal_id is null
      and reversed_at is null
      and reversed_by is null
      and (transfer_type = 'reversal' or reversal_reason = '')
    )
    or (
      status = 'reversed'
      and transfer_type = 'transfer'
      and reversal_id is not null
      and reversed_at is not null
      and length(btrim(reversed_by_name)) > 0
      and length(btrim(reversal_reason)) between 10 and 500
    )
  ),
  check (
    (transfer_type = 'reversal' and not fx_rate_overridden and fx_override_reason = '')
    or (
      transfer_type = 'transfer'
      and (
        (fx_rate_overridden and length(btrim(fx_override_reason)) between 10 and 500)
        or (not fx_rate_overridden and fx_override_reason = '')
      )
    )
  ),
  check (
    (
      source_currency = destination_currency
      and source_amount = destination_amount
      and fx_snapshot_rate is null
      and fx_snapshot_effective_at is null
      and not fx_rate_overridden
    )
    or (
      source_currency <> destination_currency
      and fx_snapshot_rate is not null
      and fx_snapshot_rate > 0
      and fx_snapshot_effective_at is not null
      and (
        transfer_type = 'reversal'
        or destination_amount = round(
          case
            when source_currency = 'BRL' then source_amount * fx_snapshot_rate
            else source_amount / fx_snapshot_rate
          end,
          2
        )
      )
    )
  )
);

create index if not exists financial_transfers_company_date_idx
  on public.financial_transfers (company, transfer_date desc, transferred_at desc);
create index if not exists financial_transfers_source_wallet_idx
  on public.financial_transfers (source_wallet_id, transfer_date desc);
create index if not exists financial_transfers_destination_wallet_idx
  on public.financial_transfers (destination_wallet_id, transfer_date desc);

alter table public.financial_transfers
  drop constraint if exists financial_transfers_source_wallet_company_currency_fkey,
  drop constraint if exists financial_transfers_destination_wallet_company_currency_fkey,
  add constraint financial_transfers_source_wallet_company_currency_fkey
    foreign key (source_wallet_id, company, source_currency)
    references public.financial_wallets (id, company, currency)
    on delete restrict,
  add constraint financial_transfers_destination_wallet_company_currency_fkey
    foreign key (destination_wallet_id, company, destination_currency)
    references public.financial_wallets (id, company, currency)
    on delete restrict;

alter table public.financial_transactions
  add column if not exists financial_transfer_id text
    references public.financial_transfers (id) on delete restrict;

create unique index if not exists financial_transactions_transfer_fee_unique_idx
  on public.financial_transactions (financial_transfer_id)
  where financial_transfer_id is not null;

create or replace function public.financial_wallet_balance(p_wallet_id text)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select wallet.opening_balance
    + coalesce(sum(
      case transaction.kind
        when 'receita' then transaction.amount
        when 'despesa' then -transaction.amount
        else 0
      end
    ), 0)
    + coalesce((
      select sum(
        case
          when transfer.source_wallet_id = wallet.id
            then -transfer.source_amount
          when transfer.destination_wallet_id = wallet.id
            then transfer.destination_amount
          else 0
        end
      )
      from public.financial_transfers as transfer
      where transfer.status in ('completed', 'reversed')
        and transfer.transfer_date >= wallet.opening_date
        and (transfer.source_wallet_id = wallet.id or transfer.destination_wallet_id = wallet.id)
    ), 0)
  from public.financial_wallets as wallet
  left join public.financial_transactions as transaction
    on transaction.wallet_id = wallet.id
    and transaction.transaction_date >= wallet.opening_date
  where wallet.id = p_wallet_id
  group by wallet.id, wallet.opening_balance
$$;

create or replace function public.lock_financial_wallet_for_transaction()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and old.wallet_id is distinct from new.wallet_id then
    perform wallet.id
    from public.financial_wallets as wallet
    where wallet.id in (old.wallet_id, new.wallet_id)
    order by wallet.id
    for update;
  else
    perform wallet.id
    from public.financial_wallets as wallet
    where wallet.id = new.wallet_id
    for update;
  end if;
  return new;
end;
$$;

drop trigger if exists financial_transactions_lock_wallet_balance on public.financial_transactions;
create trigger financial_transactions_lock_wallet_balance
before insert or update of wallet_id, company, currency, transaction_date, amount, kind
on public.financial_transactions
for each row execute function public.lock_financial_wallet_for_transaction();

create or replace function public.guard_active_financial_wallet()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  wallet_status text;
  applied_rate numeric(14, 6);
  applied_rate_date date;
begin
  if new.wallet_id is null then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.wallet_id is not distinct from old.wallet_id then
    return new;
  end if;
  select status into wallet_status
  from public.financial_wallets
  where id = new.wallet_id and company = new.company and currency = new.currency;
  if wallet_status is distinct from 'active' then
    raise exception 'A carteira não existe, está arquivada ou pertence a outra empresa/moeda.'
      using errcode = '23514';
  end if;
  if new.currency = 'UYU' and new.financial_transfer_id is null then
    select rate, effective_at into applied_rate, applied_rate_date
    from public.financial_exchange_rates
    where company = new.company and effective_at <= new.transaction_date
    order by effective_at desc, created_at desc
    limit 1;
    if applied_rate is null
      or new.fx_snapshot_rate is distinct from applied_rate
      or new.fx_snapshot_effective_at is distinct from applied_rate_date then
      raise exception 'O snapshot cambial não corresponde à cotação vigente na data do lançamento.'
        using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.guard_financial_transfer_fee()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if current_user in ('postgres', 'service_role', 'supabase_admin') then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.financial_transfer_id is not null then
      raise exception using errcode = '42501', message = 'Tarifas de transferência não podem ser alteradas diretamente.';
    end if;
  elsif tg_op = 'UPDATE' then
    if old.financial_transfer_id is not null or new.financial_transfer_id is not null then
      raise exception using errcode = '42501', message = 'Tarifas de transferência não podem ser alteradas diretamente.';
    end if;
  elsif tg_op = 'DELETE' and old.financial_transfer_id is not null then
    raise exception using errcode = '42501', message = 'Tarifas de transferência não podem ser alteradas diretamente.';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists financial_transactions_transfer_fee_guard on public.financial_transactions;
create trigger financial_transactions_transfer_fee_guard
before insert or update or delete on public.financial_transactions
for each row execute function public.guard_financial_transfer_fee();

alter table public.financial_transfers enable row level security;
revoke all on public.financial_transfers from public, anon, authenticated;
grant select on public.financial_transfers to authenticated;

drop policy if exists "Financial transfers are viewable by permitted team members" on public.financial_transfers;
create policy "Financial transfers are viewable by permitted team members" on public.financial_transfers
for select to authenticated using (
  public.has_permission('finance.view')
  and public.has_company_access(company)
);

revoke all on function public.financial_wallet_balance(text) from public, anon, authenticated;
revoke all on function public.lock_financial_wallet_for_transaction() from public, anon, authenticated;
revoke all on function public.guard_financial_transfer_fee() from public, anon, authenticated;

create or replace function public.create_financial_transfer(
  p_request_id uuid,
  p_company text,
  p_source_wallet_id text,
  p_destination_wallet_id text,
  p_source_amount numeric,
  p_fee_amount numeric,
  p_transfer_date date,
  p_transferred_at timestamptz,
  p_description text,
  p_manual_fx_rate numeric,
  p_fx_override_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_source_wallet public.financial_wallets%rowtype;
  v_destination_wallet public.financial_wallets%rowtype;
  v_existing public.financial_transfers%rowtype;
  v_transfer public.financial_transfers%rowtype;
  v_rate numeric(14, 6);
  v_rate_effective_at date;
  v_destination_amount numeric(14, 2);
  v_balance numeric;
  v_actor_name text;
  v_override_reason text := btrim(coalesce(p_fx_override_reason, ''));
begin
  if auth.uid() is null
    or not public.has_permission('finance.view')
    or not public.has_permission('finance.create') then
    raise exception using errcode = '42501', message = 'Permission denied: financial transfer';
  end if;
  if p_request_id is null or p_company is null
    or p_company not in ('cenoura_tech_solutions', 'acegua_security')
    or p_source_wallet_id is null or p_destination_wallet_id is null
    or p_source_wallet_id = p_destination_wallet_id then
    raise exception 'Informe duas carteiras diferentes e uma empresa válida.';
  end if;
  if not public.has_company_access(p_company) then
    raise exception using errcode = '42501', message = 'Permission denied: company access';
  end if;
  if p_source_amount is null or p_source_amount <= 0
    or p_source_amount <> round(p_source_amount, 2)
    or p_fee_amount is null or p_fee_amount < 0
    or p_fee_amount > 9999999999.99
    or p_fee_amount <> round(p_fee_amount, 2)
    or p_transfer_date is null or p_transferred_at is null
    or length(btrim(coalesce(p_description, ''))) not between 1 and 500 then
    raise exception 'Os valores, a data e a descrição da transferência são inválidos.';
  end if;

  select * into v_existing
  from public.financial_transfers
  where request_id = p_request_id;
  if found then
    if v_existing.company is distinct from p_company
      or v_existing.source_wallet_id is distinct from p_source_wallet_id
      or v_existing.destination_wallet_id is distinct from p_destination_wallet_id
      or v_existing.source_amount is distinct from p_source_amount
      or v_existing.fee_amount is distinct from p_fee_amount
      or v_existing.transfer_date is distinct from p_transfer_date
      or v_existing.transferred_at is distinct from p_transferred_at
      or v_existing.description is distinct from btrim(p_description)
      or v_existing.fx_rate_overridden is distinct from (p_manual_fx_rate is not null)
      or (p_manual_fx_rate is not null and v_existing.fx_snapshot_rate is distinct from p_manual_fx_rate)
      or v_existing.fx_override_reason is distinct from v_override_reason then
      raise exception 'O identificador da solicitação já foi usado com outros dados.';
    end if;
    return jsonb_build_object('id', v_existing.id, 'status', v_existing.status, 'existing', true);
  end if;

  perform wallet.id
  from public.financial_wallets as wallet
  where wallet.id in (p_source_wallet_id, p_destination_wallet_id)
  order by wallet.id
  for update;
  select * into v_source_wallet from public.financial_wallets where id = p_source_wallet_id;
  select * into v_destination_wallet from public.financial_wallets where id = p_destination_wallet_id;
  if v_source_wallet.id is null or v_destination_wallet.id is null
    or v_source_wallet.status <> 'active' or v_destination_wallet.status <> 'active'
    or v_source_wallet.company <> p_company or v_destination_wallet.company <> p_company
    or v_source_wallet.opening_date > p_transfer_date
    or v_destination_wallet.opening_date > p_transfer_date then
    raise exception 'As carteiras devem estar ativas, pertencer à mesma empresa e existir na data informada.';
  end if;

  select * into v_existing
  from public.financial_transfers
  where request_id = p_request_id;
  if found then
    if v_existing.company is distinct from p_company
      or v_existing.source_wallet_id is distinct from p_source_wallet_id
      or v_existing.destination_wallet_id is distinct from p_destination_wallet_id
      or v_existing.source_amount is distinct from p_source_amount
      or v_existing.fee_amount is distinct from p_fee_amount
      or v_existing.transfer_date is distinct from p_transfer_date
      or v_existing.transferred_at is distinct from p_transferred_at
      or v_existing.description is distinct from btrim(p_description)
      or v_existing.fx_rate_overridden is distinct from (p_manual_fx_rate is not null)
      or (p_manual_fx_rate is not null and v_existing.fx_snapshot_rate is distinct from p_manual_fx_rate)
      or v_existing.fx_override_reason is distinct from v_override_reason then
      raise exception 'O identificador da solicitação já foi usado com outros dados.';
    end if;
    return jsonb_build_object('id', v_existing.id, 'status', v_existing.status, 'existing', true);
  end if;

  if v_source_wallet.currency = v_destination_wallet.currency then
    if p_manual_fx_rate is not null or v_override_reason <> '' then
      raise exception 'Ajuste de cotação só se aplica a transferências entre moedas diferentes.';
    end if;
    v_destination_amount := p_source_amount;
  else
    if p_manual_fx_rate is not null then
      if not public.has_permission('finance.edit')
        or p_manual_fx_rate <= 0
        or p_manual_fx_rate <> round(p_manual_fx_rate, 6)
        or length(v_override_reason) not between 10 and 500 then
        raise exception using errcode = '42501', message = 'Ajustar a cotação exige permissão financeira e justificativa válida.';
      end if;
      v_rate := p_manual_fx_rate;
      v_rate_effective_at := p_transfer_date;
    else
      if v_override_reason <> '' then
        raise exception 'A justificativa de ajuste exige uma cotação manual.';
      end if;
      select rate, effective_at into v_rate, v_rate_effective_at
      from public.financial_exchange_rates
      where company = p_company and effective_at <= p_transfer_date
      order by effective_at desc, created_at desc
      limit 1;
      if v_rate is null then
        raise exception 'Não há cotação vigente para a data da transferência.';
      end if;
    end if;
    v_destination_amount := round(
      case
        when v_source_wallet.currency = 'BRL' then p_source_amount * v_rate
        else p_source_amount / v_rate
      end,
      2
    );
    if v_destination_amount <= 0 then
      raise exception 'A cotação resulta em um valor recebido inválido.';
    end if;
  end if;

  v_balance := public.financial_wallet_balance(p_source_wallet_id);
  if v_balance < p_source_amount + p_fee_amount then
    raise exception 'Saldo insuficiente na carteira de origem.';
  end if;

  select coalesce(nullif(btrim(full_name), ''), nullif(btrim(email), ''), auth.uid()::text)
    into v_actor_name
  from public.user_profiles
  where user_id = auth.uid();
  v_actor_name := coalesce(v_actor_name, auth.uid()::text);

  insert into public.financial_transfers (
    id, request_id, company, transfer_type,
    source_wallet_id, destination_wallet_id, source_currency, destination_currency,
    source_amount, destination_amount, fee_amount,
    fx_snapshot_rate, fx_snapshot_effective_at, fx_rate_overridden, fx_override_reason,
    transfer_date, transferred_at, description, status, created_by, created_by_name
  ) values (
    p_request_id::text, p_request_id, p_company, 'transfer',
    p_source_wallet_id, p_destination_wallet_id, v_source_wallet.currency, v_destination_wallet.currency,
    p_source_amount, v_destination_amount, p_fee_amount,
    v_rate, v_rate_effective_at, p_manual_fx_rate is not null, v_override_reason,
    p_transfer_date, p_transferred_at, btrim(p_description), 'completed', auth.uid(), v_actor_name
  )
  returning * into v_transfer;

  if v_transfer.fee_amount > 0 then
    insert into public.financial_transactions (
      id, kind, description, category, amount, company, transaction_date,
      wallet_id, currency, fx_snapshot_rate, fx_snapshot_effective_at,
      financial_transfer_id
    ) values (
      'FEE-' || v_transfer.id,
      'despesa',
      'Tarifa da transferência ' || v_transfer.id,
      'Tarifa bancária ou de conversão',
      v_transfer.fee_amount,
      v_transfer.company,
      v_transfer.transfer_date,
      v_transfer.source_wallet_id,
      v_transfer.source_currency,
      v_transfer.fx_snapshot_rate,
      v_transfer.fx_snapshot_effective_at,
      v_transfer.id
    );
  end if;

  return jsonb_build_object('id', v_transfer.id, 'status', v_transfer.status, 'existing', false);
end;
$$;

create or replace function public.reverse_financial_transfer(
  p_request_id uuid,
  p_transfer_id text,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_original public.financial_transfers%rowtype;
  v_existing public.financial_transfers%rowtype;
  v_reversal public.financial_transfers%rowtype;
  v_balance numeric;
  v_actor_name text;
  v_reason text := btrim(coalesce(p_reason, ''));
  v_now timestamptz := now();
begin
  if auth.uid() is null
    or not public.has_permission('finance.view')
    or not public.has_permission('finance.edit')
    or not public.has_permission('finance.delete') then
    raise exception using errcode = '42501', message = 'Permission denied: financial transfer reversal';
  end if;
  if p_request_id is null or p_transfer_id is null
    or length(v_reason) not between 10 and 500 then
    raise exception 'Informe a transferência e um motivo de estorno com pelo menos 10 caracteres.';
  end if;

  select * into v_original
  from public.financial_transfers
  where id = p_transfer_id
  for update;
  if not found then
    raise exception 'A transferência não foi encontrada.';
  end if;
  if not public.has_company_access(v_original.company) then
    raise exception using errcode = '42501', message = 'Permission denied: company access';
  end if;

  select * into v_existing
  from public.financial_transfers
  where request_id = p_request_id;
  if found then
    if v_existing.transfer_type <> 'reversal'
      or v_existing.reversal_of is distinct from v_original.id
      or v_existing.reversal_reason is distinct from v_reason then
      raise exception 'O identificador da solicitação já foi usado com outros dados.';
    end if;
    return jsonb_build_object(
      'id', v_existing.id,
      'original_id', v_existing.reversal_of,
      'status', v_existing.status,
      'existing', true
    );
  end if;
  if v_original.transfer_type <> 'transfer' or v_original.status <> 'completed' then
    raise exception 'Somente uma transferência concluída ainda não estornada pode ser cancelada.';
  end if;

  perform wallet.id
  from public.financial_wallets as wallet
  where wallet.id in (v_original.source_wallet_id, v_original.destination_wallet_id)
  order by wallet.id
  for update;
  v_balance := public.financial_wallet_balance(v_original.destination_wallet_id);
  if v_balance < v_original.destination_amount then
    raise exception 'Saldo insuficiente na carteira de destino para estornar o valor recebido.';
  end if;

  select coalesce(nullif(btrim(full_name), ''), nullif(btrim(email), ''), auth.uid()::text)
    into v_actor_name
  from public.user_profiles
  where user_id = auth.uid();
  v_actor_name := coalesce(v_actor_name, auth.uid()::text);

  insert into public.financial_transfers (
    id, request_id, company, transfer_type,
    source_wallet_id, destination_wallet_id, source_currency, destination_currency,
    source_amount, destination_amount, fee_amount,
    fx_snapshot_rate, fx_snapshot_effective_at, fx_rate_overridden, fx_override_reason,
    transfer_date, transferred_at, description, status, reversal_of, reversal_reason,
    created_by, created_by_name
  ) values (
    p_request_id::text, p_request_id, v_original.company, 'reversal',
    v_original.destination_wallet_id, v_original.source_wallet_id,
    v_original.destination_currency, v_original.source_currency,
    v_original.destination_amount, v_original.source_amount, 0,
    v_original.fx_snapshot_rate, v_original.fx_snapshot_effective_at, false, '',
    (v_now at time zone 'America/Sao_Paulo')::date, v_now,
    left('Estorno da transferência ' || v_original.id || ': ' || v_reason, 500),
    'completed', v_original.id, v_reason, auth.uid(), v_actor_name
  )
  returning * into v_reversal;

  update public.financial_transfers
  set status = 'reversed',
      reversal_id = v_reversal.id,
      reversal_reason = v_reason,
      reversed_at = v_now,
      reversed_by = auth.uid(),
      reversed_by_name = v_actor_name
  where id = v_original.id;

  return jsonb_build_object(
    'id', v_reversal.id,
    'original_id', v_original.id,
    'status', v_reversal.status,
    'existing', false
  );
end;
$$;

revoke all on function public.create_financial_transfer(uuid, text, text, text, numeric, numeric, date, timestamptz, text, numeric, text) from public, anon;
revoke all on function public.reverse_financial_transfer(uuid, text, text) from public, anon;
grant execute on function public.create_financial_transfer(uuid, text, text, text, numeric, numeric, date, timestamptz, text, numeric, text) to authenticated;
grant execute on function public.reverse_financial_transfer(uuid, text, text) to authenticated;
