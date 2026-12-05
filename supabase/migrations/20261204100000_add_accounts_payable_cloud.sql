begin;

create table if not exists public.accounts_payable (
  id text primary key check (length(btrim(id)) between 1 and 100),
  company text not null check (company in ('cenoura_tech_solutions', 'acegua_security')),
  description text not null check (length(btrim(description)) between 1 and 200),
  category text not null check (length(btrim(category)) between 1 and 100),
  supplier_id text references public.clients (id) on delete set null,
  currency text not null check (currency in ('BRL', 'UYU')),
  amount numeric(12, 2) not null check (amount > 0),
  issue_date date not null,
  due_date date not null,
  document_number text not null default '' check (length(document_number) <= 100),
  notes text not null default '' check (length(notes) <= 500),
  status text not null default 'pending' check (status in ('pending', 'cancelled')),
  recurrence_id text,
  recurrence_index integer,
  recurrence_date date,
  created_by uuid references auth.users (id) on delete set null,
  created_by_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  cancelled_at timestamptz,
  cancelled_by uuid references auth.users (id) on delete set null,
  cancelled_by_name text not null default '',
  cancellation_reason text not null default '',
  unique (id, company),
  check (
    (recurrence_id is null and recurrence_index is null and recurrence_date is null)
    or (recurrence_id is not null and recurrence_index is not null and recurrence_index >= 0
      and recurrence_date is not null and recurrence_date = due_date)
  ),
  check (
    (status = 'pending' and cancelled_at is null and cancelled_by is null
      and cancelled_by_name = '' and cancellation_reason = '')
    or (status = 'cancelled' and cancelled_at is not null and length(btrim(cancelled_by_name)) > 0
      and length(btrim(cancellation_reason)) between 10 and 500)
  )
);

create table if not exists public.payable_recurrences (
  id text primary key check (length(btrim(id)) between 1 and 100),
  company text not null check (company in ('cenoura_tech_solutions', 'acegua_security')),
  description text not null check (length(btrim(description)) between 1 and 200),
  category text not null check (length(btrim(category)) between 1 and 100),
  supplier_id text references public.clients (id) on delete set null,
  currency text not null check (currency in ('BRL', 'UYU')),
  amount numeric(12, 2) not null check (amount > 0),
  document_number text not null default '' check (length(document_number) <= 100),
  notes text not null default '' check (length(notes) <= 500),
  frequency text not null check (frequency in ('weekly', 'monthly', 'yearly')),
  start_date date not null,
  end_date date,
  next_index integer not null default 1 check (next_index between 1 and 12000),
  status text not null default 'active' check (status in ('active', 'paused', 'cancelled')),
  history jsonb not null default '[]'::jsonb check (jsonb_typeof(history) = 'array'),
  created_by uuid references auth.users (id) on delete set null,
  created_by_name text not null default '',
  created_at timestamptz not null default now(),
  unique (id, company)
);

alter table public.accounts_payable
  drop constraint if exists accounts_payable_recurrence_company_fkey;

alter table public.accounts_payable
  add constraint accounts_payable_recurrence_company_fkey
  foreign key (recurrence_id, company)
  references public.payable_recurrences (id, company)
  on delete restrict;

create unique index if not exists accounts_payable_recurrence_occurrence_unique_idx
  on public.accounts_payable (recurrence_id, recurrence_index)
  where recurrence_id is not null;
create index if not exists accounts_payable_company_due_date_idx
  on public.accounts_payable (company, due_date desc);
create index if not exists accounts_payable_supplier_idx
  on public.accounts_payable (supplier_id, company);
create index if not exists payable_recurrences_company_status_idx
  on public.payable_recurrences (company, status);

create table if not exists public.payable_payments (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique,
  request_signature text not null,
  payable_id text not null,
  company text not null,
  wallet_id text not null,
  payable_currency text not null check (payable_currency in ('BRL', 'UYU')),
  wallet_currency text not null check (wallet_currency in ('BRL', 'UYU')),
  principal numeric(12, 2) not null check (principal > 0),
  interest numeric(12, 2) not null default 0 check (interest >= 0),
  discount numeric(12, 2) not null default 0 check (discount >= 0),
  fee numeric(12, 2) not null default 0 check (fee >= 0),
  wallet_amount numeric(12, 2) not null check (wallet_amount > 0),
  payment_date date not null,
  payment_method text not null check (length(btrim(payment_method)) between 1 and 100),
  notes text not null default '' check (length(notes) <= 500),
  conversion_reason text not null default '' check (length(conversion_reason) <= 500),
  fx_snapshot_rate numeric(14, 6),
  fx_snapshot_effective_at date,
  created_by uuid references auth.users (id) on delete set null,
  created_by_name text not null default '',
  created_at timestamptz not null default now(),
  foreign key (payable_id, company) references public.accounts_payable (id, company) on delete restrict,
  foreign key (wallet_id, company, wallet_currency)
    references public.financial_wallets (id, company, currency) on delete restrict,
  check (
    ((wallet_currency = 'BRL' and payable_currency = 'BRL')
      and fx_snapshot_rate is null and fx_snapshot_effective_at is null)
    or ((wallet_currency = 'UYU' or payable_currency = 'UYU')
      and fx_snapshot_rate is not null and fx_snapshot_rate > 0 and fx_snapshot_effective_at is not null)
  )
);

