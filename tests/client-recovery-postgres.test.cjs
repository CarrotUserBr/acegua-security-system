const fs = require("node:fs");
const assert = require("node:assert/strict");
const { PGlite } = require(process.env.PGLITE_PATH || "@electric-sql/pglite");

async function main() {
  const db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth; create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    create function auth.jwt() returns jsonb language sql stable as $$ select '{}'::jsonb $$;
    grant usage on schema auth, public to authenticated;
    grant execute on function auth.uid(), auth.jwt() to authenticated;
  `);
  const files = [
    "supabase/schema.sql",
    "supabase/migrations/20261202120000_add_service_order_financial_closure.sql",
    "supabase/migrations/20261203100000_add_financial_wallets_and_exchange_rates.sql",
    "supabase/migrations/20261203110000_add_financial_transfers.sql",
    "supabase/migrations/20261203120000_fix_transfer_fee_snapshots.sql",
    "supabase/migrations/20261204100000_add_accounts_payable_cloud.sql",
    "supabase/migrations/20261205100000_add_financial_reconciliation_and_closures.sql",
  ];
  for (const file of files) await db.exec(fs.readFileSync(file, "utf8"));
  await db.exec(`
    alter table public.clients alter column company drop not null;
    insert into public.clients(id,name,kind,company) values ('old','Cliente antigo','pf',null);
  `);
  const migration = fs.readFileSync("supabase/migrations/20261206100000_add_client_recovery_and_company.sql", "utf8");
  await db.exec(migration);
  await db.exec(migration);
  await db.exec(fs.readFileSync("supabase/schema.sql", "utf8"));
  assert.equal((await db.query("select company from public.clients where id='old'")).rows[0].company, "cenoura_tech_solutions");
  await db.exec(`
    insert into auth.users(id) values ('00000000-0000-4000-8000-000000000101'), ('00000000-0000-4000-8000-000000000102');
    insert into public.roles(id,name,permissions) values
      ('00000000-0000-4000-8000-000000000201','Clientes','{"clients.view":true,"clients.create":true,"clients.edit":true}'),
      ('00000000-0000-4000-8000-000000000202','Consulta','{"clients.view":true}');
    insert into public.user_profiles(user_id,full_name,email,role_id,companies) values
      ('00000000-0000-4000-8000-000000000101','Operador','op@example.invalid','00000000-0000-4000-8000-000000000201',array['cenoura_tech_solutions']),
      ('00000000-0000-4000-8000-000000000102','Consulta','view@example.invalid','00000000-0000-4000-8000-000000000202',array['cenoura_tech_solutions']);
    insert into public.clients(id,name,kind,company) values ('other','Outra empresa','pf','acegua_security');
    grant select,insert,update on public.clients to authenticated;
    select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000101',false);
    set role authenticated;
  `);
  assert.deepEqual((await db.query("select id from public.clients order by id")).rows.map((row) => row.id), ["old"]);
  const rows = [
    { id: "one", name: "Primeiro", phone: "123", documentNumber: "", email: "" },
    { id: "two", name: "Segundo", phone: "456", documentNumber: "", email: "" },
  ];
  await db.query("select public.import_inactive_clients($1,$2::jsonb)", ["cenoura_tech_solutions", JSON.stringify(rows)]);
  const one = (await db.query("select is_active,recovery_status,recovery_history from public.clients where id='one'")).rows[0];
  assert.equal(one.is_active, false);
  assert.equal(one.recovery_status, "nao_contatado");
  assert.equal(one.recovery_history[0].actor, "Operador");
  await db.exec("update public.clients set recovery_status='contatado', recovery_notes='Ligação' where id='one'");
  await db.exec("update public.clients set is_active=true where id='one'");
  const history = (await db.query("select recovery_history from public.clients where id='one'")).rows[0].recovery_history;
  assert.deepEqual(history.map((entry) => entry.event), ["inativado", "recuperacao", "reativado"]);
  await assert.rejects(db.exec("update public.clients set company='acegua_security' where id='one'"));
  await assert.rejects(db.query("select public.import_inactive_clients($1,$2::jsonb)", [
    "cenoura_tech_solutions", JSON.stringify([{ id: "three", name: "Terceiro" }, { id: "four", name: "Primeiro" }]),
  ]), /duplicado/);
  assert.equal((await db.query("select count(*)::int as n from public.clients where id='three'")).rows[0].n, 0);
  await assert.rejects(db.query("select public.import_inactive_clients($1,$2::jsonb)", ["acegua_security", JSON.stringify(rows)]), /Permission denied/);
  await db.exec("select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000102',false)");
  await assert.rejects(db.query("select public.import_inactive_clients($1,$2::jsonb)", ["cenoura_tech_solutions", JSON.stringify(rows)]), /Permission denied/);
  await db.close();
  console.log("PASS: migrations, atribuição legada, RLS, importação atômica, duplicidade e histórico (PostgreSQL simulado; não Supabase real)");
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
