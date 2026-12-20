const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

// Extrai funções puras/de mapeamento do app.js (script de navegador) e as
// exercita em Node com stubs mínimos, sem rede nem Supabase real.
const appSource = fs.readFileSync("assets/scripts/app.js", "utf8");

function extractFunction(name) {
  let start = appSource.indexOf(`function ${name}(`);
  assert.notEqual(start, -1, `função ${name} não encontrada em app.js`);
  if (appSource.slice(start - 6, start) === "async ") start -= 6;
  let depth = 0;
  for (let index = appSource.indexOf("{", start); index < appSource.length; index += 1) {
    if (appSource[index] === "{") depth += 1;
    if (appSource[index] === "}") {
      depth -= 1;
      if (depth === 0) return appSource.slice(start, index + 1);
    }
  }
  throw new Error(`função ${name} sem fechamento`);
}

const announcements = [];
const writes = [];
let writeResults = [];
const context = {
  console,
  normalizeCompany: (company) => company || "acegua_security",
  isCloudEnvironment: () => true,
  announce: (message) => announcements.push(message),
  supabaseClient: {
    from: () => ({
      insert: (data) => {
        writes.push({ operation: "insert", data });
        return Promise.resolve(writeResults.shift() || { error: null });
      },
      update: (data) => ({
        eq: () => {
          writes.push({ operation: "update", data });
          return Promise.resolve(writeResults.shift() || { error: null });
        },
      }),
    }),
  },
};
vm.createContext(context);
[
  "normalizeScheduledTime",
  "formatDate",
  "formatOrderDateTime",
  "compareOrdersBySchedule",
  "orderToCloud",
  "orderFromCloud",
  "normalizeServiceOrder",
  "isMissingScheduledTimeColumnError",
  "withoutScheduledTime",
  "saveCloudOrders",
  "insertCloudOrders",
].forEach((name) => vm.runInContext(extractFunction(name), context));

const {
  normalizeScheduledTime,
  formatOrderDateTime,
  compareOrdersBySchedule,
  orderToCloud,
  orderFromCloud,
  normalizeServiceOrder,
  saveCloudOrders,
  insertCloudOrders,
} = context;

// Normalização: HH:MM válido, segundos do PostgreSQL, vazio/inválido -> null.
assert.equal(normalizeScheduledTime("09:30"), "09:30");
assert.equal(normalizeScheduledTime("09:30:00"), "09:30");
assert.equal(normalizeScheduledTime("23:59:59.5"), "23:59");
assert.equal(normalizeScheduledTime(""), null);
assert.equal(normalizeScheduledTime(null), null);
assert.equal(normalizeScheduledTime(undefined), null);
assert.equal(normalizeScheduledTime("24:00"), null);
assert.equal(normalizeScheduledTime("9:30"), null);
assert.equal(normalizeScheduledTime("manhã"), null);

// Exibição junto à data só quando há horário.
assert.match(formatOrderDateTime({ date: "2026-12-23", scheduledTime: "08:15" }), /· 08:15$/);
assert.doesNotMatch(formatOrderDateTime({ date: "2026-12-23", scheduledTime: null }), /·/);

// Ordenação: data, depois horário; sem horário por último no mesmo dia.
const sorted = [
  { id: "AS-3", date: "2026-12-23", scheduledTime: null },
  { id: "AS-2", date: "2026-12-23", scheduledTime: "14:00" },
  { id: "AS-1", date: "2026-12-23", scheduledTime: "08:00" },
  { id: "AS-0", date: "2026-12-22", scheduledTime: null },
].sort(compareOrdersBySchedule).map((order) => order.id);
assert.deepEqual(sorted, ["AS-0", "AS-1", "AS-2", "AS-3"]);

// Mapeamento nuvem/local: vazio vira null e limpar o horário persiste null.
const baseOrder = {
  id: "AS-1", client: "Cliente", service: "Serviço", date: "2026-12-23",
  value: 100, status: "agendada", company: "cenoura_tech_solutions",
};
assert.equal(orderToCloud({ ...baseOrder, scheduledTime: "08:15" }).scheduled_time, "08:15");
assert.equal(orderToCloud({ ...baseOrder, scheduledTime: "" }).scheduled_time, null);
assert.equal(orderFromCloud({ ...baseOrder, scheduled_time: "08:15:00" }).scheduledTime, "08:15");
assert.equal(orderFromCloud({ ...baseOrder }).scheduledTime, null);
assert.equal(normalizeServiceOrder({ ...baseOrder, scheduledTime: "lixo" }).scheduledTime, null);
assert.equal(normalizeServiceOrder({ ...baseOrder, scheduledTime: "08:15" }).scheduledTime, "08:15");

// Formulários e banco: campo nos dois formulários de OS, coluna na
// migration e no schema.
const indexHtml = fs.readFileSync("index.html", "utf8");
assert.equal((indexHtml.match(/name="scheduledTime" type="time"/g) || []).length, 2);
const migration = fs.readFileSync(
  "supabase/migrations/20261219210000_add_service_order_scheduled_time.sql", "utf8");
