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
      ('00000000-0000-4000-8000-000000000201','Estoque','{"stock.view":true,"stock.move":true,"catalog.view":true}'),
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
  const purchaseLinkMigration = fs.readFileSync("supabase/migrations/20261208100000_link_purchase_items_and_unit_cost.sql", "utf8");
  await db.exec(purchaseLinkMigration);
  await db.exec(purchaseLinkMigration);
  await db.exec(`
    insert into public.catalog_items(id,name,kind,category,company,unit,tracks_stock)
      values ('tool','Furadeira','ferramenta','Ferramentas','cenoura_tech_solutions','un',true);
    insert into public.purchase_list_items(id, company, name, quantity, unit, item_kind)
      values ('20000000-0000-4000-8000-000000000010','cenoura_tech_solutions','Furadeira',3,'un','ferramenta'),
             ('20000000-0000-4000-8000-000000000011','cenoura_tech_solutions','Concorrente',2,'un','ferramenta'),
             ('20000000-0000-4000-8000-000000000012','cenoura_tech_solutions','Falha',1,'un','ferramenta');
  `);
  await db.exec(schema);
  const costMigration = fs.readFileSync("supabase/migrations/20261213150000_update_catalog_cost_on_receipt.sql", "utf8");
  await db.exec(costMigration);
  await db.exec(costMigration);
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
  const receive = (request, quantity, item = "tool", purchase = "20000000-0000-4000-8000-000000000010", unitCost = 2.5) => db.query(
    "select * from public.receive_purchase_item($1,$2,$3,$4,$5)",
    [request, purchase, item, quantity, unitCost]);
  const readToolCost = async () => {
    await db.exec("select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000103',false)");
    const row = (await db.query("select cost_price, price from public.list_catalog_items() where id='tool'")).rows[0];
    await db.exec("select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000101',false)");
    return [Number(row.cost_price), Number(row.price)];
  };
  const linkedPurchaseId = "20000000-0000-4000-8000-000000000020";
  const linkedPurchase = await db.query(
    "select * from public.add_purchase_list_item_from_catalog($1,$2,$3,$4,$5)",
    [linkedPurchaseId, "cenoura_tech_solutions", "tool", 2, "Compra vinculada"]);
  assert.equal(linkedPurchase.rows[0].catalog_item_id, "tool");
  assert.equal(linkedPurchase.rows[0].name, "Furadeira");
  await db.query(
    "select * from public.add_purchase_list_item_from_catalog($1,$2,$3,$4,$5)",
    [linkedPurchaseId, "cenoura_tech_solutions", "tool", 2, "Compra vinculada"]);
  await assert.rejects(db.query(
    "select * from public.add_purchase_list_item_from_catalog($1,$2,$3,$4,$5)",
    [linkedPurchaseId, "cenoura_tech_solutions", "cts", 2, "Compra vinculada"]), /já utilizado/);
  const receiptId = "30000000-0000-4000-8000-000000000001";
  await db.query("select public.reopen_legacy_purchase_item($1)", ["20000000-0000-4000-8000-000000000001"]);
  assert.equal((await db.query("select status from public.purchase_list_items where id='20000000-0000-4000-8000-000000000001'")).rows[0].status, "pending");
  await db.query("select public.edit_purchase_list_item($1,$2,$3,$4,$5,$6,$7,$8)",
    ["20000000-0000-4000-8000-000000000001", 1, "cenoura_tech_solutions", "Cabo corrigido", "material", 3, "m", ""]);
  await db.query("select public.remove_purchase_list_item($1,$2)", ["20000000-0000-4000-8000-000000000001", 2]);
  assert.equal(Number((await db.query("select received_quantity from public.purchase_list_items where id='20000000-0000-4000-8000-000000000001'")).rows[0].received_quantity), 0);
  await receive(receiptId, 1);
  await receive(receiptId, 1);
  assert.deepEqual(await readToolCost(), [2.5, 0]);
  await db.exec("reset role");
  await db.exec(`update public.roles set permissions = permissions || '{"catalog.edit":true}'::jsonb
    where id='00000000-0000-4000-8000-000000000201'`);
  await db.exec("set role authenticated");
  await assert.rejects(db.exec("update public.catalog_items set cost_price=77 where id='tool'"), /finance.view/);
  await db.exec("reset role");
  await db.exec(`update public.roles set permissions = permissions - 'catalog.edit'
    where id='00000000-0000-4000-8000-000000000201'`);
  await db.exec("set role authenticated");
  assert.equal(Number((await db.query("select unit_cost from public.stock_movements where id=$1", [receiptId])).rows[0].unit_cost), 2.5);
  await assert.rejects(receive(receiptId, 2), /já utilizado/);
  await assert.rejects(receive(receiptId, 1, "tool", "20000000-0000-4000-8000-000000000010", 2.51), /já utilizado/);
  await assert.rejects(receive("30000000-0000-4000-8000-000000000010", 1, "tool", "20000000-0000-4000-8000-000000000010", 2.501), /inválido/);
  assert.equal((await db.query("select count(*)::int as n from public.stock_movements where id='30000000-0000-4000-8000-000000000010'")).rows[0].n, 0);
  assert.equal(Number((await db.query("select received_quantity from public.purchase_list_items where id='20000000-0000-4000-8000-000000000010'")).rows[0].received_quantity), 1);
  await assert.rejects(receive("30000000-0000-4000-8000-000000000002", 3), /pendente/);
  await assert.rejects(receive("30000000-0000-4000-8000-000000000002", 1, "cts"), /categoria/);
  await receive("30000000-0000-4000-8000-000000000002", 2, "tool", "20000000-0000-4000-8000-000000000010", 0);
  await receive(receiptId, 1);
  assert.deepEqual(await readToolCost(), [0, 0]);
  assert.equal(Number((await db.query("select quantity from public.stock_balances where catalog_item_id='tool'")).rows[0].quantity), 3);
  assert.equal((await db.query("select status from public.purchase_list_items where id='20000000-0000-4000-8000-000000000010'")).rows[0].status, "purchased");
  await assert.rejects(db.query("select public.reopen_legacy_purchase_item($1)", ["20000000-0000-4000-8000-000000000010"]), /sem recebimento/);
  await assert.rejects(receive("30000000-0000-4000-8000-000000000003", 1, "as", "20000000-0000-4000-8000-000000000099"), /indisponível/);
  const receipts = await Promise.allSettled([
    receive("30000000-0000-4000-8000-000000000004", 2, "tool", "20000000-0000-4000-8000-000000000011"),
    receive("30000000-0000-4000-8000-000000000005", 2, "tool", "20000000-0000-4000-8000-000000000011"),
  ]);
  assert.equal(receipts.filter((result) => result.status === "fulfilled").length, 1);
  const costBeforeFailure = await readToolCost();
  await assert.rejects(receive("30000000-0000-4000-8000-000000000006", 1, "tool", "20000000-0000-4000-8000-000000000012", 8.99), /Falha de teste/);
  assert.deepEqual(await readToolCost(), costBeforeFailure);
  assert.equal((await db.query("select count(*)::int as n from public.stock_movements where id='30000000-0000-4000-8000-000000000006'")).rows[0].n, 0);
  assert.equal(Number((await db.query("select quantity from public.stock_balances where catalog_item_id='tool'")).rows[0].quantity), 5);
  assert.equal(Number((await db.query("select received_quantity from public.purchase_list_items where id='20000000-0000-4000-8000-000000000012'")).rows[0].received_quantity), 0);
  const purchaseId = "20000000-0000-4000-8000-000000000010";
  const revision = Number((await db.query("select revision from public.purchase_list_items where id=$1", [purchaseId])).rows[0].revision);
  const edit = (rev, quantity, company = "cenoura_tech_solutions", kind = "ferramenta", unit = "un") =>
    db.query("select public.edit_purchase_list_item($1,$2,$3,$4,$5,$6,$7,$8)",
      [purchaseId, rev, company, "Furadeira", kind, quantity, unit, "Corrigido"]);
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
  await receive("30000000-0000-4000-8000-000000000009", 2, "tool", linkedPurchaseId, 9.99);
  assert.equal(Number((await db.query("select unit_cost from public.stock_movements where id='30000000-0000-4000-8000-000000000009'")).rows[0].unit_cost), 9.99);
  assert.equal((await db.query("select catalog_item_id,status from public.purchase_list_items where id=$1", [linkedPurchaseId])).rows[0].catalog_item_id, "tool");
  await assert.rejects(db.exec("update public.purchase_list_items set status='pending'"), /permission denied/i);
  await db.exec("select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000102',false)");
  await assert.rejects(receive("30000000-0000-4000-8000-000000000007", 1), /Permission denied/);
  await assert.rejects(db.query("select public.remove_purchase_list_item($1,$2)", ["20000000-0000-4000-8000-000000000011", 1]), /Permission denied/);
  await db.exec("reset role");
  await db.exec(fs.readFileSync("supabase/migrations/20261206120000_integrate_stock_order_items.sql", "utf8"));
  const archiveMigration = fs.readFileSync("supabase/migrations/20261213130000_archive_catalog_items.sql", "utf8");
  await db.exec("drop function public.list_catalog_items()");
  await db.exec(archiveMigration);
  await db.exec(archiveMigration);
  await db.exec(schema);
  const minimumMigration = fs.readFileSync("supabase/migrations/20261213140000_add_minimum_stock.sql", "utf8");
  await db.exec(minimumMigration);
  await db.exec(minimumMigration);
  await db.exec(costMigration);
  await db.exec(archiveMigration);
  await db.exec(`update public.roles set permissions = permissions || '{"catalog.delete":true}'::jsonb
    where id='00000000-0000-4000-8000-000000000201'`);
  await db.exec("set role authenticated");
  await db.exec("select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000101',false)");
  await assert.rejects(db.exec("update public.catalog_items set is_active=false, minimum_stock=5 where id='cts'"), /Permission denied/);
  await assert.rejects(db.query("select public.archive_catalog_item($1)", ["cts"]), /Developer/);
  await db.exec("select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000103',false)");
  await db.exec("update public.catalog_items set minimum_stock=0 where id='cts'");
  assert.equal(Number((await db.query("select minimum_stock from public.list_catalog_items() where id='cts'")).rows[0].minimum_stock), 0);
  await assert.rejects(db.exec("update public.catalog_items set minimum_stock=0.0001 where id='cts'"), /check constraint/i);
  await assert.rejects(db.exec("update public.catalog_items set minimum_stock=-1 where id='cts'"), /check constraint/i);
  await db.exec("select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000102',false)");
  assert.deepEqual((await db.query("select catalog_item_id, minimum_stock from public.list_stock_balances()")).rows
    .map((row) => [row.catalog_item_id, row.minimum_stock === null ? null : Number(row.minimum_stock)]),
  [["cts", 0], ["tool", null]]);
  await assert.rejects(db.query("select * from public.list_catalog_items()"), /Permission denied/);
  await db.exec("select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000103',false)");
  await assert.rejects(db.query("select public.archive_catalog_item($1)", ["cts"]), /saldo/);
  await move("10000000-0000-4000-8000-000000000008", "cts", "cenoura_tech_solutions", "saida", 0.875);
  const historyCount = (await db.query("select count(*)::int as n from public.stock_movements where catalog_item_id='cts'")).rows[0].n;
  const pendingId = "20000000-0000-4000-8000-000000000021";
  await db.query("select public.add_purchase_list_item_from_catalog($1,$2,$3,$4,$5)",
    [pendingId, "cenoura_tech_solutions", "cts", 1, ""]);
  await assert.rejects(db.query("select public.archive_catalog_item($1)", ["cts"]), /compra pendente/);
  await db.query("select public.remove_purchase_list_item($1,$2)", [pendingId, 0]);
  await db.query("select public.archive_catalog_item($1)", ["cts"]);
  assert.equal((await db.query("select count(*)::int as n from public.list_catalog_items() where id='cts'")).rows[0].n, 0);
  assert.equal((await db.query("select is_deleted from public.list_stock_balances() where catalog_item_id='cts'")).rows[0].is_deleted, true);
  assert.equal((await db.query("select count(*)::int as n from public.stock_movements where catalog_item_id='cts'")).rows[0].n, historyCount);
  await assert.rejects(db.exec("update public.catalog_items set is_active=true where id='cts'"), /excluído/);
  await db.exec("reset role");
  await db.close();
  console.log("PASS: saldos, histórico, repetição, permissões e isolamento (PostgreSQL simulado)");
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
