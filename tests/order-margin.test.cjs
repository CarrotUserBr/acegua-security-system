const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

// Extrai as funções puras de margem do app.js e exercita em Node, sem rede.
const appSource = fs.readFileSync("assets/scripts/app.js", "utf8");

function extractFunction(name) {
  const start = appSource.indexOf(`function ${name}(`);
  assert.notEqual(start, -1, `função ${name} não encontrada em app.js`);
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

const context = {
  console,
  normalizeCompany: (company) => company || "acegua_security",
};
vm.createContext(context);
["orderMargin", "marginOrdersInPeriod", "summarizeOrderMargins", "formatMarginPercent"]
  .forEach((name) => vm.runInContext(extractFunction(name), context));

const { orderMargin, marginOrdersInPeriod, summarizeOrderMargins, formatMarginPercent } = context;

function item(overrides = {}) {
  return {
    name: "Item",
    kind: "produto",
    plannedQuantity: 1,
    executedQuantity: 1,
    status: "completed",
    costUnitPrice: 40,
    saleUnitPrice: 100,
    isInternalUse: false,
    ...overrides,
  };
}

// Material + serviço + material interno: custo executado, margem e %.
const complete = orderMargin({
  value: 1000,
  serviceOrderItems: [
    item({ name: "Câmera", kind: "produto", executedQuantity: 2, costUnitPrice: 410, saleUnitPrice: 620 }),
    item({ name: "Instalação", kind: "servico", executedQuantity: 2, costUnitPrice: 170, saleUnitPrice: 320 }),
    item({ name: "Conector interno", kind: "material", executedQuantity: 10, costUnitPrice: 2, saleUnitPrice: 0, isInternalUse: true }),
  ],
});
assert.equal(complete.revenue, 1000);
assert.equal(complete.materialCost, 840);
assert.equal(complete.serviceCost, 340);
assert.equal(complete.cost, 1180);
assert.equal(complete.margin, -180);
assert.equal(complete.marginPercent, -18);
assert.equal(complete.costIncomplete, false);

// Valor da OS já é líquido de desconto: margem usa o valor cobrado.
const discounted = orderMargin({
  value: 900,
  quoteDiscount: 100,
  serviceOrderItems: [item({ executedQuantity: 1, costUnitPrice: 300, saleUnitPrice: 1000 })],
});
assert.equal(discounted.margin, 600);
assert.equal(Math.round(discounted.marginPercent * 10) / 10, 66.7);

// Item executado sem custo (nulo ou zerado) sinaliza custo incompleto.
const withoutCost = orderMargin({
  value: 240,
  serviceOrderItems: [
    item({ name: "Instalação", kind: "servico", executedQuantity: 2, costUnitPrice: 0, saleUnitPrice: 120 }),
    item({ name: "Visita", kind: "servico", executedQuantity: 1, costUnitPrice: null, saleUnitPrice: 0 }),
  ],
});
assert.equal(withoutCost.cost, 0);
assert.equal(withoutCost.itemsWithoutCost, 2);
assert.equal(withoutCost.costIncomplete, true);

// OS sem itens: margem aparente de 100%, mas marcada como incompleta.
const noItems = orderMargin({ value: 30, serviceOrderItems: [] });
assert.equal(noItems.margin, 30);
assert.equal(noItems.costIncomplete, true);
assert.equal(noItems.hasItems, false);

// Item pendente em OS concluída também marca custo incompleto.
const pending = orderMargin({
  value: 500,
  serviceOrderItems: [
    item({ executedQuantity: 1, costUnitPrice: 100 }),
    item({ status: "pending", plannedQuantity: 1, executedQuantity: 0, costUnitPrice: 50 }),
  ],
});
assert.equal(pending.cost, 100);
assert.equal(pending.pendingItems, 1);
assert.equal(pending.costIncomplete, true);

// Receita zero: percentual nulo, sem divisão por zero.
assert.equal(orderMargin({ value: 0, serviceOrderItems: [item()] }).marginPercent, null);
assert.equal(formatMarginPercent(null), "—");
assert.equal(formatMarginPercent(42.26), "42,3%");

// Filtro: só concluídas, dentro do período e da empresa.
const orders = [
  { id: "1", status: "concluida", date: "2026-12-10", company: "cenoura_tech_solutions", client: "Cliente A", clientId: "a", value: 1000, serviceOrderItems: [item({ catalogItemId: "cam", name: "Câmera", executedQuantity: 1, costUnitPrice: 400, saleUnitPrice: 700 })] },
  { id: "2", status: "concluida", date: "2026-12-20", company: "cenoura_tech_solutions", client: "Cliente A", clientId: "a", value: 500, serviceOrderItems: [item({ catalogItemId: "cam", name: "Câmera", executedQuantity: 1, costUnitPrice: 400, saleUnitPrice: 700 })] },
  { id: "3", status: "agendada", date: "2026-12-15", company: "cenoura_tech_solutions", client: "Cliente B", value: 999, serviceOrderItems: [] },
  { id: "4", status: "orcamento", date: "2026-12-15", company: "cenoura_tech_solutions", client: "Cliente B", value: 999, serviceOrderItems: [] },
  { id: "5", status: "concluida", date: "2026-11-30", company: "cenoura_tech_solutions", client: "Cliente B", value: 999, serviceOrderItems: [] },
  { id: "6", status: "concluida", date: "2026-12-15", company: "acegua_security", client: "Cliente C", value: 999, serviceOrderItems: [] },
];
const filtered = marginOrdersInPeriod(orders, "2026-12-01", "2026-12-31", "cenoura_tech_solutions");
assert.deepEqual(filtered.map((order) => order.id), ["1", "2"]);

// Agregado por cliente e por item.
const summary = summarizeOrderMargins(filtered);
assert.equal(summary.totals.orders, 2);
assert.equal(summary.totals.revenue, 1500);
assert.equal(summary.totals.cost, 800);
assert.equal(summary.totals.margin, 700);
assert.equal(summary.byClient.length, 1);
assert.equal(summary.byClient[0].client, "Cliente A");
assert.equal(summary.byClient[0].margin, 700);
assert.equal(summary.byItem.length, 1);
assert.equal(summary.byItem[0].name, "Câmera");
assert.equal(summary.byItem[0].quantity, 2);
assert.equal(summary.byItem[0].revenue, 1400);
assert.equal(summary.byItem[0].margin, 600);

// Painel presente no HTML e ligado ao financeiro.
const html = fs.readFileSync("index.html", "utf8");
assert.ok(html.includes('id="order-margin-section"'));
assert.ok(html.includes('id="margin-company"'));
assert.ok(appSource.includes("renderOrderMargins();"));
assert.ok(appSource.includes('hasPermission("finance.view")'));

console.log("order-margin: PASS");
