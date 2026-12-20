const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

// Extrai as funções puras do resumo visual do Financeiro e exercita em Node.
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
["formatDate", "financeWeekStart", "financeAddDays", "weeklyIncomeBuckets", "financeMarginAlert", "financeDueBadge"]
  .forEach((name) => vm.runInContext(extractFunction(name), context));

const { financeWeekStart, weeklyIncomeBuckets, financeMarginAlert, financeDueBadge } = context;

// Semana começa na segunda: sábado 19/12/2026 pertence à semana de 14/12.
assert.equal(financeWeekStart("2026-12-19"), "2026-12-14");
// Domingo pertence à semana que começou na segunda anterior.
assert.equal(financeWeekStart("2026-12-20"), "2026-12-14");
// Segunda é o próprio início; virada de ano funciona.
assert.equal(financeWeekStart("2026-12-21"), "2026-12-21");
assert.equal(financeWeekStart("2027-01-01"), "2026-12-28");

// Últimas 4 semanas, da mais antiga para a atual, somando por bucket.
const buckets = weeklyIncomeBuckets([
  { date: "2026-11-22", amountCents: 10000 }, // fora das 4 semanas
  { date: "2026-11-30", amountCents: 75000 },
  { date: "2026-12-06", amountCents: 5000 }, // domingo da mesma semana
  { date: "2026-12-09", amountCents: 141000 },
  { date: "2026-12-14", amountCents: 30000 },
  { date: "2026-12-19", amountCents: 63000 },
  { date: "2026-12-21", amountCents: 99900 }, // semana futura, fora
  { date: "", amountCents: 100 },
  null,
], "2026-12-19");
assert.equal(buckets.length, 4);
assert.deepEqual(
  JSON.parse(JSON.stringify(
    buckets.map((bucket) => [bucket.start, bucket.end, bucket.amountCents, bucket.isCurrent]),
  )),
  [
    ["2026-11-23", "2026-11-29", 0, false],
    ["2026-11-30", "2026-12-06", 80000, false],
    ["2026-12-07", "2026-12-13", 141000, false],
    ["2026-12-14", "2026-12-20", 93000, true],
  ],
);

// Sem entradas: buckets zerados, sem erro.
assert.deepEqual(
  Array.from(weeklyIncomeBuckets([], "2026-12-19"), (bucket) => bucket.amountCents),
  [0, 0, 0, 0],
);

// Margem apertada: diferença de até R$ 300,00 com conta a pagar alerta.
assert.deepEqual({ ...financeMarginAlert(200863, 173613) }, { show: true, differenceCents: 27250 });
assert.equal(financeMarginAlert(200000, 170000).show, true); // exatamente R$ 300
assert.equal(financeMarginAlert(200001, 170000).show, false); // R$ 300,01 de folga
assert.deepEqual({ ...financeMarginAlert(100000, 150000) }, { show: true, differenceCents: -50000 });
// Sem conta a pagar em aberto não alerta, mesmo com saldo baixo.
assert.equal(financeMarginAlert(1000, 0).show, false);

// Selo de vencimento: palavra relativa sempre presente, data como complemento.
assert.deepEqual({ ...financeDueBadge("2026-12-20", "2026-12-19") }, { label: "amanhã · 20 de dez", tone: "urgent" });
assert.deepEqual({ ...financeDueBadge("2026-12-19", "2026-12-19") }, { label: "hoje · 19 de dez", tone: "urgent" });
assert.deepEqual({ ...financeDueBadge("2026-12-18", "2026-12-19") }, { label: "vencida ontem · 18 de dez", tone: "overdue" });
assert.deepEqual({ ...financeDueBadge("2026-12-15", "2026-12-19") }, { label: "vencida há 4 dias · 15 de dez", tone: "overdue" });
assert.deepEqual({ ...financeDueBadge("2026-12-24", "2026-12-19") }, { label: "em 5 dias · 24 de dez", tone: "soon" });
assert.deepEqual({ ...financeDueBadge("2027-01-10", "2026-12-19") }, { label: "10 de jan", tone: "later" });
// Data com horário (formato de banco) não quebra o cálculo.
assert.equal(financeDueBadge("2026-12-20T00:00:00.000Z", "2026-12-19").label, "amanhã · 20 de dez");

console.log("finance-overview-hero: ok");
