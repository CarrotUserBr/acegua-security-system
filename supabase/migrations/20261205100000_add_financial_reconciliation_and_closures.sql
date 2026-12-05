begin;

create table if not exists public.financial_reconciliations (
  id text primary key,
  company text not null check (company in ('cenoura_tech_solutions', 'acegua_security')),
  wallet_id text not null,
  period_start date not null,
  period_end date not null,
  currency text not null check (currency in ('BRL', 'UYU')),
  statement_opening numeric(14, 2) not null,
  statement_closing numeric(14, 2) not null,
  calculated_opening numeric(14, 2) not null,
  calculated_closing numeric(14, 2) not null,
  adjustment_amount numeric(14, 2) not null default 0,
  adjustment_reason text not null default '',
  matched_movement_ids jsonb not null default '[]'::jsonb check (jsonb_typeof(matched_movement_ids) = 'array'),
  status text not null check (status in ('open', 'reconciled')),
  history jsonb not null default '[]'::jsonb check (jsonb_typeof(history) = 'array'),
  created_by uuid references auth.users (id) on delete set null,
  created_by_name text not null default '',
  created_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null,
  updated_by_name text not null default '',
  updated_at timestamptz not null default now(),
  foreign key (wallet_id, company, currency)
    references public.financial_wallets (id, company, currency) on delete restrict,
  check (period_end >= period_start),
  check (length(adjustment_reason) <= 500),
  unique (wallet_id, period_start, period_end)
);

create index if not exists financial_reconciliations_company_period_idx
  on public.financial_reconciliations (company, period_start desc);

create table if not exists public.financial_period_closures (
  id text primary key,
  company text not null check (company in ('cenoura_tech_solutions', 'acegua_security')),
  period_start date not null,
  period_end date not null,
  status text not null check (status in ('closed', 'reopened')),
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object'),
  history jsonb not null default '[]'::jsonb check (jsonb_typeof(history) = 'array'),
  created_by uuid references auth.users (id) on delete set null,
  created_by_name text not null default '',
  created_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null,
  updated_by_name text not null default '',
  updated_at timestamptz not null default now(),
  check (period_start = date_trunc('month', period_start)::date),
  check (period_end = (date_trunc('month', period_start) + interval '1 month - 1 day')::date),
  unique (company, period_start)
);

create index if not exists financial_period_closures_company_period_idx
  on public.financial_period_closures (company, period_start desc);

alter table public.financial_reconciliations enable row level security;
alter table public.financial_period_closures enable row level security;

drop policy if exists "Financial reconciliations are viewable by permitted team members"
  on public.financial_reconciliations;
create policy "Financial reconciliations are viewable by permitted team members"
  on public.financial_reconciliations for select to authenticated
  using (public.has_permission('finance.view') and public.has_company_access(company));

drop policy if exists "Financial period closures are viewable by permitted team members"
  on public.financial_period_closures;
create policy "Financial period closures are viewable by permitted team members"
  on public.financial_period_closures for select to authenticated
  using (public.has_permission('finance.view') and public.has_company_access(company));

revoke all on public.financial_reconciliations, public.financial_period_closures
  from public, anon, authenticated;
grant select on public.financial_reconciliations, public.financial_period_closures
  to authenticated;

create or replace function public.save_financial_reconciliation(p_data jsonb)
returns public.financial_reconciliations
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result public.financial_reconciliations;
  v_wallet public.financial_wallets;
  v_company text := p_data ->> 'company';
  v_wallet_id text := p_data ->> 'walletId';
  v_start date := (p_data ->> 'periodStart')::date;
  v_end date := (p_data ->> 'periodEnd')::date;
  v_currency text;
  v_opening_date date;
  v_opening numeric(14, 2);
  v_closing numeric(14, 2);
  v_status text := p_data ->> 'status';
  v_id text := p_data ->> 'id';
  v_adjustment numeric(14, 2) := coalesce((p_data ->> 'adjustmentAmount')::numeric, 0);
  v_reason text := coalesce(p_data ->> 'adjustmentReason', '');
  v_matches jsonb := coalesce(p_data -> 'matchedMovementIds', '[]'::jsonb);
  v_existing public.financial_reconciliations;
  v_actor_name text := coalesce(nullif(auth.jwt() ->> 'email', ''), 'Usuário');
  v_expected_count integer;
  v_matched_count integer;
