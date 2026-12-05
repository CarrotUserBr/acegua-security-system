const fs = require("node:fs");
const assert = require("node:assert/strict");
const { PGlite } = require(process.env.PGLITE_PATH || "@electric-sql/pglite");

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
  for (const name of [
    "supabase/schema.sql",
    "supabase/migrations/20261202120000_add_service_order_financial_closure.sql",
    "supabase/migrations/20261203100000_add_financial_wallets_and_exchange_rates.sql",
    "supabase/migrations/20261203110000_add_financial_transfers.sql",
  ]) {
    try {
      await db.exec(fs.readFileSync(name, "utf8"));
      console.log("Applied", name);
    } catch (error) {
      console.error("Failed", name, error.message);
      throw error;
    }
  }
  await db.exec(`
    insert into auth.users (id) values
      ('00000000-0000-4000-8000-000000000101'),
      ('00000000-0000-4000-8000-000000000102');
    insert into public.roles (id, name, permissions) values
      ('00000000-0000-4000-8000-000000000201', 'Finance Test',
       '{"finance.view":true,"finance.create":true,"finance.edit":true,"finance.delete":true}'),
      ('00000000-0000-4000-8000-000000000202', 'View Test', '{"finance.view":true}');
    insert into public.user_profiles (user_id, full_name, email, role_id, companies) values
      ('00000000-0000-4000-8000-000000000101', 'Finance Test', 'finance@example.invalid',
       '00000000-0000-4000-8000-000000000201', array['acegua_security']),
      ('00000000-0000-4000-8000-000000000102', 'View Test', 'view@example.invalid',
       '00000000-0000-4000-8000-000000000202', array['acegua_security']);
    insert into public.financial_wallets (id, company, name, currency, opening_balance, opening_date) values
      ('brl', 'acegua_security', 'BRL', 'BRL', 500, '2026-01-01'),
      ('uyu1', 'acegua_security', 'UYU 1', 'UYU', 1000, '2026-01-01'),
      ('uyu2', 'acegua_security', 'UYU 2', 'UYU', 0, '2026-01-01'),
      ('other', 'cenoura_tech_solutions', 'Other', 'BRL', 100, '2026-01-01');
    insert into public.financial_exchange_rates (id, company, rate, effective_at)
      values ('rate', 'acegua_security', 7.5, '2026-01-15');
    grant usage on schema public to authenticated;
    grant select on public.financial_transactions to authenticated;
    select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000101', false);
    set role authenticated;
  `);
  const transfer = async (id, from, to, date = "2026-02-01", amount = 25, fee = 1, manual = null, reason = "") =>
    db.query(`select public.create_financial_transfer($1, 'acegua_security', $2, $3, $4, $5, $6, $7, 'Teste de transferência', $8, $9) as result`,
      [id, from, to, amount, fee, date, `${date}T12:00:00Z`, manual, reason]);
  const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
  await assert.rejects(transfer(id(301), "brl", "uyu1"), /fx_snapshot_check/);
  await assert.rejects(transfer(id(302), "uyu1", "uyu2"), /fx_snapshot_check/);
  console.log("Reproduced original BRL/UYU and UYU/UYU fee failures.");
  await db.exec("reset role");
  await db.exec(fs.readFileSync("supabase/migrations/20261203120000_fix_transfer_fee_snapshots.sql", "utf8"));
  await db.exec("set role authenticated");
  const a = await transfer(id(301), "brl", "uyu1");
  assert.equal(a.rows[0].result.existing, false);
  const same = await transfer(id(301), "brl", "uyu1");
  assert.equal(same.rows[0].result.existing, true);
  await transfer(id(302), "uyu1", "uyu2");
  await transfer(id(303), "uyu1", "brl", "2026-02-01", 25, 1, 8, "Cotação manual justificada");
  const fees = (await db.query("select financial_transfer_id, currency, fx_snapshot_rate::text, fx_snapshot_effective_at::text from public.financial_transactions order by financial_transfer_id")).rows;
  assert.equal(fees.length, 3);
  assert.equal(fees[0].currency, "BRL");
  assert.equal(fees[0].fx_snapshot_rate, null);
  assert.equal(fees[1].fx_snapshot_rate, "7.500000");
  assert.equal(fees[1].fx_snapshot_effective_at, "2026-01-15");
  assert.equal(fees[2].fx_snapshot_rate, "8.000000");
  assert.equal(fees[2].fx_snapshot_effective_at, "2026-02-01");
  assert.equal((await db.query("select count(*)::int as n from public.financial_wallets where id='other'")).rows[0].n, 0);
  await assert.rejects(db.query("update public.financial_transactions set amount=2 where financial_transfer_id=$1", [id(301)]),
    /Tarifas de transferência não podem ser alteradas diretamente/);
  await assert.rejects(transfer(id(304), "uyu1", "uyu2", "2026-01-10"), /Não há cotação/);
  await assert.rejects(transfer(id(305), "brl", "other"), /carteiras/);
  await assert.rejects(transfer(id(306), "brl", "uyu1", "2026-02-01", 10000), /Saldo insuficiente/);
  const count = (await db.query("select count(*)::int as n from public.financial_transfers")).rows[0].n;
  assert.equal(count, 3);
  await db.query("select public.reverse_financial_transfer($1, $2, $3)", [id(307), id(301), "Estorno de teste justificado"]);
  const after = (await db.query("select count(*)::int as n from public.financial_transactions")).rows[0].n;
  assert.equal(after, 3);
  await db.exec("select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000102', false)");
  await assert.rejects(transfer(id(308), "brl", "uyu1"), /Permission denied/);
  console.log("PASS: taxas BRL/UYU e UYU/UYU, câmbio manual, duplicidade, atomicidade, estorno, isolamento e permissões.");
  await db.close();
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
