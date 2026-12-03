(function runDemoIndexedDBTests() {
  "use strict";

  const status = document.querySelector("#test-status");
  const results = document.querySelector("#test-results");
  const companies = {
    acegua: "acegua_security",
    cenoura: "cenoura_tech_solutions",
  };
  const databaseNames = [];
  const providers = [];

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

  function deleteDatabase(name) {
    return new Promise((resolve, reject) => {
      const request = indexedDB.deleteDatabase(name);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error || new Error(`Falha ao remover ${name}.`));
      request.onblocked = () => reject(new Error(`A remoção de ${name} foi bloqueada.`));
    });
  }

  async function run() {
    const api = globalThis.AceguaDemoIndexedDB;
    assert(api, "O módulo IndexedDB DEMO não foi carregado.");
    assert(api.schemaVersion === 1, "A versão inicial do schema deve ser explícita.");

    const name = `acegua-demo-test-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    databaseNames.push(name);
    let provider = api.createProvider({ databaseName: name });
    providers.push(provider);
    const database = await provider.open();
    const requiredStores = [
      "metadata",
      "clients",
      "catalogItems",
      "orders",
      "orderItems",
      "financialTransactions",
      "financialDeclarations",
      "receivables",
      "receivablePayments",
      "completionOverrides",
      "roles",
      "userProfiles",
    ];
    assert(requiredStores.every((store) => database.objectStoreNames.contains(store)), "Há stores obrigatórios ausentes.");
    assert(database.objectStoreNames.length === requiredStores.length, "O banco contém stores inesperados.");

    const schema = api.stores;
    schema.forEach((definition) => {
      const objectStore = database.transaction(definition.name, "readonly").objectStore(definition.name);
      definition.indexes.forEach(([indexName, keyPath, options]) => {
        assert(objectStore.indexNames.contains(indexName), `Índice ausente: ${definition.name}.${indexName}.`);
        const index = objectStore.index(indexName);
        assert(JSON.stringify(index.keyPath) === JSON.stringify(keyPath), `KeyPath incorreto: ${definition.name}.${indexName}.`);
        assert(index.unique === Boolean(options && options.unique), `Opção unique incorreta: ${definition.name}.${indexName}.`);
        assert(index.multiEntry === Boolean(options && options.multiEntry), `Opção multiEntry incorreta: ${definition.name}.${indexName}.`);
      });
    });
    const schemaMetadata = await provider.readMetadata("schemaVersion");
    assert(schemaMetadata && schemaMetadata.value === api.schemaVersion, "Metadata da versão do schema ausente.");
    await provider.writeMetadata({ key: "test-write", value: "persisted" });
    assert((await provider.readMetadata("test-write")).value === "persisted", "A gravação de metadata falhou.");

    const clientA = { id: provider.generateId("client"), name: "Cliente A", company: companies.acegua };
    const clientB = { id: provider.generateId("client"), name: "Cliente B", company: companies.cenoura };
    await provider.saveCollection("clients", [clientA, clientB]);
    assert((await provider.readCollection("clients", [], { company: companies.acegua })).length === 1, "Clientes da outra empresa vazaram para Aceguá.");
    assert((await provider.readCollection("clients", [], { company: companies.cenoura })).length === 1, "Clientes da outra empresa vazaram para Cenoura.");
    await provider.saveCollection("clients", [clientA], null, { companyScope: [companies.acegua] });
    assert((await provider.readCollection("clients", [], { company: companies.cenoura })).length === 1, "Gravar o escopo Aceguá removeu clientes da Cenoura.");
    await expectReject(
      () => provider.saveCollection("clients", [clientB], null, { companyScope: [companies.acegua] }),
      "fora do escopo",
    );

    const catalogA = {
      id: provider.generateId("catalog"),
      name: "Serviço A",
      company: companies.acegua,
      kind: "servico",
    };
    const catalogB = {
      id: provider.generateId("catalog"),
      name: "Serviço B",
      company: companies.cenoura,
      kind: "servico",
    };
    await provider.saveCollection("catalogItems", [catalogA, catalogB]);

    const quoteA = {
      id: provider.generateId("quote"),
      clientId: clientA.id,
      company: companies.acegua,
      status: "orcamento",
      quoteItems: [{ id: provider.generateId("quote-line"), catalogItemId: catalogA.id }],
      serviceOrderItems: [],
    };
    const orderA = {
      id: provider.generateId("order"),
      sourceQuoteId: quoteA.id,
      clientId: clientA.id,
      company: companies.acegua,
      status: "agendada",
      serviceOrderItems: [{
        id: provider.generateId("order-item"),
        catalogItemId: catalogA.id,
        plannedQuantity: 1,
        executedQuantity: 0,
      }],
    };
    const orderB = {
      id: provider.generateId("order"),
      clientId: clientB.id,
      company: companies.cenoura,
      status: "agendada",
      serviceOrderItems: [],
    };
    await provider.saveOrders(orderA, true, [quoteA, orderA, orderB]);
    const ordersA = await provider.readOrders({ company: companies.acegua });
    assert(ordersA.length === 2, "A leitura de ordens não respeitou a empresa.");
    assert(ordersA.find((order) => order.id === orderA.id).serviceOrderItems.length === 1, "Itens de OS não foram lidos junto à ordem.");
    assert((await provider.readOrders({ company: companies.cenoura })).length === 1, "Ordens da outra empresa vazaram.");
    const updatedOrderA = { ...orderA, status: "andamento" };
    await provider.saveOrders(updatedOrderA, false, [quoteA, updatedOrderA], [companies.acegua]);
    assert((await provider.readOrders({ company: companies.cenoura })).length === 1, "Salvar ordens da Aceguá removeu ordens da Cenoura.");
    await expectReject(
      () => provider.saveOrders(orderB, false, [orderB], [companies.acegua]),
      "fora do escopo",
    );
    await expectReject(
      () => provider.deleteOrder(orderB.id, [quoteA, orderA, orderB]),
      "ainda contém",
    );
    await provider.deleteOrder(orderB.id, [quoteA, orderA]);
    assert((await provider.readOrders({ company: companies.cenoura })).length === 0, "A exclusão da OS não foi persistida.");
    const invalidCrossCompanyOrder = {
      ...orderB,
      id: provider.generateId("order"),
      sourceQuoteId: quoteA.id,
    };
    await expectReject(
      () => provider.saveOrders(invalidCrossCompanyOrder, true, [quoteA, orderA, invalidCrossCompanyOrder]),
      "empresas diferentes",
    );
    assert((await provider.readOrders()).length === 2, "Ordem inválida deixou alteração parcial.");
    await provider.saveOrders(updatedOrderA, false, [quoteA, updatedOrderA]);
    assert((await provider.readOrders()).find((order) => order.id === orderA.id).status === "andamento", "Atualização da OS falhou.");

    const declaration = {
      id: provider.generateId("declaration"),
      serviceOrderId: orderA.id,
      clientId: clientA.id,
      company: companies.acegua,
      status: "approved",
      totalAmount: 100,
    };
    const receivable = {
      id: provider.generateId("receivable"),
      declarationId: declaration.id,
      serviceOrderId: orderA.id,
      clientId: clientA.id,
      company: companies.acegua,
      balanceDue: 100,
      status: "open",
    };
    await provider.saveCollectionsAtomically({
      financialDeclarations: [declaration],
      receivables: [receivable],
    }, { companyScope: [companies.acegua, companies.acegua] });
    assert((await provider.readCollection("financialDeclarations", [], { company: companies.acegua })).length === 1, "A gravação agrupada de declarações falhou.");
    assert((await provider.readCollection("receivables", [], { company: companies.acegua })).length === 1, "A gravação agrupada de recebíveis falhou.");
    assert((await provider.readCollection("clients", [], { company: companies.cenoura })).length === 1, "A gravação agrupada removeu clientes de outra empresa.");
    assert((await provider.readCollection("catalogItems", [], { company: companies.cenoura })).length === 1, "A gravação agrupada removeu itens de catálogo de outra empresa.");

    const secondDeclaration = {
      ...declaration,
      id: provider.generateId("declaration"),
      serviceOrderId: orderA.id,
    };
    const secondReceivable = {
      ...receivable,
      id: provider.generateId("receivable"),
      declarationId: secondDeclaration.id,
    };
    await provider.saveCollectionsAtomically({
      financialDeclarations: [declaration, secondDeclaration],
      receivables: [receivable, secondReceivable],
    }, { companyScope: new Set([companies.acegua, companies.acegua]) });
    assert((await provider.readCollection("financialDeclarations", [], { company: companies.acegua })).length === 2, "A gravação agrupada não aceitou escopo Set.");
    await expectReject(
      () => provider.saveCollectionsAtomically({ financialDeclarations: [] }, { companyScope: [] }),
      "ao menos uma empresa",
    );
    await expectReject(
      () => provider.saveCollectionsAtomically({ financialDeclarations: [] }, { companyScope: new Set(["empresa-invalida"]) }),
      "não é válida",
    );

    const transaction = {
      id: provider.generateId("transaction"),
      kind: "receita",
      amount: 25,
      company: companies.acegua,
      clientId: clientA.id,
      serviceOrderId: orderA.id,
      date: "2026-01-01",
    };
    await provider.saveCollection("financialTransactions", [transaction], {
      record: transaction,
      isUpdate: false,
    });
    const updatedTransaction = { ...transaction, amount: 30 };
    await provider.saveCollection("financialTransactions", [updatedTransaction], {
      record: updatedTransaction,
      isUpdate: true,
    });
    assert((await provider.readCollection("financialTransactions"))[0].amount === 30, "A atualização financeira falhou.");
    await provider.saveCollection("financialTransactions", [], { deletedId: transaction.id });
    assert((await provider.readCollection("financialTransactions")).length === 0, "A exclusão financeira falhou.");

    const payment = {
      id: provider.generateId("payment"),
      requestId: provider.generateId("request"),
      receivableId: receivable.id,
      company: companies.acegua,
      amount: 10,
    };
    await provider.saveCollection("receivablePayments", [payment], {
      record: payment,
      isUpdate: false,
    });
    const override = {
      id: provider.generateId("override"),
      serviceOrderId: orderA.id,
      company: companies.acegua,
    };
    await provider.saveCollection("completionOverrides", [override], {
      record: override,
      isUpdate: false,
    });

    const role = {
      id: provider.generateId("role"),
      name: "Equipe DEMO",
      hierarchy: 10,
      isSystem: false,
    };
    await provider.saveCollection("roles", [role], { record: role, isUpdate: false });
    const profile = {
      id: provider.generateId("profile"),
      userId: provider.generateId("user"),
      roleId: role.id,
      companies: [companies.acegua],
    };
    await provider.saveCollection("userProfiles", [profile], { record: profile, isUpdate: false });
    assert((await provider.readCollection("userProfiles", [], { company: companies.cenoura })).length === 0, "Perfil foi retornado para empresa não associada.");

    const extraClient = { id: provider.generateId("client"), name: "Cliente removível" };
    await provider.saveCollection("clients", [clientA, clientB, extraClient], {
      record: extraClient,
      isUpdate: false,
    });
    const renamedClient = { ...extraClient, name: "Cliente atualizado" };
    await provider.saveCollection("clients", [clientA, clientB, renamedClient], {
      record: renamedClient,
      isUpdate: true,
    });
    assert((await provider.readCollection("clients")).some((client) => client.name === "Cliente atualizado"), "Atualização de cliente falhou.");
    await provider.saveCollection("clients", [clientA, clientB], { deletedId: extraClient.id });
    assert(!(await provider.readCollection("clients")).some((client) => client.id === extraClient.id), "Exclusão de cliente falhou.");

    await expectReject(
      () => provider.saveCollection("clients", [clientB], { deletedId: clientA.id }),
      "referencia cliente inexistente",
    );
    assert((await provider.readCollection("clients")).some((client) => client.id === clientA.id), "Falha de integridade alterou dados existentes.");
    const crossCompanyTransaction = {
      ...transaction,
      id: provider.generateId("transaction"),
      clientId: clientB.id,
    };
    await expectReject(
      () => provider.saveCollection("financialTransactions", [crossCompanyTransaction], {
        record: crossCompanyTransaction,
        isUpdate: false,
      }),
      "empresas diferentes",
    );
    assert((await provider.readCollection("financialTransactions")).length === 0, "Transação inválida deixou gravação parcial.");

    const invalidDeclaration = {
      ...declaration,
      id: provider.generateId("declaration"),
    };
    const invalidReceivable = {
      ...receivable,
      id: provider.generateId("receivable"),
      declarationId: provider.generateId("missing-declaration"),
    };
    const savedDeclarations = await provider.readCollection("financialDeclarations");
    const savedReceivables = await provider.readCollection("receivables");
    await expectReject(() => provider.saveCollectionsAtomically({
      financialDeclarations: [...savedDeclarations, invalidDeclaration],
      receivables: [...savedReceivables, invalidReceivable],
    }, { companyScope: new Set([companies.acegua]) }), "declaração inexistente");
    assert((await provider.readCollection("financialDeclarations")).length === 2, "Transação multi-store inválida gravou declarações parcialmente.");
    assert((await provider.readCollection("receivables")).length === 2, "Transação multi-store inválida gravou recebíveis parcialmente.");

    const scopedDeleteName = `${name}-scoped-delete`;
    databaseNames.push(scopedDeleteName);
    const scopedDeleteProvider = api.createProvider({ databaseName: scopedDeleteName });
    providers.push(scopedDeleteProvider);
    await scopedDeleteProvider.open();
    const scopedClientA = { id: scopedDeleteProvider.generateId("client"), name: "Cliente a excluir", company: companies.acegua };
    const scopedClientB = { id: scopedDeleteProvider.generateId("client"), name: "Cliente preservado", company: companies.cenoura };
    const scopedCatalogA = { id: scopedDeleteProvider.generateId("catalog"), name: "Item a excluir", company: companies.acegua, kind: "servico", isActive: true };
    const scopedCatalogB = { id: scopedDeleteProvider.generateId("catalog"), name: "Item preservado", company: companies.cenoura, kind: "servico", isActive: true };
    await scopedDeleteProvider.saveCollection("clients", [scopedClientA, scopedClientB]);
    await scopedDeleteProvider.saveCollection("catalogItems", [scopedCatalogA, scopedCatalogB]);
    const inactiveCatalogA = { ...scopedCatalogA, isActive: false };
    await scopedDeleteProvider.saveCollection("catalogItems", [inactiveCatalogA, scopedCatalogB], {
      record: inactiveCatalogA,
      isUpdate: true,
    }, { companyScope: new Set([companies.acegua]) });
    assert((await scopedDeleteProvider.readCollection("catalogItems", [], { company: companies.acegua }))[0].isActive === false, "A inativação de catálogo com escopo Set falhou.");
    await expectReject(
      () => scopedDeleteProvider.saveCollectionsAtomically({
        clients: [],
        catalogItems: [scopedCatalogB],
      }, { companyScope: new Set([companies.acegua]) }),
      "fora do escopo",
    );
    assert((await scopedDeleteProvider.readCollection("clients", [], { company: companies.acegua })).length === 1, "Falha multi-store excluiu o cliente parcialmente.");
    assert((await scopedDeleteProvider.readCollection("catalogItems", [], { company: companies.acegua })).length === 1, "Falha multi-store alterou o catálogo parcialmente.");
    await scopedDeleteProvider.saveCollectionsAtomically({
      clients: [],
      catalogItems: [],
    }, { companyScope: new Set([companies.acegua]) });
    assert((await scopedDeleteProvider.readCollection("clients", [], { company: companies.acegua })).length === 0, "A exclusão agrupada do cliente falhou.");
    assert((await scopedDeleteProvider.readCollection("catalogItems", [], { company: companies.acegua })).length === 0, "A exclusão agrupada do catálogo falhou.");
    assert((await scopedDeleteProvider.readCollection("clients", [], { company: companies.cenoura })).length === 1, "A exclusão agrupada removeu o cliente de outra empresa.");
    assert((await scopedDeleteProvider.readCollection("catalogItems", [], { company: companies.cenoura })).length === 1, "A exclusão agrupada removeu o item de outra empresa.");

    provider.close();
    provider = api.createProvider({ databaseName: name });
    providers.push(provider);
    assert((await provider.readCollection("clients")).length === 2, "Os dados não persistiram após reabrir o banco.");
    assert((await provider.readOrders({ company: companies.acegua })).length === 2, "As ordens não persistiram após reabrir o banco.");

    const pendingOrder = { ...orderA, id: provider.generateId("order"), serviceOrderItems: [] };
    await provider.saveOrders(pendingOrder, true);
    const pendingDeclaration = {
      ...declaration,
      id: provider.generateId("declaration"),
      serviceOrderId: pendingOrder.id,
      status: "pending",
    };
    const beforePending = {
      declarations: await provider.readCollection("financialDeclarations"),
      receivables: await provider.readCollection("receivables"),
      payments: await provider.readCollection("receivablePayments"),
      transactions: await provider.readCollection("financialTransactions"),
    };
    const [submitted, duplicate] = await Promise.all([
      provider.submitPendingFinancialDeclaration(pendingDeclaration, [companies.acegua]),
      provider.submitPendingFinancialDeclaration({ ...pendingDeclaration, id: provider.generateId("declaration") }, [companies.acegua]),
    ]);
    assert(!submitted.existing && duplicate.existing && duplicate.id === submitted.id, "Envios concorrentes criaram declarações duplicadas.");
    assert(JSON.stringify(await provider.readCollection("receivables")) === JSON.stringify(beforePending.receivables), "A declaração pendente alterou recebíveis existentes.");
    assert(JSON.stringify(await provider.readCollection("receivablePayments")) === JSON.stringify(beforePending.payments), "A declaração pendente alterou pagamentos existentes.");
    assert(JSON.stringify(await provider.readCollection("financialTransactions")) === JSON.stringify(beforePending.transactions), "A declaração pendente alterou receitas confirmadas.");
    await expectReject(
      () => provider.submitPendingFinancialDeclaration({ ...pendingDeclaration, id: provider.generateId("declaration"), company: companies.cenoura }, [companies.acegua]),
      "fora do escopo",
    );
    await expectReject(
      () => provider.submitPendingFinancialDeclaration({ ...pendingDeclaration, id: provider.generateId("declaration"), company: companies.cenoura }, [companies.cenoura]),
      "empresas diferentes",
    );
    await expectReject(
      () => provider.submitPendingFinancialDeclaration({ ...pendingDeclaration, status: "approved" }, [companies.acegua]),
      "declaração pendente",
    );
    const invalidPending = {
      ...pendingDeclaration,
      id: provider.generateId("declaration"),
      serviceOrderId: provider.generateId("missing-order"),
    };
    await expectReject(() => provider.submitPendingFinancialDeclaration(invalidPending, [companies.acegua]), "ordem inexistente");
    const failedOrder = { ...pendingOrder, id: provider.generateId("order") };
    await provider.saveOrders(failedOrder, true);
    const declarationsBeforeFailure = await provider.readCollection("financialDeclarations");
    await expectReject(() => provider.submitPendingFinancialDeclaration({
      ...pendingDeclaration,
      id: provider.generateId("declaration"),
      serviceOrderId: failedOrder.id,
      uncloneable: () => {},
    }, [companies.acegua]), "clone");
    assert(JSON.stringify(await provider.readCollection("financialDeclarations")) === JSON.stringify(declarationsBeforeFailure), "Falha na gravação deixou declarações parciais.");
    assert(JSON.stringify(await provider.readCollection("receivablePayments")) === JSON.stringify(beforePending.payments), "Falha na gravação alterou pagamentos.");
    provider.close();
    assert((await provider.readCollection("financialDeclarations")).some((entry) => entry.id === submitted.id && entry.status === "pending"), "A declaração pendente não persistiu após reabrir.");

    const unavailable = api.createProvider({ databaseName: `${name}-unavailable`, indexedDB: null });
    providers.push(unavailable);
    let localStorageTouches = 0;
    const originalGetItem = Storage.prototype.getItem;
    Storage.prototype.getItem = function getItemWithoutFallback() {
      localStorageTouches += 1;
      throw new Error("localStorage não deve ser usado pelo provider DEMO.");
    };
    try {
      await expectReject(() => unavailable.readCollection("clients"), "IndexedDB");
    } finally {
      Storage.prototype.getItem = originalGetItem;
    }
    assert(localStorageTouches === 0, "Uma falha IndexedDB acionou fallback localStorage.");

    const blocked = api.createProvider({
      databaseName: `${name}-blocked`,
      indexedDB: {
        open() {
          const request = {};
          setTimeout(() => request.onblocked(), 0);
          return request;
        },
      },
    });
    providers.push(blocked);
    await expectReject(() => blocked.open(), "bloqueada");

    const quotaName = `${name}-quota`;
    databaseNames.push(quotaName);
    const quotaProvider = api.createProvider({ databaseName: quotaName });
    providers.push(quotaProvider);
    const quotaDatabase = await quotaProvider.open();
    Object.defineProperty(quotaDatabase, "transaction", {
      configurable: true,
      value() {
        throw new DOMException("Quota simulada nos testes.", "QuotaExceededError");
      },
    });
    await expectReject(() => quotaProvider.writeMetadata({ key: "quota-test", value: true }), "quota do armazenamento excedida");

    const deletionName = `${name}-deletion`;
    databaseNames.push(deletionName);
    const deletionProvider = api.createProvider({ databaseName: deletionName });
    providers.push(deletionProvider);
    await deletionProvider.open();
    assert(await deletionProvider.deleteDatabase(), "A exclusão do banco temporário não foi confirmada.");
    const blockedDeletionName = `${name}-blocked-deletion`;
    databaseNames.push(blockedDeletionName);
    const blockedDeletion = api.createProvider({ databaseName: blockedDeletionName });
    providers.push(blockedDeletion);
    await blockedDeletion.open();
    const blockingConnection = await new Promise((resolve, reject) => {
      const request = indexedDB.open(blockedDeletionName);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("Não foi possível abrir a conexão bloqueadora."));
    });
    let blockedError = null;
    let deletionSettled = false;
    let resolveBlocked;
    const blockedEvent = new Promise((resolve) => {
      resolveBlocked = resolve;
    });
    const deletionRequest = blockedDeletion.deleteDatabase({
      onBlocked(error) {
        blockedError = error;
        resolveBlocked();
      },
    }).then((result) => {
      deletionSettled = true;
      return result;
    }, (error) => {
      deletionSettled = true;
      throw error;
    });
    await blockedEvent;
    assert(blockedError && blockedError.message.includes("exclusão bloqueada"), "A exclusão bloqueada não informou seu estado pendente.");
    assert(!deletionSettled, "A exclusão foi tratada como concluída ou cancelada durante onblocked.");
    blockingConnection.close();
    assert(await deletionRequest, "A exclusão não foi confirmada depois que a conexão foi fechada.");
    const oldVersionAfterDelete = await new Promise((resolve, reject) => {
      const request = indexedDB.open(blockedDeletionName);
      let oldVersion = null;
      request.onupgradeneeded = (event) => {
        oldVersion = event.oldVersion;
      };
      request.onsuccess = () => {
        request.result.close();
        resolve(oldVersion);
      };
      request.onerror = () => reject(request.error || new Error("Não foi possível verificar a exclusão bloqueada."));
    });
    assert(oldVersionAfterDelete === 0, "A exclusão bloqueada não terminou antes da confirmação.");

    let errorBlockedNotified = false;
    const failedDeletion = api.createProvider({
      databaseName: `${name}-failed-deletion`,
      indexedDB: {
        deleteDatabase() {
          const request = { error: new DOMException("Falha definitiva simulada.", "AbortError") };
          setTimeout(() => request.onerror(), 0);
          return request;
        },
      },
    });
    providers.push(failedDeletion);
    await expectReject(() => failedDeletion.deleteDatabase({
      onBlocked() {
        errorBlockedNotified = true;
      },
    }), "exclusão do banco");
    assert(!errorBlockedNotified, "Uma falha definitiva foi informada como bloqueio.");

    assert(typeof globalThis.supabase === "undefined", "A página de teste não deveria carregar o SDK Supabase.");
    return [
      "PASS: abertura, versão, stores, índices e metadata",
      "PASS: CRUD, persistência após reabertura e IDs DEMO",
      "PASS: relacionamentos, exclusões restritas e integridade multi-store",
      "PASS: declaração pendente preserva finanças restritas, evita duplicação e reverte falhas",
      "PASS: isolamento por empresa e validação de referências cruzadas",
      "PASS: erros de indisponibilidade, bloqueio e quota sem fallback",
      "PASS: exclusão temporária aguarda a conexão bloqueadora e só resolve após sucesso",
      "PASS: erro definitivo de exclusão é separado do estado bloqueado",
      "PASS: módulo independente do SDK Supabase",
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
      status.textContent = "Falha nos testes.";
      results.textContent = `${error.name}: ${error.message}\n${error.stack || ""}`;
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