begin
  if auth.uid() is null or not public.has_permission('finance.edit')
    or not public.has_company_access(v_company) then
    raise exception using errcode = '42501', message = 'Permissão financeira insuficiente para conciliar.';
  end if;
  if jsonb_typeof(p_data) <> 'object' or v_id is null or length(btrim(v_id)) not between 1 and 100
    or v_start is null or v_end is null or v_start > v_end
    or coalesce(v_status, '') not in ('open', 'reconciled')
    or jsonb_typeof(v_matches) <> 'array'
    or p_data ->> 'statementOpening' is null
    or p_data ->> 'statementClosing' is null
    or length(v_reason) > 500
    or (v_adjustment <> 0 and length(btrim(v_reason)) < 10) then
    raise exception using errcode = '22023', message = 'Dados da conciliação inválidos.';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('financial-company:' || v_company));
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(
    v_wallet_id || '|' || v_start::text || '|' || v_end::text
  ));
  if exists (
    select 1 from public.financial_period_closures closure
    where closure.company = v_company and closure.status = 'closed'
      and closure.period_start <= v_end and closure.period_end >= v_start
  ) then
    raise exception using errcode = '23514', message = 'O período está fechado e não pode ser conciliado.';
  end if;
  select * into v_wallet from public.financial_wallets wallet
  where wallet.id = v_wallet_id and wallet.company = v_company
  for share;
  if not found then
    raise exception using errcode = '23503', message = 'Carteira não encontrada para esta empresa.';
  end if;
  v_currency := v_wallet.currency;
  v_opening_date := v_wallet.opening_date;

  if v_start - 1 < v_opening_date then
    v_opening := 0;
  else
    select v_wallet.opening_balance
      + coalesce(sum(case
          when transaction.kind = 'receita' then transaction.amount
          else -transaction.amount
        end), 0)
      into v_opening
    from public.financial_transactions transaction
    where transaction.wallet_id = v_wallet_id
      and transaction.company = v_company
      and transaction.transaction_date between v_opening_date and v_start - 1;
    select v_opening + coalesce(sum(case
      when transfer.source_wallet_id = v_wallet_id then -transfer.source_amount
      else transfer.destination_amount
    end), 0)
    into v_opening
    from public.financial_transfers transfer
    where transfer.company = v_company
      and transfer.status in ('completed', 'reversed')
      and transfer.transfer_date between v_opening_date and v_start - 1
      and (transfer.source_wallet_id = v_wallet_id or transfer.destination_wallet_id = v_wallet_id);
  end if;

  if v_end < v_opening_date then
    v_closing := 0;
  else
    select v_wallet.opening_balance
      + coalesce(sum(case
          when transaction.kind = 'receita' then transaction.amount
          else -transaction.amount
        end), 0)
      into v_closing
    from public.financial_transactions transaction
    where transaction.wallet_id = v_wallet_id
      and transaction.company = v_company
      and transaction.transaction_date between v_opening_date and v_end;
    select v_closing + coalesce(sum(case
      when transfer.source_wallet_id = v_wallet_id then -transfer.source_amount
      else transfer.destination_amount
    end), 0)
    into v_closing
    from public.financial_transfers transfer
    where transfer.company = v_company
      and transfer.status in ('completed', 'reversed')
      and transfer.transfer_date between v_opening_date and v_end
      and (transfer.source_wallet_id = v_wallet_id or transfer.destination_wallet_id = v_wallet_id);
  end if;

  select * into v_existing from public.financial_reconciliations reconciliation
  where reconciliation.wallet_id = v_wallet_id
    and reconciliation.period_start = v_start and reconciliation.period_end = v_end
  for update;
  if found and v_existing.status = 'reconciled' then
    raise exception using errcode = '23514', message = 'Reabra a conciliação antes de alterá-la.';
  end if;
  select count(*) into v_expected_count
  from (
    select 'transaction:' || transaction.id as movement_id
    from public.financial_transactions transaction
    where transaction.wallet_id = v_wallet_id and transaction.company = v_company
      and transaction.transaction_date between v_start and v_end
      and transaction.transaction_date >= v_opening_date
    union all
    select 'transfer:' || transfer.id || ':source'
    from public.financial_transfers transfer
    where transfer.source_wallet_id = v_wallet_id and transfer.company = v_company
      and transfer.status in ('completed', 'reversed')
      and transfer.transfer_date between v_start and v_end
      and transfer.transfer_date >= v_opening_date
    union all
    select 'transfer:' || transfer.id || ':destination'
    from public.financial_transfers transfer
    where transfer.destination_wallet_id = v_wallet_id and transfer.company = v_company
      and transfer.status in ('completed', 'reversed')
      and transfer.transfer_date between v_start and v_end
      and transfer.transfer_date >= v_opening_date
  ) movements;
  select count(distinct matched.value) into v_matched_count
  from jsonb_array_elements_text(v_matches) matched(value)
  where matched.value in (
    select 'transaction:' || transaction.id
    from public.financial_transactions transaction
    where transaction.wallet_id = v_wallet_id and transaction.company = v_company
      and transaction.transaction_date between v_start and v_end
      and transaction.transaction_date >= v_opening_date
    union all
    select 'transfer:' || transfer.id || ':source'
    from public.financial_transfers transfer
    where transfer.source_wallet_id = v_wallet_id and transfer.company = v_company
      and transfer.status in ('completed', 'reversed')
      and transfer.transfer_date between v_start and v_end
      and transfer.transfer_date >= v_opening_date
    union all
    select 'transfer:' || transfer.id || ':destination'
    from public.financial_transfers transfer
    where transfer.destination_wallet_id = v_wallet_id and transfer.company = v_company
      and transfer.status in ('completed', 'reversed')
      and transfer.transfer_date between v_start and v_end
      and transfer.transfer_date >= v_opening_date
  );
  if v_status = 'reconciled' and v_matched_count <> v_expected_count then
    raise exception using errcode = '23514', message = 'Todas as movimentações precisam estar conciliadas.';
  end if;
  if v_matched_count <> jsonb_array_length(v_matches) then
    raise exception using errcode = '22023', message = 'A lista contém movimentações inexistentes ou duplicadas.';
  end if;
  if v_status = 'reconciled'
    and ((p_data ->> 'statementClosing')::numeric - v_closing <> v_adjustment
      or ((p_data ->> 'statementOpening')::numeric <> v_opening
        or (p_data ->> 'statementClosing')::numeric <> v_closing)
        and length(btrim(v_reason)) < 10) then
    raise exception using errcode = '23514', message = 'Registre a diferença do extrato como ajuste documentado e justifique-a.';
  end if;

  insert into public.financial_reconciliations (
    id, company, wallet_id, period_start, period_end, currency, statement_opening,
    statement_closing, calculated_opening, calculated_closing, adjustment_amount,
    adjustment_reason, matched_movement_ids, status, history, created_by, created_by_name,
    updated_by, updated_by_name
  ) values (
    coalesce(v_existing.id, v_id), v_company, v_wallet_id, v_start, v_end, v_currency,
    (p_data ->> 'statementOpening')::numeric, (p_data ->> 'statementClosing')::numeric,
    v_opening, v_closing, v_adjustment, v_reason, v_matches, v_status,
    coalesce(v_existing.history, '[]'::jsonb) || jsonb_build_array(jsonb_build_object(
      'action', case when v_existing.id is null then 'created' else 'updated' end,
      'at', now(), 'by', v_actor_name, 'userId', auth.uid(),
      'status', v_status, 'calculatedOpening', v_opening, 'calculatedClosing', v_closing
    )),
    coalesce(v_existing.created_by, auth.uid()),
    coalesce(v_existing.created_by_name, v_actor_name),
    auth.uid(), v_actor_name
  )
  on conflict (wallet_id, period_start, period_end) do update set
    statement_opening = excluded.statement_opening,
    statement_closing = excluded.statement_closing,
    calculated_opening = excluded.calculated_opening,
    calculated_closing = excluded.calculated_closing,
    adjustment_amount = excluded.adjustment_amount,
    adjustment_reason = excluded.adjustment_reason,
    matched_movement_ids = excluded.matched_movement_ids,
    status = excluded.status,
    history = excluded.history,
    updated_by = excluded.updated_by,
    updated_by_name = excluded.updated_by_name,
    updated_at = now()
  returning * into v_result;
  return v_result;
