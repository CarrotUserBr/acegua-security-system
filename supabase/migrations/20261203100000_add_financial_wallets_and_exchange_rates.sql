create table if not exists public.financial_wallets (
  id text primary key,
  company text not null check (company in ('cenoura_tech_solutions', 'acegua_security')),
  name text not null check (length(btrim(name)) between 1 and 80),
  description text not null default '' check (length(description) <= 200),
  kind text not null default '' check (length(kind) <= 40),
  currency text not null check (currency in ('BRL', 'UYU')),
  icon text not null default '' check (length(icon) <= 8),
  color text not null default '#a40a10' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  opening_balance numeric(14, 2) not null default 0,
  opening_date date not null,
  status text not null default 'active' check (status in ('active', 'archived')),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, company, currency)
);

create table if not exists public.financial_exchange_rates (
  id text primary key,
  company text not null check (company in ('cenoura_tech_solutions', 'acegua_security')),
  source_currency text not null default 'BRL' check (source_currency = 'BRL'),
  target_currency text not null default 'UYU' check (target_currency = 'UYU'),
  rate numeric(14, 6) not null check (rate > 0),
  effective_at date not null,
  created_by_name text not null default '',
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists financial_wallets_company_status_idx
  on public.financial_wallets (company, status, name);
create index if not exists financial_exchange_rates_company_effective_idx
  on public.financial_exchange_rates (company, effective_at desc, created_at desc);

alter table public.financial_transactions
  add column if not exists wallet_id text,
  add column if not exists currency text not null default 'BRL',
  add column if not exists fx_snapshot_rate numeric(14, 6),
  add column if not exists fx_snapshot_effective_at date;

alter table public.financial_transactions
  drop constraint if exists financial_transactions_currency_check,
  drop constraint if exists financial_transactions_fx_snapshot_check,
  drop constraint if exists financial_transactions_wallet_company_currency_fkey,
  add constraint financial_transactions_currency_check check (currency in ('BRL', 'UYU')),
  add constraint financial_transactions_fx_snapshot_check check (
    (currency = 'BRL' and fx_snapshot_rate is null and fx_snapshot_effective_at is null)
    or (
      currency = 'UYU'
      and wallet_id is not null
      and fx_snapshot_rate is not null
      and fx_snapshot_rate > 0
      and fx_snapshot_effective_at is not null
    )
  ),
  add constraint financial_transactions_wallet_company_currency_fkey
    foreign key (wallet_id, company, currency)
    references public.financial_wallets (id, company, currency)
    on delete restrict;

create index if not exists financial_transactions_wallet_date_idx
  on public.financial_transactions (wallet_id, transaction_date desc);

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
  where id = new.wallet_id
    and company = new.company
    and currency = new.currency;

  if wallet_status is distinct from 'active' then
    raise exception 'A carteira não existe, está arquivada ou pertence a outra empresa/moeda.'
      using errcode = '23514';
  end if;
  if new.currency = 'UYU' then
    select rate, effective_at into applied_rate, applied_rate_date
    from public.financial_exchange_rates
    where company = new.company
      and effective_at <= new.transaction_date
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

drop trigger if exists financial_transactions_require_active_wallet on public.financial_transactions;
create trigger financial_transactions_require_active_wallet
before insert or update of wallet_id, company, currency, transaction_date, fx_snapshot_rate, fx_snapshot_effective_at
on public.financial_transactions
for each row execute function public.guard_active_financial_wallet();

drop trigger if exists financial_wallets_set_updated_at on public.financial_wallets;
create trigger financial_wallets_set_updated_at before update on public.financial_wallets
for each row execute function public.set_updated_at();

alter table public.financial_wallets enable row level security;
alter table public.financial_exchange_rates enable row level security;

drop policy if exists "Financial wallets are viewable by permitted team members" on public.financial_wallets;
create policy "Financial wallets are viewable by permitted team members" on public.financial_wallets
for select to authenticated using (
  public.has_permission('finance.view')
  and public.has_company_access(company)
);
drop policy if exists "Permitted team members can create financial wallets" on public.financial_wallets;
create policy "Permitted team members can create financial wallets" on public.financial_wallets
for insert to authenticated with check (
  public.has_permission('finance.create')
  and public.has_company_access(company)
  and (created_by is null or created_by = auth.uid())
);
drop policy if exists "Permitted team members can edit financial wallets" on public.financial_wallets;
create policy "Permitted team members can edit financial wallets" on public.financial_wallets
for update to authenticated using (
  public.has_permission('finance.edit')
  and public.has_company_access(company)
)
with check (
  public.has_permission('finance.edit')
  and public.has_company_access(company)
);

drop policy if exists "Exchange rates are viewable by permitted team members" on public.financial_exchange_rates;
create policy "Exchange rates are viewable by permitted team members" on public.financial_exchange_rates
for select to authenticated using (
  public.has_permission('finance.view')
  and public.has_company_access(company)
);
drop policy if exists "Permitted team members can add exchange rates" on public.financial_exchange_rates;
create policy "Permitted team members can add exchange rates" on public.financial_exchange_rates
for insert to authenticated with check (
  public.has_permission('finance.edit')
  and public.has_company_access(company)
  and (created_by is null or created_by = auth.uid())
);

revoke all on public.financial_wallets, public.financial_exchange_rates from public, anon;
grant select, insert, update on public.financial_wallets to authenticated;
grant select, insert on public.financial_exchange_rates to authenticated;
revoke all on function public.guard_active_financial_wallet() from public, anon, authenticated;

alter table public.accounts_receivable_payments
  add column if not exists wallet_id text references public.financial_wallets (id) on delete restrict;

create index if not exists accounts_receivable_payments_wallet_idx
  on public.accounts_receivable_payments (wallet_id);

create or replace function public.submit_service_order_financial_declaration_with_wallet(
  p_service_order_id text,
  p_declared_status text,
  p_received_amount numeric,
  p_received_date date,
  p_payment_method text,
  p_due_date date,
  p_terms text,
  p_notes text,
  p_wallet_id text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
  v_company text;
  v_confirmed_amount numeric;
  v_can_confirm boolean;
begin
  v_can_confirm := public.has_permission('finance.view')
    and public.has_permission('finance.create')
    and public.has_permission('finance.edit');
  if p_wallet_id is not null and not v_can_confirm then
    raise exception using errcode = '42501', message = 'Permission denied: wallet assignment';
  end if;

  v_result := public.submit_service_order_financial_declaration(
    p_service_order_id, p_declared_status, p_received_amount, p_received_date,
    p_payment_method, p_due_date, p_terms, p_notes
  );
  if v_result->>'status' <> 'approved' then
    return v_result;
  end if;

  select company, confirmed_received_amount
    into v_company, v_confirmed_amount
  from public.service_order_financial_declarations
  where id = (v_result->>'id')::bigint;
  if coalesce(v_confirmed_amount, 0) <= 0 then
    return v_result;
  end if;
  if p_wallet_id is null then
    raise exception 'An active BRL wallet is required for a confirmed receipt.';
  end if;
  perform 1 from public.financial_wallets
  where id = p_wallet_id and company = v_company and currency = 'BRL' and status = 'active';
  if not found then
    raise exception 'The selected wallet is not active or does not belong to this company.';
  end if;
  update public.financial_transactions
  set wallet_id = p_wallet_id
  where id = 'OS-DECL-' || (v_result->>'id')
    and company = v_company
    and currency = 'BRL'
    and (wallet_id is null or wallet_id = p_wallet_id);
  if not found then
    raise exception 'The financial transaction is missing or already assigned to another wallet.';
  end if;
  return v_result;
end;
$$;

create or replace function public.review_service_order_financial_declaration_with_wallet(
  p_declaration_id bigint,
  p_decision text,
  p_confirmed_received_amount numeric,
  p_confirmed_received_date date,
  p_confirmed_payment_method text,
  p_confirmed_due_date date,
  p_rejection_reason text,
  p_wallet_id text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
  v_company text;
  v_confirmed_amount numeric;
begin
  if p_wallet_id is not null and (
    p_decision <> 'approved'
    or not public.has_permission('finance.view')
    or not public.has_permission('finance.create')
    or not public.has_permission('finance.edit')
  ) then
    raise exception using errcode = '42501', message = 'Permission denied: wallet assignment';
  end if;
  v_result := public.review_service_order_financial_declaration(
    p_declaration_id, p_decision, p_confirmed_received_amount, p_confirmed_received_date,
    p_confirmed_payment_method, p_confirmed_due_date, p_rejection_reason
  );
  if v_result->>'status' <> 'approved' then
    return v_result;
  end if;

  select company, confirmed_received_amount
    into v_company, v_confirmed_amount
  from public.service_order_financial_declarations
  where id = p_declaration_id;
  if coalesce(v_confirmed_amount, 0) <= 0 then
    return v_result;
  end if;
  if p_wallet_id is null then
    raise exception 'An active BRL wallet is required for a confirmed receipt.';
  end if;
  perform 1 from public.financial_wallets
  where id = p_wallet_id and company = v_company and currency = 'BRL' and status = 'active';
  if not found then
    raise exception 'The selected wallet is not active or does not belong to this company.';
  end if;
  update public.financial_transactions
  set wallet_id = p_wallet_id
  where id = 'OS-DECL-' || p_declaration_id::text
    and company = v_company
    and currency = 'BRL'
    and (wallet_id is null or wallet_id = p_wallet_id);
  if not found then
    raise exception 'The financial transaction is missing or already assigned to another wallet.';
  end if;
  return v_result;
end;
$$;

create or replace function public.record_accounts_receivable_payment_with_wallet(
  p_receivable_id bigint,
  p_request_id uuid,
  p_amount numeric,
  p_payment_date date,
  p_payment_method text,
  p_notes text,
  p_wallet_id text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
  v_company text;
  v_payment_id bigint;
begin
  if p_wallet_id is null then
    raise exception 'An active BRL wallet is required to record a payment.';
  end if;
  v_result := public.record_accounts_receivable_payment(
    p_receivable_id, p_request_id, p_amount, p_payment_date, p_payment_method, p_notes
  );
  v_payment_id := (v_result->>'id')::bigint;
  select r.company into v_company
  from public.accounts_receivable_payments p
  join public.accounts_receivable r on r.id = p.receivable_id
  where p.id = v_payment_id and p.receivable_id = p_receivable_id;
  if not found then
    raise exception 'The payment or its receivable could not be found.';
  end if;
  perform 1 from public.financial_wallets
  where id = p_wallet_id and company = v_company and currency = 'BRL' and status = 'active';
  if not found then
    raise exception 'The selected wallet is not active or does not belong to this company.';
  end if;
  update public.accounts_receivable_payments
  set wallet_id = p_wallet_id
  where id = v_payment_id and (wallet_id is null or wallet_id = p_wallet_id);
  if not found then
    raise exception 'The payment is already assigned to another wallet.';
  end if;
  update public.financial_transactions
  set wallet_id = p_wallet_id
  where id = 'OS-PAY-' || v_payment_id::text
    and company = v_company
    and currency = 'BRL'
    and (wallet_id is null or wallet_id = p_wallet_id);
  if not found then
    raise exception 'The financial transaction is missing or already assigned to another wallet.';
  end if;
  return v_result;
end;
$$;

revoke all on function public.submit_service_order_financial_declaration(text, text, numeric, date, text, date, text, text) from authenticated;
revoke all on function public.review_service_order_financial_declaration(bigint, text, numeric, date, text, date, text) from authenticated;
revoke all on function public.record_accounts_receivable_payment(bigint, uuid, numeric, date, text, text) from authenticated;
revoke all on function public.submit_service_order_financial_declaration_with_wallet(text, text, numeric, date, text, date, text, text, text) from public, anon;
revoke all on function public.review_service_order_financial_declaration_with_wallet(bigint, text, numeric, date, text, date, text, text) from public, anon;
revoke all on function public.record_accounts_receivable_payment_with_wallet(bigint, uuid, numeric, date, text, text, text) from public, anon;
grant execute on function public.submit_service_order_financial_declaration_with_wallet(text, text, numeric, date, text, date, text, text, text) to authenticated;
grant execute on function public.review_service_order_financial_declaration_with_wallet(bigint, text, numeric, date, text, date, text, text) to authenticated;
grant execute on function public.record_accounts_receivable_payment_with_wallet(bigint, uuid, numeric, date, text, text, text) to authenticated;
