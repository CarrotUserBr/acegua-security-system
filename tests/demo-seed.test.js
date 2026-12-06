(function runDemoSeedTests() {
  "use strict";

  const status = document.querySelector("#test-status");
  const results = document.querySelector("#test-results");
  const databaseNames = [];
  const providers = [];
  const companies = {
    cenoura: "cenoura_tech_solutions",
    acegua: "acegua_security",
  };

  function assert(condition, message) {
    if (!condition) throw new Error(message);
  }

  async function expectReject(operation, messagePart) {
    let caught = null;
    try {
      await operation();
    } catch (error) {
      caught = error;
    }
    assert(caught, "A operação deveria ter sido rejeitada.");
    if (messagePart) {
      assert(
        String(caught.message).toLowerCase().includes(messagePart.toLowerCase()),
        `Erro esperado contendo "${messagePart}", recebido: "${caught.message}".`,
      );
    }
    return caught;
  }

  function getAll(store) {
    return new Promise((resolve, reject) => {
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("Falha ao ler o store de teste."));
    });
  }

  function deleteDatabase(name) {
    return new Promise((resolve, reject) => {
      const request = indexedDB.deleteDatabase(name);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error || new Error(`Falha ao remover ${name}.`));
      request.onblocked = () => reject(new Error(`A remoção de ${name} foi bloqueada.`));
    });
  }

  async function withoutLocalStorage(operation) {
    const originalMethods = {
      getItem: Storage.prototype.getItem,
      setItem: Storage.prototype.setItem,
      removeItem: Storage.prototype.removeItem,
    };
    Object.keys(originalMethods).forEach((method) => {
      Storage.prototype[method] = function rejectStorageAccess() {
        localStorageTouches += 1;
        throw new Error("O seed não pode acessar localStorage.");
      };
    });
    try {
      return await operation();
    } finally {
      Object.entries(originalMethods).forEach(([method, implementation]) => {
        Storage.prototype[method] = implementation;
      });
    }
  }

  async function run() {
    const seedApi = globalThis.AceguaDemoSeed;
    const indexedDbApi = globalThis.AceguaDemoIndexedDB;
    assert(seedApi && indexedDbApi, "Os módulos do seed e do provedor devem estar carregados.");
    assert(seedApi.version === 5, "A versão do seed deve ser explícita.");

    const databaseName = `acegua-seed-test-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    databaseNames.push(databaseName);
    const provider = indexedDbApi.createProvider({ databaseName });
    providers.push(provider);

    let localStorageTouches = 0;
    const firstRun = await withoutLocalStorage(() => seedApi.initialize({
        provider,
        now: "2026-12-02T12:00:00.000-03:00",
      }));
    assert(firstRun.initialized && firstRun.version === 5, "A primeira inicialização não gravou a versão atual.");
    assert(localStorageTouches === 0, "O seed acessou localStorage.");

    const metadata = await provider.readMetadata("demoSeedVersion");
    assert(metadata && metadata.value === 5, "A versão do seed não foi registrada em metadata.");
    assert(metadata.seededAt === firstRun.seededAt, "O timestamp de seed não corresponde à metadata.");

    const clients = await provider.readCollection("clients");
    const catalog = await provider.readCollection("catalogItems");
    const orders = await provider.readOrders();
    const transactions = await provider.readCollection("financialTransactions");
    const wallets = await provider.readCollection("financialWallets");
    const exchangeRates = await provider.readCollection("financialExchangeRates");
    const transfers = await provider.readCollection("financialTransfers");
    const declarations = await provider.readCollection("financialDeclarations");
    const receivables = await provider.readCollection("receivables");
    const payments = await provider.readCollection("receivablePayments");
    const overrides = await provider.readCollection("completionOverrides");
    const roles = await provider.readCollection("roles");
    const profiles = await provider.readCollection("userProfiles");

    assert(clients.length === 8, "O seed deve criar quatro clientes por empresa.");
    assert(catalog.length === 18, "O seed deve criar nove itens de catálogo por empresa.");
    assert(orders.length === 14, "O seed deve conter sete registros entre orçamentos e OS por empresa.");
    assert(transactions.length === 10, "O seed deve incluir as transações financeiras e as tarifas separadas das transferências.");
    assert(wallets.length === 8 && exchangeRates.length === 2, "O seed deve adicionar carteiras e câmbio fictícios para as duas empresas.");
    assert(transfers.length === 5, "O seed deve incluir transferências internas e cambiais demonstrativas.");
    assert(declarations.length === 4, "O seed deve criar declarações aprovadas e pendentes.");
    assert(receivables.length === 2 && payments.length === 2, "Recebíveis e pagamentos não têm a quantidade esperada.");
    assert(overrides.length === 2, "As exceções de conclusão compatíveis não foram criadas.");
    assert(roles.length === 4 && profiles.length === 4, "Os cargos e perfis simulados não foram criados.");

    [companies.cenoura, companies.acegua].forEach((company) => {
      assert(clients.filter((client) => client.company === company).length === 4, `Clientes da empresa ${company} incorretos.`);
      assert(catalog.filter((item) => item.company === company).length === 9, `Catálogo da empresa ${company} incorreto.`);
      assert(orders.filter((order) => order.company === company).length === 7, `Ordens da empresa ${company} incorretas.`);
      assert(transactions.filter((entry) => entry.company === company).length === 5, `Finanças da empresa ${company} incorretas.`);
      assert(wallets.filter((entry) => entry.company === company).length === 4, `Carteiras fictícias da empresa ${company} incorretas.`);
      assert(exchangeRates.filter((entry) => entry.company === company).length === 1, `Cotação fictícia da empresa ${company} incorreta.`);
    });
    transfers.forEach((transfer) => {
      const sourceWallet = wallets.find((wallet) => wallet.id === transfer.sourceWalletId);
      const destinationWallet = wallets.find((wallet) => wallet.id === transfer.destinationWalletId);
      assert(sourceWallet && destinationWallet, "Transferência DEMO referencia carteira inexistente.");
      assert(sourceWallet.company === transfer.company && destinationWallet.company === transfer.company, "Transferência DEMO atravessa empresas.");
      assert(sourceWallet.currency === transfer.sourceCurrency && destinationWallet.currency === transfer.destinationCurrency, "Moedas da transferência DEMO não correspondem às carteiras.");
      if (transfer.sourceCurrency === transfer.destinationCurrency) {
        assert(transfer.sourceAmount === transfer.destinationAmount && transfer.fxSnapshotRate === null, "Transferência na mesma moeda contém conversão indevida.");
      } else {
        const converted = transfer.sourceCurrency === "BRL"
          ? Math.round(transfer.sourceAmount * transfer.fxSnapshotRate * 100) / 100
          : Math.round(transfer.sourceAmount / transfer.fxSnapshotRate * 100) / 100;
        assert(converted === transfer.destinationAmount, "Transferência cambial DEMO não corresponde ao snapshot.");
      }
      if (transfer.feeAmount > 0) {
        assert(transactions.some((entry) => entry.financialTransferId === transfer.id
          && entry.kind === "despesa"
          && entry.walletId === transfer.sourceWalletId
          && entry.amount === transfer.feeAmount), "A tarifa da transferência não foi lançada separadamente na carteira de origem.");
      }
    });
    assert(clients.every((client) => client.email.endsWith("@demo.invalid")), "Há contato que não usa domínio fictício reservado.");
    assert(clients.every((client) => client.phone === "00000-0000"), "Há telefone que não é um dado de demonstração.");
    assert(catalog.filter((item) => item.tracksStock).length === 2, "O seed deve incluir um item de estoque por empresa.");
    const stockRole = roles.find((role) => role.name === "Estoque DEMO");
    const stockProfile = profiles.find((profile) => profile.roleId === stockRole.id);
    assert(stockProfile && stockRole.permissions["stock.view"] && stockRole.permissions["stock.move"], "O perfil DEMO de estoque não está disponível.");
    const initialStock = await provider.listStockBalances({ actorId: stockProfile.userId, companyScope: [companies.cenoura, companies.acegua] });
    assert(initialStock.length === 2 && initialStock.every((item) => item.quantity === 0), "Os itens fictícios devem iniciar sem saldo.");
    assert(roles.every((role) => role.id.startsWith("demo-") && role.isSystem === false), "Cargo fictício inválido.");
    assert(profiles.every((profile) => !("password" in profile) && !("authUserId" in profile)), "O seed não pode criar credenciais ou vínculos Auth.");

    const convertedOrders = orders.filter((order) => order.sourceQuoteId);
    assert(convertedOrders.length === 4, "Cada empresa deve ter dois orçamentos aprovados convertidos em OS.");
    convertedOrders.forEach((order) => {
      const quote = orders.find((candidate) => candidate.id === order.sourceQuoteId);
      assert(quote && quote.company === order.company, "OS convertida referencia orçamento ausente ou de outra empresa.");
      assert(quote.status === "agendada" && quote.quoteItems.length > 0, "A origem da OS não é um orçamento aprovado.");
      order.serviceOrderItems.forEach((item) => {
        const catalogItem = catalog.find((candidate) => candidate.id === item.catalogItemId);
        assert(catalogItem && catalogItem.company === order.company, "Item de OS não referencia catálogo da mesma empresa.");
      });
    });

    const companyDates = new Set(orders.map((order) => order.date));
    const seededDay = firstRun.seededAt.slice(0, 10);
    assert(companyDates.has(seededDay), "Não há compromisso agendado para o dia de inicialização.");
    assert(Array.from(companyDates).some((date) => date < seededDay), "Não há compromisso passado no seed.");
    assert(Array.from(companyDates).some((date) => date > seededDay), "Não há compromisso futuro no seed.");

    const database = await provider.open();
    const transaction = database.transaction(["orderItems"], "readonly");
    const orderItems = await getAll(transaction.objectStore("orderItems"));
    assert(orderItems.length === 19, "A quantidade de itens individualizados das OS está incorreta.");
    assert(orderItems.some((item) => item.status === "pending"), "Não há itens pendentes.");
    assert(orderItems.some((item) => item.status === "in_progress"), "Não há itens em andamento.");
    assert(orderItems.some((item) => item.status === "completed"), "Não há itens concluídos.");
    orderItems.forEach((item) => {
      const order = orders.find((entry) => entry.id === item.serviceOrderId);
      assert(order, "Item de OS sem ordem correspondente.");
      if (order.sourceQuoteId) {
        const sourceQuote = orders.find((entry) => entry.id === order.sourceQuoteId);
        assert(
          sourceQuote.quoteItems.some((line) => line.id === item.sourceQuoteLineId),
          "Item de OS convertido referencia linha inexistente no orçamento.",
        );
      } else {
        assert(!item.sourceQuoteLineId, "Item de OS independente não deve apontar para uma linha de orçamento.");
      }
    });

    receivables.forEach((receivable) => {
      const declaration = declarations.find((entry) => entry.id === receivable.declarationId);
      const relatedPayments = payments.filter((payment) => payment.receivableId === receivable.id);
      const relatedRevenue = transactions
        .filter((entry) => entry.serviceOrderId === receivable.serviceOrderId && entry.kind === "receita")
        .reduce((sum, entry) => sum + entry.amount, 0);
      const paid = relatedPayments.reduce((sum, payment) => sum + payment.amount, 0);
      assert(declaration && declaration.status === "approved", "Recebível não referencia declaração aprovada.");
      assert(Math.abs(receivable.amountPaid - paid) < 0.001, "Total pago do recebível diverge dos pagamentos.");
      assert(
        Math.abs(receivable.totalAmount - receivable.initialReceivedAmount - receivable.amountPaid - receivable.balanceDue) < 0.001,
        "Saldo e valores recebidos não fecham com o total.",
      );
      assert(Math.abs(relatedRevenue - receivable.initialReceivedAmount - receivable.amountPaid) < 0.001, "Receitas não correspondem aos recebimentos.");
    });
    payments.forEach((payment) => {
      const wallet = wallets.find((entry) => entry.id === payment.walletId);
      assert(wallet && wallet.company === payment.company && wallet.currency === "BRL", "Pagamento DEMO sem carteira BRL compatível.");
    });
    assert(transactions.filter((entry) => entry.kind === "despesa").every((entry) => entry.amount > 0), "Há despesa com valor inválido.");
    assert(declarations.some((entry) => entry.status === "pending"), "Não há declaração financeira pendente.");
    assert(declarations.some((entry) => entry.status === "approved"), "Não há declaração financeira aprovada.");
    const pendingOrderIds = new Set(
      declarations.filter((entry) => entry.status === "pending").map((entry) => entry.serviceOrderId),
    );
    assert(
      !transactions.some((entry) => entry.kind === "receita" && pendingOrderIds.has(entry.serviceOrderId)),
      "Uma declaração pendente foi contabilizada como receita confirmada.",
    );

    const editedClient = { ...clients[0], name: "Registro editado pelo usuário DEMO" };
    await provider.saveCollection("clients", [...clients.filter((client) => client.id !== editedClient.id), editedClient], {
      record: editedClient,
      isUpdate: true,
    });
    const secondRun = await withoutLocalStorage(() => seedApi.initialize({
      provider,
      now: "2027-01-15T12:00:00.000-03:00",
    }));
    assert(!secondRun.initialized && secondRun.version === 5, "A segunda inicialização não foi idempotente.");
    assert((await provider.readCollection("clients")).length === 8, "A segunda inicialização duplicou clientes.");
    assert(
      (await provider.readCollection("clients")).some((client) => client.id === editedClient.id && client.name === editedClient.name),
      "A segunda inicialização sobrescreveu uma edição do usuário.",
    );
    assert(secondRun.seededAt === firstRun.seededAt, "A data original da inicialização foi alterada.");

    const versionFiveClient = {
      id: "demo-seed-v4-client-addition",
      name: "Novo registro da versão 5 (DEMO)",
      kind: "pj",
      company: companies.cenoura,
    };
    const removableCatalogItem = catalog.find((item) => item.reference === "DEMO-CTS-POE-SWITCH");
    await provider.saveCollection(
      "catalogItems",
      catalog.filter((item) => item.id !== removableCatalogItem.id),
      { deletedId: removableCatalogItem.id },
    );
    const versionFiveCatalogItem = {
      id: "demo-seed-v4-catalog-addition",
      name: "Novo item da versão 5 (DEMO)",
      kind: "produto",
      category: "Demonstração",
      company: companies.cenoura,
      price: 99,
      costPrice: 49,
      unit: "un",
      isActive: true,
      tracksStock: false,
    };
    const upgradeResult = await provider.initializeSeed(6, {
      clients: [...clients, versionFiveClient],
      catalogItems: [...catalog, versionFiveCatalogItem],
    }, {
      seededAt: "2027-01-15T12:00:00.000-03:00",
    });
    assert(upgradeResult.initialized && upgradeResult.version === 6, "A atualização aditiva do seed falhou.");
    assert((await provider.readCollection("clients")).length === 9, "A atualização do seed removeu registros existentes.");
    const upgradedCatalog = await provider.readCollection("catalogItems");
    assert(upgradedCatalog.length === catalog.length, "A atualização do seed restaurou um item removido ou duplicou itens.");
    assert(!upgradedCatalog.some((item) => item.id === removableCatalogItem.id), "A atualização do seed restaurou um registro excluído.");
    assert(upgradedCatalog.some((item) => item.id === versionFiveCatalogItem.id), "O novo registro da versão 5 não foi inserido.");
    assert((await provider.readMetadata("demoSeedVersion")).value === 6, "A metadata não foi atualizada para a versão 6.");

    const versionFourName = `${databaseName}-version-four`;
    databaseNames.push(versionFourName);
    const versionFourProvider = indexedDbApi.createProvider({ databaseName: versionFourName });
    providers.push(versionFourProvider);
    const coordinator = roles.find((role) => role.name === "Coordenação DEMO");
    const editedCoordinator = { ...coordinator, description: "Edição preservada" };
    await versionFourProvider.initializeSeed(4, {
      roles: [editedCoordinator],
      catalogItems: catalog.filter((item) => !item.tracksStock),
    });
    await seedApi.initialize({ provider: versionFourProvider, now: "2026-12-03T12:00:00.000-03:00" });
    const upgradedRoles = await versionFourProvider.readCollection("roles");
    const upgradedStock = (await versionFourProvider.readCollection("catalogItems")).filter((item) => item.tracksStock);
    assert(upgradedRoles.find((role) => role.id === coordinator.id).description === "Edição preservada", "O seed de estoque alterou cargo existente.");
    assert(upgradedStock.length === 2 && upgradedRoles.some((role) => role.name === "Estoque DEMO"), "A versão 4 não recebeu os itens e perfil de estoque.");

    const previousSeedName = `${databaseName}-previous-version`;
    databaseNames.push(previousSeedName);
    const previousSeedProvider = indexedDbApi.createProvider({ databaseName: previousSeedName });
    providers.push(previousSeedProvider);
    await withoutLocalStorage(() => seedApi.initialize({
      provider: previousSeedProvider,
      now: "2026-12-02T12:00:00.000-03:00",
    }));
    const previousSeedDatabase = await new Promise((resolve, reject) => {
      const request = indexedDB.open(previousSeedName);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const downgradeTransaction = previousSeedDatabase.transaction(["financialTransactions", "metadata"], "readwrite");
    const downgradeComplete = new Promise((resolve, reject) => {
      downgradeTransaction.oncomplete = resolve;
      downgradeTransaction.onerror = () => reject(downgradeTransaction.error);
      downgradeTransaction.onabort = () => reject(downgradeTransaction.error);
    });
    const transactionStore = downgradeTransaction.objectStore("financialTransactions");
    const transactionRecords = transactionStore.getAll();
    transactionRecords.onsuccess = () => {
      transactionRecords.result
        .filter((entry) => entry.financialTransferId)
        .forEach((entry) => transactionStore.delete(entry.id));
    };
    const metadataStore = downgradeTransaction.objectStore("metadata");
    const seedVersionEntry = metadataStore.get("demoSeedVersion");
    seedVersionEntry.onsuccess = () => metadataStore.put({ ...seedVersionEntry.result, value: 3 });
    await downgradeComplete;
    previousSeedDatabase.close();
    await withoutLocalStorage(() => seedApi.initialize({
      provider: previousSeedProvider,
      now: "2026-12-03T12:00:00.000-03:00",
    }));
    const upgradedTransferFees = (await previousSeedProvider.readCollection("financialTransactions"))
      .filter((entry) => entry.financialTransferId);
    assert(upgradedTransferFees.length === 2, "A atualização da versão 3 não lançou as tarifas existentes.");
    assert((await previousSeedProvider.readMetadata("demoSeedVersion")).value === 5, "A atualização não gravou a versão 5.");

    const failureName = `${databaseName}-failure`;
    databaseNames.push(failureName);
    const failingProvider = indexedDbApi.createProvider({ databaseName: failureName });
    providers.push(failingProvider);
    await withoutLocalStorage(() => expectReject(() => failingProvider.initializeSeed(1, {
      roles: [
        { id: "demo-seed-failure-role-a", name: "Cargo duplicado" },
        { id: "demo-seed-failure-role-b", name: "Cargo duplicado" },
      ],
    })));
    failingProvider.close();
    const verificationProvider = indexedDbApi.createProvider({ databaseName: failureName });
    providers.push(verificationProvider);
    assert(await verificationProvider.readMetadata("demoSeedVersion") === null, "Falha marcou o seed como concluído.");
    assert((await verificationProvider.readCollection("roles")).length === 0, "Falha deixou registros parciais no banco.");

    assert(typeof globalThis.supabase === "undefined", "A página de teste não deveria carregar o SDK Supabase.");
    assert(localStorageTouches === 0, "O seed acessou localStorage.");
    return [
      "PASS: primeira inicialização, metadata versão 5 e idempotência",
      "PASS: clientes, catálogo, orçamentos, OS e itens por empresa",
      "PASS: declarações, recebíveis, pagamentos e valores coerentes",
      "PASS: transferências, tarifas, snapshots cambiais, isolamento e atualização da versão anterior",
      "PASS: datas relativas, equipe simulada sem Auth e dados fictícios",
      "PASS: edição do usuário preservada e atualização aditiva versionada",
      "PASS: falha transacional não marca conclusão nem deixa registros parciais",
      "PASS: nenhum acesso ao Supabase ou localStorage",
    ].join("\n");
  }

  run()
    .then((report) => {
      status.dataset.state = "passed";
      status.textContent = "Todos os testes passaram.";
      results.textContent = report;
    })
    .catch((error) => {
      status.dataset.state = "failed";
      results.textContent = `${error.name}: ${error.message}\n${error.stack || ""}`;
      status.textContent = "Falha nos testes.";
    })
    .finally(async () => {
      providers.forEach((provider) => provider.close());
      await Promise.all(databaseNames.map((name) => {
        try {
          return deleteDatabase(name);
        } catch (error) {
          console.error(`Não foi possível solicitar a remoção de ${name}.`, error);
          return Promise.resolve();
        }
      }));
    });
})();