end;
$$;

create or replace function public.reopen_financial_reconciliation(p_id text, p_reason text)
returns public.financial_reconciliations
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result public.financial_reconciliations;
  v_actor_name text := coalesce(nullif(auth.jwt() ->> 'email', ''), 'Usuário');
begin
  if auth.uid() is null or not public.has_permission('finance.delete') then
    raise exception using errcode = '42501', message = 'Permissão financeira insuficiente para reabrir conciliações.';
  end if;
  if length(btrim(coalesce(p_reason, ''))) not between 10 and 500 then
    raise exception using errcode = '22023', message = 'A justificativa deve conter entre 10 e 500 caracteres.';
  end if;
  update public.financial_reconciliations reconciliation
  set status = 'open',
      history = reconciliation.history || jsonb_build_array(jsonb_build_object(
        'action', 'reopened', 'at', now(), 'by', v_actor_name, 'userId', auth.uid(), 'reason', btrim(p_reason)
      )),
      updated_by = auth.uid(), updated_by_name = v_actor_name, updated_at = now()
  where reconciliation.id = p_id and reconciliation.status = 'reconciled'
    and public.has_company_access(reconciliation.company)
  returning * into v_result;
  if not found then
    raise exception using errcode = 'P0002', message = 'Conciliação concluída não encontrada ou fora da sua empresa.';
  end if;
  return v_result;
