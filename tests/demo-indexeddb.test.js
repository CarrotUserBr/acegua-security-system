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

  function dateOffset(value, days) {
    const date = new Date(`${value}T00:00:00.000Z`);
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
  }

  async function run() {
    const api = globalThis.AceguaDemoIndexedDB;
    assert(api, "O módulo IndexedDB DEMO não foi carregado.");
    assert(api.schemaVersion === 9, "A versão atual do schema deve ser explícita.");

    const name = `acegua-demo-test-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    databaseNames.push(name);
    let provider = api.createProvider({ databaseName: name });
    providers.push(provider);
    const database = await provider.open();
    const requiredStores = [
      "metadata",
      "clients",
      "catalogItems",
      "stockMovements",
      "purchaseListItems",
      "orders",
      "orderItems",
      "financialTransactions",
      "financialWallets",
      "financialExchangeRates",
      "financialTransfers",
      "financialDeclarations",
      "receivables",
      "receivablePayments",
      "accountsPayable",
      "payableRecurrences",
      "payablePayments",
      "completionOverrides",
      "financialReconciliations",
      "financialPeriodClosures",
      "roles",
      "userProfiles",
    ];
    assert(requiredStores.every((store) => database.objectStoreNames.contains(store)), "Há stores obrigatórios ausentes.");
    assert(database.objectStoreNames.length === requiredStores.length, "O banco contém stores inesperados.");

    const stockName = `${name}-stock`;
    databaseNames.push(stockName);
    const stockProvider = api.createProvider({ databaseName: stockName });
    providers.push(stockProvider);
    const stockRole = { id: stockProvider.generateId("role"), name: "Estoque", permissions: { "stock.view": true, "stock.move": true, "catalog.view": true } };
    const stockViewerRole = { id: stockProvider.generateId("role"), name: "Consulta", permissions: { "stock.view": true } };
    const orderRole = { id: stockProvider.generateId("role"), name: "Ordens", permissions: {
      "orders.view": true, "orders.edit": true, "catalog.view": true, "stock.view": true, "stock.move": true,
    } };
    const stockUser = { id: stockProvider.generateId("profile"), userId: stockProvider.generateId("user"), roleId: stockRole.id, companies: [companies.cenoura], fullName: "Operador DEMO" };
    const stockViewer = { id: stockProvider.generateId("profile"), userId: stockProvider.generateId("user"), roleId: stockViewerRole.id, companies: [companies.cenoura], fullName: "Consulta DEMO" };
    const orderUser = { id: stockProvider.generateId("profile"), userId: stockProvider.generateId("user"), roleId: orderRole.id, companies: [companies.cenoura], fullName: "Técnico DEMO" };
    const coordinator = { id: stockProvider.generateId("profile"), userId: stockProvider.generateId("user"),
      roleId: stockRole.id, companies: [companies.cenoura], email: "coordenacao@demo.invalid" };
    const stockItem = { id: stockProvider.generateId("catalog"), company: companies.cenoura, name: "Câmera", kind: "produto", unit: "un", price: 99, isActive: true, tracksStock: true, minimumStock: 0 };
    const stockMaterial = { id: stockProvider.generateId("catalog"), company: companies.cenoura, name: "Cabo", kind: "material",
      unit: "un", isActive: true, tracksStock: true, costPrice: 5.25 };
    await stockProvider.saveCollectionsAtomically({ roles: [stockRole, stockViewerRole, orderRole], userProfiles: [stockUser, stockViewer, orderUser, coordinator], catalogItems: [stockItem, stockMaterial] });
    const stockInput = { id: stockProvider.generateId("stock"), company: companies.cenoura, catalogItemId: stockItem.id, kind: "entrada", quantity: 3, reason: "Contagem", actorId: stockUser.userId };
    const stockOptions = { companyScope: [companies.cenoura] };
    const purchase = { id: stockProvider.generateId("purchase"), company: companies.cenoura,
      name: "Câmera", quantity: 2, unit: "un", itemKind: "produto", catalogItemId: stockItem.id,
      notes: "Para reposição", actorId: stockUser.userId };
    await stockProvider.addPurchaseItem(purchase, stockOptions);
    await expectReject(() => stockProvider.archiveCatalogItem(
      { id: stockItem.id, actorId: coordinator.userId }, stockOptions), "compra pendente");
    const unusedPurchase = { ...purchase, id: stockProvider.generateId("purchase"), catalogItemId: null };
    await stockProvider.addPurchaseItem(unusedPurchase, stockOptions);
    const editedUnused = await stockProvider.editPurchaseItem({ ...unusedPurchase, revision: 0, name: "Cabo corrigido", itemKind: "material", unit: "m", quantity: 3 }, stockOptions);
    await stockProvider.removePurchaseItem({ id: editedUnused.id, revision: editedUnused.revision, actorId: stockUser.userId }, stockOptions);
    assert((await stockProvider.listPurchaseItems({ ...stockOptions, actorId: stockUser.userId })).length === 1, "A exclusão sem recebimento falhou.");
    await expectReject(() => stockProvider.addPurchaseItem({ ...purchase, id: stockProvider.generateId("purchase"), actorId: stockViewer.userId }, stockOptions), "permissão");
    await expectReject(() => stockProvider.addPurchaseItem({ ...purchase, id: stockProvider.generateId("purchase"), company: companies.acegua }, stockOptions), "escopo");
    await expectReject(() => stockProvider.addPurchaseItem({ ...purchase, id: stockProvider.generateId("purchase"), quantity: 0 }, stockOptions), "inválido");
    await stockProvider.recordStockMovement(stockInput, stockOptions);
    await stockProvider.recordStockMovement(stockInput, stockOptions);
    const stockView = { ...stockOptions, actorId: stockViewer.userId };
    assert((await stockProvider.listStockBalances(stockView)).find((item) => item.catalogItemId === stockItem.id).quantity === 3, "Saldo DEMO incorreto.");
    assert((await stockProvider.listStockBalances(stockView)).find((item) => item.catalogItemId === stockItem.id).minimumStock === 0, "Estoque mínimo zero não persistiu.");
    assert((await stockProvider.listStockBalances(stockView)).find((item) => item.catalogItemId === stockMaterial.id).minimumStock === null, "Mínimo não definido deve permanecer nulo.");
    await expectReject(() => stockProvider.listStockBalances({ companyScope: [companies.acegua], actorId: stockUser.userId }), "permissão");
    await expectReject(() => stockProvider.recordStockMovement({ ...stockInput, quantity: 4 }, stockOptions), "já utilizado");
    await expectReject(() => stockProvider.recordStockMovement({ ...stockInput, id: stockProvider.generateId("stock"), actorId: stockViewer.userId }, stockOptions), "permissão");
    await expectReject(() => stockProvider.recordStockMovement({ ...stockInput, id: stockProvider.generateId("stock"), company: companies.acegua }, { companyScope: [companies.acegua] }), "permissão");
    const simultaneous = await Promise.allSettled([1, 2].map(() => stockProvider.recordStockMovement({
      ...stockInput, id: stockProvider.generateId("stock"), kind: "saida", quantity: 2,
    }, stockOptions)));
    assert(simultaneous.filter((result) => result.status === "fulfilled").length === 1, "Saídas concorrentes devem bloquear saldo negativo.");
    assert((await stockProvider.readCollection("stockMovements", [], { company: companies.cenoura })).length === 2, "Movimentações duplicadas ou ausentes.");
    await expectReject(() => stockProvider.saveCollection("stockMovements", []), "não pode ser alterado ou removido");
    await expectReject(() => stockProvider.saveCollection("catalogItems", [{ ...stockItem, tracksStock: false }]), "referencia item");
    await expectReject(() => stockProvider.saveCollection("catalogItems", [{ ...stockItem, unit: "m" }]), "referencia item");
    await stockProvider.recordStockMovement({ ...stockInput, id: stockProvider.generateId("stock"), quantity: 4 }, stockOptions);
    await stockProvider.recordStockMovement({ ...stockInput, id: stockProvider.generateId("stock"), catalogItemId: stockMaterial.id, quantity: 3 }, stockOptions);
    const orderItem = { id: stockProvider.generateId("order-item"), catalogItemId: stockItem.id, name: "Câmera", kind: "produto", unit: "un", plannedQuantity: 10, executedQuantity: 10, status: "in_progress", notes: "" };
    const stockOrder = { id: stockProvider.generateId("order"), company: companies.cenoura, status: "andamento", serviceOrderItems: [orderItem] };
    await stockProvider.saveOrders(stockOrder, true);
    const change = { orderId: stockOrder.id, itemId: orderItem.id, actorId: orderUser.userId,
      expectedQuantity: 10, expectedStatus: "in_progress", expectedNotes: "", quantity: 12, status: "in_progress", notes: "" };
    await expectReject(() => stockProvider.changeOrderItem({ ...change, actorId: stockViewer.userId }, stockOptions), "permissão");
    await stockProvider.changeOrderItem(change, stockOptions);
    assert((await stockProvider.listStockBalances(stockView)).find((item) => item.catalogItemId === stockItem.id).quantity === 3, "A OS não baixou somente o aumento.");
    await expectReject(() => stockProvider.changeOrderItem(change, stockOptions), "outra aba");
    await expectReject(() => stockProvider.changeOrderItem({ ...change, expectedQuantity: 12, quantity: 16 }, stockOptions), "insuficiente");
    assert((await stockProvider.readOrders({ company: companies.cenoura }))[0].serviceOrderItems[0].executedQuantity === 12, "Falha alterou o item da OS.");
    await expectReject(() => stockProvider.saveOrders({ ...stockOrder, serviceOrderItems: [{ ...orderItem, executedQuantity: 11 }] }, false), "outra aba");
    const concurrentChanges = await Promise.allSettled([
      stockProvider.changeOrderItem({ ...change, expectedQuantity: 12, quantity: 13 }, stockOptions),
      stockProvider.changeOrderItem({ ...change, expectedQuantity: 12, quantity: 14 }, stockOptions),
    ]);
    assert(concurrentChanges.filter((result) => result.status === "fulfilled").length === 1,
      "Alterações concorrentes do item devem aceitar apenas um estado anterior.");
    const concurrentQuantity = (await stockProvider.readOrders({ company: companies.cenoura }))[0].serviceOrderItems[0].executedQuantity;
    await stockProvider.changeOrderItem({ ...change, expectedQuantity: concurrentQuantity, quantity: 12 }, stockOptions);
    await stockProvider.changeOrderItem({ ...change, expectedQuantity: 12, quantity: 5 }, stockOptions);
    assert((await stockProvider.listStockBalances(stockView)).find((item) => item.catalogItemId === stockItem.id).quantity === 5, "A OS devolveu mais que o total baixado.");
    await stockProvider.changeOrderItem({ ...change, expectedQuantity: 5, quantity: 8 }, stockOptions);
    await stockProvider.changeOrderItem({ ...change, expectedQuantity: 8, remove: true }, stockOptions);
    assert((await stockProvider.listStockBalances(stockView)).find((item) => item.catalogItemId === stockItem.id).quantity === 5, "A remoção não devolveu a quantidade baixada.");
    const anotherOrder = { id: stockProvider.generateId("order"), company: companies.cenoura, status: "agendada", serviceOrderItems: [] };
    await stockProvider.saveOrders(anotherOrder, true, undefined, stockOptions.companyScope);
    await stockProvider.saveOrders({ ...anotherOrder, status: "andamento" }, false, undefined, stockOptions.companyScope);
    const materialUse = {
      id: stockProvider.generateId("order-item"), orderId: anotherOrder.id,
      catalogItemId: stockMaterial.id, quantity: 2, notes: "Instalado", actorId: orderUser.userId,
    };
    await stockProvider.addUsedServiceOrderMaterial(materialUse, stockOptions);
    await stockProvider.addUsedServiceOrderMaterial(materialUse, stockOptions);
    const materialOrder = (await stockProvider.readOrders({ company: companies.cenoura }))
      .find((entry) => entry.id === anotherOrder.id);
    assert(materialOrder.serviceOrderItems[0].isInternalUse && materialOrder.serviceOrderItems[0].saleUnitPrice === 0
      && materialOrder.serviceOrderItems[0].executedQuantity === 2, "Material de uso interno não foi registrado sem cobrança.");
    assert((await stockProvider.listStockBalances(stockView)).find((item) => item.catalogItemId === stockMaterial.id).quantity === 1,
      "O material interno não baixou do estoque, ou a repetição duplicou a baixa.");
    await expectReject(() => stockProvider.addUsedServiceOrderMaterial({
      ...materialUse, id: stockProvider.generateId("order-item"), quantity: 2,
    }, stockOptions), "insuficiente");
    await stockProvider.changeOrderItem({
      orderId: anotherOrder.id, itemId: materialUse.id, actorId: orderUser.userId,
      expectedQuantity: 2, expectedStatus: "completed", expectedNotes: "Instalado", remove: true,
    }, stockOptions);
    assert((await stockProvider.listStockBalances(stockView)).find((item) => item.catalogItemId === stockMaterial.id).quantity === 3,
      "Remover o material da OS não devolveu a quantidade baixada.");
    const updatedStockOrder = (await stockProvider.readOrders({ company: companies.cenoura })).find((entry) => entry.id === stockOrder.id);
    await stockProvider.saveOrders({ ...updatedStockOrder, status: "agendada" }, false, undefined, stockOptions.companyScope);
    assert((await stockProvider.readOrders({ company: companies.cenoura })).find((entry) => entry.id === anotherOrder.id).status === "andamento",
      "Salvar uma ordem substituiu alterações concorrentes em outra ordem.");
    await expectReject(() => stockProvider.deleteOrder(stockOrder.id), "histórico de estoque");
    stockProvider.close();
    assert((await stockProvider.listPurchaseItems({ ...stockOptions, actorId: stockUser.userId })).length === 1, "Lista de compras não persistiu.");
    const receipt = { requestId: stockProvider.generateId("stock"), purchaseId: purchase.id,
      catalogItemId: stockItem.id, quantity: 1, unitCost: 12.5, actorId: stockUser.userId };
    await expectReject(() => stockProvider.receivePurchaseItem({ ...receipt, actorId: stockViewer.userId }, stockOptions), "permissão");
    await stockProvider.receivePurchaseItem(receipt, stockOptions);
    await stockProvider.receivePurchaseItem(receipt, stockOptions);
    let receivedItem = (await stockProvider.readCollection("catalogItems", [], { company: companies.cenoura }))
      .find((item) => item.id === stockItem.id);
    assert(receivedItem.costPrice === 12.5 && receivedItem.price === 99, "Recebimento deve atualizar somente o custo do catálogo.");
    await expectReject(() => stockProvider.receivePurchaseItem({ ...receipt, quantity: 2 }, stockOptions), "já utilizado");
    assert((await stockProvider.listPurchaseItems({ ...stockOptions, actorId: stockUser.userId }))[0].receivedQuantity === 1, "Recebimento parcial duplicado.");
    await expectReject(() => stockProvider.receivePurchaseItem({ ...receipt, requestId: stockProvider.generateId("stock"), quantity: 2 }, stockOptions), "pendente");
    await stockProvider.receivePurchaseItem({ ...receipt, requestId: stockProvider.generateId("stock"), unitCost: 0 }, stockOptions);
    await stockProvider.receivePurchaseItem(receipt, stockOptions);
    stockProvider.close();
    receivedItem = (await stockProvider.readCollection("catalogItems", [], { company: companies.cenoura }))
      .find((item) => item.id === stockItem.id);
    assert(receivedItem.costPrice === 0 && receivedItem.price === 99, "Repetição não pode sobrescrever custo mais recente, inclusive zero.");
    assert((await stockProvider.listPurchaseItems({ ...stockOptions, actorId: stockUser.userId }))[0].status === "purchased", "Compra não foi concluída.");
    assert((await stockProvider.listStockBalances(stockView)).find((item) => item.catalogItemId === stockItem.id).quantity === 7, "Recebimento não entrou no estoque.");
    assert((await stockProvider.readCollection("stockMovements", [], { company: companies.cenoura }))
      .some((entry) => entry.purchaseItemId === purchase.id && entry.unitCost === 12.5), "O custo unitário do recebimento não persistiu.");
    assert((await stockProvider.readCollection("stockMovements", [], { company: companies.acegua })).length === 0, "Estoque vazou entre empresas.");
    assert((await stockProvider.readCollection("stockMovements", [], { company: companies.cenoura })).length === 14, "Estoque não persistiu.");
    await expectReject(() => stockProvider.setPurchaseItemStatus({ id: purchase.id, status: "pending", expectedStatus: "purchased", actorId: stockUser.userId }, stockOptions), "não podem ser reabertas");
    const tool = { ...stockItem, id: stockProvider.generateId("catalog"), name: "Furadeira", kind: "ferramenta" };
    await stockProvider.saveCollection("catalogItems", [stockItem, stockMaterial, tool]);
    const toolPurchase = { ...purchase, id: stockProvider.generateId("purchase"), name: "Furadeira",
      itemKind: "ferramenta", catalogItemId: tool.id };
    await stockProvider.addPurchaseItem(toolPurchase, stockOptions);
    const toolReceipt = { ...receipt, purchaseId: toolPurchase.id, catalogItemId: tool.id, quantity: 2 };
    await expectReject(() => stockProvider.receivePurchaseItem({ ...toolReceipt, requestId: stockProvider.generateId("stock"), catalogItemId: stockItem.id }, stockOptions), "categoria");
    const simultaneousReceipts = await Promise.allSettled([1, 2].map(() => stockProvider.receivePurchaseItem({
      ...toolReceipt, requestId: stockProvider.generateId("stock"),
    }, stockOptions)));
    assert(simultaneousReceipts.filter((result) => result.status === "fulfilled").length === 1, "Recebimentos concorrentes não podem ultrapassar o solicitado.");
    stockProvider.close();
    const toolBalance = (await stockProvider.listStockBalances(stockView)).find((item) => item.catalogItemId === tool.id);
    assert(toolBalance.itemKind === "ferramenta" && toolBalance.quantity === 2, "Ferramenta recebida não persistiu no estoque.");
    const savedToolPurchase = (await stockProvider.listPurchaseItems({ ...stockOptions, actorId: stockUser.userId }))
      .find((item) => item.id === toolPurchase.id);
    const editTool = { ...toolPurchase, revision: savedToolPurchase.revision, quantity: 3 };
    await expectReject(() => stockProvider.editPurchaseItem({ ...editTool, actorId: stockViewer.userId }, stockOptions), "permissão");
    await expectReject(() => stockProvider.editPurchaseItem({ ...editTool, quantity: 1 }, stockOptions), "menor");
    await expectReject(() => stockProvider.editPurchaseItem({ ...editTool, itemKind: "produto" }, stockOptions), "vinculado ao catálogo");
    await stockProvider.editPurchaseItem(editTool, stockOptions);
    await expectReject(() => stockProvider.editPurchaseItem(editTool, stockOptions), "alterada");
    const updatedToolPurchase = (await stockProvider.listPurchaseItems({ ...stockOptions, actorId: stockUser.userId }))
      .find((item) => item.id === toolPurchase.id);
    assert(updatedToolPurchase.status === "pending", "O aumento da quantidade deveria deixar o restante pendente.");
    await stockProvider.removePurchaseItem({ id: toolPurchase.id, revision: updatedToolPurchase.revision, actorId: stockUser.userId }, stockOptions);
    await expectReject(() => stockProvider.receivePurchaseItem({ ...toolReceipt, requestId: stockProvider.generateId("stock"), quantity: 1 }, stockOptions), "removido");
    stockProvider.close();
    assert(!(await stockProvider.listPurchaseItems({ ...stockOptions, actorId: stockUser.userId })).some((item) => item.id === toolPurchase.id), "Item excluído voltou à lista.");
    assert((await stockProvider.listStockBalances(stockView)).find((item) => item.catalogItemId === tool.id).quantity === 2, "Exclusão alterou o saldo de estoque.");
    const archiveTool = { id: tool.id, actorId: coordinator.userId };
    await expectReject(() => stockProvider.archiveCatalogItem({ ...archiveTool, actorId: stockUser.userId }, stockOptions), "Developer");
    await expectReject(() => stockProvider.archiveCatalogItem(archiveTool, stockOptions), "saldo");
    await stockProvider.recordStockMovement({ ...stockInput, id: stockProvider.generateId("stock"),
      catalogItemId: tool.id, kind: "saida", quantity: 2 }, stockOptions);
    await stockProvider.archiveCatalogItem(archiveTool, stockOptions);
    stockProvider.close();
    const archivedTool = (await stockProvider.readCollection("catalogItems", [], { company: companies.cenoura }))
      .find((item) => item.id === tool.id);
    assert(archivedTool.deletedAt && !archivedTool.isActive, "Exclusão não foi preservada após reabertura.");
    assert((await stockProvider.listStockBalances(stockView)).find((item) => item.catalogItemId === tool.id).isDeleted,
      "O saldo excluído não foi identificado para ocultação.");
    assert((await stockProvider.readCollection("stockMovements", [], { company: companies.cenoura }))
      .some((entry) => entry.purchaseItemId === toolPurchase.id), "Exclusão apagou o histórico de recebimento.");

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

    const upgradeName = `${name}-schema-upgrade`;
    databaseNames.push(upgradeName);
    const upgradeWalletId = provider.generateId("wallet");
    const oldDatabase = await new Promise((resolve, reject) => {
      const request = indexedDB.open(upgradeName, 3);
      request.onupgradeneeded = () => {
        request.result.createObjectStore("metadata", { keyPath: "key" });
        const walletStore = request.result.createObjectStore("financialWallets", { keyPath: "id" });
        walletStore.put({ id: upgradeWalletId, company: companies.acegua, name: "Saldo preservado", currency: "BRL", openingBalance: 100, openingDate: "2026-01-01", status: "active" });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    oldDatabase.close();
    const upgradedProvider = api.createProvider({ databaseName: upgradeName });
    providers.push(upgradedProvider);
    assert((await upgradedProvider.readCollection("financialWallets"))[0].id === upgradeWalletId, "A atualização do schema removeu uma carteira existente.");
    assert((await upgradedProvider.readCollection("accountsPayable")).length === 0, "A atualização do schema não criou o store de contas.");
    upgradedProvider.close();

    const importName = `${name}-client-import`;
    databaseNames.push(importName);
    const importProvider = api.createProvider({ databaseName: importName });
    providers.push(importProvider);
    const activeClient = { id: importProvider.generateId("client"), name: "Existente", company: companies.cenoura, isActive: true };
    await importProvider.saveCollection("clients", [activeClient], { record: activeClient }, { companyScope: [companies.cenoura] });
    const imported = { id: importProvider.generateId("client"), name: "Importado", company: companies.cenoura, isActive: false };
    const duplicateClient = { id: importProvider.generateId("client"), name: "Existente", company: companies.cenoura, isActive: false };
    await expectReject(() => importProvider.saveCollection("clients", [], { importRecords: [imported, duplicateClient] }, { companyScope: [companies.cenoura] }), "duplicado");
    assert((await importProvider.readCollection("clients")).length === 1, "Importação inválida deixou registros parciais.");
    await importProvider.saveCollection("clients", [], { importRecords: [imported] }, { companyScope: [companies.cenoura] });
    assert((await importProvider.readCollection("clients")).length === 2, "Importação apagou registros existentes.");
    await expectReject(() => importProvider.saveCollection("clients", [], { importRecords: [{ ...imported, id: importProvider.generateId("client") }] }, { companyScope: [companies.cenoura] }), "duplicado");
    importProvider.close();

    const recurrenceName = `${name}-recurrences`;
    databaseNames.push(recurrenceName);
    let recurrenceProvider = api.createProvider({ databaseName: recurrenceName });
    providers.push(recurrenceProvider);
    const recurrenceInput = {
      id: recurrenceProvider.generateId("recurrence"), firstAccountId: recurrenceProvider.generateId("payable"),
      company: companies.acegua, description: "Aluguel recorrente", category: "Despesas",
      currency: "BRL", amount: "100.00", issueDate: "2026-01-30", startDate: "2026-01-31",
      endDate: "2026-04-30", frequency: "monthly", createdByName: "Usuário DEMO",
    };
    const recurrenceScope = { companyScope: [companies.acegua] };
    await recurrenceProvider.createPayableRecurrence(recurrenceInput, recurrenceScope);
    await expectReject(() => recurrenceProvider.createPayableRecurrence(recurrenceInput, recurrenceScope), "já cadastrada");
    const generateInput = { recurrenceId: recurrenceInput.id, company: companies.acegua,
      throughDate: "2026-04-30", createdByName: "Usuário DEMO" };
    await expectReject(() => recurrenceProvider.generatePayableOccurrences(generateInput, { companyScope: [companies.cenoura] }), "escopo");
    const generated = await Promise.all([
      recurrenceProvider.generatePayableOccurrences(generateInput, recurrenceScope),
      recurrenceProvider.generatePayableOccurrences(generateInput, recurrenceScope),
    ]);
    assert(generated[0].count + generated[1].count === 3, "Geração concorrente criou ocorrências duplicadas.");
    const recurringAccounts = (await recurrenceProvider.readCollection("accountsPayable"))
      .sort((a, b) => a.recurrenceIndex - b.recurrenceIndex);
    assert(recurringAccounts.map((entry) => entry.dueDate).join(",") === "2026-01-31,2026-02-28,2026-03-31,2026-04-30",
      "Ocorrências mensais não preservaram o dia original ou a data final.");
    assert((await recurrenceProvider.readCollection("payablePayments")).length === 0, "A recorrência gerou pagamentos.");
    await recurrenceProvider.updatePendingPayable(recurringAccounts[1], {
      ...recurringAccounts[1], description: "Fevereiro ajustado", updatedByName: "Usuário DEMO",
    }, recurrenceScope);
    const today = new Date().toISOString().slice(0, 10);
    const editableSeries = {
      ...recurrenceInput, id: recurrenceProvider.generateId("recurrence"),
      firstAccountId: recurrenceProvider.generateId("payable"), issueDate: today,
      startDate: dateOffset(today, 1), endDate: dateOffset(today, 180),
      description: "Contrato recorrente editável",
    };
    await recurrenceProvider.createPayableRecurrence(editableSeries, recurrenceScope);
    const editableGeneration = await recurrenceProvider.generatePayableOccurrences({
      recurrenceId: editableSeries.id, company: editableSeries.company,
      throughDate: dateOffset(editableSeries.startDate, 65), createdByName: editableSeries.createdByName,
    }, recurrenceScope);
    assert(editableGeneration.count >= 1, "Não foram geradas ocorrências para testar a edição.");
    const nextEdit = {
      recurrenceId: editableSeries.id, company: editableSeries.company, scope: "next",
      description: "Próxima ocorrência editada", category: "Despesas atualizadas", amount: "125.00",
      supplierId: null, documentNumber: "DOC-EDIT", notes: "Edição unitária", todayDate: today,
      createdByName: "Usuário DEMO",
    };
    assert((await recurrenceProvider.editPayableRecurrenceOccurrences(nextEdit, recurrenceScope)).updated === 1,
      "A edição da próxima ocorrência não alterou exatamente uma conta.");
    await expectReject(() => recurrenceProvider.editPayableRecurrenceOccurrences(nextEdit, {
      companyScope: [companies.cenoura],
    }), "escopo");
    let editableAccounts = (await recurrenceProvider.readCollection("accountsPayable"))
      .filter((entry) => entry.recurrenceId === editableSeries.id)
      .sort((left, right) => left.recurrenceIndex - right.recurrenceIndex);
    assert(editableAccounts[0].description === nextEdit.description
      && editableAccounts.slice(1).every((entry) => entry.description === editableSeries.description),
    "A edição da próxima ocorrência alterou ocorrências adicionais.");
    const futureEdit = { ...nextEdit, scope: "future", description: "Lote futuro editado", amount: "140.00" };
    const futureEditResult = await recurrenceProvider.editPayableRecurrenceOccurrences(futureEdit, recurrenceScope);
    editableAccounts = (await recurrenceProvider.readCollection("accountsPayable"))
      .filter((entry) => entry.recurrenceId === editableSeries.id);
    assert(futureEditResult.updated === editableAccounts.length
      && editableAccounts.every((entry) => entry.description === futureEdit.description && entry.amount === futureEdit.amount),
    "A edição em lote não atualizou todas as ocorrências futuras pendentes.");
    const recurrenceState = { recurrenceId: recurrenceInput.id, company: companies.acegua,
      createdByName: "Usuário DEMO", reason: "Pausa administrativa autorizada" };
    await recurrenceProvider.setPayableRecurrenceStatus({ ...recurrenceState, status: "paused", expectedStatus: "active" }, recurrenceScope);
    await expectReject(() => recurrenceProvider.generatePayableOccurrences(generateInput, recurrenceScope), "não está ativa");
    await recurrenceProvider.setPayableRecurrenceStatus({ ...recurrenceState, status: "active", expectedStatus: "paused" }, recurrenceScope);
    assert((await recurrenceProvider.generatePayableOccurrences({ ...generateInput, throughDate: "2027-01-01" }, recurrenceScope)).count === 0,
      "Geração ultrapassou o fim da recorrência.");
    await recurrenceProvider.setPayableRecurrenceStatus({ ...recurrenceState, status: "cancelled", expectedStatus: "active" }, recurrenceScope);
    await expectReject(() => recurrenceProvider.setPayableRecurrenceStatus({ ...recurrenceState, status: "active", expectedStatus: "cancelled" }, recurrenceScope), "inválida");
    recurrenceProvider.close();
    recurrenceProvider = api.createProvider({ databaseName: recurrenceName });
    providers.push(recurrenceProvider);
    const persistedSeriesList = await recurrenceProvider.readCollection("payableRecurrences");
    const persistedSeries = persistedSeriesList.find((entry) => entry.id === recurrenceInput.id);
    const persistedEditableSeries = persistedSeriesList.find((entry) => entry.id === editableSeries.id);
    const persistedOccurrences = await recurrenceProvider.readCollection("accountsPayable");
    assert(persistedSeries.status === "cancelled" && persistedSeries.history.length === 3
      && persistedOccurrences.filter((entry) => entry.recurrenceId === recurrenceInput.id).length === 4
      && persistedOccurrences.some((entry) => entry.description === "Fevereiro ajustado")
      && persistedEditableSeries.history.filter((entry) => entry.action === "occurrences_edited").length === 2,
    `Série, histórico ou edição individual não persistiram: ${JSON.stringify({
      status: persistedSeries.status,
      historyLength: persistedSeries.history.length,
      recurrenceOccurrences: persistedOccurrences.filter((entry) => entry.recurrenceId === recurrenceInput.id).length,
      editedOccurrence: persistedOccurrences.some((entry) => entry.description === "Fevereiro ajustado"),
      editedHistoryLength: persistedEditableSeries.history.filter((entry) => entry.action === "occurrences_edited").length,
    })}.`);
    for (const [frequency, expected] of [["weekly", "2026-02-07"], ["yearly", "2027-01-31"]]) {
      const input = { ...recurrenceInput, id: recurrenceProvider.generateId("recurrence"),
        firstAccountId: recurrenceProvider.generateId("payable"), frequency, endDate: "" };
      await recurrenceProvider.createPayableRecurrence(input, recurrenceScope);
      await recurrenceProvider.generatePayableOccurrences({ recurrenceId: input.id, company: input.company,
        throughDate: expected, createdByName: input.createdByName }, recurrenceScope);
      const occurrences = (await recurrenceProvider.readCollection("accountsPayable")).filter((entry) => entry.recurrenceId === input.id);
      assert(occurrences.length === 2 && occurrences.some((entry) => entry.recurrenceDate === expected),
        `A geração ${frequency} não respeitou a próxima data.`);
    }
    const largeInput = { ...recurrenceInput, id: recurrenceProvider.generateId("recurrence"),
      firstAccountId: recurrenceProvider.generateId("payable"), frequency: "weekly", endDate: "" };
    await recurrenceProvider.createPayableRecurrence(largeInput, recurrenceScope);
    await expectReject(() => recurrenceProvider.generatePayableOccurrences({ recurrenceId: largeInput.id,
      company: largeInput.company, throughDate: "2040-01-01", createdByName: largeInput.createdByName }, recurrenceScope), "500");
    assert((await recurrenceProvider.readCollection("accountsPayable")).filter((entry) => entry.recurrenceId === largeInput.id).length === 1,
      "Geração acima do limite deixou ocorrências parciais.");
    recurrenceProvider.close();

    const upgradeV4Name = `${name}-schema-upgrade-v4`;
    databaseNames.push(upgradeV4Name);
    const v4Database = await new Promise((resolve, reject) => {
      const request = indexedDB.open(upgradeV4Name, 4);
      request.onupgradeneeded = () => {
        request.result.createObjectStore("financialTransactions", { keyPath: "id" })
          .put({ id: "demo-transaction-v4", company: companies.acegua, amount: 25 });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    v4Database.close();
    const v4UpgradeProvider = api.createProvider({ databaseName: upgradeV4Name });
    providers.push(v4UpgradeProvider);
    assert((await v4UpgradeProvider.readCollection("financialTransactions"))[0].id === "demo-transaction-v4",
      "A atualização v4 para v5 removeu movimentações existentes.");
    const v4UpgradedDatabase = await v4UpgradeProvider.open();
    const v4Transactions = v4UpgradedDatabase.transaction("financialTransactions").objectStore("financialTransactions");
    assert(v4Transactions.index("payableReversalOf").unique && v4Transactions.index("payableReversalRequestId").unique,
      "A atualização v4 para v5 não criou índices de estorno.");
    v4UpgradeProvider.close();

    const upgradeV5Name = `${name}-schema-upgrade-v5`;
    databaseNames.push(upgradeV5Name);
    const v5Database = await new Promise((resolve, reject) => {
      const request = indexedDB.open(upgradeV5Name, 5);
      request.onupgradeneeded = () => {
        request.result.createObjectStore("accountsPayable", { keyPath: "id" }).put({
          id: "demo-payable-v5", company: companies.acegua, description: "Conta existente",
          category: "Teste", currency: "BRL", amount: "10.00", dueDate: "2026-01-31", cancelled: false,
        });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    v5Database.close();
    const v5UpgradeProvider = api.createProvider({ databaseName: upgradeV5Name });
    providers.push(v5UpgradeProvider);
    assert((await v5UpgradeProvider.readCollection("accountsPayable"))[0].id === "demo-payable-v5"
      && (await v5UpgradeProvider.readCollection("payableRecurrences")).length === 0,
    "A atualização v5 para v6 não preservou as contas existentes.");
    v5UpgradeProvider.close();

    const payableDatabaseName = `${name}-payable`;
    databaseNames.push(payableDatabaseName);
    const payableProvider = api.createProvider({ databaseName: payableDatabaseName });
    providers.push(payableProvider);
    const payableWallet = {
      id: payableProvider.generateId("wallet"), company: companies.acegua, name: "Conta teste",
      currency: "BRL", openingBalance: 100, openingDate: "2026-01-01", status: "active",
    };
    const payableWalletUyu = { ...payableWallet, id: payableProvider.generateId("wallet"), currency: "UYU", openingBalance: 1000 };
    const payable = {
      id: payableProvider.generateId("payable"), company: companies.acegua, description: "Despesa teste",
      category: "Serviços", currency: "BRL", amount: "80.00", dueDate: "2026-12-10", cancelled: false,
    };
    const rate = {
      id: payableProvider.generateId("rate"), company: companies.acegua,
      rate: 7.5, effectiveAt: "2026-01-01",
    };
    await payableProvider.saveCollectionsAtomically({
      financialWallets: [payableWallet, payableWalletUyu], financialExchangeRates: [rate], accountsPayable: [payable],
    }, { companyScope: [companies.acegua] });
    const paymentInput = {
      requestId: payableProvider.generateId("request"), company: companies.acegua,
      payableId: payable.id, walletId: payableWallet.id, principal: "25.00",
      interest: "0", discount: "0", fee: "1.00", paymentDate: "2026-12-03",
      paymentMethod: "Pix", notes: "", conversionReason: "", createdByName: "Usuário DEMO",
    };
    const firstPayment = await payableProvider.recordPayablePayment(paymentInput, { companyScope: [companies.acegua] });
    assert(!firstPayment.existing, "O pagamento parcial não foi criado.");
    assert((await payableProvider.recordPayablePayment(paymentInput, { companyScope: [companies.acegua] })).existing, "Repetição da solicitação não foi identificada.");
    await expectReject(() => payableProvider.recordPayablePayment({ ...paymentInput, principal: "26.00" }, { companyScope: [companies.acegua] }), "outros dados");
    await expectReject(() => payableProvider.recordPayablePayment({ ...paymentInput, requestId: payableProvider.generateId("request") }, { companyScope: [companies.cenoura] }), "escopo");
    await expectReject(() => payableProvider.recordPayablePayment({
      ...paymentInput, requestId: payableProvider.generateId("request"), principal: "55.00", fee: "30.00",
    }, { companyScope: [companies.acegua] }), "Saldo insuficiente");
    assert((await payableProvider.readCollection("payablePayments")).length === 1, "Saldo insuficiente deixou pagamento parcial.");
    await expectReject(() => payableProvider.recordPayablePayment({
      ...paymentInput, requestId: payableProvider.generateId("request"), paymentDate: "2026-02-30",
    }, { companyScope: [companies.acegua] }), "Data inválida");
    await payableProvider.recordPayablePayment({
      ...paymentInput, requestId: payableProvider.generateId("request"), walletId: payableWalletUyu.id,
      principal: "10.00", fee: "0", conversionReason: "Pagamento em pesos",
    }, { companyScope: [companies.acegua] });
    const parallelPayments = await Promise.allSettled([1, 2].map(() => payableProvider.recordPayablePayment({
      ...paymentInput, requestId: payableProvider.generateId("request"), principal: "40.00", fee: "0",
    }, { companyScope: [companies.acegua] })));
    assert(parallelPayments.filter((entry) => entry.status === "fulfilled").length === 1, "Pagamentos concorrentes excederam o saldo.");
    assert((await payableProvider.readCollection("payablePayments")).length === 3, "Histórico de pagamentos incorreto.");
    const payableTransactions = await payableProvider.readCollection("financialTransactions");
    assert(payableTransactions.length === 4 && payableTransactions.filter((entry) => entry.payableFee).length === 1, "Tarifa ou lançamentos foram duplicados.");
    assert(payableTransactions.some((entry) => entry.currency === "UYU" && entry.amount === 75 && entry.fxSnapshotRate === 7.5), "Conversão e snapshot não foram persistidos.");
    await expectReject(() => payableProvider.saveCollectionsAtomically({
      financialTransactions: payableTransactions.filter((entry) => !entry.payableFee),
    }), "não pode ser alterado ou removido");
    await expectReject(() => payableProvider.saveCollection("accountsPayable", [{ ...payable, amount: "90.00" }], {
      record: { ...payable, amount: "90.00" }, isUpdate: true,
    }), "Conta com pagamentos");
    const reopenedPayableProvider = api.createProvider({ databaseName: payableDatabaseName });
    providers.push(reopenedPayableProvider);
    assert((await reopenedPayableProvider.readCollection("payablePayments")).length === 3, "Pagamentos não persistiram após reabrir.");
    reopenedPayableProvider.close();
    const uyuPayment = (await payableProvider.readCollection("payablePayments")).find((entry) => entry.walletId === payableWalletUyu.id);
    await payableProvider.reversePayablePayment({
      requestId: payableProvider.generateId("request"), company: companies.acegua, paymentId: uyuPayment.id,
      reversalDate: "2026-12-04", reason: "Estorno de pagamento convertido", createdByName: "Usuário DEMO",
    }, { companyScope: [companies.acegua] });
    const uyuReversal = (await payableProvider.readCollection("financialTransactions")).find((entry) => entry.payableReversalOf === uyuPayment.id);
    assert(uyuReversal.currency === "UYU" && uyuReversal.amount === 75 && uyuReversal.fxSnapshotRate === 7.5,
      "Estorno de pagamento convertido não preservou moeda e snapshot.");

    const referenceName = `${name}-payable-reference`;
    databaseNames.push(referenceName);
    let reference = api.createProvider({ databaseName: referenceName });
    providers.push(reference);
    const referenceWallet = { ...payableWallet, id: reference.generateId("wallet"), openingBalance: 500 };
    const referenceAccount = { ...payable, id: reference.generateId("payable"), amount: "100.00", issueDate: "2026-01-01" };
    await reference.saveCollectionsAtomically({ financialWallets: [referenceWallet], accountsPayable: [referenceAccount] },
      { companyScope: [companies.acegua] });
    const referenceInput = { ...paymentInput, requestId: reference.generateId("request"), payableId: referenceAccount.id, walletId: referenceWallet.id };
    const referencePayment = await reference.recordPayablePayment(referenceInput, { companyScope: [companies.acegua] });
    reference.close();
    reference = api.createProvider({ databaseName: referenceName });
    providers.push(reference);
    let referenceTransactions = await reference.readCollection("financialTransactions");
    let referencePayments = await reference.readCollection("payablePayments");
    assert(referencePayments.length === 1 && Number(referencePayments[0].principal) === 25, "Principal do pagamento não persistiu.");
    assert(referenceTransactions.length === 2 && referenceTransactions.filter((entry) => entry.payableFee).length === 1
      && referenceTransactions.every((entry) => entry.walletId === referenceWallet.id && entry.payablePaymentId === referencePayment.id),
    "Pagamento e tarifa não persistiram separadamente na carteira.");
    const balance = (entries) => referenceWallet.openingBalance + entries.reduce((sum, entry) =>
      sum + (entry.kind === "receita" ? Number(entry.amount) : -Number(entry.amount)), 0);
    assert(100 - Number(referencePayments[0].principal) === 75 && balance(referenceTransactions) === 474,
      "Cenário de referência não produziu pendência de 75 e saldo de 474 após reabrir.");
    const reversalInput = {
      requestId: reference.generateId("request"), paymentId: referencePayment.id, company: companies.acegua,
      reversalDate: "2026-12-04", reason: "Pagamento realizado incorretamente", createdByName: "Usuário DEMO",
    };
    await expectReject(() => reference.reversePayablePayment(reversalInput, { companyScope: [companies.cenoura] }), "escopo");
    await expectReject(() => reference.reversePayablePayment({ ...reversalInput, reason: "curta" }, { companyScope: [companies.acegua] }), "justificativa");
    await expectReject(() => reference.reversePayablePayment({ ...reversalInput, reversalDate: "2026-12-02" }, { companyScope: [companies.acegua] }), "preceder");
    const concurrentReversals = await Promise.allSettled([
      reference.reversePayablePayment(reversalInput, { companyScope: [companies.acegua] }),
      reference.reversePayablePayment({ ...reversalInput, requestId: reference.generateId("request") }, { companyScope: [companies.acegua] }),
    ]);
    assert(concurrentReversals.filter((entry) => entry.status === "fulfilled").length === 1,
      "Estornos concorrentes foram duplicados.");
    const reversed = concurrentReversals[0].status === "fulfilled" ? concurrentReversals[0].value : concurrentReversals[1].value;
    const savedReversal = (await reference.readCollection("financialTransactions")).find((entry) => entry.id === reversed.id);
    const repeatedInput = { ...reversalInput, requestId: savedReversal.payableReversalRequestId };
    assert(!reversed.existing && (await reference.reversePayablePayment(repeatedInput, { companyScope: [companies.acegua] })).existing,
      "Estorno não é idempotente.");
    await expectReject(() => reference.reversePayablePayment({ ...reversalInput, requestId: reference.generateId("request") },
      { companyScope: [companies.acegua] }), "já foi estornado");
    referenceTransactions = await reference.readCollection("financialTransactions");
    assert(referenceTransactions.length === 3 && balance(referenceTransactions) === 499
      && referenceTransactions.filter((entry) => entry.payableReversalOf === referencePayment.id).length === 1,
    "Estorno não restaurou o pagamento mantendo a tarifa e o histórico.");
    await expectReject(() => reference.saveCollectionsAtomically({
      financialTransactions: referenceTransactions.filter((entry) => entry.id !== reversed.id),
    }), "não pode ser alterado ou removido");
    reference.close();
    reference = api.createProvider({ databaseName: referenceName });
    providers.push(reference);
    referenceTransactions = await reference.readCollection("financialTransactions");
    referencePayments = await reference.readCollection("payablePayments");
    assert(balance(referenceTransactions) === 499 && referencePayments.length === 1
      && referenceTransactions.some((entry) => entry.payableReversalOf === referencePayments[0].id),
    "Estorno e histórico não persistiram após reabrir.");
    await reference.recordPayablePayment({ ...referenceInput, requestId: reference.generateId("request"), principal: "100.00", fee: "0" },
      { companyScope: [companies.acegua] });
    const pendingAccount = { ...referenceAccount, id: reference.generateId("payable"), description: "Conta editável" };
    await reference.saveCollection("accountsPayable", [], { record: pendingAccount, isUpdate: false }, { companyScope: [companies.acegua] });
    const updatedAccount = await reference.updatePendingPayable(pendingAccount, {
      ...pendingAccount, description: "Conta atualizada", amount: "100.00", updatedByName: "Usuário DEMO",
    }, { companyScope: [companies.acegua] });
    assert(updatedAccount.description === "Conta atualizada" && updatedAccount.updatedByName === "Usuário DEMO",
      "Edição de conta pendente não foi registrada.");
    await expectReject(() => reference.updatePendingPayable(pendingAccount, {
      ...pendingAccount, updatedByName: "Usuário DEMO",
    }, { companyScope: [companies.acegua] }), "alterada");
    await expectReject(() => reference.updatePendingPayable(updatedAccount, {
      ...updatedAccount, updatedByName: "Usuário DEMO",
    }, { companyScope: [companies.cenoura] }), "escopo");
    await expectReject(() => reference.saveCollection("accountsPayable", [], {
      record: { ...updatedAccount, amount: "500.00" }, isUpdate: true,
    }, { companyScope: [companies.acegua] }), "não pode ser alterado ou removido");
    const cancelledPayment = await reference.recordPayablePayment({
      ...referenceInput, requestId: reference.generateId("request"), payableId: pendingAccount.id, principal: "25.00", fee: "0",
    }, { companyScope: [companies.acegua] });
    await expectReject(() => reference.updatePendingPayable(updatedAccount, {
      ...updatedAccount, updatedByName: "Usuário DEMO",
    }, { companyScope: [companies.acegua] }), "sem pagamentos");
    await expectReject(() => reference.cancelPayable({
      payableId: pendingAccount.id, company: companies.acegua, reason: "curta", createdByName: "Usuário DEMO",
    }, { companyScope: [companies.acegua] }), "justificativa");
    await expectReject(() => reference.cancelPayable({
      payableId: pendingAccount.id, company: companies.acegua, expectedAccount: updatedAccount, expectedPaidCents: 0,
      reason: "Cancelamento do saldo restante", createdByName: "Usuário DEMO",
    }, { companyScope: [companies.acegua] }), "alterados");
    const cancelled = await reference.cancelPayable({
      payableId: pendingAccount.id, company: companies.acegua,
      reason: "Cancelamento do saldo restante", createdByName: "Usuário DEMO",
      expectedAccount: updatedAccount, expectedPaidCents: 2500,
    }, { companyScope: [companies.acegua] });
    assert(cancelled.cancelled && cancelled.cancelledAt && cancelled.cancelledByName === "Usuário DEMO" && cancelled.cancelledAmount === "75.00",
      "Cancelamento não gravou auditoria.");
    await expectReject(() => reference.recordPayablePayment({
      ...referenceInput, requestId: reference.generateId("request"), payableId: pendingAccount.id,
    }, { companyScope: [companies.acegua] }), "inválida");
    reference.close();
    reference = api.createProvider({ databaseName: referenceName });
    providers.push(reference);
    const persistedCancellation = (await reference.readCollection("accountsPayable")).find((entry) => entry.id === pendingAccount.id);
    assert(persistedCancellation.cancelled && persistedCancellation.cancellationReason === "Cancelamento do saldo restante"
      && (await reference.readCollection("payablePayments")).some((entry) => entry.id === cancelledPayment.id),
    "Cancelamento ou pagamento anterior não persistiu.");
    reference.close();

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
    const wallet = {
      id: provider.generateId("wallet"),
      company: companies.acegua,
      name: "Carteira de teste",
      currency: "BRL",
      openingBalance: 100,
      openingDate: "2025-12-01",
      status: "active",
    };
    await provider.saveCollection("financialWallets", [wallet], {
      record: wallet,
      isUpdate: false,
    });
    const walletDestination = {
      ...wallet,
      id: provider.generateId("wallet"),
      name: "Carteira de destino",
      openingBalance: 80,
    };
    const walletUyu = {
      ...wallet,
      id: provider.generateId("wallet"),
      name: "Carteira UYU origem",
      currency: "UYU",
      openingBalance: 800,
    };
    const walletUyuDestination = {
      ...walletUyu,
      id: provider.generateId("wallet"),
      name: "Carteira UYU destino",
      openingBalance: 900,
    };
    const walletOtherCompany = {
      ...wallet,
      id: provider.generateId("wallet"),
      company: companies.cenoura,
      name: "Carteira de outra empresa",
    };
    await provider.saveCollection("financialWallets", [
      wallet, walletDestination, walletUyu, walletUyuDestination, walletOtherCompany,
    ]);
    transaction.walletId = wallet.id;
    transaction.currency = "BRL";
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
    const reconciliation = {
      id: provider.generateId("reconciliation"),
      company: companies.acegua,
      walletId: wallet.id,
      periodStart: "2026-01-01",
      periodEnd: "2026-01-31",
      currency: "BRL",
      statementOpening: 100,
      statementClosing: 130,
      matchedMovementIds: [`transaction:${transaction.id}`],
      adjustmentAmount: 0,
      adjustmentReason: "",
      status: "reconciled",
      history: [],
    };
    await provider.saveCollection("financialReconciliations", [reconciliation], {
      record: reconciliation,
      isUpdate: false,
    });
    const closure = {
      id: provider.generateId("closure"),
      company: companies.acegua,
      periodStart: "2026-02-01",
      periodEnd: "2026-02-28",
      status: "closed",
      snapshot: { totalsByCurrency: [{ currency: "BRL", income: 30 }] },
      history: [],
    };
    await provider.saveCollection("financialPeriodClosures", [closure], {
      record: closure,
      isUpdate: false,
    });
    const closedPeriodTransaction = {
      ...updatedTransaction,
      id: provider.generateId("transaction"),
      kind: "despesa",
      amount: 1,
      date: "2026-02-10",
    };
    await expectReject(() => provider.saveCollection("financialTransactions",
      [updatedTransaction, closedPeriodTransaction], {
        record: closedPeriodTransaction,
        isUpdate: false,
      }), "competência 2026-02 está fechada");
    const updatedClosedReceivable = { ...receivable, dueDate: "2026-02-10", balanceDue: 90 };
    await expectReject(() => provider.saveCollection("receivables",
      [updatedClosedReceivable, secondReceivable], {
        record: updatedClosedReceivable,
        isUpdate: true,
      }), "competência 2026-02 está fechada");
    assert((await provider.readCollection("financialReconciliations", [], { company: companies.acegua })).length === 1,
      "A conciliação não persistiu ou não respeitou a empresa.");
    assert((await provider.readCollection("financialPeriodClosures", [], { company: companies.cenoura })).length === 0,
      "O fechamento vazou para outra empresa.");
    await expectReject(() => provider.saveCollection("financialPeriodClosures", [
      closure, { ...closure, id: provider.generateId("closure") },
    ]), "duplicado");
    assert((await provider.readCollection("financialWallets", [], { company: companies.acegua })).length === 4, "Carteiras não foram persistidas no escopo da empresa.");
    await provider.saveCollection("financialTransactions", [], { deletedId: transaction.id });
    assert((await provider.readCollection("financialTransactions")).length === 0, "A exclusão financeira falhou.");

    const payment = {
      id: provider.generateId("payment"),
      requestId: provider.generateId("request"),
      receivableId: receivable.id,
      company: companies.acegua,
      walletId: wallet.id,
      amount: 10,
    };
    await provider.saveCollection("receivablePayments", [payment], {
      record: payment,
      isUpdate: false,
    });
    const invalidWalletPayment = {
      ...payment,
      id: provider.generateId("payment"),
      requestId: provider.generateId("request"),
      walletId: provider.generateId("wallet"),
    };
    await expectReject(
      () => provider.saveCollection("receivablePayments", [payment, invalidWalletPayment], {
        record: invalidWalletPayment,
        isUpdate: false,
      }),
      "carteira incompatível",
    );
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
    const invalidWalletTransaction = {
      ...transaction,
      id: provider.generateId("transaction"),
      currency: "UYU",
    };
    await expectReject(
      () => provider.saveCollection("financialTransactions", [invalidWalletTransaction], {
        record: invalidWalletTransaction,
        isUpdate: false,
      }),
      "carteira incompatível",
    );
    assert((await provider.readCollection("financialTransactions")).length === 0, "Uma moeda incompatível com a carteira deixou registro parcial.");

    const transfer = {
      id: provider.generateId("transfer"),
      requestId: provider.generateId("request"),
      company: companies.acegua,
      sourceWalletId: wallet.id,
      destinationWalletId: walletDestination.id,
      sourceCurrency: "BRL",
      destinationCurrency: "BRL",
      sourceAmount: 10.25,
      destinationAmount: 10.25,
      feeAmount: 0.50,
      fxSnapshotRate: null,
      fxSnapshotEffectiveAt: "",
      fxRateOverridden: false,
      fxOverrideReason: "",
      transferDate: "2026-12-03",
      transferredAt: "2026-12-03T14:00:00.000Z",
      description: "Transferência BRL de teste",
      status: "completed",
      transferType: "transfer",
      reversalOf: "",
      reversalId: "",
      reversalReason: "",
    };
    const uyuTransfer = {
      ...transfer,
      id: provider.generateId("transfer"),
      requestId: provider.generateId("request"),
      sourceWalletId: walletUyu.id,
      destinationWalletId: walletUyuDestination.id,
      sourceCurrency: "UYU",
      destinationCurrency: "UYU",
      sourceAmount: 100,
      destinationAmount: 100,
      feeAmount: 0,
      description: "Transferência UYU de teste",
    };
    const convertedTransfer = {
      ...transfer,
      id: provider.generateId("transfer"),
      requestId: provider.generateId("request"),
      sourceWalletId: wallet.id,
      destinationWalletId: walletUyu.id,
      destinationCurrency: "UYU",
      sourceAmount: 10,
      destinationAmount: 75,
      feeAmount: 0.25,
      fxSnapshotRate: 7.5,
      fxSnapshotEffectiveAt: "2026-12-01",
      description: "Conversão BRL para UYU",
    };
    const reverseConvertedTransfer = {
      ...convertedTransfer,
      id: provider.generateId("transfer"),
      requestId: provider.generateId("request"),
      sourceWalletId: walletUyu.id,
      destinationWalletId: wallet.id,
      sourceCurrency: "UYU",
      destinationCurrency: "BRL",
      sourceAmount: 75,
      destinationAmount: 10,
      feeAmount: 0,
      description: "Conversão UYU para BRL",
    };
    const validTransfers = [transfer, uyuTransfer, convertedTransfer, reverseConvertedTransfer];
    const transferFeeTransactions = [transfer, convertedTransfer].map((feeTransfer) => ({
      id: provider.generateId("transaction"),
      kind: "despesa",
      description: `Tarifa da transferência ${feeTransfer.id}`,
      category: "Tarifa bancária ou de conversão",
      amount: feeTransfer.feeAmount,
      company: companies.acegua,
      date: feeTransfer.transferDate,
      walletId: feeTransfer.sourceWalletId,
      currency: feeTransfer.sourceCurrency,
      financialTransferId: feeTransfer.id,
    }));
    await provider.saveCollectionsAtomically({
      financialTransfers: validTransfers,
      financialTransactions: [
        ...(await provider.readCollection("financialTransactions")),
        ...transferFeeTransactions,
      ],
    }, {
      companyScope: [companies.acegua],
    });
    assert((await provider.readCollection("financialTransfers")).length === 4, "Transferências não foram persistidas no mesmo escopo.");
    const reopenedTransferProvider = api.createProvider({ databaseName: name });
    providers.push(reopenedTransferProvider);
    assert((await reopenedTransferProvider.readCollection("financialTransfers")).length === 4, "As transferências não persistiram após reabrir o banco.");
    reopenedTransferProvider.close();
    await expectReject(
      () => provider.saveCollectionsAtomically({ financialTransactions: [] }),
      "tarifa da transferência",
    );
    assert((await provider.readCollection("financialTransactions")).length === 2, "A gravação removeu uma tarifa vinculada a transferência.");
    const invalidCompanyTransfer = {
      ...transfer,
      id: provider.generateId("transfer"),
      requestId: provider.generateId("request"),
      destinationWalletId: walletOtherCompany.id,
    };
    await expectReject(
      () => provider.saveCollectionsAtomically({
        financialTransfers: [...validTransfers, invalidCompanyTransfer],
      }, { companyScope: [companies.acegua] }),
      "carteiras incompatíveis",
    );
    const invalidRateTransfer = {
      ...convertedTransfer,
      id: provider.generateId("transfer"),
      requestId: provider.generateId("request"),
      destinationAmount: 74,
    };
    await expectReject(
      () => provider.saveCollectionsAtomically({
        financialTransfers: [...validTransfers, invalidRateTransfer],
      }, { companyScope: [companies.acegua] }),
      "cotação",
    );
    const duplicateRequestTransfer = {
      ...transfer,
      id: provider.generateId("transfer"),
    };
    await expectReject(() => provider.saveCollectionsAtomically({
      financialTransfers: [...validTransfers, duplicateRequestTransfer],
    }, { companyScope: [companies.acegua] }));
    assert((await provider.readCollection("financialTransfers")).length === 4, "Tentativa duplicada alterou o histórico de transferências.");

    const reversedTransfer = {
      ...convertedTransfer,
      status: "reversed",
      reversalId: provider.generateId("transfer"),
      reversalReason: "Correção solicitada pelo responsável",
      reversedAt: "2026-12-03T15:00:00.000Z",
      reversedByName: "Financeiro DEMO",
    };
    const reversal = {
      ...convertedTransfer,
      id: reversedTransfer.reversalId,
      requestId: provider.generateId("request"),
      transferType: "reversal",
      sourceWalletId: convertedTransfer.destinationWalletId,
      destinationWalletId: convertedTransfer.sourceWalletId,
      sourceCurrency: convertedTransfer.destinationCurrency,
      destinationCurrency: convertedTransfer.sourceCurrency,
      sourceAmount: convertedTransfer.destinationAmount,
      destinationAmount: convertedTransfer.sourceAmount,
      feeAmount: 0,
      description: "Estorno da transferência convertida",
      reversalOf: convertedTransfer.id,
      reversalReason: reversedTransfer.reversalReason,
      transferDate: "2026-12-03",
      transferredAt: "2026-12-03T15:00:00.000Z",
      createdAt: "2026-12-03T15:00:00.000Z",
    };
    await provider.saveCollectionsAtomically({
      financialTransfers: [transfer, uyuTransfer, reversedTransfer, reverseConvertedTransfer, reversal],
    }, { companyScope: [companies.acegua] });
    assert((await provider.readCollection("financialTransfers")).length === 5, "O estorno não preservou o registro original e a contrapartida.");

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
      "PASS: importação de clientes atômica e duplicidades",
      "PASS: contas a pagar DEMO, pagamentos, tarifa, câmbio, concorrência e persistência",
      "PASS: recorrências DEMO, geração concorrente, pausa, cancelamento e persistência",
      "PASS: estoque integrado às OS, devoluções limitadas, concorrência, permissões e persistência",
      "PASS: conciliações e fechamentos mensais persistem e isolam empresas",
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