create index if not exists payable_payments_company_date_idx
  on public.payable_payments (company, payment_date desc);
create index if not exists payable_payments_account_date_idx
  on public.payable_payments (payable_id, payment_date desc);

alter table public.financial_transactions
  add column if not exists payable_payment_id uuid references public.payable_payments (id) on delete restrict,
  add column if not exists payable_reversal_of uuid references public.payable_payments (id) on delete restrict,
  add column if not exists payable_reversal_request_id uuid,
  add column if not exists payable_fee boolean not null default false;

create unique index if not exists financial_transactions_payable_payment_unique_idx
  on public.financial_transactions (payable_payment_id)
  where payable_payment_id is not null and not payable_fee and payable_reversal_of is null;
create unique index if not exists financial_transactions_payable_reversal_unique_idx
  on public.financial_transactions (payable_reversal_of)
  where payable_reversal_of is not null;
create unique index if not exists financial_transactions_payable_reversal_request_unique_idx
  on public.financial_transactions (payable_reversal_request_id)
  where payable_reversal_request_id is not null;
create unique index if not exists financial_transactions_payable_fee_unique_idx
  on public.financial_transactions (payable_payment_id)
  where payable_payment_id is not null and payable_fee;

create table if not exists public.payable_audit_log (
  id bigint generated always as identity primary key,
  company text not null check (company in ('cenoura_tech_solutions', 'acegua_security')),
  payable_id text,
  recurrence_id text,
  payment_id uuid,
  action text not null check (action in (
    'created', 'updated', 'cancelled', 'payment_recorded', 'payment_reversed',
    'recurrence_status_changed', 'recurrence_generated', 'recurrence_updated'
  )),
  reason text not null default '',
  before_data jsonb,
  after_data jsonb,
  actor_id uuid references auth.users (id) on delete set null,
  actor_name text not null,
  created_at timestamptz not null default now(),
  check (payable_id is not null or recurrence_id is not null or payment_id is not null)
);

create index if not exists payable_audit_company_created_idx
  on public.payable_audit_log (company, created_at desc);
create index if not exists payable_audit_payable_idx
  on public.payable_audit_log (payable_id, created_at desc);

alter table public.accounts_payable enable row level security;
alter table public.payable_recurrences enable row level security;
alter table public.payable_payments enable row level security;
alter table public.payable_audit_log enable row level security;

drop policy if exists "Payables are viewable by permitted team members" on public.accounts_payable;
create policy "Payables are viewable by permitted team members" on public.accounts_payable
for select to authenticated using (public.has_permission('finance.view') and public.has_company_access(company));
drop policy if exists "Payable recurrences are viewable by permitted team members" on public.payable_recurrences;
create policy "Payable recurrences are viewable by permitted team members" on public.payable_recurrences
for select to authenticated using (public.has_permission('finance.view') and public.has_company_access(company));
drop policy if exists "Payable payments are viewable by permitted team members" on public.payable_payments;
create policy "Payable payments are viewable by permitted team members" on public.payable_payments
for select to authenticated using (public.has_permission('finance.view') and public.has_company_access(company));
drop policy if exists "Payable audit is viewable by permitted team members" on public.payable_audit_log;
create policy "Payable audit is viewable by permitted team members" on public.payable_audit_log
for select to authenticated using (public.has_permission('finance.view') and public.has_company_access(company));

revoke all on public.accounts_payable, public.payable_recurrences, public.payable_payments, public.payable_audit_log
  from public, anon, authenticated;
grant select on public.accounts_payable, public.payable_recurrences, public.payable_payments, public.payable_audit_log
  to authenticated;

create or replace function public.payable_actor_name()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(nullif(btrim(profile.full_name), ''), nullif(btrim(profile.email), ''), auth.uid()::text)
  from public.user_profiles as profile
  where profile.user_id = auth.uid()
$$;

