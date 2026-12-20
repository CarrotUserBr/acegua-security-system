const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

// Nova Visão geral (v1.15.0): agrupamento hoje/amanhã/próximos, prioridades
// e blocos por permissão — técnico sem financeiro não vê dinheiro nem
// vencimentos. Referência: sábado 19/12/2026.
const appSource = fs.readFileSync("assets/scripts/app.js", "utf8");
const indexSource = fs.readFileSync("index.html", "utf8");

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
["reorgDayDiff", "homeBlocksForPermissions", "homeAppointmentGroups",
  "homePriorities", "homeMoneySummary", "clientsRecoveryCount", "formatCurrency"]
  .forEach((name) => vm.runInContext(extractFunction(name), context));

const {
  homeBlocksForPermissions, homeAppointmentGroups, homePriorities, homeMoneySummary,
  clientsRecoveryCount, formatCurrency,
} = context;
const plain = (value) => JSON.parse(JSON.stringify(value));
const TODAY = "2026-12-19";

// Blocos por permissão: admin vê tudo; técnico sem financeiro não vê
// dinheiro; sem dashboard, nada.
const admin = {
  dashboard: true, orders: true, clients: true, catalog: true, stock: true, finance: true,
};
assert.deepEqual(plain(homeBlocksForPermissions(admin)),
  ["today", "money", "priorities", "upcoming", "registry"]);
const technician = {
  dashboard: true, orders: true, clients: false, catalog: true, stock: true, finance: false,
};
assert.deepEqual(plain(homeBlocksForPermissions(technician)),
  ["today", "priorities", "upcoming", "registry"]);
assert.ok(!homeBlocksForPermissions(technician).includes("money"));
assert.deepEqual(plain(homeBlocksForPermissions({ ...admin, dashboard: false })), []);
assert.deepEqual(plain(homeBlocksForPermissions({
  dashboard: true, orders: false, clients: false, catalog: false, stock: false, finance: true,
})), ["money", "priorities"]);

// Atendimentos agrupados: atrasadas, hoje, amanhã, próximos por dia;
// concluídas/orçamentos fora; ordenação por horário (sem horário depois).
const groups = homeAppointmentGroups([
  { id: "AS-EDINHO", status: "agendada", date: "2026-12-23", value: 240 },
  { id: "AS-JAVIER", status: "agendada", date: "2026-12-20", scheduledTime: "09:00", value: 30 },
  { id: "AS-MARUF", status: "agendada", date: "2026-12-21", value: 0 },
  { id: "AS-FERNANDA", status: "agendada", date: "2026-12-22", value: 0 },
  { id: "AS-HOJE-2", status: "agendada", date: "2026-12-19", value: 50 },
  { id: "AS-HOJE-1", status: "andamento", date: "2026-12-19", scheduledTime: "08:00", value: 80 },
  { id: "AS-ATRASADA", status: "agendada", date: "2026-12-17", value: 100 },
  { id: "AS-CONCLUIDA", status: "concluida", date: "2026-12-18", value: 150 },
  { id: "OR-1", status: "orcamento", date: "2026-12-20", value: 500 },
  null,
], TODAY);
assert.deepEqual(plain(groups.overdue.map((item) => item.id)), ["AS-ATRASADA"]);
assert.deepEqual(plain(groups.today.map((item) => item.id)), ["AS-HOJE-1", "AS-HOJE-2"]);
assert.deepEqual(plain(groups.tomorrow.map((item) => item.id)), ["AS-JAVIER"]);
assert.deepEqual(plain(groups.upcoming.map((group) => [group.date, group.items.map((item) => item.id)])),
  [["2026-12-21", ["AS-MARUF"]], ["2026-12-22", ["AS-FERNANDA"]], ["2026-12-23", ["AS-EDINHO"]]]);
assert.equal(groups.next.id, "AS-MARUF");
const emptyGroups = homeAppointmentGroups([], TODAY);
assert.deepEqual(plain(emptyGroups), {
  overdue: [], today: [], tomorrow: [], upcoming: [], next: null,
});

// Prioridades: só quantidade > 0 e com permissão. Técnico não vê
// vencimentos; admin vê na ordem de urgência.
const counts = {
  overdueOrders: 1, dueOverdue: 2, dueSoon: 2, recovery: 9,
  quotesPending: 3, quotesExpired: 1, stockLow: 2, stockNear: 4,
};
assert.deepEqual(plain(homePriorities(counts, admin).map((item) => [item.key, item.count])),
  [["overdue-orders", 1], ["due-overdue", 2], ["due-soon", 2],
    ["quotes-expired", 1], ["quotes-pending", 3], ["recovery", 9],
    ["stock-low", 2], ["stock-near", 4]]);
