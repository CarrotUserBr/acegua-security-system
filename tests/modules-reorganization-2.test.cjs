const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

// Funções puras da Entrega 2 (Orçamentos, Catálogo, Estoque, Equipe):
// resumos e agrupamentos. Referência: sábado 19/12/2026.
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

const context = { console };
vm.createContext(context);
vm.runInContext(
  appSource.match(/const CATALOG_KIND_ORDER = \{[^}]*\};/)[0], context);
["reorgDayDiff", "quoteValidityInfo", "quotesReorgSummary",
  "groupCatalogForList", "stockReorgSummary", "groupStockForList",
  "teamReorgSummary", "groupTeamUsersForList"]
  .forEach((name) => vm.runInContext(extractFunction(name), context));

const {
  quoteValidityInfo, quotesReorgSummary, groupCatalogForList,
  stockReorgSummary, groupStockForList, teamReorgSummary, groupTeamUsersForList,
} = context;
const plain = (value) => JSON.parse(JSON.stringify(value));
const TODAY = "2026-12-19";

// Validade: data + dias (padrão 15); vencida quando passa de hoje.
assert.deepEqual(plain(quoteValidityInfo({ date: "2026-12-19", quoteValidityDays: 15 }, TODAY)),
  { expires: "2027-01-03", daysLeft: 15, expired: false });
assert.equal(quoteValidityInfo({ date: "2026-11-20" }, TODAY).expired, true);
assert.equal(quoteValidityInfo({ date: "" }, TODAY), null);

// Resumo de orçamentos por situação.
assert.deepEqual(plain(quotesReorgSummary([
  { status: "orcamento", date: "2026-12-19", value: 500, converted: false },
  { status: "orcamento", date: "2026-11-01", value: 300, converted: false },
  { status: "agendada", date: "2026-12-20", value: 700, converted: false },
  { status: "agendada", date: "2026-12-21", value: 900, converted: true },
  null,
], TODAY)), { pending: 2, pendingValue: 800, approved: 1, converted: 1, expired: 1, total: 4 });

// Catálogo agrupado por tipo na ordem de uso, nome ordenado no grupo.
const catalogGroups = groupCatalogForList([
  { id: "1", kind: "material", category: "Cabos", name: "Cabo UTP" },
  { id: "2", kind: "servico", category: "Instalação", name: "Instalação de câmera simples" },
  { id: "3", kind: "produto", category: "Câmeras", name: "Câmera dome" },
  { id: "4", kind: "servico", category: "Instalação", name: "Configuração de câmera" },
  { id: "5", kind: "ferramenta", category: "Ferramentas", name: "Kit 6 em 1" },
], { servico: "Serviços", produto: "Produtos", material: "Materiais", ferramenta: "Ferramentas" });
assert.deepEqual(plain(catalogGroups.map((group) => [group.label, group.count])),
  [["Serviços", 2], ["Produtos", 1], ["Materiais", 1], ["Ferramentas", 1]]);
assert.deepEqual(plain(catalogGroups[0].items.map((item) => item.id)), ["4", "2"]);

// Estoque: resumo com níveis e valor (saldo × custo); grupos com atenção
// primeiro e inativos por último.
const levelOf = (item) => (item.minimumStock === null ? null
  : item.quantity <= item.minimumStock ? "low"
    : item.quantity <= item.minimumStock * 1.3 ? "near" : "ok");
const stockItems = [
  { catalogItemId: "a", name: "Conector", quantity: 5, minimumStock: 10, isActive: true },
  { catalogItemId: "b", name: "Cabo", quantity: 12, minimumStock: 10, isActive: true },
  { catalogItemId: "c", name: "Fonte", quantity: 50, minimumStock: 10, isActive: true },
  { catalogItemId: "d", name: "Parafuso", quantity: 100, minimumStock: null, isActive: true },
  { catalogItemId: "e", name: "Item antigo", quantity: 2, minimumStock: 10, isActive: false },
];
const costs = { a: 2, b: 3, c: 10, d: 0.5, e: 1 };
assert.deepEqual(
  plain(stockReorgSummary(stockItems, levelOf, (item) => costs[item.catalogItemId])),
  { total: 5, low: 1, near: 1, inactive: 1, totalValue: 598, units: 169 });
assert.deepEqual(plain(groupStockForList(stockItems, levelOf)
  .map((group) => [group.label, group.count])),
  [["No mínimo ou abaixo", 1], ["Próximo do mínimo", 1], ["Saldo normal", 1],
    ["Sem mínimo definido", 1], ["Inativos", 1]]);

// Equipe: resumo e agrupamento por cargo, sem cargo por último.
const users = [
  { user_id: "1", full_name: "Pablo", role_id: "admin" },
  { user_id: "2", full_name: "Maicol", role_id: "tecnico" },
  { user_id: "3", full_name: "Ana", role_id: "tecnico" },
  { user_id: "4", full_name: "Sem Acesso", role_id: null },
];
assert.deepEqual(plain(teamReorgSummary(users, [{ id: "admin" }, { id: "tecnico" }])),
  { users: 4, roles: 2, rolesInUse: 2, withoutRole: 1 });
const roleNames = { admin: "Administrador", tecnico: "Técnico" };
assert.deepEqual(plain(groupTeamUsersForList(users, (user) => roleNames[user.role_id] || "")
  .map((group) => [group.label, group.items.map((item) => item.full_name)])),
  [["Administrador", ["Pablo"]], ["Técnico", ["Ana", "Maicol"]], ["Sem cargo", ["Sem Acesso"]]]);

console.log("modules-reorganization-2: ok");