end;
$$;

create or replace function public.build_financial_period_snapshot(
  p_company text, p_period_start date, p_period_end date
)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with wallet_balances as (
    select wallet.id, wallet.name, wallet.currency, wallet.opening_date,
      case when p_period_start - 1 < wallet.opening_date then 0::numeric else
        wallet.opening_balance
        + coalesce((
          select sum(case
            when transaction.kind = 'receita' then transaction.amount
            else -transaction.amount
          end)
          from public.financial_transactions transaction
          where transaction.wallet_id = wallet.id and transaction.company = wallet.company
            and transaction.transaction_date between wallet.opening_date and p_period_start - 1
        ), 0)
        + coalesce((
          select sum(case when transfer.source_wallet_id = wallet.id
            then -transfer.source_amount else transfer.destination_amount end)
          from public.financial_transfers transfer
          where transfer.company = wallet.company and transfer.status in ('completed', 'reversed')
            and transfer.transfer_date between wallet.opening_date and p_period_start - 1
            and (transfer.source_wallet_id = wallet.id or transfer.destination_wallet_id = wallet.id)
        ), 0)
      end as period_opening_balance,
      case when p_period_end < wallet.opening_date then 0::numeric else
        wallet.opening_balance
        + coalesce((
          select sum(case
            when transaction.kind = 'receita' then transaction.amount
            else -transaction.amount
          end)
          from public.financial_transactions transaction
          where transaction.wallet_id = wallet.id and transaction.company = wallet.company
            and transaction.transaction_date between wallet.opening_date and p_period_end
        ), 0)
        + coalesce((
          select sum(case when transfer.source_wallet_id = wallet.id
            then -transfer.source_amount else transfer.destination_amount end)
          from public.financial_transfers transfer
          where transfer.company = wallet.company and transfer.status in ('completed', 'reversed')
            and transfer.transfer_date between wallet.opening_date and p_period_end
            and (transfer.source_wallet_id = wallet.id or transfer.destination_wallet_id = wallet.id)
        ), 0)
      end as closing_balance
    from public.financial_wallets wallet
    where wallet.company = p_company
  ),
  transaction_totals as (
    select transaction.currency,
      coalesce(sum(case when transaction.kind = 'receita'
        and transaction.payable_reversal_of is null then transaction.amount else 0 end), 0) as income,
      coalesce(sum(case when transaction.kind = 'despesa'
        and transaction.payable_reversal_of is null then transaction.amount else 0 end), 0) as expenses,
      coalesce(sum(case when transaction.payable_reversal_of is not null
        then transaction.amount else 0 end), 0) as reversals,
      coalesce(sum(case when transaction.financial_transfer_id is not null
        or transaction.payable_fee then transaction.amount else 0 end), 0) as fees
    from public.financial_transactions transaction
    where transaction.company = p_company
      and transaction.transaction_date between p_period_start and p_period_end
    group by transaction.currency
  ),
  payable_balances as (
    select payable.id, payable.description, payable.currency, payable.due_date,
      greatest(0, payable.amount - coalesce((
        select sum(payment.principal)
        from public.payable_payments payment
        where payment.payable_id = payable.id and payment.company = payable.company
          and payment.payment_date <= p_period_end
          and not exists (
            select 1 from public.financial_transactions reversal
            where reversal.payable_reversal_of = payment.id and reversal.transaction_date <= p_period_end
          )
      ), 0)) as balance
    from public.accounts_payable payable
    where payable.company = p_company and payable.status = 'pending'
      and payable.due_date <= p_period_end and payable.created_at::date <= p_period_end
  ),
  receivable_balances as (
    select receivable.id, receivable.service_order_reference, receivable.due_date,
      greatest(0, receivable.total_amount - receivable.initial_received_amount
        - coalesce((select sum(payment.amount)
          from public.accounts_receivable_payments payment
          where payment.receivable_id = receivable.id and payment.payment_date <= p_period_end), 0)
      ) as balance
    from public.accounts_receivable receivable
    where receivable.company = p_company and receivable.due_date <= p_period_end
      and receivable.created_at::date <= p_period_end
  ),
  exchange_rates as (
    select coalesce(jsonb_agg(jsonb_build_object(
      'rate', rate.rate, 'effectiveAt', rate.effective_at
    ) order by rate.effective_at), '[]'::jsonb) as value
    from public.financial_exchange_rates rate
    where rate.company = p_company and rate.effective_at <= p_period_end
  ),
  transfer_rows as (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', transfer.id, 'type', transfer.transfer_type, 'status', transfer.status,
      'sourceAmount', transfer.source_amount, 'sourceCurrency', transfer.source_currency,
      'destinationAmount', transfer.destination_amount, 'destinationCurrency', transfer.destination_currency,
      'date', transfer.transfer_date
    ) order by transfer.transfer_date, transfer.transferred_at), '[]'::jsonb) as value
    from public.financial_transfers transfer
    where transfer.company = p_company and transfer.transfer_date between p_period_start and p_period_end
      and transfer.status in ('completed', 'reversed')
  ),
  consolidated as (
    select
      coalesce(sum(case when transaction.currency = 'BRL'
        then (case when transaction.kind = 'receita' then 1 else -1 end) * transaction.amount
        else (case when transaction.kind = 'receita' then 1 else -1 end)
          * transaction.amount / nullif(transaction.fx_snapshot_rate, 0) end), 0) as amount,
      coalesce(bool_and(transaction.currency = 'BRL' or transaction.fx_snapshot_rate > 0), true) as available
    from public.financial_transactions transaction
    where transaction.company = p_company
      and transaction.transaction_date between p_period_start and p_period_end
  )
  select jsonb_build_object(
    'company', p_company,
    'periodStart', p_period_start,
    'periodEnd', p_period_end,
    'walletBalances', coalesce((select jsonb_agg(jsonb_build_object(
      'walletId', wallet.id, 'name', wallet.name, 'currency', wallet.currency,
      'openingBalance', wallet.period_opening_balance, 'openingDate', wallet.opening_date,
      'closingBalance', wallet.closing_balance
    ) order by wallet.name) from wallet_balances wallet), '[]'::jsonb),
    'totalsByCurrency', coalesce((select jsonb_agg(jsonb_build_object(
      'currency', totals.currency, 'income', totals.income, 'expenses', totals.expenses,
      'fees', totals.fees, 'reversals', totals.reversals,
      'result', totals.income - totals.expenses + totals.reversals
    ) order by totals.currency) from transaction_totals totals), '[]'::jsonb),
    'transfers', (select value from transfer_rows),
    'pendingPayables', coalesce((select jsonb_agg(jsonb_build_object(
      'id', payable.id, 'description', payable.description, 'currency', payable.currency,
      'dueDate', payable.due_date, 'balance', payable.balance
    ) order by payable.due_date) from payable_balances payable where payable.balance > 0), '[]'::jsonb),
    'pendingReceivables', coalesce((select jsonb_agg(jsonb_build_object(
      'id', receivable.id, 'reference', receivable.service_order_reference,
      'dueDate', receivable.due_date, 'currency', 'BRL', 'balance', receivable.balance
    ) order by receivable.due_date) from receivable_balances receivable where receivable.balance > 0), '[]'::jsonb),
    'rates', (select value from exchange_rates),
    'consolidatedBRL', jsonb_build_object('amount', (select amount from consolidated),
      'available', (select available from consolidated))
  );
