const fs = require("node:fs");
const path = require("node:path");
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
  const read = (file) => fs.readFileSync(path.join("supabase", file), "utf8");
  await db.exec(read("schema.sql"));
  await db.exec(read(path.join("migrations", "20261206110000_add_stock_foundation.sql")));
  await db.exec(`
    insert into auth.users(id) values
      ('00000000-0000-4000-8000-000000000101'),
      ('00000000-0000-4000-8000-000000000102'),
      ('00000000-0000-4000-8000-000000000103'),
      ('00000000-0000-4000-8000-000000000104');
    insert into public.roles(id,name,permissions) values
      ('00000000-0000-4000-8000-000000000201','Ordens','{"orders.view":true,"orders.edit":true,"catalog.view":true,"stock.view":true,"stock.move":true}'),
      ('00000000-0000-4000-8000-000000000202','Consulta','{"orders.view":true}');
    insert into public.user_profiles(user_id,full_name,email,role_id,companies) values
      ('00000000-0000-4000-8000-000000000101','Operador','op@example.invalid',
       '00000000-0000-4000-8000-000000000201',array['cenoura_tech_solutions']),
      ('00000000-0000-4000-8000-000000000102','Consulta','viewer@example.invalid',
       '00000000-0000-4000-8000-000000000202',array['cenoura_tech_solutions']),
      ('00000000-0000-4000-8000-000000000103','Outra empresa','other@example.invalid',
       '00000000-0000-4000-8000-000000000201',array['acegua_security']),
      ('00000000-0000-4000-8000-000000000104','Developer','dev@example.invalid',
       '00000000-0000-4000-8000-000000000001',array['cenoura_tech_solutions']);
    insert into public.catalog_items(id,name,kind,category,company,unit,tracks_stock) values
      ('produto','Produto','produto','Teste','cenoura_tech_solutions','un',true),
      ('material','Cabo','material','Teste','cenoura_tech_solutions','un',true);
    insert into public.service_orders(id,client,service,date,status,company) values
      ('ordem','Cliente','Teste','2026-12-06','andamento','cenoura_tech_solutions');
    insert into public.service_order_items
      (id,service_order_id,catalog_item_id,name,kind,unit,planned_quantity,executed_quantity,status)
      values ('item','ordem','produto','Produto','produto','un',10,10,'in_progress');
    insert into public.stock_balances(catalog_item_id,company,quantity)
      values ('produto','cenoura_tech_solutions',5), ('material','cenoura_tech_solutions',5);
  `);
  const migration = read(path.join("migrations", "20261206120000_integrate_stock_order_items.sql"));
  await db.exec(migration);
  await db.exec(migration);
  const internalMaterialMigration = read(path.join("migrations", "20261208090000_add_internal_service_order_materials.sql"));
  await db.exec(internalMaterialMigration);
  await db.exec(internalMaterialMigration);
  await db.exec(`
    select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000101',false);
    set role authenticated;
  `);
  const authenticate = async (userId) => {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [userId]);
    await db.exec("set role authenticated");
  };
  const update = (expected, quantity) => db.query(
    "select public.change_order_item_with_stock('item',$1,'in_progress','',$2,'in_progress','',false)", [expected, quantity]);
  const balance = async () => {
    await db.exec("reset role");
    const result = await db.query("select quantity from public.stock_balances where catalog_item_id='produto'");
    await db.exec("set role authenticated");
    return Number(result.rows[0].quantity);
  };
  await update(10, 12);
  assert.equal(await balance(), 3);
  assert.equal((await db.query("select count(*)::int as n from public.stock_movements")).rows[0].n, 1,
    "O usuário com stock.view não conseguiu ler o histórico.");
  await authenticate("00000000-0000-4000-8000-000000000102");
  assert.equal((await db.query("select count(*)::int as n from public.stock_movements")).rows[0].n, 0,
    "RLS expôs o histórico sem stock.view.");
  await assert.rejects(db.query("select * from public.list_stock_balances()"), /Permission denied/);
  await authenticate("00000000-0000-4000-8000-000000000101");
  await update(12, 12);
  assert.equal(await balance(), 3);
  await assert.rejects(update(10, 12), /outra aba/);
  await authenticate("00000000-0000-4000-8000-000000000102");
  await assert.rejects(update(12, 13), /Permission denied/);
  await assert.rejects(db.exec("update public.service_order_items set executed_quantity=13 where id='item'"), /permission denied/);
  await authenticate("00000000-0000-4000-8000-000000000103");
  await assert.rejects(update(12, 13), /indisponível nesta empresa/);
  await authenticate("00000000-0000-4000-8000-000000000101");
  await update(12, 5);
  assert.equal(await balance(), 5);
  await assert.rejects(update(5, 11), /insuficiente/);
  assert.equal(await balance(), 5);
  await db.exec("reset role");
  const failedOperation = await db.query(`
    select i.executed_quantity,
      (select count(*) from public.stock_movements where service_order_item_id='item') as movement_count
    from public.service_order_items i where i.id='item'
  `);
  assert.equal(Number(failedOperation.rows[0].executed_quantity), 5);
  assert.equal(Number(failedOperation.rows[0].movement_count), 2);
  await db.exec("set role authenticated");
  await update(5, 8);
  assert.equal(await balance(), 2);
  await db.exec("select public.change_order_item_with_stock('item',8,'in_progress','',null,null,'',true)");
  assert.equal(await balance(), 5);
  await db.exec("reset role");
  const events = (await db.query("select kind,quantity,service_order_id,service_order_item_id from public.stock_movements order by created_at,id")).rows;
  assert.equal(events.length, 4);
  assert(events.every((event) => event.service_order_id === "ordem" && event.service_order_item_id === "item"));
  await assert.rejects(db.exec("update public.service_orders set company='acegua_security' where id='ordem'"), /movimentações de estoque/);
  await db.exec("set role authenticated");
  const addMaterial = (id, quantity, catalogItemId = "material") => db.query(
    "select public.add_used_service_order_material($1,'ordem',$2,$3,'Uso interno')",
    [id, catalogItemId, quantity]);
  const materialBalance = async () => {
    await db.exec("reset role");
    const result = await db.query("select quantity from public.stock_balances where catalog_item_id='material'");
    await db.exec("set role authenticated");
    return Number(result.rows[0].quantity);
  };
  await addMaterial("material-usado", 2);
  await addMaterial("material-usado", 2);
  assert.equal(await materialBalance(), 3);
  assert.equal((await db.query("select count(*)::int as n from public.stock_movements where service_order_item_id='material-usado'")).rows[0].n, 1);
  const listedMaterial = (await db.query("select * from public.list_service_order_items() where id='material-usado'")).rows[0];
  assert.equal(listedMaterial.is_internal_use, true);
  await assert.rejects(addMaterial("material-insuficiente", 4), /insuficiente/);
  await assert.rejects(addMaterial("produto-invalido", 1, "produto"), /active stock material/);
  await db.exec("reset role");
  assert.equal(Number((await db.query("select sale_unit_price from public.service_order_item_financials where service_order_item_id='material-usado'")).rows[0].sale_unit_price), 0);
  for (const file of ["20261207210000_add_purchase_list.sql", "20261207220000_receive_purchases_to_stock.sql",
    "20261207230000_edit_remove_purchase_list.sql", "20261213130000_archive_catalog_items.sql"]) {
    await db.exec(read(path.join("migrations", file)));
  }
  await authenticate("00000000-0000-4000-8000-000000000104");
  await db.query("select public.record_stock_movement($1,'material','cenoura_tech_solutions','saida',3,'Conferência')",
    ["10000000-0000-4000-8000-000000000090"]);
  await assert.rejects(db.query("select public.archive_catalog_item('material')"), /ordens de serviço/);
  await db.query("select public.change_order_item_with_stock('material-usado',2,'completed','Uso interno',null,null,'',true)");
  await db.query("select public.record_stock_movement($1,'material','cenoura_tech_solutions','saida',2,'Conferência')",
    ["10000000-0000-4000-8000-000000000091"]);
  await db.query("select public.archive_catalog_item('material')");
  assert.equal((await db.query("select count(*)::int as n from public.stock_movements where catalog_item_id='material'")).rows[0].n, 4);
  await db.exec("reset role");
  await db.close();
  console.log("PASS: histórico anterior, baixas, devoluções, saldo insuficiente e remoção (PostgreSQL simulado)");
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
