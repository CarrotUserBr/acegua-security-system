const fs = require("node:fs");
const assert = require("node:assert/strict");
const { PGlite } = require(process.env.PGLITE_PATH || "@electric-sql/pglite");

const migrationFiles = [
  "supabase/schema.sql",
  "supabase/migrations/20261202120000_add_service_order_financial_closure.sql",
  "supabase/migrations/20261203100000_add_financial_wallets_and_exchange_rates.sql",
  "supabase/migrations/20261203110000_add_financial_transfers.sql",
  "supabase/migrations/20261203120000_fix_transfer_fee_snapshots.sql",
  "supabase/migrations/20261204100000_add_accounts_payable_cloud.sql",
  "supabase/migrations/20261205100000_add_financial_reconciliation_and_closures.sql",
];

async function main() {
  const db = new PGlite();
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    create function auth.jwt() returns jsonb language sql stable as $$ select '{}'::jsonb $$;
    grant usage on schema auth to authenticated;
    grant execute on function auth.uid(), auth.jwt() to authenticated;
  `);
  for (const file of migrationFiles) {
    await db.exec(fs.readFileSync(file, "utf8"));
    console.log("Applied", file);
  }
  await db.exec(`
    insert into auth.users (id) values
      ('00000000-0000-4000-8000-000000000101'),
      ('00000000-0000-4000-8000-000000000102');
    insert into public.roles (id,name,permissions) values
      ('00000000-0000-4000-8000-000000000201','Finance',
       '{"finance.view":true,"finance.create":true,"finance.edit":true,"finance.delete":true}'),
      ('00000000-0000-4000-8000-000000000202','View only','{"finance.view":true}');
    insert into public.user_profiles(user_id,full_name,email,role_id,companies) values
      ('00000000-0000-4000-8000-000000000101','Finance','finance@example.invalid',
       '00000000-0000-4000-8000-000000000201',array['acegua_security']),
      ('00000000-0000-4000-8000-000000000102','View','view@example.invalid',
       '00000000-0000-4000-8000-000000000202',array['acegua_security']);
    insert into public.financial_wallets(id,company,name,currency,opening_balance,opening_date) values
      ('brl','acegua_security','BRL','BRL',500,'2026-01-01'),
      ('empty','acegua_security','Empty','BRL',0,'2026-01-01'),
      ('uyu','acegua_security','UYU','UYU',1000,'2026-01-01');
    insert into public.financial_exchange_rates(id,company,rate,effective_at)
      values('rate','acegua_security',7.5,'2026-01-15');
    grant usage on schema public to authenticated;
    grant select on public.financial_transactions, public.financial_wallets to authenticated;
    select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000101',false);
    set role authenticated;
  `);

  const create = (id, amount = 100, company = "acegua_security", currency = "BRL") => db.query(
    `select public.create_account_payable($1,$2,'Office rent','Facilities',null,$4,$3,
      '2026-01-01','2026-02-01','','') as result`,
    [id, company, amount, currency],
  );
  const requestId = "00000000-0000-4000-8000-000000000301";
  const walletBalance = async (walletId) => {
    await db.exec("reset role");
    const result = await db.query(
      "select public.financial_wallet_balance($1) as balance",
      [walletId],
    );
    await db.exec("set role authenticated");
    return result.rows[0].balance;
  };
  await create("AP-1");
  const paymentResult = await db.query(
    `select public.record_account_payable_payment($1,'acegua_security','AP-1','brl',
      25,0,0,1,'2026-02-01','bank transfer','','') as result`,
    [requestId],
  );
  const payment = paymentResult.rows[0].result;
  assert.equal(Number(payment.wallet_amount), 25);
  assert.equal(Number(payment.fee), 1);
  assert.equal(Number(payment.balance_due), 75);
  assert.equal(await walletBalance("brl"), "474.00");
  assert.equal((await db.query("select count(*)::int as n from public.financial_transactions where payable_payment_id=$1", [payment.id])).rows[0].n, 2);

  const retry = await db.query(
    `select public.record_account_payable_payment($1,'acegua_security','AP-1','brl',
      25,0,0,1,'2026-02-01','bank transfer','','') as result`,
    [requestId],
  );
  assert.equal(retry.rows[0].result.existing, true);
  await assert.rejects(db.query(
    `select public.record_account_payable_payment($1,'acegua_security','AP-1','brl',
      24,0,0,1,'2026-02-01','bank transfer','','')`,
    [requestId],
  ), /reutilizado com dados diferentes/);
  await assert.rejects(db.query(
    `select public.record_account_payable_payment('00000000-0000-4000-8000-000000000302',
      'acegua_security','AP-1','empty',75,0,0,1,'2026-02-01','bank transfer','','')`,
  ), /Saldo insuficiente/);
  assert.equal((await db.query("select count(*)::int as n from public.payable_payments")).rows[0].n, 1);
  await assert.rejects(db.query(
    `select public.record_account_payable_payment('00000000-0000-4000-8000-000000000304',
      'acegua_security','AP-1','uyu',10,0,0,0,'2026-01-10','cash','','Conversão cambial')`,
  ), /Não há cotação histórica/);
  const toUru = await db.query(
    `select public.record_account_payable_payment('00000000-0000-4000-8000-000000000305',
      'acegua_security','AP-1','uyu',10,0,0,0,'2026-02-01','cash','','Conversão BRL para UYU') as result`,
  );
  const uruPayment = (await db.query("select payable_currency,wallet_currency,fx_snapshot_rate::text from public.payable_payments where id=$1", [toUru.rows[0].result.id])).rows[0];
  assert.equal(uruPayment.payable_currency, "BRL");
  assert.equal(uruPayment.wallet_currency, "UYU");
  assert.equal(uruPayment.fx_snapshot_rate, "7.500000");
  await create("AP-UYU", 75, "acegua_security", "UYU");
  const toBrl = await db.query(
    `select public.record_account_payable_payment('00000000-0000-4000-8000-000000000306',
      'acegua_security','AP-UYU','brl',10,0,0,0,'2026-02-01','cash','','Conversão UYU para BRL') as result`,
  );
  const brlPayment = (await db.query("select payable_currency,wallet_currency,fx_snapshot_rate::text from public.payable_payments where id=$1", [toBrl.rows[0].result.id])).rows[0];
  assert.equal(brlPayment.payable_currency, "UYU");
  assert.equal(brlPayment.wallet_currency, "BRL");
  assert.equal(brlPayment.fx_snapshot_rate, "7.500000");

  const reversalId = "00000000-0000-4000-8000-000000000303";
  await db.query(
    "select public.reverse_account_payable_payment($1,$2,'2026-02-02','Teste de estorno auditável')",
    [reversalId, payment.id],
  );
  const reversalRetry = await db.query(
    "select public.reverse_account_payable_payment($1,$2,'2026-02-02','Teste de estorno auditável') as result",
    [reversalId, payment.id],
  );
  assert.equal(reversalRetry.rows[0].result.existing, true);
  assert.equal(await walletBalance("brl"), "497.67");
  assert.equal((await db.query("select count(*)::int as n from public.financial_transactions where payable_fee")).rows[0].n, 1);

  await db.query(
    `select public.create_payable_recurrence('REC-1','REC-AP-1','acegua_security','Monthly rent',
      'Facilities',null,'BRL',10,'2026-03-31','2026-03-31',null,'','', 'monthly')`,
  );
  const generated = await db.query(
    "select public.generate_payable_occurrences('REC-1','acegua_security','2026-05-31') as result",
  );
  assert.equal(generated.rows[0].result.count, 2);
  const repeatedGeneration = await db.query(
    "select public.generate_payable_occurrences('REC-1','acegua_security','2026-05-31') as result",
  );
  assert.equal(repeatedGeneration.rows[0].result.count, 0);
  assert.equal((await db.query("select count(*)::int as n from public.payable_payments")).rows[0].n, 3);
  assert.equal((await db.query("select count(*)::int as n from public.accounts_payable where recurrence_id='REC-1'")).rows[0].n, 3);

  await db.exec("reset role");
  await db.query(`insert into public.accounts_payable(id,company,description,category,currency,amount,issue_date,due_date)
    values('AP-OTHER','cenoura_tech_solutions','Other company','Facilities','BRL',50,'2026-01-01','2026-02-01')`);
  await db.exec("set role authenticated");
  const visible = await db.query("select id,company from public.accounts_payable order by id");
  assert.equal(visible.rows.length, 5);
  assert.ok(visible.rows.every((row) => row.company === "acegua_security"));
  assert.ok(["AP-1", "AP-UYU", "REC-AP-1"].every(
    (id) => visible.rows.some((row) => row.id === id),
  ));
  await db.exec("reset role");
  await db.exec("select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000102',false); set role authenticated");
  await assert.rejects(create("AP-DENIED"), /Permission denied/);
  await db.exec("reset role");
  await db.exec("select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000101',false); set role authenticated");

  const reconciliation = {
    id: "RECON-1",
    company: "acegua_security",
    walletId: "brl",
    periodStart: "2026-01-01",
    periodEnd: "2026-01-31",
    statementOpening: 0,
    statementClosing: 500,
    adjustmentAmount: 0,
    adjustmentReason: "",
    matchedMovementIds: [],
    status: "reconciled",
  };
  const savedReconciliation = await db.query(
    "select (public.save_financial_reconciliation($1::jsonb)).status as status",
    [JSON.stringify(reconciliation)],
  );
  assert.equal(savedReconciliation.rows[0].status, "reconciled");
  await db.exec(`reset role;
    insert into public.service_order_financial_declarations (
      service_order_reference, company, total_amount, declared_status,
      declared_received_amount, declared_balance_amount, declared_due_date,
      status, reported_by_name
    ) values ('SO-RECEIVABLE-TEST','acegua_security',100,'unpaid',0,100,
      '2026-02-20','pending','Finance test');
    insert into public.accounts_receivable (
      declaration_id, service_order_reference, company, total_amount,
      initial_received_amount, amount_paid, balance_due, due_date, status
    ) select id, service_order_reference, company, total_amount, 0, 0, 100,
      '2026-02-20','open'
      from public.service_order_financial_declarations
      where service_order_reference = 'SO-RECEIVABLE-TEST';
    set role authenticated;`);
  const closure = await db.query(
    `select (public.close_financial_period('CLOSE-1','acegua_security','2026-02-01','2026-02-28',
      '{"totalsByCurrency":[],"rates":[]}'::jsonb)).status as status`,
  );
  assert.equal(closure.rows[0].status, "closed");
  await db.exec("reset role");
  await assert.rejects(db.exec(`update public.accounts_receivable
    set total_amount = 101, balance_due = 101
    where service_order_reference = 'SO-RECEIVABLE-TEST'`),
  /período financeiro está fechado/);
  await db.exec("set role authenticated");
  await assert.rejects(db.exec(`insert into public.financial_transactions
    (id,kind,description,category,amount,company,transaction_date,wallet_id,currency)
    values('CLOSED-TX','despesa','Closed period test','Teste',1,'acegua_security','2026-02-10','brl','BRL')`),
  /período financeiro está fechado/);
  await db.query("select public.reopen_financial_period('CLOSE-1','Correção autorizada do fechamento')");
  await db.exec(`insert into public.financial_transactions
    (id,kind,description,category,amount,company,transaction_date,wallet_id,currency)
    values('CLOSED-TX','despesa','Closed period test','Teste',1,'acegua_security','2026-02-10','brl','BRL')`);
  await assert.rejects(db.query(
    `select public.close_financial_period('CLOSE-OTHER','cenoura_tech_solutions','2026-02-01','2026-02-28','{}'::jsonb)`,
  ), /Permissão financeira insuficiente/);

  await db.close();
  console.log("PASS: payable workflows, reconciliation, monthly closure, closed-period guard, authorized reopening, company isolation and permissions (simulated PostgreSQL; not live Supabase).");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