$$;

create or replace function public.close_financial_period(
  p_id text, p_company text, p_period_start date, p_period_end date, p_snapshot jsonb
)
returns public.financial_period_closures
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result public.financial_period_closures;
  v_existing public.financial_period_closures;
  v_snapshot jsonb;
  v_actor_name text := coalesce(nullif(auth.jwt() ->> 'email', ''), 'Usuário');
begin
  if auth.uid() is null or not public.has_permission('finance.edit')
    or not public.has_company_access(p_company) then
    raise exception using errcode = '42501', message = 'Permissão financeira insuficiente para fechar o período.';
  end if;
  if p_id is null or length(btrim(p_id)) not between 1 and 100
    or p_period_start is null or p_period_end is null
    or p_period_start <> date_trunc('month', p_period_start)::date
    or p_period_end <> (date_trunc('month', p_period_start) + interval '1 month - 1 day')::date
    or jsonb_typeof(p_snapshot) <> 'object' then
    raise exception using errcode = '22023', message = 'Dados do fechamento mensal inválidos.';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('financial-company:' || p_company));
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(
    p_company || '|' || p_period_start::text
  ));
  v_snapshot := public.build_financial_period_snapshot(p_company, p_period_start, p_period_end);
  select * into v_existing from public.financial_period_closures closure
  where closure.company = p_company and closure.period_start = p_period_start
  for update;
  if found and v_existing.status = 'closed' then
    raise exception using errcode = '23505', message = 'Esta competência já está fechada.';
  end if;
  insert into public.financial_period_closures (
    id, company, period_start, period_end, status, snapshot, history,
    created_by, created_by_name, updated_by, updated_by_name
  ) values (
    coalesce(v_existing.id, p_id), p_company, p_period_start, p_period_end, 'closed', v_snapshot,
    coalesce(v_existing.history, '[]'::jsonb) || jsonb_build_array(jsonb_build_object(
      'action', 'closed', 'at', now(), 'by', v_actor_name, 'userId', auth.uid(),
      'snapshot', v_snapshot
    )),
    coalesce(v_existing.created_by, auth.uid()), coalesce(v_existing.created_by_name, v_actor_name),
    auth.uid(), v_actor_name
  )
  on conflict (company, period_start) do update set
    period_end = excluded.period_end, status = 'closed', snapshot = excluded.snapshot,
    history = excluded.history, updated_by = excluded.updated_by,
    updated_by_name = excluded.updated_by_name, updated_at = now()
  returning * into v_result;
  return v_result;