assert.match(migration, /add column if not exists scheduled_time time/);
assert.match(fs.readFileSync("supabase/schema.sql", "utf8"), /scheduled_time time/);

// Persistência DEMO/local: prepareOrder/hydrateOrders do provider IndexedDB
// preservam o horário (criar, editar e limpar), sem descartar o campo.
const demoSource = fs.readFileSync("assets/scripts/demo-indexeddb.js", "utf8");
function extractDemoFunction(name) {
  const start = demoSource.indexOf(`function ${name}(`);
  assert.notEqual(start, -1, `função ${name} não encontrada em demo-indexeddb.js`);
  let depth = 0;
  for (let index = demoSource.indexOf("{", start); index < demoSource.length; index += 1) {
    if (demoSource[index] === "{") depth += 1;
    if (demoSource[index] === "}") {
      depth -= 1;
      if (depth === 0) return demoSource.slice(start, index + 1);
    }
  }
  throw new Error(`função ${name} sem fechamento`);
}
const demoContext = { assertDemoId: () => {}, assertCompany: () => {} };
vm.createContext(demoContext);
["prepareOrder", "hydrateOrders"].forEach((name) =>
  vm.runInContext(extractDemoFunction(name), demoContext));
const demoOrder = {
  id: "demo-order-1", client: "Cliente DEMO", service: "Configurar câmera",
  date: "2026-12-23", scheduledTime: "09:30", value: 30,
  status: "agendada", company: "cenoura_tech_solutions", serviceOrderItems: [],
};
const preparedDemo = demoContext.prepareOrder(demoOrder);
assert.equal(preparedDemo.storedOrder.scheduledTime, "09:30");
const hydratedDemo = demoContext.hydrateOrders({
  orders: [preparedDemo.storedOrder], orderItems: preparedDemo.orderItems,
});
assert.equal(hydratedDemo[0].scheduledTime, "09:30");
assert.equal(normalizeServiceOrder(hydratedDemo[0]).scheduledTime, "09:30");
const clearedDemo = demoContext.prepareOrder({ ...demoOrder, scheduledTime: null });
assert.equal(clearedDemo.storedOrder.scheduledTime, null);

// HTML e JS/CSS precisam ser da mesma versão: assets versionados no
// index.html e no service worker, para nunca rodar HTML novo (com o campo
// de horário) com app.js antigo de cache/CDN descartando o valor.
const assetVersions = [...indexHtml.matchAll(/(?:src|href)="assets\/(?:scripts|styles)\/[^"]+\?v=([0-9.]+)"/g)]
  .map((match) => match[1]);
assert.ok(assetVersions.length >= 10, "assets do shell devem estar versionados");
assert.ok(assetVersions.every((version) => version === assetVersions[0]));
assert.match(indexHtml, new RegExp(`Versão ${assetVersions[0].replaceAll(".", "\\.")}`));
const serviceWorker = fs.readFileSync("service-worker.js", "utf8");
assert.ok(serviceWorker.includes(`?v=${assetVersions[0]}`),
  "service worker deve precachear os mesmos assets versionados");
assert.doesNotMatch(indexHtml, /(?:src|href)="assets\/(?:scripts|styles)\/[^"?]+"/,
  "nenhum JS/CSS do shell sem versão");

(async () => {
  // Gravação normal envia o horário uma única vez.
  writes.length = 0;
  writeResults = [{ error: null }];
  await saveCloudOrders({ ...baseOrder, scheduledTime: "08:15" }, true);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].data.scheduled_time, "08:15");

  // Migration não aplicada: repete sem a coluna e avisa o usuário.
  writes.length = 0;
  announcements.length = 0;
  writeResults = [
    { error: { code: "PGRST204", message: "Could not find the 'scheduled_time' column of 'service_orders' in the schema cache" } },
    { error: null },
  ];
  await saveCloudOrders({ ...baseOrder, scheduledTime: "08:15" });
  assert.equal(writes.length, 2);
  assert.equal(writes[0].operation, "update");
  assert.ok(!("scheduled_time" in writes[1].data));
  assert.equal(announcements.length, 1);
  assert.match(announcements[0], /horário não foi gravado/);

  // Erro diferente não é mascarado nem repetido.
  writes.length = 0;
  writeResults = [{ error: { code: "42501", message: "Permission denied: order edit" } }];
  await assert.rejects(() => saveCloudOrders({ ...baseOrder, scheduledTime: "08:15" }));
  assert.equal(writes.length, 1);

  // Importação em lote tem a mesma tolerância.
  writes.length = 0;
  writeResults = [
    { error: { code: "42703", message: "column service_orders.scheduled_time does not exist" } },
    { error: null },
  ];
  await insertCloudOrders([orderToCloud({ ...baseOrder, scheduledTime: "08:15" })]);
  assert.equal(writes.length, 2);
  assert.ok(!("scheduled_time" in writes[1].data[0]));

  console.log("PASS: horário opcional da OS (normalização, ordenação, mapeamento, persistência DEMO, assets versionados e tolerância à migration)");
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
