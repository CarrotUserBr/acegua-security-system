const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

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
  formatCurrency: (value) => `R$ ${Number(value).toFixed(2)}`,
};
vm.createContext(context);
["financialReportSummaryLines", "financialReportImageCardHeight"]
  .forEach((name) => vm.runInContext(extractFunction(name), context));

const cards = context.financialReportSummaryLines({
  currency: "BRL",
  openingBalance: 104297,
  income: 429418,
  expense: 267752,
  cashResult: 161666,
  closingBalance: 265963,
  generatedPayables: 173613,
  realResult: -11947,
  balanceToday: 265963,
  committed: 173613,
  freeBalance: 92350,
});

// A linha removida a pedido do Pablo não volta para tela, PNG, PDF ou CSV:
// tela/PNG/PDF usam financialReportSummaryLines e o CSV não carrega o campo.
assert.deepEqual(Array.from(cards, (card) => card.rows.length), [5, 4, 3]);
assert.equal(
  cards.some((card) => card.rows.some(([label]) => label === "Sem investimento em ferramenta")),
  false,
);
assert.equal(appSource.includes("resultWithoutTools"), false);
assert.equal(appSource.includes('"sem ferramenta"'), false);

// Regressão do vazamento na imagem: a altura acompanha a maior quantidade
// de linhas e deixa 36px abaixo da linha de base do último valor.
for (const rowCount of [1, 3, 4, 5, 8]) {
  const lastValueBaseline = 95 + (rowCount - 1) * 62 + 34;
  assert.equal(context.financialReportImageCardHeight(rowCount), lastValueBaseline + 36);
}
assert.equal(
  Math.max(...cards.map((card) => context.financialReportImageCardHeight(card.rows.length))),
  413,
);
assert.match(
  appSource,
  /Math\.max\(\.\.\.cards\.map\(\(card\) => financialReportImageCardHeight\(card\.rows\.length\)\)\)/,
);

console.log("financial-report-image-layout: ok");
