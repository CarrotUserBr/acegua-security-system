create or replace function public.set_financial_transfer_fee_snapshot()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.currency = 'BRL' then
    new.fx_snapshot_rate := null;
    new.fx_snapshot_effective_at := null;
  elsif new.currency = 'UYU' and new.fx_snapshot_rate is null then
    select rate, effective_at
      into new.fx_snapshot_rate, new.fx_snapshot_effective_at
    from public.financial_exchange_rates
    where company = new.company and effective_at <= new.transaction_date
    order by effective_at desc, created_at desc
    limit 1;
    if new.fx_snapshot_rate is null then
      raise exception 'Não há cotação vigente para registrar a tarifa em UYU.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists financial_transactions_transfer_fee_snapshot on public.financial_transactions;
create trigger financial_transactions_transfer_fee_snapshot
before insert on public.financial_transactions
for each row when (new.financial_transfer_id is not null)
execute function public.set_financial_transfer_fee_snapshot();

revoke all on function public.set_financial_transfer_fee_snapshot() from public, anon, authenticated;