end;
$$;

create or replace function public.reopen_financial_period(p_id text, p_reason text)
returns public.financial_period_closures
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result public.financial_period_closures;
  v_company text;
  v_actor_name text := coalesce(nullif(auth.jwt() ->> 'email', ''), 'Usuário');
begin
  if auth.uid() is null or not public.has_permission('finance.delete') then
    raise exception using errcode = '42501', message = 'Permissão financeira insuficiente para reabrir períodos.';
  end if;
  if length(btrim(coalesce(p_reason, ''))) not between 10 and 500 then
    raise exception using errcode = '22023', message = 'A justificativa deve conter entre 10 e 500 caracteres.';
  end if;
  select closure.company into v_company from public.financial_period_closures closure
  where closure.id = p_id;
  if v_company is null or not public.has_company_access(v_company) then
    raise exception using errcode = 'P0002', message = 'Fechamento não encontrado ou fora da sua empresa.';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('financial-company:' || v_company));
  update public.financial_period_closures closure
  set status = 'reopened',
      history = closure.history || jsonb_build_array(jsonb_build_object(
        'action', 'reopened', 'at', now(), 'by', v_actor_name, 'userId', auth.uid(), 'reason', btrim(p_reason)
      )),
      updated_by = auth.uid(), updated_by_name = v_actor_name, updated_at = now()
  where closure.id = p_id and closure.status = 'closed'
    and public.has_company_access(closure.company)
  returning * into v_result;
  if not found then
    raise exception using errcode = 'P0002', message = 'Fechamento não encontrado ou fora da sua empresa.';
  end if;
  return v_result;
