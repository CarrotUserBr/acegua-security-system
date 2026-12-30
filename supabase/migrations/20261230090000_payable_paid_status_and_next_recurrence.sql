-- Contas a pagar: baixa o status ao registrar pagamento (paid/partial),
-- gera a próxima ocorrência da recorrência ao quitar e corrige os dados
-- existentes (contas já pagas que continuavam "pending").
begin;

alter table public.accounts_payable
  drop constraint if exists accounts_payable_status_check,
  drop constraint if exists accounts_payable_check1;
alter table public.accounts_payable
  add constraint accounts_payable_status_check
    check (status in ('pending', 'partial', 'paid', 'cancelled')),
  add constraint accounts_payable_check1 check (
    (status in ('pending', 'partial', 'paid') and cancelled_at is null and cancelled_by is null
      and cancelled_by_name = '' and cancellation_reason = '')
    or (status = 'cancelled' and cancelled_at is not null and length(btrim(cancelled_by_name)) > 0
      and length(btrim(cancellation_reason)) between 10 and 500)
  );

create or replace function public.settle_account_payable(p_payable_id text, p_actor text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_account public.accounts_payable%rowtype;
  v_recurrence public.payable_recurrences%rowtype;
  v_paid numeric;
  v_status text;
  v_date date;
  v_new_id text;
begin
  select * into v_account from public.accounts_payable where id = p_payable_id for update;
  if not found or v_account.status = 'cancelled' then return; end if;
  select coalesce(sum(payment.principal), 0) into v_paid
  from public.payable_payments payment
  where payment.payable_id = p_payable_id
    and not exists (select 1 from public.financial_transactions reversal
      where reversal.payable_reversal_of = payment.id);
  v_status := case when v_paid >= v_account.amount then 'paid'
    when v_paid > 0 then 'partial' else 'pending' end;
  update public.accounts_payable
    set status = v_status, updated_at = now()
    where id = p_payable_id;
  if v_status <> 'paid' or v_account.recurrence_id is null then return; end if;
  select * into v_recurrence from public.payable_recurrences
    where id = v_account.recurrence_id and company = v_account.company for update;
  if not found or v_recurrence.status <> 'active' or v_recurrence.next_index >= 12000 then return; end if;
  -- Só gera quando a conta quitada é a última ocorrência gerada; chamadas
  -- repetidas (backfill, estorno e novo pagamento) não criam meses extras.
  if v_account.recurrence_index is distinct from v_recurrence.next_index - 1 then return; end if;
  if exists (select 1 from public.accounts_payable
      where recurrence_id = v_recurrence.id and recurrence_index = v_recurrence.next_index) then
    return;
  end if;
  v_date := case v_recurrence.frequency
    when 'weekly' then v_recurrence.start_date + (7 * v_recurrence.next_index)
    when 'monthly' then (v_recurrence.start_date + make_interval(months => v_recurrence.next_index))::date
    else (v_recurrence.start_date + make_interval(years => v_recurrence.next_index))::date end;
  if v_recurrence.end_date is not null and v_date > v_recurrence.end_date then return; end if;
  v_new_id := 'AP-' || gen_random_uuid()::text;
  insert into public.accounts_payable (
    id, company, description, category, supplier_id, currency, amount, issue_date,
    due_date, document_number, notes, status, recurrence_id, recurrence_index,
    recurrence_date, created_by, created_by_name
  ) values (
    v_new_id, v_recurrence.company, v_recurrence.description, v_recurrence.category,
    v_recurrence.supplier_id, v_recurrence.currency, v_recurrence.amount, v_date,
    v_date, v_recurrence.document_number, v_recurrence.notes, 'pending',
    v_recurrence.id, v_recurrence.next_index, v_date, null, p_actor
  );
  update public.payable_recurrences
    set next_index = next_index + 1,
      history = history || jsonb_build_array(jsonb_build_object(
        'count', 1, 'through', v_date, 'by', p_actor, 'at', now(),
        'reason', 'next occurrence generated on payment'))
    where id = v_recurrence.id;
  insert into public.payable_audit_log (company, payable_id, recurrence_id, action, after_data, actor_name)
  values (v_recurrence.company, v_new_id, v_recurrence.id, 'recurrence_generated',
    jsonb_build_object('index', v_recurrence.next_index, 'due_date', v_date,
      'account', (select to_jsonb(a) from public.accounts_payable a where a.id = v_new_id)),
    p_actor);
end;
$$;

revoke all on function public.settle_account_payable(text, text) from public, anon, authenticated;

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
  if not v_account_found or v_account.status not in ('pending','partial') then raise exception 'Conta não está disponível para pagamento.'; end if;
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
  perform public.settle_account_payable(p_payable_id, v_actor);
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
  perform public.settle_account_payable(v_payment.payable_id, v_actor);
  return jsonb_build_object('id',p_payment_id,'existing',false,'fee_refunded',false);
end;
$$;

-- Correção dos dados existentes: baixa contas já pagas e gera a próxima
-- ocorrência das recorrências quitadas (ex.: GKM 20/01/2027 e a seguinte
-- do salário da Lurdes).
do $$
declare v_id text;
begin
  for v_id in select id from public.accounts_payable where status <> 'cancelled' loop
    perform public.settle_account_payable(v_id, 'Correção automática v1.19.0');
  end loop;
end;
$$;

commit;
