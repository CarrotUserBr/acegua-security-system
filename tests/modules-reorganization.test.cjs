const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

// Extrai as funções puras da reorganização dos módulos (OS, Agenda,
// Clientes) e exercita em Node: agrupamento por urgência/situação e
// resumos. Referência: sábado 19/12/2026.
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
["formatDate", "reorgDayDiff", "orderListBucket", "groupOrdersForList",
  "ordersReorgSummary", "agendaReorgSummary", "groupClientsForList"]
  .forEach((name) => vm.runInContext(extractFunction(name), context));

const {
  reorgDayDiff, groupOrdersForList, ordersReorgSummary,
  agendaReorgSummary, groupClientsForList,
} = context;
const plain = (value) => JSON.parse(JSON.stringify(value));
const TODAY = "2026-12-19";

assert.equal(reorgDayDiff("2026-12-20", TODAY), 1);
assert.equal(reorgDayDiff("2026-12-18", TODAY), -1);
assert.equal(reorgDayDiff("", TODAY), null);
assert.equal(reorgDayDiff("lixo", TODAY), null);

// OS agrupadas por urgência; pendentes por data/horário, concluídas recentes
// primeiro; orçamentos separados por aprovação.
const groups = groupOrdersForList([
  { id: "AS-1", status: "agendada", date: "2026-12-23", scheduledTime: "09:00", value: 240 },
  { id: "AS-2", status: "agendada", date: "2026-12-20", scheduledTime: "09:00", value: 30 },
  { id: "AS-3", status: "andamento", date: "2026-12-18", value: 100 },
  { id: "AS-4", status: "agendada", date: "2026-12-19", value: 50 },
  { id: "AS-5", status: "concluida", date: "2026-12-18", value: 150 },
  { id: "AS-6", status: "concluida", date: "2026-12-10", value: 200 },
  { id: "AS-7", status: "agendada", date: "2027-01-15", value: 80 },
  null,
], TODAY);
assert.deepEqual(
  plain(groups.map((group) => [group.label, group.count, group.totalValue])),
  [
    ["Atrasadas", 1, 100],
    ["Hoje · 19 de dez", 1, 50],
    ["Amanhã · 20 de dez", 1, 30],
    ["Esta semana", 1, 240],
    ["Próximas", 1, 80],
    ["Concluídas", 2, 350],
  ],
);
assert.deepEqual(plain(groups.at(-1).items.map((item) => item.id)), ["AS-5", "AS-6"]);
assert.deepEqual(plain(groupOrdersForList([], TODAY)), []);

const quoteGroups = groupOrdersForList([
  { id: "OR-1", status: "orcamento", date: "2026-12-19", value: 500, converted: false },
  { id: "OR-2", status: "orcamento", date: "2026-12-18", value: 700, converted: true },
], TODAY);
assert.deepEqual(
  plain(quoteGroups.map((group) => [group.label, group.count])),
  [["Aguardando aprovação", 1], ["Aprovados", 1]],
);

// Resumo de OS ignora orçamentos.
assert.deepEqual(plain(ordersReorgSummary([
  { status: "agendada", date: "2026-12-19" },
  { status: "andamento", date: "2026-12-19" },
  { status: "agendada", date: "2026-12-21" },
  { status: "agendada", date: "2026-12-17" },
  { status: "concluida", date: "2026-12-05" },
  { status: "concluida", date: "2026-11-30" },
  { status: "orcamento", date: "2026-12-19" },
], TODAY)), { today: 2, scheduled: 3, inProgress: 1, overdue: 1, completedMonth: 1 });

// Resumo da agenda conta só pendentes.
assert.deepEqual(plain(agendaReorgSummary([
  { status: "agendada", date: "2026-12-19" },
  { status: "agendada", date: "2026-12-20" },
  { status: "andamento", date: "2026-12-25" },
  { status: "agendada", date: "2026-12-26" },
  { status: "agendada", date: "2026-12-18" },
  { status: "concluida", date: "2026-12-19" },
], TODAY)), { today: 1, tomorrow: 1, nextSevenDays: 3, overdue: 1 });

// Clientes ativos por empresa, inativos por recuperação, nomes ordenados.
const labels = {
  companies: { cts: "Cenoura Tech Solutions", as: "Acegua Security" },
  recovery: { nao_contatado: "Não contatado", interessado: "Interessado" },
};
const activeGroups = groupClientsForList([
  { name: "Javier Farias", company: "cts" },
  { name: "Eduardo Brum", company: "cts" },
  { name: "Maruf Izzat", company: "as" },
], "active", labels);
assert.deepEqual(
  plain(activeGroups.map((group) => [group.label, group.items.map((item) => item.name)])),
  [["Acegua Security", ["Maruf Izzat"]],
    ["Cenoura Tech Solutions", ["Eduardo Brum", "Javier Farias"]]],
);
const inactiveGroups = groupClientsForList([
  { name: "A", company: "cts", recoveryStatus: "interessado" },
  { name: "B", company: "cts", recoveryStatus: "nao_contatado" },
], "inactive", labels);
assert.deepEqual(
  plain(inactiveGroups.map((group) => group.label)),
  ["Interessado", "Não contatado"],
);

console.log("modules-reorganization: ok");