end;
$$;

create or replace function public.guard_closed_financial_period()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old jsonb;
  v_new jsonb;
  v_company text;
  v_date date;
  v_date_key text;
begin
  if tg_op <> 'INSERT' then v_old := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then v_new := to_jsonb(new); end if;
  for v_date_key in select unnest(tg_argv[1:]) loop
    if tg_op <> 'INSERT' and (v_old ->> v_date_key) is not null then
      v_company := v_old ->> tg_argv[0];
      v_date := (v_old ->> v_date_key)::date;
      perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('financial-company:' || v_company));
      perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(
        v_company || '|' || date_trunc('month', v_date)::date::text
      ));
      if exists (select 1 from public.financial_period_closures closure
        where closure.company = v_company and closure.status = 'closed'
          and closure.period_start <= v_date and closure.period_end >= v_date) then
        raise exception using errcode = '23514', message = 'O período financeiro está fechado; reabra-o com justificativa antes de alterar registros.';
      end if;
    end if;
    if tg_op <> 'DELETE' and (v_new ->> v_date_key) is not null then
      v_company := v_new ->> tg_argv[0];
      v_date := (v_new ->> v_date_key)::date;
      perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('financial-company:' || v_company));
      perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(
        v_company || '|' || date_trunc('month', v_date)::date::text
      ));
      if exists (select 1 from public.financial_period_closures closure
        where closure.company = v_company and closure.status = 'closed'
          and closure.period_start <= v_date and closure.period_end >= v_date) then
        raise exception using errcode = '23514', message = 'O período financeiro está fechado; reabra-o com justificativa antes de alterar registros.';
      end if;
    end if;
  end loop;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create or replace function public.guard_closed_wallet_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old jsonb;
  v_new jsonb;
  v_company text;
  v_opening_date date;
begin
  if tg_op <> 'INSERT' then v_old := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then v_new := to_jsonb(new); end if;
  if tg_op <> 'INSERT' and v_old is not null then
    v_company := v_old ->> 'company';
    v_opening_date := (v_old ->> 'opening_date')::date;
    if v_company is null or v_opening_date is null then
      raise exception using errcode = '22023', message = 'Carteira sem empresa ou data de abertura válida.';
    end if;
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('financial-company:' || v_company));
    if exists (select 1 from public.financial_period_closures closure
      where closure.company = v_company and closure.status = 'closed'
        and closure.period_end >= v_opening_date) then
      raise exception using errcode = '23514', message = 'A carteira afeta competência fechada; reabra o período antes de alterar seu saldo inicial.';
    end if;
  end if;
  if tg_op <> 'DELETE' and v_new is not null then
    v_company := v_new ->> 'company';
    v_opening_date := (v_new ->> 'opening_date')::date;
    if v_company is null or v_opening_date is null then
      raise exception using errcode = '22023', message = 'Carteira sem empresa ou data de abertura válida.';
    end if;
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('financial-company:' || v_company));
    if exists (select 1 from public.financial_period_closures closure
      where closure.company = v_company and closure.status = 'closed'
        and closure.period_end >= v_opening_date) then
      raise exception using errcode = '23514', message = 'A carteira afeta competência fechada; reabra o período antes de alterar seu saldo inicial.';
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create or replace function public.guard_closed_exchange_rate_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old jsonb;
  v_new jsonb;
  v_company text;
  v_effective_at date;