create or replace function public.create_account_payable(
  p_id text, p_company text, p_description text, p_category text, p_supplier_id text,
  p_currency text, p_amount numeric, p_issue_date date, p_due_date date,
  p_document_number text, p_notes text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_actor text; v_account public.accounts_payable%rowtype;
begin
  if auth.uid() is null or not public.has_permission('finance.view')
    or not public.has_permission('finance.create') then
    raise exception using errcode = '42501', message = 'Permission denied: payable creation';
  end if;
  if p_company not in ('cenoura_tech_solutions', 'acegua_security')
    or not public.has_company_access(p_company) or p_id is null
    or length(btrim(p_id)) not between 1 and 100
    or length(btrim(coalesce(p_description, ''))) not between 1 and 200
    or length(btrim(coalesce(p_category, ''))) not between 1 and 100
    or p_currency not in ('BRL', 'UYU') or p_amount is null or p_amount <= 0
    or p_amount <> round(p_amount, 2) or p_issue_date is null or p_due_date is null
    or length(coalesce(p_document_number, '')) > 100 or length(coalesce(p_notes, '')) > 500 then
    raise exception 'Dados inválidos para conta a pagar.';
  end if;
  if p_supplier_id is not null and not exists (select 1 from public.clients where id = p_supplier_id) then
    raise exception 'Fornecedor não encontrado.';
  end if;
  v_actor := coalesce(public.payable_actor_name(), auth.uid()::text);
  insert into public.accounts_payable (
    id, company, description, category, supplier_id, currency, amount, issue_date,
    due_date, document_number, notes, created_by, created_by_name
  ) values (
    p_id, p_company, btrim(p_description), btrim(p_category), p_supplier_id, p_currency,
    p_amount, p_issue_date, p_due_date, btrim(coalesce(p_document_number, '')),
    btrim(coalesce(p_notes, '')), auth.uid(), v_actor
  ) returning * into v_account;
  insert into public.payable_audit_log (company, payable_id, action, after_data, actor_id, actor_name)
  values (p_company, p_id, 'created', to_jsonb(v_account), auth.uid(), v_actor);
  return jsonb_build_object('id', p_id, 'existing', false);
end;
$$;

create or replace function public.update_account_payable(
  p_id text, p_company text, p_description text, p_category text, p_supplier_id text,
  p_currency text, p_amount numeric, p_issue_date date, p_due_date date,
  p_document_number text, p_notes text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_account public.accounts_payable%rowtype; v_before public.accounts_payable%rowtype;
  v_actor text; v_paid numeric;
begin
  if auth.uid() is null or not public.has_permission('finance.view')
    or not public.has_permission('finance.edit') or not public.has_company_access(p_company) then
    raise exception using errcode = '42501', message = 'Permission denied: payable update';
  end if;
  select * into v_account from public.accounts_payable where id = p_id and company = p_company for update;
  if not found or v_account.status <> 'pending' then raise exception 'Conta não editável.'; end if;
  v_before := v_account;
  select coalesce(sum(payment.principal),0) into v_paid
  from public.payable_payments payment
  where payment.payable_id=p_id
    and not exists(select 1 from public.financial_transactions reversal where reversal.payable_reversal_of=payment.id);
  if length(btrim(coalesce(p_description, ''))) not between 1 and 200
    or length(btrim(coalesce(p_category, ''))) not between 1 and 100
    or p_currency not in ('BRL', 'UYU') or p_amount is null or p_amount <= 0 or p_amount<v_paid
    or (v_paid>0 and p_currency<>v_account.currency)
    or p_amount <> round(p_amount, 2) or p_issue_date is null or p_due_date is null
    or length(coalesce(p_document_number,''))>100 or length(coalesce(p_notes,''))>500 then
    raise exception 'Dados inválidos para edição da conta.';
  end if;
  if p_supplier_id is not null and not exists (select 1 from public.clients where id=p_supplier_id) then
    raise exception 'Fornecedor não encontrado.';
  end if;
  v_actor := coalesce(public.payable_actor_name(), auth.uid()::text);
  update public.accounts_payable set
    description = btrim(p_description), category = btrim(p_category), supplier_id = p_supplier_id,
    currency = p_currency, amount = p_amount, issue_date = p_issue_date, due_date = p_due_date,
    document_number = btrim(coalesce(p_document_number, '')), notes = btrim(coalesce(p_notes, '')),
    updated_at = now()
  where id = p_id and company = p_company returning * into v_account;
  insert into public.payable_audit_log (company, payable_id, action, before_data, after_data, actor_id, actor_name)
  values (p_company, p_id, 'updated', to_jsonb(v_before), to_jsonb(v_account), auth.uid(), v_actor);
  return jsonb_build_object('id', p_id, 'existing', false);
end;
$$;

create or replace function public.cancel_account_payable(p_id text, p_company text, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_account public.accounts_payable%rowtype; v_before public.accounts_payable%rowtype;
  v_actor text; v_reason text := btrim(coalesce(p_reason, ''));
begin
  if auth.uid() is null or not public.has_permission('finance.view')
    or not public.has_permission('finance.edit') or not public.has_company_access(p_company) then
    raise exception using errcode = '42501', message = 'Permission denied: payable cancellation';
  end if;
  if length(v_reason) not between 10 and 500 then raise exception 'Justificativa inválida.'; end if;
  select * into v_account from public.accounts_payable where id = p_id and company = p_company for update;
  if not found or v_account.status = 'cancelled' then raise exception 'Conta não cancelável.'; end if;
  v_before := v_account;
  v_actor := coalesce(public.payable_actor_name(), auth.uid()::text);
  update public.accounts_payable set status = 'cancelled', cancelled_at = now(),
    cancelled_by = auth.uid(), cancelled_by_name = v_actor, cancellation_reason = v_reason,
    updated_at = now()
  where id = p_id and company = p_company returning * into v_account;
  insert into public.payable_audit_log (company, payable_id, action, before_data, after_data, reason, actor_id, actor_name)
  values (p_company, p_id, 'cancelled', to_jsonb(v_before), to_jsonb(v_account), v_reason, auth.uid(), v_actor);
  return jsonb_build_object('id', p_id, 'status', 'cancelled');
end;
$$;

create or replace function public.record_account_payable_payment(
  p_request_id uuid, p_company text, p_payable_id text, p_wallet_id text,
  p_principal numeric, p_interest numeric, p_discount numeric, p_fee numeric,
  p_payment_date date, p_payment_method text, p_notes text, p_conversion_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_account public.accounts_payable%rowtype; v_wallet public.financial_wallets%rowtype;
  v_existing public.payable_payments%rowtype; v_payment public.payable_payments%rowtype;
  v_balance numeric; v_rate numeric(14,6); v_rate_date date; v_wallet_amount numeric(12,2);
  v_debit numeric(12,2); v_actor text; v_signature text; v_paid numeric; v_account_found boolean;
begin
  if auth.uid() is null or not public.has_permission('finance.view')
    or not public.has_permission('finance.create') or not public.has_company_access(p_company) then
    raise exception using errcode = '42501', message = 'Permission denied: payable payment';
  end if;
  if p_request_id is null then raise exception 'Identificador de solicitação obrigatório.'; end if;
  v_signature := jsonb_build_array(p_company,p_payable_id,p_wallet_id,p_principal,p_interest,p_discount,p_fee,
    p_payment_date,p_payment_method,p_notes,p_conversion_reason)::text;
  select * into v_existing from public.payable_payments where request_id = p_request_id;
  if found then
    if v_existing.payable_id <> p_payable_id or v_existing.company <> p_company
      or v_existing.request_signature <> v_signature then
      raise exception 'Identificador de solicitação reutilizado com dados diferentes.';
    end if;
    return jsonb_build_object('id', v_existing.id, 'existing', true);
  end if;
  select * into v_account from public.accounts_payable where id = p_payable_id and company = p_company for update;
  v_account_found := found;
  select * into v_existing from public.payable_payments where request_id = p_request_id;
  if found then
    if v_existing.payable_id <> p_payable_id or v_existing.company <> p_company
      or v_existing.request_signature <> v_signature then
      raise exception 'Identificador de solicitação reutilizado com dados diferentes.';
    end if;
    return jsonb_build_object('id', v_existing.id, 'existing', true);
  end if;
  if not v_account_found or v_account.status <> 'pending' then raise exception 'Conta não está disponível para pagamento.'; end if;
  select * into v_wallet from public.financial_wallets where id = p_wallet_id for update;
  if not found or v_wallet.company <> p_company or v_wallet.status <> 'active'
    or v_wallet.opening_date > p_payment_date then raise exception 'Carteira inválida para pagamento.'; end if;
  if p_payment_date is null or p_principal is null or p_principal <= 0 or p_principal <> round(p_principal,2)
    or coalesce(p_interest,0) < 0 or coalesce(p_interest,0) <> round(coalesce(p_interest,0),2)
    or coalesce(p_discount,0) < 0 or coalesce(p_discount,0) <> round(coalesce(p_discount,0),2)
    or coalesce(p_fee,0) < 0 or coalesce(p_fee,0) <> round(coalesce(p_fee,0),2)
    or length(btrim(coalesce(p_payment_method,''))) not between 1 and 100
    or length(coalesce(p_notes,'')) > 500 then raise exception 'Dados inválidos para o pagamento.'; end if;
  select coalesce(sum(payment.principal),0) into v_paid
  from public.payable_payments payment where payment.payable_id = p_payable_id
    and not exists (select 1 from public.financial_transactions reversal where reversal.payable_reversal_of = payment.id);
  v_balance := v_account.amount - v_paid;
  if p_principal > v_balance or p_principal + coalesce(p_interest,0) <= coalesce(p_discount,0) then
    raise exception 'Pagamento superior ao saldo ou valores inválidos.';
  end if;
  if v_account.currency <> v_wallet.currency or v_wallet.currency = 'UYU' then
    select rate, effective_at into v_rate, v_rate_date from public.financial_exchange_rates
    where company = p_company and effective_at <= p_payment_date
    order by effective_at desc, created_at desc limit 1;
    if v_rate is null then raise exception 'Não há cotação histórica vigente para o pagamento.'; end if;
  end if;
  if v_account.currency <> v_wallet.currency then
    if length(btrim(coalesce(p_conversion_reason,''))) not between 10 and 500 then
      raise exception 'Conversão exige justificativa.';
    end if;
    v_wallet_amount := round(case when v_account.currency = 'BRL'
      then (p_principal + p_interest - p_discount) * v_rate
      else (p_principal + p_interest - p_discount) / v_rate end, 2);
  else
    if length(btrim(coalesce(p_conversion_reason,''))) > 0 then raise exception 'Justificativa de conversão não aplicável.'; end if;
    v_wallet_amount := p_principal + p_interest - p_discount;
  end if;
  if v_wallet_amount <= 0 then raise exception 'Valor convertido inválido.'; end if;
  v_debit := v_wallet_amount + p_fee;
  if public.financial_wallet_balance(p_wallet_id) < v_debit then raise exception 'Saldo insuficiente na carteira.'; end if;
  v_actor := coalesce(public.payable_actor_name(), auth.uid()::text);
  insert into public.payable_payments (
    request_id,request_signature,payable_id,company,wallet_id,payable_currency,wallet_currency,principal,interest,discount,fee,wallet_amount,
    payment_date,payment_method,notes,conversion_reason,fx_snapshot_rate,fx_snapshot_effective_at,created_by,created_by_name
  ) values (
    p_request_id,v_signature,p_payable_id,p_company,p_wallet_id,v_account.currency,v_wallet.currency,p_principal,coalesce(p_interest,0),
    coalesce(p_discount,0),coalesce(p_fee,0),v_wallet_amount,p_payment_date,btrim(p_payment_method),
    btrim(coalesce(p_notes,'')),btrim(coalesce(p_conversion_reason,'')),
    case when v_rate is not null then v_rate else null end,
    case when v_rate is not null then v_rate_date else null end,auth.uid(),v_actor
  ) returning * into v_payment;
  insert into public.financial_transactions (
    id,kind,description,category,amount,company,transaction_date,wallet_id,currency,
    fx_snapshot_rate,fx_snapshot_effective_at,payable_payment_id
  ) values (
    'AP-PAY-'||v_payment.id::text,'despesa',v_account.description,v_account.category,v_wallet_amount,
    p_company,p_payment_date,p_wallet_id,v_wallet.currency,
    case when v_wallet.currency='UYU' then v_rate else null end,
    case when v_wallet.currency='UYU' then v_rate_date else null end,v_payment.id
  );
  if p_fee > 0 then
    insert into public.financial_transactions (
      id,kind,description,category,amount,company,transaction_date,wallet_id,currency,
      fx_snapshot_rate,fx_snapshot_effective_at,payable_payment_id,payable_fee
    ) values (
      'AP-FEE-'||v_payment.id::text,'despesa','Tarifa: '||v_account.description,
      'Tarifa bancária ou de conversão',p_fee,p_company,p_payment_date,p_wallet_id,v_wallet.currency,
      case when v_wallet.currency='UYU' then v_rate else null end,
      case when v_wallet.currency='UYU' then v_rate_date else null end,v_payment.id,true
    );
  end if;
  insert into public.payable_audit_log (company,payable_id,payment_id,action,after_data,actor_id,actor_name)
  values (p_company,p_payable_id,v_payment.id,'payment_recorded',to_jsonb(v_payment),auth.uid(),v_actor);
  return jsonb_build_object('id',v_payment.id,'existing',false,'wallet_amount',v_wallet_amount,'fee',p_fee,'balance_due',v_balance-p_principal);
end;
$$;

create or replace function public.reverse_account_payable_payment(
  p_request_id uuid, p_payment_id uuid, p_reversal_date date, p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_payment public.payable_payments%rowtype; v_account public.accounts_payable%rowtype;
  v_actor text; v_reason text:=btrim(coalesce(p_reason,''));
begin
  if auth.uid() is null or not public.has_permission('finance.view')
    or not public.has_permission('finance.edit') or not public.has_company_access(
      (select company from public.payable_payments where id=p_payment_id)) then
    raise exception using errcode='42501',message='Permission denied: payable payment reversal';
  end if;
  if p_request_id is null or p_reversal_date is null or length(v_reason) not between 10 and 500 then
    raise exception 'Estorno exige data e justificativa válida.';
  end if;
  if exists(select 1 from public.financial_transactions where payable_reversal_request_id=p_request_id) then
    if not exists(select 1 from public.financial_transactions
      where payable_reversal_request_id=p_request_id and payable_reversal_of=p_payment_id) then
      raise exception 'Identificador de estorno reutilizado com outro pagamento.';
    end if;
    return jsonb_build_object('id',p_payment_id,'existing',true,'fee_refunded',false);
  end if;
  select * into v_payment from public.payable_payments where id=p_payment_id for update;
  if not found then raise exception 'Pagamento não encontrado.'; end if;
  if exists(select 1 from public.financial_transactions where payable_reversal_request_id=p_request_id) then
    if not exists(select 1 from public.financial_transactions
      where payable_reversal_request_id=p_request_id and payable_reversal_of=p_payment_id) then
      raise exception 'Identificador de estorno reutilizado com outro pagamento.';
    end if;
    return jsonb_build_object('id',p_payment_id,'existing',true,'fee_refunded',false);
  end if;
  select * into v_account from public.accounts_payable where id=v_payment.payable_id for update;
  if p_reversal_date < v_payment.payment_date then raise exception 'Data de estorno anterior ao pagamento.'; end if;
  if exists(select 1 from public.financial_transactions where payable_reversal_of=p_payment_id) then
    raise exception 'Pagamento já estornado.';
  end if;
  v_actor:=coalesce(public.payable_actor_name(),auth.uid()::text);
  insert into public.financial_transactions(
    id,kind,description,category,amount,company,transaction_date,wallet_id,currency,
    fx_snapshot_rate,fx_snapshot_effective_at,payable_reversal_of,payable_reversal_request_id
  ) values (
    'AP-REV-'||p_request_id::text,'receita','Estorno: '||v_account.description,v_account.category,
    v_payment.wallet_amount,v_payment.company,p_reversal_date,v_payment.wallet_id,v_payment.wallet_currency,
    v_payment.fx_snapshot_rate,v_payment.fx_snapshot_effective_at,p_payment_id,p_request_id
  );
  insert into public.payable_audit_log(company,payable_id,payment_id,action,reason,after_data,actor_id,actor_name)
  values(v_payment.company,v_payment.payable_id,p_payment_id,'payment_reversed',v_reason,
    jsonb_build_object('date',p_reversal_date,'amount',v_payment.wallet_amount,'request_id',p_request_id),
    auth.uid(),v_actor);
  return jsonb_build_object('id',p_payment_id,'existing',false,'fee_refunded',false);
end;
$$;

create or replace function public.create_payable_recurrence(
  p_id text,p_first_account_id text,p_company text,p_description text,p_category text,p_supplier_id text,
  p_currency text,p_amount numeric,p_issue_date date,p_start_date date,p_end_date date,
  p_document_number text,p_notes text,p_frequency text
)
returns jsonb
language plpgsql
security definer
set search_path=''
as $$
declare v_actor text; v_recurrence public.payable_recurrences%rowtype; v_account public.accounts_payable%rowtype;
begin
  if auth.uid() is null or not public.has_permission('finance.view')
    or not public.has_permission('finance.create') or not public.has_company_access(p_company) then
    raise exception using errcode='42501',message='Permission denied: payable recurrence creation';
  end if;
  if p_frequency not in ('weekly','monthly','yearly') or p_start_date is null
    or length(btrim(coalesce(p_id,''))) not between 1 and 100
    or length(btrim(coalesce(p_first_account_id,''))) not between 1 and 100
    or p_end_date is not null and p_end_date<p_start_date then raise exception 'Recorrência inválida.'; end if;
  v_actor:=coalesce(public.payable_actor_name(),auth.uid()::text);
  insert into public.payable_recurrences(id,company,description,category,supplier_id,currency,amount,
    document_number,notes,frequency,start_date,end_date,created_by,created_by_name)
  values(p_id,p_company,btrim(p_description),btrim(p_category),p_supplier_id,p_currency,p_amount,
    btrim(coalesce(p_document_number,'')),btrim(coalesce(p_notes,'')),p_frequency,p_start_date,p_end_date,auth.uid(),v_actor)
    returning * into v_recurrence;
  insert into public.accounts_payable(id,company,description,category,supplier_id,currency,amount,
    issue_date,due_date,document_number,notes,recurrence_id,recurrence_index,recurrence_date,created_by,created_by_name)
  values(p_first_account_id,p_company,btrim(p_description),btrim(p_category),p_supplier_id,p_currency,p_amount,
    p_issue_date,p_start_date,btrim(coalesce(p_document_number,'')),btrim(coalesce(p_notes,'')),p_id,0,p_start_date,auth.uid(),v_actor)
    returning * into v_account;
  insert into public.payable_audit_log(company,payable_id,recurrence_id,action,after_data,actor_id,actor_name)
  values(p_company,p_first_account_id,p_id,'created',
    jsonb_build_object('recurrence',to_jsonb(v_recurrence),'first_account',to_jsonb(v_account)),auth.uid(),v_actor);
  return jsonb_build_object('id',p_id,'count',1,'existing',false);
end;
$$;

create or replace function public.generate_payable_occurrences(p_recurrence_id text,p_company text,p_through_date date)
returns jsonb
language plpgsql
security definer
set search_path=''
as $$
declare v_recurrence public.payable_recurrences%rowtype; v_actor text; v_date date;
  v_count integer:=0; v_iterations integer:=0; v_inserted integer; v_account_id text;
begin
  if auth.uid() is null or not public.has_permission('finance.view')
    or not public.has_permission('finance.create') or not public.has_company_access(p_company) then
    raise exception using errcode='42501',message='Permission denied: payable recurrence generation';
  end if;
  select * into v_recurrence from public.payable_recurrences where id=p_recurrence_id and company=p_company for update;
  if not found or v_recurrence.status<>'active' or p_through_date is null then raise exception 'Recorrência indisponível.'; end if;
  v_actor:=coalesce(public.payable_actor_name(),auth.uid()::text);
  while v_recurrence.next_index<12000 loop
    v_date:=case v_recurrence.frequency
      when 'weekly' then v_recurrence.start_date+(7*v_recurrence.next_index)
      when 'monthly' then (v_recurrence.start_date+make_interval(months=>v_recurrence.next_index))::date
      else (v_recurrence.start_date+make_interval(years=>v_recurrence.next_index))::date end;
    if v_date>p_through_date or v_recurrence.end_date is not null and v_date>v_recurrence.end_date then exit; end if;
    if v_iterations>=500 then raise exception 'Gere no máximo 500 ocorrências por vez.'; end if;
    v_account_id:=gen_random_uuid()::text;
    insert into public.accounts_payable(id,company,description,category,supplier_id,currency,amount,issue_date,
      due_date,document_number,notes,recurrence_id,recurrence_index,recurrence_date,created_by,created_by_name)
    values(v_account_id,p_company,v_recurrence.description,v_recurrence.category,v_recurrence.supplier_id,
      v_recurrence.currency,v_recurrence.amount,v_date,v_date,v_recurrence.document_number,v_recurrence.notes,
      v_recurrence.id,v_recurrence.next_index,v_date,auth.uid(),v_actor)
    on conflict (recurrence_id,recurrence_index) where recurrence_id is not null do nothing;
    get diagnostics v_inserted = row_count;
    if v_inserted>0 then
      v_count:=v_count+1;
      insert into public.payable_audit_log(company,payable_id,recurrence_id,action,after_data,actor_id,actor_name)
      values(p_company,v_account_id,p_recurrence_id,'recurrence_generated',
        jsonb_build_object('index',v_recurrence.next_index,'due_date',v_date,
          'account',(select to_jsonb(a) from public.accounts_payable a where a.id=v_account_id)),
        auth.uid(),v_actor);
    end if;
    v_recurrence.next_index:=v_recurrence.next_index+1;
    v_iterations:=v_iterations+1;
  end loop;
  update public.payable_recurrences
  set next_index=v_recurrence.next_index,
    history=history||case when v_count>0 then jsonb_build_array(jsonb_build_object(
      'count',v_count,'through',p_through_date,'by',v_actor,'at',now())) else '[]'::jsonb end
  where id=v_recurrence.id;
  if v_count>0 then
    insert into public.payable_audit_log(company,recurrence_id,action,after_data,actor_id,actor_name)
    values(p_company,p_recurrence_id,'recurrence_generated',jsonb_build_object('count',v_count,'through',p_through_date),auth.uid(),v_actor);
  end if;
  return jsonb_build_object('count',v_count,'next_index',v_recurrence.next_index);
end;
$$;

create or replace function public.set_payable_recurrence_status(
  p_recurrence_id text,p_company text,p_status text,p_expected_status text,p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path=''
as $$
declare v_recurrence public.payable_recurrences%rowtype; v_actor text; v_reason text:=btrim(coalesce(p_reason,''));
begin
  if auth.uid() is null or not public.has_permission('finance.view')
    or not public.has_permission('finance.edit') or not public.has_company_access(p_company) then
    raise exception using errcode='42501',message='Permission denied: payable recurrence update';
  end if;
  if p_status not in ('active','paused','cancelled') or length(v_reason) not between 10 and 500 then
    raise exception 'Situação ou justificativa inválida.';
  end if;
  select * into v_recurrence from public.payable_recurrences where id=p_recurrence_id and company=p_company for update;
  if not found or v_recurrence.status<>p_expected_status or v_recurrence.status='cancelled' then
    raise exception 'A situação mudou ou a recorrência foi cancelada.';
  end if;
  v_actor:=coalesce(public.payable_actor_name(),auth.uid()::text);
  update public.payable_recurrences set status=p_status,
    history=history||jsonb_build_array(jsonb_build_object('from',v_recurrence.status,'to',p_status,
      'reason',v_reason,'by',v_actor,'at',now())),
    next_index=case when p_status='cancelled' then 12000 else next_index end
  where id=p_recurrence_id;
  insert into public.payable_audit_log(company,recurrence_id,action,reason,before_data,after_data,actor_id,actor_name)
  values(p_company,p_recurrence_id,'recurrence_status_changed',v_reason,
    jsonb_build_object('status',v_recurrence.status),jsonb_build_object('status',p_status),auth.uid(),v_actor);
  return jsonb_build_object('status',p_status);
end;
$$;

create or replace function public.edit_payable_recurrence_occurrences(
  p_recurrence_id text,p_company text,p_scope text,p_description text,p_category text,
  p_amount numeric,p_supplier_id text,p_document_number text,p_notes text
)
returns jsonb
language plpgsql
security definer
set search_path=''
as $$
declare v_recurrence public.payable_recurrences%rowtype; v_actor text; v_count integer;
  v_before jsonb; v_after jsonb;
begin
  if auth.uid() is null or not public.has_permission('finance.view')
    or not public.has_permission('finance.edit') or not public.has_company_access(p_company) then
    raise exception using errcode='42501',message='Permission denied: payable recurrence edit';
  end if;
  if p_scope not in ('next','future') or length(btrim(coalesce(p_description,''))) not between 1 and 200
    or length(btrim(coalesce(p_category,''))) not between 1 and 100 or p_amount is null
    or p_amount<=0 or p_amount<>round(p_amount,2) or length(coalesce(p_document_number,''))>100
    or length(coalesce(p_notes,''))>500 then
    raise exception 'Dados inválidos para editar ocorrências.';
  end if;
  if p_supplier_id is not null and not exists(select 1 from public.clients where id=p_supplier_id) then
    raise exception 'Fornecedor não encontrado.';
  end if;
  select * into v_recurrence from public.payable_recurrences where id=p_recurrence_id and company=p_company for update;
  if not found or v_recurrence.status='cancelled' then raise exception 'Recorrência indisponível.'; end if;
  v_actor:=coalesce(public.payable_actor_name(),auth.uid()::text);
  with eligible as materialized (
    select a.id,to_jsonb(a) as before_data from public.accounts_payable a
    where a.recurrence_id=p_recurrence_id and a.company=p_company and a.status='pending'
      and a.due_date>=current_date
      and not exists(select 1 from public.payable_payments p
        where p.payable_id=a.id and not exists(select 1 from public.financial_transactions r where r.payable_reversal_of=p.id))
    order by a.recurrence_index
    limit case when p_scope='next' then 1 else 12000 end
    for update
  ), updated as (
    update public.accounts_payable a set description=btrim(p_description),category=btrim(p_category),
      amount=p_amount,supplier_id=p_supplier_id,document_number=btrim(coalesce(p_document_number,'')),
      notes=btrim(coalesce(p_notes,'')),updated_at=now()
    from eligible where a.id=eligible.id
    returning a.id,to_jsonb(a) as after_data
  )
  select count(*)::integer,jsonb_agg(eligible.before_data),jsonb_agg(updated.after_data)
    into v_count,v_before,v_after
  from updated join eligible using(id);
  if v_count=0 then raise exception 'Nenhuma ocorrência futura editável.'; end if;
  insert into public.payable_audit_log(company,recurrence_id,action,reason,after_data,actor_id,actor_name)
  values(p_company,p_recurrence_id,'recurrence_updated',p_scope,
    jsonb_build_object('count',v_count,'before',v_before,'after',v_after),
    auth.uid(),v_actor);
  update public.payable_recurrences
  set history=history||jsonb_build_array(jsonb_build_object(
    'action','occurrences_edited','scope',p_scope,'count',v_count,'by',v_actor,'at',now()))
  where id=p_recurrence_id and company=p_company;
  return jsonb_build_object('updated',v_count);
end;
$$;

create or replace function public.guard_managed_payable_transaction()
returns trigger
language plpgsql
security invoker
set search_path=''
as $$
begin
  if current_user in ('postgres','service_role','supabase_admin') then
    if tg_op='DELETE' then return old; end if;
    return new;
  end if;
  if (tg_op='INSERT' and (new.payable_payment_id is not null or new.payable_reversal_of is not null))
    or (tg_op='UPDATE' and (old.payable_payment_id is not null or new.payable_payment_id is not null
      or old.payable_reversal_of is not null or new.payable_reversal_of is not null))
    or (tg_op='DELETE' and (old.payable_payment_id is not null or old.payable_reversal_of is not null)) then
    raise exception using errcode='42501',message='Lançamentos de contas a pagar só podem ser alterados pelas RPCs financeiras.';
  end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists financial_transactions_payable_guard on public.financial_transactions;
create trigger financial_transactions_payable_guard before insert or update or delete
on public.financial_transactions for each row execute function public.guard_managed_payable_transaction();

revoke all on function public.payable_actor_name() from public,anon,authenticated;
revoke all on function public.create_account_payable(text,text,text,text,text,text,numeric,date,date,text,text) from public,anon;
revoke all on function public.update_account_payable(text,text,text,text,text,text,numeric,date,date,text,text) from public,anon;
revoke all on function public.cancel_account_payable(text,text,text) from public,anon;
revoke all on function public.record_account_payable_payment(uuid,text,text,text,numeric,numeric,numeric,numeric,date,text,text,text) from public,anon;
revoke all on function public.reverse_account_payable_payment(uuid,uuid,date,text) from public,anon;
revoke all on function public.create_payable_recurrence(text,text,text,text,text,text,text,numeric,date,date,date,text,text,text) from public,anon;
revoke all on function public.generate_payable_occurrences(text,text,date) from public,anon;
revoke all on function public.set_payable_recurrence_status(text,text,text,text,text) from public,anon;
revoke all on function public.edit_payable_recurrence_occurrences(text,text,text,text,text,numeric,text,text,text) from public,anon;
revoke all on function public.guard_managed_payable_transaction() from public,anon,authenticated;
grant execute on function public.create_account_payable(text,text,text,text,text,text,numeric,date,date,text,text) to authenticated;
grant execute on function public.update_account_payable(text,text,text,text,text,text,numeric,date,date,text,text) to authenticated;
grant execute on function public.cancel_account_payable(text,text,text) to authenticated;
grant execute on function public.record_account_payable_payment(uuid,text,text,text,numeric,numeric,numeric,numeric,date,text,text,text) to authenticated;
grant execute on function public.reverse_account_payable_payment(uuid,uuid,date,text) to authenticated;
grant execute on function public.create_payable_recurrence(text,text,text,text,text,text,text,numeric,date,date,date,text,text,text) to authenticated;
grant execute on function public.generate_payable_occurrences(text,text,date) to authenticated;
grant execute on function public.set_payable_recurrence_status(text,text,text,text,text) to authenticated;
grant execute on function public.edit_payable_recurrence_occurrences(text,text,text,text,text,numeric,text,text,text) to authenticated;

commit;
