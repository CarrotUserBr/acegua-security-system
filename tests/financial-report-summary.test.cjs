const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const context = { console };
context.globalThis = context;
vm.runInNewContext(fs.readFileSync("assets/scripts/financial-workflows.js", "utf8"), context);
const workflows = context.AceguaFinancialWorkflows;

const company = "cenoura_tech_solutions";
const wallets = [
  { id: "WAL-MP", company, name: "Mercado Pago PF CTS", currency: "BRL", openingBalance: 1042.97, openingDate: "2026-12-05", status: "active" },
  { id: "WAL-VIVO", company, name: "Dinheiro vivo CTS", currency: "BRL", openingBalance: 0, openingDate: "2026-12-05", status: "active" },
];
// Dezembro/2026 conferido com o Pablo: entrou 4.294,18; saiu 2.677,52
// (ferramenta no caixa: 858,49 + 16,50); contas geradas 1.736,13
// (Feluc 1.170,63 + kit ferramentas 565,50). Salário da Lurdes foi gerado
// em dezembro, mas já pago, então não entra na competência.
const transactions = [
  { id: "t1", company, kind: "receita", category: "Serviço", amount: 4294.18, date: "2026-12-20", walletId: "WAL-MP", currency: "BRL" },
  { id: "t2", company, kind: "despesa", category: "Ferramenta", amount: 858.49, date: "2026-12-07", walletId: "WAL-MP", currency: "BRL" },
  { id: "t3", company, kind: "despesa", category: "Ferramenta", amount: 16.50, date: "2026-12-08", walletId: "WAL-MP", currency: "BRL" },
  { id: "t4", company, kind: "despesa", category: "Salário", amount: 400, date: "2026-12-15", walletId: "WAL-VIVO", currency: "BRL" },
  { id: "t5", company, kind: "despesa", category: "Material", amount: 1402.53, date: "2026-12-20", walletId: "WAL-MP", currency: "BRL" },
];
const transfers = [
  { id: "tr1", company, status: "completed", transferType: "transfer", transferDate: "2026-12-24", sourceWalletId: "WAL-VIVO", destinationWalletId: "WAL-MP", sourceAmount: 400, destinationAmount: 400, sourceCurrency: "BRL", destinationCurrency: "BRL" },
];
const payables = [
  { id: "AP-FELUC", company, description: "Compra Feluc", category: "Materiais", currency: "BRL", amount: 1170.63, issueDate: "2026-12-09", dueDate: "2027-01-10", status: "pending", cancelled: false },
  { id: "AP-KIT", company, description: "Kit de ferramentas 6 em 1", category: "Ferramentas", currency: "BRL", amount: 565.50, issueDate: "2026-12-09", dueDate: "2027-01-10", status: "pending", cancelled: false },
  { id: "AP-LURDES", company, description: "Salário Lurdes", category: "Salário", currency: "BRL", amount: 400, issueDate: "2026-12-13", dueDate: "2027-01-05", status: "paid", cancelled: false },
  { id: "AP-LURDES-FEV", company, description: "Salário Lurdes", category: "Salário", currency: "BRL", amount: 400, issueDate: "2027-02-05", dueDate: "2027-02-05", status: "pending", cancelled: false },
];
const payablePayments = [
  { id: "pay-lurdes", payableId: "AP-LURDES", company, principal: 400, paymentDate: "2026-12-15" },
];

const [summary] = workflows.reportSummary({
  from: "2026-12-01", to: "2026-12-31", today: "2026-12-30",
  company, walletId: "todas", currency: "todas",
  wallets, transactions, transfers, payables, payablePayments,
});

assert.equal(summary.openingBalance, 104297, "saldo inicial de dezembro");
assert.equal(summary.income, 429418, "entrou");
assert.equal(summary.expense, 267752, "saiu do caixa");
assert.equal(summary.cashResult, 161666, "resultado do caixa");
assert.equal(summary.closingBalance, 265963, "saldo inicial + caixa");
assert.equal(summary.generatedPayables, 173613, "contas geradas em dezembro a pagar");
assert.equal(summary.realResult, -11947, "resultado real do mês");
assert.equal(summary.resultWithoutTools, undefined, "linha sem ferramenta removida do relatório");
assert.equal(summary.balanceToday, 265963, "saldo hoje nas carteiras");
assert.equal(summary.committed, 173613, "comprometido em até 30 dias (fevereiro fica fora)");
assert.equal(summary.freeBalance, 92350, "livre de verdade");

// Período seguinte: saldo inicial é o saldo do dia anterior ao início.
const [january] = workflows.reportSummary({
  from: "2027-01-01", to: "2027-01-31", today: "2026-12-30",
  company, walletId: "todas", currency: "todas",
  wallets, transactions, transfers, payables, payablePayments,
});
assert.equal(january.openingBalance, 265963, "saldo inicial de janeiro");
assert.equal(january.generatedPayables, 0, "nenhuma conta gerada em janeiro ainda");

assert.throws(() => workflows.reportSummary({
  from: "2026-12-31", to: "2026-12-01", today: "2026-12-30",
  wallets, transactions, transfers, payables, payablePayments,
}), /inválido/);

console.log("financial-report-summary: ok");