begin
  if tg_op <> 'INSERT' then v_old := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then v_new := to_jsonb(new); end if;
  if tg_op <> 'INSERT' and v_old is not null then
    v_company := v_old ->> 'company';
    v_effective_at := (v_old ->> 'effective_at')::date;
    if v_company is null or v_effective_at is null then
      raise exception using errcode = '22023', message = 'Cotação sem empresa ou data de vigência válida.';
    end if;
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('financial-company:' || v_company));
    if exists (select 1 from public.financial_period_closures closure
      where closure.company = v_company and closure.status = 'closed'
        and closure.period_end >= v_effective_at) then
      raise exception using errcode = '23514', message = 'A cotação afeta competência fechada; reabra o período antes de alterá-la.';
    end if;
  end if;
  if tg_op <> 'DELETE' and v_new is not null then
    v_company := v_new ->> 'company';
    v_effective_at := (v_new ->> 'effective_at')::date;
    if v_company is null or v_effective_at is null then
      raise exception using errcode = '22023', message = 'Cotação sem empresa ou data de vigência válida.';
    end if;
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('financial-company:' || v_company));
    if exists (select 1 from public.financial_period_closures closure
      where closure.company = v_company and closure.status = 'closed'
        and closure.period_end >= v_effective_at) then
      raise exception using errcode = '23514', message = 'A cotação afeta competência fechada; reabra o período antes de alterá-la.';
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists financial_transactions_guard_closed_period on public.financial_transactions;
create trigger financial_transactions_guard_closed_period
before insert or update or delete on public.financial_transactions
for each row execute function public.guard_closed_financial_period('company', 'transaction_date');

drop trigger if exists financial_transfers_guard_closed_period on public.financial_transfers;
create trigger financial_transfers_guard_closed_period
before insert or update or delete on public.financial_transfers
for each row execute function public.guard_closed_financial_period('company', 'transfer_date');

drop trigger if exists accounts_payable_guard_closed_period on public.accounts_payable;
create trigger accounts_payable_guard_closed_period
before insert or update or delete on public.accounts_payable
for each row execute function public.guard_closed_financial_period('company', 'issue_date', 'due_date');

drop trigger if exists payable_payments_guard_closed_period on public.payable_payments;
create trigger payable_payments_guard_closed_period
before insert or update or delete on public.payable_payments
for each row execute function public.guard_closed_financial_period('company', 'payment_date');

drop trigger if exists accounts_receivable_guard_closed_period on public.accounts_receivable;
create trigger accounts_receivable_guard_closed_period
before insert or update or delete on public.accounts_receivable
for each row execute function public.guard_closed_financial_period('company', 'due_date');

drop trigger if exists receivable_payments_guard_closed_period on public.accounts_receivable_payments;
create trigger receivable_payments_guard_closed_period
before insert or update or delete on public.accounts_receivable_payments
for each row execute function public.guard_closed_financial_period('company', 'payment_date');

drop trigger if exists financial_wallets_guard_closed_history on public.financial_wallets;
create trigger financial_wallets_guard_closed_history
before insert or delete on public.financial_wallets
for each row execute function public.guard_closed_wallet_history();

drop trigger if exists financial_wallets_update_guard_closed_history on public.financial_wallets;
create trigger financial_wallets_update_guard_closed_history
before update of company, currency, opening_balance, opening_date on public.financial_wallets
for each row execute function public.guard_closed_wallet_history();

drop trigger if exists financial_exchange_rates_guard_closed_history on public.financial_exchange_rates;
create trigger financial_exchange_rates_guard_closed_history
before insert or update or delete on public.financial_exchange_rates
for each row execute function public.guard_closed_exchange_rate_history();

revoke all on function public.save_financial_reconciliation(jsonb) from public, anon;
revoke all on function public.reopen_financial_reconciliation(text, text) from public, anon;
revoke all on function public.close_financial_period(text, text, date, date, jsonb) from public, anon;
revoke all on function public.reopen_financial_period(text, text) from public, anon;
revoke all on function public.build_financial_period_snapshot(text, date, date) from public, anon, authenticated;
grant execute on function public.save_financial_reconciliation(jsonb) to authenticated;
grant execute on function public.reopen_financial_reconciliation(text, text) to authenticated;
grant execute on function public.close_financial_period(text, text, date, date, jsonb) to authenticated;
grant execute on function public.reopen_financial_period(text, text) to authenticated;

commit;