assert.deepEqual(plain(homePriorities(counts, technician).map((item) => item.key)),
  ["overdue-orders", "quotes-expired", "quotes-pending", "stock-low", "stock-near"]);
assert.deepEqual(plain(homePriorities(
  { overdueOrders: 0, dueOverdue: 0, dueSoon: 0, recovery: 0, quotesPending: 0, quotesExpired: 0, stockLow: 0, stockNear: 0 },
  admin,
)), []);

// Dinheiro da semana: hoje até +6 dias; vencidas à parte; sem cotação
// (balanceCents null) conta a conta, mas não entra no total.
const money = homeMoneySummary([
  { kind: "payable", description: "GKM Contabilidade", dueDate: "2026-12-20", balanceCents: 28000 },
  { kind: "receivable", description: "Eduardo Brum", dueDate: "2026-12-20", balanceCents: 15000 },
  { kind: "payable", description: "Compra Feluc", dueDate: "2027-01-10", balanceCents: 117063 },
  { kind: "payable", description: "Vencida", dueDate: "2026-12-15", balanceCents: 5000 },
  { kind: "receivable", description: "Sem cotação", dueDate: "2026-12-21", balanceCents: null },
  { kind: "payable", description: "Limite da semana", dueDate: "2026-12-25", balanceCents: 1000 },
  { kind: "payable", description: "Fora da semana", dueDate: "2026-12-26", balanceCents: 2000 },
], TODAY);
assert.equal(money.payableWeekCents, 29000);
assert.equal(money.payableWeekCount, 2);
assert.equal(money.receivableWeekCents, 15000);
assert.equal(money.receivableWeekCount, 2);
assert.equal(money.dueSoonCount, 2);
assert.equal(money.dueOverdueCount, 1);
assert.deepEqual(plain(money.nextDues.map((entry) => entry.description)),
  ["Vencida", "GKM Contabilidade", "Eduardo Brum", "Sem cotação"]);

// Estrutura da tela: blocos novos presentes, duplicação antiga removida e
// valor do atendimento gated por finance.view no render.
["home-today-block", "home-money-block", "home-priorities-block",
  "home-upcoming-block", "home-registry"].forEach((id) => {
  assert.ok(indexSource.includes(`id="${id}"`), `bloco ${id} ausente no index.html`);
});
assert.ok(!indexSource.includes("Acesso rápido"), "Acesso rápido duplicado deveria sair");
assert.ok(!indexSource.includes("stats-grid"), "grade de cadastro antiga deveria sair");
assert.ok(appSource.includes("permissions.finance && Number.isFinite(Number(order.value))"),
  "valor do atendimento deve exigir finance.view");
assert.ok(appSource.includes("permissions.dashboard && permissions.finance"),
  "bloco Dinheiro deve exigir finance.view");

// Critério único de "a recuperar": inativo aguardando contato/resposta,
// status ausente = nao_contatado; mesmo número na Visão geral (escopo =
// empresas acessíveis) e na tela de Clientes (itens já filtrados).
const recoveryClients = [
  { company: "cenoura_tech_solutions", isActive: false, recoveryStatus: "nao_contatado" },
  { company: "cenoura_tech_solutions", isActive: false, recoveryStatus: "aguardando_resposta" },
  { company: "acegua_security", isActive: false, recoveryStatus: "sem_resposta" },
  { company: "acegua_security", isActive: false }, // sem status: nao_contatado
  { company: "cenoura_tech_solutions", isActive: false, recoveryStatus: "contatado" },
  { company: "cenoura_tech_solutions", isActive: false, recoveryStatus: "interessado" },
  { company: "cenoura_tech_solutions", isActive: false, recoveryStatus: "recusou" },
  { company: "cenoura_tech_solutions", isActive: true, recoveryStatus: "nao_contatado" },
  null,
];
assert.equal(clientsRecoveryCount(recoveryClients,
  ["cenoura_tech_solutions", "acegua_security"]), 4);
assert.equal(clientsRecoveryCount(recoveryClients), 4);
assert.equal(clientsRecoveryCount(recoveryClients, ["cenoura_tech_solutions"]), 2);
assert.equal(clientsRecoveryCount([], ["cenoura_tech_solutions"]), 0);
assert.ok(appSource.includes("clientsRecoveryCount(clients, allowed)"),
  "Visão geral deve usar o critério único");
assert.ok(appSource.includes("clientsRecoveryCount(companyClients)"),
  "tela de Clientes deve usar o critério único");

// Valores com espaço após o símbolo: "R$ 2.008,63" (sem NBSP colado).
assert.equal(formatCurrency(2008.63), "R$ 2.008,63");
assert.ok(!formatCurrency(2008.63).includes("\u00a0"));

console.log("home-overview: ok");
