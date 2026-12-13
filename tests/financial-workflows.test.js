(function runFinancialWorkflowTests() {
  "use strict";

  const workflows = globalThis.AceguaFinancialWorkflows;
  const results = document.querySelector("#test-results");
  const tests = [];

  function test(name, callback) {
    try {
      callback();
      tests.push(`PASS ${name}`);
    } catch (error) {
      tests.push(`FAIL ${name}: ${error.message}`);
    }
  }

  function assert(condition, message) {
    if (!condition) throw new Error(message);
  }

  test("situação de pagamento acompanha declarações e saldos reais da OS", () => {
    const order = { id: "os-1", company: "acegua_security", status: "concluida" };
    const declaration = {
      id: "decl-1", serviceOrderId: order.id, company: order.company, status: "approved",
      confirmedReceivedAmount: 0, confirmedBalanceAmount: 100,
    };
    const receivable = {
      declarationId: declaration.id, serviceOrderId: order.id, company: order.company,
      initialReceivedAmount: 0, amountPaid: 0, balanceDue: 100,
    };
    const state = (declarations, receivables) => workflows.orderPaymentState(order, declarations, receivables);
    assert(state([], []) === "unreported", "OS sem declaração não deve parecer paga.");
    assert(state([{ ...declaration, status: "pending" }], []) === "review", "Declaração pendente deve aguardar conferência.");
    assert(state([declaration], [receivable]) === "pending", "Saldo em aberto deve estar pendente.");
    assert(state([declaration], [{ ...receivable, amountPaid: 40, balanceDue: 60 }]) === "partial", "Pagamento parcial não quita o saldo.");
    assert(state([declaration], [{ ...receivable, amountPaid: 100, balanceDue: 0 }]) === "paid", "Saldo quitado deve aparecer como recebido.");
    assert(state([{ ...declaration, confirmedReceivedAmount: 100, confirmedBalanceAmount: 0 }], []) === "paid", "Pagamento integral inicial deve aparecer como recebido.");
    assert(state([declaration], []) === "unavailable", "Conta ausente não deve parecer quitada.");
    assert(state([declaration], [{ ...receivable, company: "cenoura_tech_solutions" }]) === "unavailable", "Contas de outra empresa não devem ser usadas.");
    assert(workflows.orderPaymentState({ ...order, status: "agendada" }, [declaration], [receivable]) === null, "OS não concluída não deve receber etiqueta.");
  });

  test("alerta de vencimento inclui atrasadas e os próximos sete dias, mas não o oitavo", () => {
    assert(workflows.dueDateAlertState("2026-12-12", "2026-12-13", 7) === "overdue",
      "Conta vencida deve ser sinalizada como urgente.");
    assert(workflows.dueDateAlertState("2026-12-13", "2026-12-13", 7) === "upcoming",
      "Conta que vence hoje deve entrar no alerta.");
    assert(workflows.dueDateAlertState("2026-12-20", "2026-12-13", 7) === "upcoming",
      "O último dia do prazo deve entrar no alerta.");
    assert(workflows.dueDateAlertState("2026-12-21", "2026-12-13", 7) === null,
      "Conta fora do prazo não deve entrar no alerta.");
    assert(workflows.dueDateAlertState("2026-02-30", "2026-12-13", 7) === null,
      "Data de vencimento inválida não deve gerar alerta.");
  });

  const wallet = {
    id: "wallet-brl",
    company: "acegua_security",
    currency: "BRL",
    openingDate: "2026-01-15",
    openingBalance: 100,
  };
  const data = {
    transactions: [{
      id: "income-1",
      company: wallet.company,
      walletId: wallet.id,
      kind: "receita",
      amount: 25,
      currency: "BRL",
      date: "2026-01-20",
    }],
    transfers: [{
      id: "transfer-1",
      company: wallet.company,
      sourceWalletId: wallet.id,
      destinationWalletId: "wallet-2",
      sourceAmount: 10,
      destinationAmount: 75,
      sourceCurrency: "BRL",
      destinationCurrency: "UYU",
      transferDate: "2026-01-21",
      status: "completed",
    }],
  };

  test("saldo anterior à abertura é zero", () => {
    assert(workflows.walletBalanceAt(wallet, "2026-01-14", data) === 0,
      "A carteira não deve ter saldo antes da data de abertura.");
  });

  test("conciliação no primeiro período inclui saldo inicial e transferências", () => {
    const result = workflows.reconcile(wallet, {
      periodStart: "2026-01-15",
      periodEnd: "2026-01-31",
      statementOpening: 0,
      statementClosing: 115,
      matchedMovementIds: ["transaction:income-1", "transfer:transfer-1:source"],
    }, data);
    assert(result.calculatedOpening === 0, "O saldo inicial antes da abertura deve ser zero.");
    assert(result.calculatedClosing === 11500, "O saldo final deve incluir saldo de abertura, receita e transferência.");
    assert(result.pendingCount === 0, "As duas movimentações devem constar como conciliadas.");
  });

  test("saldo inicial após abertura inclui apenas movimentos anteriores ao período", () => {
    const result = workflows.reconcile(wallet, {
      periodStart: "2026-01-21",
      periodEnd: "2026-01-31",
      statementOpening: 125,
      statementClosing: 115,
      matchedMovementIds: ["transfer:transfer-1:source"],
    }, data);
    assert(result.calculatedOpening === 12500, "O saldo inicial deve refletir movimentos até o dia anterior.");
    assert(result.calculatedClosing === 11500, "O débito da transferência deve reduzir o saldo.");
  });

  test("transferência não entra no resultado e conversão UYU usa snapshot 1 BRL = X UYU", () => {
    const summary = workflows.summarize({
      from: "2026-01-01",
      to: "2026-01-31",
      company: wallet.company,
      transactions: [
        { ...data.transactions[0], fxSnapshotRate: null },
        { id: "uy-expense", company: wallet.company, kind: "despesa", amount: 150, currency: "UYU",
          date: "2026-01-25", fxSnapshotRate: 7.5 },
      ],
      transfers: data.transfers,
    });
    const brl = summary.totals.find((entry) => entry.currency === "BRL");
    const uyu = summary.totals.find((entry) => entry.currency === "UYU");
    assert(brl.result === 2500, "A transferência não deve alterar o resultado BRL.");
    assert(uyu.result === -15000, "A despesa deve permanecer em UYU.");
    assert(summary.consolidatedBRL[0].amount === 500, "O resultado consolidado deve dividir UYU pela cotação snapshot.");
    assert(summary.transfers.length === 1, "A transferência deve ser reportada separadamente.");
  });

  test("estorno de despesa recompõe o saldo e o consolidado sem virar nova despesa", () => {
    const summary = workflows.summarize({
      from: "2026-01-01",
      to: "2026-01-31",
      company: wallet.company,
      transactions: [
        { id: "expense", company: wallet.company, kind: "despesa", amount: 40, currency: "BRL", date: "2026-01-22" },
        { id: "reversal", company: wallet.company, kind: "receita", amount: 10, currency: "BRL",
          date: "2026-01-23", payableReversalOf: "payment-1" },
      ],
      transfers: [],
    });
    assert(summary.totals[0].expense === 4000, "O estorno não deve aumentar despesas brutas.");
    assert(summary.totals[0].expenseReversal === 1000, "O estorno deve ser discriminado.");
    assert(summary.totals[0].result === -3000, "O resultado deve descontar apenas a despesa líquida.");
    assert(summary.consolidatedBRL[0].amount === -3000, "O consolidado deve tratar estorno como entrada de caixa.");
  });

  results.textContent = tests.join("\n");
  results.dataset.failed = tests.some((result) => result.startsWith("FAIL")) ? "true" : "false";
  if (results.dataset.failed === "true") throw new Error(results.textContent);
})();
