(async function testLegacyStorage() {
  "use strict";
  const status = document.querySelector("#test-status");
  const results = document.querySelector("#test-results");
  const keys = ["contas", "movimentacoes"];
  const journalKey = "journal";
  const original = ["[{\"id\":\"conta\",\"saldo\":100}]", "[{\"id\":\"anterior\",\"amount\":10}]"];
  function assert(value, message) {
    if (!value) throw new Error(message);
  }
  async function rejects(action, message) {
    let error = null;
    try { await action(); } catch (caught) { error = caught; }
    assert(error && error.message.includes(message), `Esperava erro contendo "${message}".`);
  }
  function fixture() {
    const values = new Map(keys.map((key, index) => [key, original[index]]));
    let fail = null;
    const storage = {
      getItem: (key) => values.has(key) ? values.get(key) : null,
      setItem: (key, value) => {
        if (fail === key) { fail = null; throw new Error("quota simulada"); }
        values.set(key, value);
      },
      removeItem: (key) => values.delete(key),
    };
    const provider = globalThis.AceguaLegacyStorage.create({ storage, locks: navigator.locks, keys, journalKey });
    return { values, storage, provider, failNext: (key) => { fail = key; } };
  }
  try {
    assert(navigator.locks, "Web Locks não está disponível.");
    let unavailable = false;
    try {
      globalThis.AceguaLegacyStorage.create({ storage: {}, locks: null, keys, journalKey });
    } catch (error) {
      unavailable = error.message.includes("Web Locks");
    }
    assert(unavailable, "A ausência de Web Locks deve impedir gravações inseguras.");
    for (const updatedKeys of [0, 1, 2]) {
      const { storage, provider } = fixture();
      storage.setItem(journalKey, JSON.stringify({ version: 1, before: keys.map((key, i) => [key, original[i]]) }));
      keys.slice(0, updatedKeys).forEach((key) => storage.setItem(key, "[]"));
      const restored = await provider.read();
      assert(keys.every((key, index) => restored.get(key) === original[index]), "A recuperação deixou dados parciais.");
      assert(storage.getItem(journalKey) === null, "A recuperação não removeu o registro concluído.");
    }

    const failed = fixture();
    const baseline = await failed.provider.read();
    failed.failNext("movimentacoes");
    await rejects(() => failed.provider.write({ contas: [], movimentacoes: [] }, baseline), "quota simulada");
    assert(keys.every((key, index) => failed.storage.getItem(key) === original[index]), "A falha não restaurou os dados originais.");
    assert(failed.storage.getItem(journalKey) === null, "O registro não foi removido após restauração.");

    const journalFailure = fixture();
    const journalBaseline = await journalFailure.provider.read();
    journalFailure.failNext(journalKey);
    await rejects(() => journalFailure.provider.write({ contas: [], movimentacoes: [] }, journalBaseline), "quota simulada");
    assert(keys.every((key, index) => journalFailure.storage.getItem(key) === original[index]),
      "A falha ao criar o registro de recuperação modificou os dados.");

    const retry = fixture();
    retry.storage.setItem(journalKey, JSON.stringify({ version: 1, before: keys.map((key, i) => [key, original[i]]) }));
    retry.storage.setItem("contas", "[]");
    retry.failNext("movimentacoes");
    await rejects(() => retry.provider.read(), "quota simulada");
    assert(retry.storage.getItem(journalKey) !== null, "Uma recuperação incompleta perdeu seu registro.");
    const recovered = await retry.provider.read();
    assert(keys.every((key, index) => recovered.get(key) === original[index]), "A nova tentativa não recuperou os dados.");

    const concurrent = fixture();
    const firstView = await concurrent.provider.read();
    const secondView = await concurrent.provider.read();
    const outcome = await Promise.allSettled([
      concurrent.provider.write({ contas: [{ saldo: 75 }], movimentacoes: [{ amount: 25 }] }, firstView),
      concurrent.provider.write({ contas: [{ saldo: 50 }], movimentacoes: [{ amount: 50 }] }, secondView),
    ]);
    assert(outcome.filter((entry) => entry.status === "fulfilled").length === 1
      && outcome.filter((entry) => entry.status === "rejected").length === 1, "Uma gravação concorrente substituiu dados atualizados.");
    assert(JSON.parse(concurrent.storage.getItem("contas"))[0].saldo === 75
      && JSON.parse(concurrent.storage.getItem("movimentacoes"))[0].amount === 25, "As coleções concorrentes ficaram inconsistentes.");

    const invalid = fixture();
    invalid.storage.setItem(journalKey, '{"version":1,"before":[["outra-chave","dados"]]}');
    await rejects(() => invalid.provider.read(), "inválido");
    assert(invalid.storage.getItem("contas") === original[0], "Registro inválido alterou dados existentes.");

    const stock = globalThis.AceguaLegacyStock;
    const catalog = [{ id: "camera", company: "cenoura_tech_solutions", kind: "produto", unit: "un", tracksStock: true }];
    const stockInput = { id: "stock-1", catalogItemId: "camera", company: "cenoura_tech_solutions", kind: "entrada", quantity: 3, reason: "Contagem" };
    const first = stock.prepare(stockInput, [], catalog);
    assert(first.movement.balanceAfter === 3 && first.movements.length === 1, "Entrada de estoque incorreta.");
    assert(stock.listBalances(first.movements, catalog)[0].quantity === 3, "Saldo local incorreto.");
    assert(stock.prepare(stockInput, first.movements, catalog).unchanged, "Repetição criou uma movimentação.");
    let blocked = false;
    try { stock.prepare({ ...stockInput, id: "stock-2", kind: "saida", quantity: 4 }, first.movements, catalog); } catch (error) {
      blocked = error.message.includes("insuficiente");
    }
    assert(blocked, "Saldo negativo não foi bloqueado.");
    blocked = false;
    try { stock.validateCatalog(first.movements, []); } catch (error) { blocked = true; }
    assert(blocked, "Foi permitido excluir um item com histórico de estoque.");
    blocked = false;
    try { stock.validateCatalog(first.movements, [{ ...catalog[0], unit: "m" }]); } catch (error) { blocked = true; }
    assert(blocked, "Foi permitido alterar a unidade de um item com histórico de estoque.");
    const stockKeys = ["catalogo", "estoque"];
    const stockValues = new Map([["catalogo", JSON.stringify(catalog)], ["estoque", JSON.stringify(first.movements)]]);
    const stockStorage = {
      getItem: (key) => stockValues.has(key) ? stockValues.get(key) : null,
      setItem: (key, value) => stockValues.set(key, value),
      removeItem: (key) => stockValues.delete(key),
    };
    const stockStore = globalThis.AceguaLegacyStorage.create({ storage: stockStorage, locks: navigator.locks, keys: stockKeys, journalKey: "stock-journal" });
    const a = await stockStore.read();
    const b = await stockStore.read();
    const inputs = ["stock-2", "stock-3"].map((id) => stock.prepare({ ...stockInput, id, kind: "saida", quantity: 2 },
      stock.parseList(a.get("estoque"), "Estoque"), catalog).movements);
    const writes = await Promise.allSettled([
      stockStore.write({ estoque: inputs[0] }, a),
      stockStore.write({ estoque: inputs[1] }, b),
    ]);
    assert(writes.filter((result) => result.status === "fulfilled").length === 1, "Saídas concorrentes não foram protegidas.");
    assert(stock.parseList((await stockStore.read()).get("estoque"), "Estoque").length === 2, "Histórico não persistiu.");
    status.dataset.state = "passed";
    status.textContent = "Todos os testes passaram.";
    results.textContent = "PASS: interrupções, recuperação repetida, quota, concorrência e proteção de dados.";
  } catch (error) {
    status.dataset.state = "failed";
    status.textContent = "Falha nos testes.";
    results.textContent = error.stack || String(error);
    console.error(error);
  }
})();
