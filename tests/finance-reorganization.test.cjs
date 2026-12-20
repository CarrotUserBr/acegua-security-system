const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

// Extrai as funções puras da reorganização do Financeiro e exercita em Node:
// agrupamento de movimentações por dia, totais do período e agrupamento de
// contas por vencimento.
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
  'const FINANCE_MONTH_NAMES = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho",'
  + '"Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];',
  context,
);
["formatDate", "financeAddDays", "financeDayLabel", "groupFinanceMovementsByDay",
  "financeMovementTotals", "financeDueBucket", "groupFinanceAccountsByDue"]
  .forEach((name) => vm.runInContext(extractFunction(name), context));

const {
  financeDayLabel, groupFinanceMovementsByDay, financeMovementTotals,
  financeDueBucket, groupFinanceAccountsByDue,
} = context;
const plain = (value) => JSON.parse(JSON.stringify(value));

// Rótulos de dia relativos a sábado 19/12/2026.
assert.equal(financeDayLabel("2026-12-19", "2026-12-19"), "Hoje · 19 de dez");
assert.equal(financeDayLabel("2026-12-18", "2026-12-19"), "Ontem · 18 de dez");
assert.equal(financeDayLabel("2026-12-20", "2026-12-19"), "Amanhã · 20 de dez");
assert.equal(financeDayLabel("2026-12-10", "2026-12-19"), "10 de dez");
assert.equal(financeDayLabel("", "2026-12-19"), "Sem data");

// Movimentações agrupadas por dia, mais recente primeiro, com total do dia.
const dayGroups = groupFinanceMovementsByDay([
  { date: "2026-12-18", signedCents: -117063 },
  { date: "2026-12-19", signedCents: 15000 },
  { date: "2026-12-19", signedCents: 3000 },
  { date: "2026-12-10", signedCents: 75000 },
  { date: "2026-12-18", signedCents: null },
  null,
], "2026-12-19");
assert.deepEqual(
  plain(dayGroups.map((group) => [group.label, group.count, group.totalCents])),
  [
    ["Hoje · 19 de dez", 2, 18000],
    ["Ontem · 18 de dez", 2, -117063],
    ["10 de dez", 1, 75000],
  ],
);
assert.deepEqual(plain(groupFinanceMovementsByDay([], "2026-12-19")), []);

// Totais do período: entradas, saídas (estorno reduz) e resultado.
assert.deepEqual(plain(financeMovementTotals([
  { kind: "income", amountCents: 309000 },
  { kind: "expense", amountCents: 212434 },
  { kind: "expense", amountCents: 10000, reversal: true },
  { kind: "income", amountCents: null },
  null,
])), {
  incomeCents: 309000,
  expenseCents: 202434,
  resultCents: 106566,
  incomeCount: 1,
  expenseCount: 2,
});

// Baldes de vencimento relativos a 19/12/2026.
assert.equal(financeDueBucket("2026-12-18", "2026-12-19").label, "Vencidas");
assert.equal(financeDueBucket("2026-12-19", "2026-12-19").label, "Hoje · 19 de dez");
assert.equal(financeDueBucket("2026-12-20", "2026-12-19").label, "Amanhã · 20 de dez");
assert.equal(financeDueBucket("2026-12-24", "2026-12-19").label, "Esta semana");
assert.equal(financeDueBucket("2026-12-30", "2026-12-19").label, "Ainda este mês");
assert.equal(financeDueBucket("2027-01-10", "2026-12-19").label, "Janeiro de 2027");
assert.equal(financeDueBucket("2026-12-20", "2026-12-19", false).label, "Encerradas");
assert.equal(financeDueBucket("", "2026-12-19").label, "Sem vencimento");

// Contas agrupadas por urgência, encerradas por último, total por grupo.
const dueGroups = groupFinanceAccountsByDue([
  { dueDate: "2027-01-10", open: true, balanceCents: 117063 },
  { dueDate: "2026-12-20", open: true, balanceCents: 28000 },
  { dueDate: "2026-12-05", open: false, balanceCents: 0 },
  { dueDate: "2026-12-15", open: true, balanceCents: 50000 },
  { dueDate: "2027-01-10", open: true, balanceCents: 56550 },
  null,
], "2026-12-19");
assert.deepEqual(
  plain(dueGroups.map((group) => [group.label, group.count, group.totalCents])),
  [
    ["Vencidas", 1, 50000],
    ["Amanhã · 20 de dez", 1, 28000],
    ["Janeiro de 2027", 2, 173613],
    ["Encerradas", 1, 0],
  ],
);

console.log("finance-reorganization: ok");
