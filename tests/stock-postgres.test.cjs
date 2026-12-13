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
  const schema = fs.readFileSync("supabase/schema.sql", "utf8");
  const migration = fs.readFileSync("supabase/migrations/20261206110000_add_stock_foundation.sql", "utf8");
  const purchaseMigration = fs.readFileSync("supabase/migrations/20261207210000_add_purchase_list.sql", "utf8");
  await db.exec(schema);
  await db.exec(migration);
  await db.exec(migration);
  await db.exec(purchaseMigration);
  await db.exec(purchaseMigration);
  await db.exec(schema);
  await db.exec(`
    insert into auth.users(id) values ('00000000-0000-4000-8000-000000000101'), ('00000000-0000-4000-8000-000000000102'), ('00000000-0000-4000-8000-000000000103');
    insert into public.roles(id,name,permissions) values
      ('00000000-0000-4000-8000-000000000201','Estoque','{"stock.view":true,"stock.move":true}'),
      ('00000000-0000-4000-8000-000000000202','Consulta','{"stock.view":true}');
    insert into public.user_profiles(user_id,full_name,email,role_id,companies) values
      ('00000000-0000-4000-8000-000000000101','Operador','op@example.invalid','00000000-0000-4000-8000-000000000201',array['cenoura_tech_solutions']),
      ('00000000-0000-4000-8000-000000000102','Consulta','view@example.invalid','00000000-0000-4000-8000-000000000202',array['cenoura_tech_solutions']),
      ('00000000-0000-4000-8000-000000000103','Developer','dev@example.invalid','00000000-0000-4000-8000-000000000001',array['cenoura_tech_solutions']);
    insert into public.catalog_items(id,name,kind,category,company,unit,tracks_stock) values
      ('cts','Câmera CTS','produto','CFTV','cenoura_tech_solutions','un',true),
      ('as','Câmera AS','produto','CFTV','acegua_security','un',true),
      ('off','Sem controle','produto','CFTV','cenoura_tech_solutions','un',false);
    select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000103',false);
    select public.record_stock_movement('10000000-0000-4000-8000-000000000005', 'as', 'acegua_security', 'entrada', 9, 'Contagem AS');
    insert into public.purchase_list_items(id, company, name, quantity, unit)
      values ('20000000-0000-4000-8000-000000000099','acegua_security','Item AS',1,'un');
    select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000101',false);
    set role authenticated;
  `);
  const move = (id, item, company, kind, quantity, reason = "Conferência") =>
    db.query("select * from public.record_stock_movement($1,$2,$3,$4,$5,$6)",
      [id, item, company, kind, quantity, reason]);
  const first = "10000000-0000-4000-8000-000000000001";
  const second = "10000000-0000-4000-8000-000000000002";
  await db.exec(`insert into public.purchase_list_items(id, company, name, quantity, unit)
    values ('20000000-0000-4000-8000-000000000001','cenoura_tech_solutions','Cabo',2,'un')`);
  await assert.rejects(db.exec(`insert into public.purchase_list_items(id, company, name, quantity, unit)
    values ('20000000-0000-4000-8000-000000000002','acegua_security','Cabo',2,'un')`), /row-level security/i);
  await assert.rejects(db.exec(`insert into public.purchase_list_items(id, company, name, quantity, unit)
    values ('20000000-0000-4000-8000-000000000002','cenoura_tech_solutions','Cabo','NaN','un')`), /check constraint/i);
  await assert.rejects(db.exec("update public.purchase_list_items set company='acegua_security'"), /permission denied/i);
  await assert.rejects(db.exec("delete from public.purchase_list_items"), /permission denied/i);
  await db.exec("update public.purchase_list_items set status='purchased'");
  assert.equal((await db.query("select count(*)::int as n from public.purchase_list_items")).rows[0].n, 1);
  assert.equal((await db.query("select status from public.purchase_list_items")).rows[0].status, "purchased");
  assert.deepEqual((await db.query("select catalog_item_id,quantity from public.list_stock_balances()")).rows
    .map((row) => [row.catalog_item_id, Number(row.quantity)]), [["cts", 0]]);
  await move(first, "cts", "cenoura_tech_solutions", "entrada", 3);
  await move(first, "cts", "cenoura_tech_solutions", "entrada", 3);
  await assert.rejects(move(first, "cts", "cenoura_tech_solutions", "entrada", 4), /já utilizado/);
  await move(second, "cts", "cenoura_tech_solutions", "saida", 1.125);
  await assert.rejects(move("10000000-0000-4000-8000-000000000003", "cts", "cenoura_tech_solutions", "saida", 2), /insuficiente/);
  await assert.rejects(move("10000000-0000-4000-8000-000000000003", "cts", "cenoura_tech_solutions", "entrada", 0.0001), /inválida/);
  await assert.rejects(move("10000000-0000-4000-8000-000000000003", "off", "cenoura_tech_solutions", "entrada", 1), /controlar estoque/);
  await assert.rejects(move("10000000-0000-4000-8000-000000000003", "as", "acegua_security", "entrada", 1), /Permission denied/);
  assert.equal(Number((await db.query("select quantity from public.stock_balances where catalog_item_id='cts'")).rows[0].quantity), 1.875);
  assert.equal((await db.query("select count(*)::int as n from public.stock_movements")).rows[0].n, 2);
  await assert.rejects(db.exec("update public.stock_balances set quantity=999"), /permission denied/i);
  await assert.rejects(db.exec("delete from public.stock_movements"), /permission denied/i);
  const simultaneous = await Promise.allSettled([
    move("10000000-0000-4000-8000-000000000006", "cts", "cenoura_tech_solutions", "saida", 1),
    move("10000000-0000-4000-8000-000000000007", "cts", "cenoura_tech_solutions", "saida", 1),
  ]);
  assert.equal(simultaneous.filter((result) => result.status === "fulfilled").length, 1);
  assert.equal(Number((await db.query("select quantity from public.stock_balances where catalog_item_id='cts'")).rows[0].quantity), 0.875);
  await db.exec("select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000102',false)");
  assert.equal((await db.query("select count(*)::int as n from public.purchase_list_items")).rows[0].n, 1);
  await assert.rejects(db.exec(`insert into public.purchase_list_items(id, company, name, quantity, unit)
    values ('20000000-0000-4000-8000-000000000003','cenoura_tech_solutions','Cabo',2,'un')`), /row-level security/i);
  assert.equal((await db.query("update public.purchase_list_items set status='pending' returning id")).rows.length, 0);
  await assert.rejects(move("10000000-0000-4000-8000-000000000004", "cts", "cenoura_tech_solutions", "entrada", 1), /Permission denied/);
  await db.exec("reset role");
  await assert.rejects(db.exec(`insert into public.roles(id,name,permissions) values
    ('00000000-0000-4000-8000-000000000203','Inválido','{"stock.move":true}')`));
  await db.exec("select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000103',false)");
  await assert.rejects(db.exec("update public.catalog_items set tracks_stock=false where id='cts'"), /Não é possível/);
  await assert.rejects(db.exec("update public.catalog_items set unit='m' where id='cts'"), /Não é possível/);
  await assert.rejects(db.exec("delete from public.catalog_items where id='cts'"), /foreign key/i);
  const receiptMigration = fs.readFileSync("supabase/migrations/20261207220000_receive_purchases_to_stock.sql", "utf8");
  await db.exec(receiptMigration);
  await db.exec(receiptMigration);
  const editMigration = fs.readFileSync("supabase/migrations/20261207230000_edit_remove_purchase_list.sql", "utf8");
  await db.exec(editMigration);
  await db.exec(editMigration);
  await db.exec(`
    insert into public.catalog_items(id,name,kind,category,company,unit,tracks_stock)
      values ('tool','Furadeira','ferramenta','Ferramentas','cenoura_tech_solutions','un',true);
    insert into public.purchase_list_items(id, company, name, quantity, unit, item_kind)
      values ('20000000-0000-4000-8000-000000000010','cenoura_tech_solutions','Furadeira',3,'un','ferramenta'),
             ('20000000-0000-4000-8000-000000000011','cenoura_tech_solutions','Concorrente',2,'un','ferramenta'),
             ('20000000-0000-4000-8000-000000000012','cenoura_tech_solutions','Falha',1,'un','ferramenta');
  `);
  await db.exec(schema);
  await db.exec(`
    create function public.test_fail_purchase_update() returns trigger language plpgsql as $$
    begin
      if new.id = '20000000-0000-4000-8000-000000000012' then raise exception 'Falha de teste'; end if;
      return new;
    end $$;
    create trigger test_fail_purchase_update before update on public.purchase_list_items
      for each row execute function public.test_fail_purchase_update();
    select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000101',false);
    set role authenticated;
  `);
  const receive = (request, quantity, item = "tool", purchase = "20000000-0000-4000-8000-000000000010") => db.query(
    "select * from public.receive_purchase_item($1,$2,$3,$4)",
    [request, purchase, item, quantity]);
  const receiptId = "30000000-0000-4000-8000-000000000001";
  await db.query("select public.reopen_legacy_purchase_item($1)", ["20000000-0000-4000-8000-000000000001"]);
  assert.equal((await db.query("select status from public.purchase_list_items where id='20000000-0000-4000-8000-000000000001'")).rows[0].status, "pending");
  await db.query("select public.edit_purchase_list_item($1,$2,$3,$4,$5,$6,$7,$8)",
    ["20000000-0000-4000-8000-000000000001", 1, "cenoura_tech_solutions", "Cabo corrigido", "material", 3, "m", ""]);
  await db.query("select public.remove_purchase_list_item($1,$2)", ["20000000-0000-4000-8000-000000000001", 2]);
  assert.equal(Number((await db.query("select received_quantity from public.purchase_list_items where id='20000000-0000-4000-8000-000000000001'")).rows[0].received_quantity), 0);
  await receive(receiptId, 1);
  await receive(receiptId, 1);
  await assert.rejects(receive(receiptId, 2), /já utilizado/);
  assert.equal(Number((await db.query("select received_quantity from public.purchase_list_items where id='20000000-0000-4000-8000-000000000010'")).rows[0].received_quantity), 1);
  await assert.rejects(receive("30000000-0000-4000-8000-000000000002", 3), /pendente/);
  await assert.rejects(receive("30000000-0000-4000-8000-000000000002", 1, "cts"), /categoria/);
  await receive("30000000-0000-4000-8000-000000000002", 2);
  assert.equal(Number((await db.query("select quantity from public.stock_balances where catalog_item_id='tool'")).rows[0].quantity), 3);
  assert.equal((await db.query("select status from public.purchase_list_items where id='20000000-0000-4000-8000-000000000010'")).rows[0].status, "purchased");
  await assert.rejects(db.query("select public.reopen_legacy_purchase_item($1)", ["20000000-0000-4000-8000-000000000010"]), /sem recebimento/);
  await assert.rejects(receive("30000000-0000-4000-8000-000000000003", 1, "as", "20000000-0000-4000-8000-000000000099"), /indisponível/);
  const receipts = await Promise.allSettled([
    receive("30000000-0000-4000-8000-000000000004", 2, "tool", "20000000-0000-4000-8000-000000000011"),
    receive("30000000-0000-4000-8000-000000000005", 2, "tool", "20000000-0000-4000-8000-000000000011"),
  ]);
  assert.equal(receipts.filter((result) => result.status === "fulfilled").length, 1);
  await assert.rejects(receive("30000000-0000-4000-8000-000000000006", 1, "tool", "20000000-0000-4000-8000-000000000012"), /Falha de teste/);
  assert.equal((await db.query("select count(*)::int as n from public.stock_movements where id='30000000-0000-4000-8000-000000000006'")).rows[0].n, 0);
  assert.equal(Number((await db.query("select quantity from public.stock_balances where catalog_item_id='tool'")).rows[0].quantity), 5);
  assert.equal(Number((await db.query("select received_quantity from public.purchase_list_items where id='20000000-0000-4000-8000-000000000012'")).rows[0].received_quantity), 0);
  const purchaseId = "20000000-0000-4000-8000-000000000010";
  const revision = Number((await db.query("select revision from public.purchase_list_items where id=$1", [purchaseId])).rows[0].revision);
  const edit = (rev, quantity, company = "cenoura_tech_solutions", kind = "ferramenta", unit = "un") =>
    db.query("select public.edit_purchase_list_item($1,$2,$3,$4,$5,$6,$7,$8)",
      [purchaseId, rev, company, "Furadeira corrigida", kind, quantity, unit, "Corrigido"]);
  await assert.rejects(edit(revision, 2), /quantidade já recebida/);
  await assert.rejects(edit(revision, 4, "cenoura_tech_solutions", "produto"), /após recebimento/);
  await assert.rejects(edit(revision, 4, "acegua_security"), /indisponível/);
  await edit(revision, 4);
  assert.equal((await db.query("select status from public.purchase_list_items where id=$1", [purchaseId])).rows[0].status, "pending");
  await assert.rejects(edit(revision, 5), /alterada/);
  await db.query("select public.remove_purchase_list_item($1,$2)", [purchaseId, revision + 1]);
  await assert.rejects(receive("30000000-0000-4000-8000-000000000008", 1), /removido/);
  assert.equal(Number((await db.query("select quantity from public.stock_balances where catalog_item_id='tool'")).rows[0].quantity), 5);
  assert.equal((await db.query("select count(*)::int as n from public.stock_movements where purchase_item_id=$1", [purchaseId])).rows[0].n, 2);
  assert.equal((await db.query("select count(*)::int as n from public.stock_movements where id='30000000-0000-4000-8000-000000000008'")).rows[0].n, 0);
  await assert.rejects(db.exec("update public.purchase_list_items set status='pending'"), /permission denied/i);
  await db.exec("select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000102',false)");
  await assert.rejects(receive("30000000-0000-4000-8000-000000000007", 1), /Permission denied/);
  await assert.rejects(db.query("select public.remove_purchase_list_item($1,$2)", ["20000000-0000-4000-8000-000000000011", 1]), /Permission denied/);
  await db.exec("reset role");
  await db.close();
  console.log("PASS: saldos, histórico, repetição, permissões e isolamento (PostgreSQL simulado)");
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
