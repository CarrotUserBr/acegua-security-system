(function testAccountsPayableRules() {
  "use strict";
  const statusElement = document.querySelector("#test-status");
  const results = document.querySelector("#test-results");
  const rules = globalThis.AceguaAccountsPayableRules;
  function assert(value, message) {
    if (!value) throw new Error(message);
  }
  function rejects(callback) {
    let rejected = false;
    try { callback(); } catch (error) { rejected = true; }
    assert(rejected, "A operação inválida deveria ser rejeitada.");
  }
  try {
    const base = {
      accountCurrency: "BRL", walletCurrency: "BRL",
      balance: "100.00", principal: "25.00", interest: "2.00",
      discount: "1.00", fee: "0.75", rate: null, conversionReason: "",
    };
    const partial = rules.paymentQuote(base);
    assert(partial.remaining === "75.00" && partial.walletAmount === "26.00"
      && partial.walletDebit === "26.75", "Pagamento parcial e tarifa incorretos.");
    const brlToUyu = rules.paymentQuote({
      ...base, walletCurrency: "UYU", rate: "7.500000", conversionReason: "Pagamento em pesos",
    });
    assert(brlToUyu.walletAmount === "195.00" && brlToUyu.walletDebit === "195.75", "Conversão BRL para UYU incorreta.");
    const uyuToBrl = rules.paymentQuote({
      ...base, accountCurrency: "UYU", walletCurrency: "BRL",
      principal: "75.00", interest: "0", discount: "0", fee: "0",
      rate: "7.5", conversionReason: "Pagamento em reais",
    });
    assert(uyuToBrl.walletAmount === "10.00" && uyuToBrl.remaining === "25.00", "Conversão UYU para BRL incorreta.");
    assert(rules.paymentQuote({
      ...base, accountCurrency: "UYU", walletCurrency: "UYU",
      principal: "0.01", interest: "0", discount: "0", fee: "0",
    }).walletAmount === "0.01", "Pagamento em UYU incorreto.");
    assert(rules.paymentQuote({
      ...base, accountCurrency: "UYU", walletCurrency: "BRL",
      principal: "0.05", interest: "0", discount: "0", fee: "0",
      rate: "2", conversionReason: "Pagamento em reais",
    }).walletAmount === "0.03", "Arredondamento da conversão incorreto.");
    assert(rules.paymentQuote({ ...base, principal: "100", interest: "0", discount: "0" }).remaining === "0.00", "Quitação incorreta.");
    rejects(() => rules.paymentQuote({ ...base, principal: "100.01" }));
    rejects(() => rules.paymentQuote({ ...base, principal: "0" }));
    rejects(() => rules.paymentQuote({ ...base, walletCurrency: "UYU", rate: "0", conversionReason: "Pagamento em pesos" }));
    rejects(() => rules.paymentQuote({ ...base, walletCurrency: "UYU", rate: "7.5", conversionReason: "" }));
    rejects(() => rules.paymentQuote({ ...base, discount: "27.00" }));
    const projection = rules.projectBalances([
      { company: "acegua_security", currency: "BRL", balance: "300.00" },
      { company: "acegua_security", currency: "BRL", balance: "-20.00" },
      { company: "acegua_security", currency: "UYU", balance: "150.00" },
    ], [
      { company: "acegua_security", currency: "BRL", balance: "80.50" },
      { company: "acegua_security", currency: "BRL", balance: "19.50" },
      { company: "cenoura_tech_solutions", currency: "UYU", balance: "200.00" },
    ]);
    assert(projection.find((entry) => entry.currency === "BRL").projectedBalance === "180.00",
      "A projeção deve descontar contas abertas do saldo consolidado em BRL.");
    assert(projection.find((entry) => entry.currency === "UYU" && entry.company === "acegua_security").projectedBalance === "150.00",
      "A projeção deve manter moedas separadas.");
    assert(projection.find((entry) => entry.company === "cenoura_tech_solutions").projectedBalance === "-200.00",
      "A projeção deve sinalizar déficit quando as contas superam o saldo.");
    rejects(() => rules.projectBalances([], [{ company: "acegua_security", currency: "USD", balance: "1.00" }]));
    assert(rules.status({ amount: "100", dueDate: "2026-12-01", cancelled: false }, "25", "2026-12-03") === "overdue", "Conta parcial vencida incorreta.");
    assert(rules.status({ amount: "100", dueDate: "2026-12-03", cancelled: false }, "25", "2026-12-03") === "partial", "Conta parcial incorreta.");
    assert(rules.status({ amount: "100", dueDate: "2026-12-03", cancelled: false }, "0", "2026-12-03") === "pending", "Conta pendente incorreta.");
    assert(rules.status({ amount: "100", dueDate: "2026-12-01", cancelled: false }, "100", "2026-12-03") === "paid", "Conta paga incorreta.");
    assert(rules.status({ amount: "100", dueDate: "2026-12-01", cancelled: true }, "25", "2026-12-03") === "cancelled", "Conta cancelada incorreta.");
    assert(rules.occurrenceDate("2024-01-31", "monthly", 1) === "2024-02-29", "Mês curto incorreto.");
    assert(rules.occurrenceDate("2024-01-31", "monthly", 2) === "2024-03-31", "Recorrência mensal perdeu o dia original.");
    assert(rules.occurrenceDate("2024-02-29", "yearly", 4) === "2028-02-29", "Recorrência anual incorreta.");
    assert(rules.occurrenceDate("2026-12-28", "weekly", 1) === "2027-01-04", "Recorrência semanal incorreta.");
    rejects(() => rules.occurrenceDate("2026-02-30", "monthly", 1));
    statusElement.dataset.state = "passed";
    statusElement.textContent = "Todos os testes passaram.";
    results.textContent = "PASS: pagamentos, limites, tarifas, conversão, projeção, situações e datas de recorrência.";
  } catch (error) {
    statusElement.dataset.state = "failed";
    statusElement.textContent = "Falha nos testes.";
    results.textContent = `${error.name}: ${error.message}\n${error.stack || ""}`;
  }
})();
