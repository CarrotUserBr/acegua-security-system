(function initializeDemoIndexedDB(global) {
  "use strict";

  const DATABASE_NAME = "acegua-demo";
  const SCHEMA_VERSION = 9;
  const NO_WRITE = Symbol("no-write");
  const COMPANIES = new Set(["acegua_security", "cenoura_tech_solutions"]);
  const STORE_DEFINITIONS = [
    { name: "metadata", keyPath: "key", indexes: [] },
    { name: "clients", keyPath: "id", indexes: [["company", "company"], ["kind", "kind"]] },
    {
      name: "catalogItems",
      keyPath: "id",
      indexes: [
        ["company", "company"],
        ["kind", "kind"],
        ["isActive", "isActive"],
        ["company_isActive", ["company", "isActive"]],
      ],
    },
    {
      name: "stockMovements",
      keyPath: "id",
      indexes: [["company", "company"], ["catalogItemId", "catalogItemId"], ["company_item", ["company", "catalogItemId"]]],
    },
    { name: "purchaseListItems", keyPath: "id", indexes: [["company", "company"]] },
    {
      name: "orders",
      keyPath: "id",
      indexes: [
        ["company", "company"],
        ["clientId", "clientId"],
        ["sourceQuoteId", "sourceQuoteId"],
        ["status", "status"],
        ["date", "date"],
        ["company_date", ["company", "date"]],
        ["company_status", ["company", "status"]],
      ],
    },
    {
      name: "orderItems",
      keyPath: "id",
      indexes: [
        ["company", "company"],
        ["serviceOrderId", "serviceOrderId"],
        ["catalogItemId", "catalogItemId"],
        ["sourceQuoteLineId", "sourceQuoteLineId"],
        ["order_sourceQuoteLine", ["serviceOrderId", "sourceQuoteLineId"]],
      ],
    },
    {
      name: "financialTransactions",
      keyPath: "id",
      indexes: [
        ["company", "company"],
        ["clientId", "clientId"],
        ["serviceOrderId", "serviceOrderId"],
        ["date", "date"],
        ["company_date", ["company", "date"]],
        ["payableReversalOf", "payableReversalOf", { unique: true }],
        ["payableReversalRequestId", "payableReversalRequestId", { unique: true }],
      ],
    },
    {
      name: "financialWallets",
      keyPath: "id",
      indexes: [["company", "company"], ["status", "status"], ["company_status", ["company", "status"]]],
    },
    {
      name: "financialExchangeRates",
      keyPath: "id",
      indexes: [["company", "company"], ["effectiveAt", "effectiveAt"], ["company_effectiveAt", ["company", "effectiveAt"]]],
    },
    {
      name: "financialTransfers",
      keyPath: "id",
      indexes: [
        ["company", "company"],
        ["transferDate", "transferDate"],
        ["requestId", "requestId", { unique: true }],
        ["reversalOf", "reversalOf"],
      ],
    },
    {
      name: "financialDeclarations",
      keyPath: "id",
      indexes: [
        ["company", "company"],
        ["clientId", "clientId"],
        ["serviceOrderId", "serviceOrderId"],
        ["status", "status"],
        ["company_status", ["company", "status"]],
      ],
    },
    {
      name: "receivables",
      keyPath: "id",
      indexes: [
        ["company", "company"],
        ["clientId", "clientId"],
        ["serviceOrderId", "serviceOrderId"],
        ["declarationId", "declarationId"],
        ["status", "status"],
        ["dueDate", "dueDate"],
      ],
    },
    {
      name: "receivablePayments",
      keyPath: "id",
      indexes: [
        ["company", "company"],
        ["receivableId", "receivableId"],
        ["requestId", "requestId", { unique: true }],
      ],
    },
    {
      name: "accountsPayable",
      keyPath: "id",
      indexes: [["company", "company"], ["dueDate", "dueDate"],
        ["recurrence_occurrence", ["recurrenceId", "recurrenceIndex"], { unique: true }]],
    },
    {
      name: "payableRecurrences",
      keyPath: "id",
      indexes: [["company", "company"], ["status", "status"]],
    },
    {
      name: "financialReconciliations",
      keyPath: "id",
      indexes: [["company", "company"], ["walletId", "walletId"], ["periodStart", "periodStart"]],
    },
    {
      name: "financialPeriodClosures",
      keyPath: "id",
      indexes: [["company", "company"], ["periodStart", "periodStart"], ["status", "status"]],
    },
    {
      name: "payablePayments",
      keyPath: "id",
      indexes: [["company", "company"], ["payableId", "payableId"], ["requestId", "requestId", { unique: true }]],
    },
    {
      name: "completionOverrides",
      keyPath: "id",
      indexes: [
        ["company", "company"],
        ["serviceOrderId", "serviceOrderId"],
        ["actorUserId", "actorUserId"],
      ],
    },
    {
      name: "roles",
      keyPath: "id",
      indexes: [
        ["name", "name", { unique: true }],
        ["hierarchy", "hierarchy"],
        ["isSystem", "isSystem"],
      ],
    },
    {
      name: "userProfiles",
      keyPath: "id",
      indexes: [
        ["userId", "userId", { unique: true }],
        ["roleId", "roleId"],
        ["companies", "companies", { multiEntry: true }],
      ],
    },
  ];
  const STORE_NAMES = STORE_DEFINITIONS.map(({ name }) => name);
  const COMPANY_SCOPED_STORES = new Set([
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
    "financialReconciliations",
    "financialPeriodClosures",
    "payablePayments",
    "completionOverrides",
  ]);
  const COLLECTION_STORES = Object.freeze({
    "acegua-clients-v1": "clients",
    clients: "clients",
    "acegua-catalog-v1": "catalogItems",
    catalogItems: "catalogItems",
    "acegua-stock-movements-v1": "stockMovements",
    stockMovements: "stockMovements",
    "acegua-service-orders-v1": "orders",
    orders: "orders",
    "acegua-financial-transactions-v1": "financialTransactions",
    financialTransactions: "financialTransactions",
    "acegua-financial-wallets-v1": "financialWallets",
    financialWallets: "financialWallets",
    "acegua-financial-exchange-rates-v1": "financialExchangeRates",
    financialExchangeRates: "financialExchangeRates",
    "acegua-financial-transfers-v1": "financialTransfers",
    financialTransfers: "financialTransfers",
    "acegua-financial-declarations-v1": "financialDeclarations",
    financialDeclarations: "financialDeclarations",
    "acegua-accounts-receivable-v1": "receivables",
    receivables: "receivables",
    "acegua-receivable-payments-v1": "receivablePayments",
    receivablePayments: "receivablePayments",
    "acegua-accounts-payable-v1": "accountsPayable",
    accountsPayable: "accountsPayable",
    payableRecurrences: "payableRecurrences",
    "acegua-financial-reconciliations-v1": "financialReconciliations",
    financialReconciliations: "financialReconciliations",
    "acegua-financial-period-closures-v1": "financialPeriodClosures",
    financialPeriodClosures: "financialPeriodClosures",
    "acegua-payable-payments-v1": "payablePayments",
    payablePayments: "payablePayments",
    completionOverrides: "completionOverrides",
    roles: "roles",
    userProfiles: "userProfiles",
  });

  function makeStorageError(operation, error, stores) {
    const originalName = error && error.name ? error.name : "Error";
    let detail = error && error.message ? error.message : "falha sem detalhes";
    if (originalName === "QuotaExceededError") detail = `quota do armazenamento excedida: ${detail}`;
    if (originalName === "VersionError") detail = `versão incompatível do banco: ${detail}`;
    if (originalName === "SecurityError" || originalName === "NotSupportedError") {
      detail = `IndexedDB indisponível neste contexto: ${detail}`;
    }
    const scope = stores && stores.length ? ` [stores: ${stores.join(", ")}]` : "";
    const wrapped = new Error(`IndexedDB ${operation}${scope} falhou (${originalName}): ${detail}`);
    wrapped.name = "DemoIndexedDBError";
    wrapped.operation = operation;
    wrapped.storeNames = stores || [];
    wrapped.originalErrorName = originalName;
    wrapped.cause = error || null;
    return wrapped;
  }

  function assertDemoId(id, storeName) {
    if (typeof id !== "string" || !/^demo-[a-z0-9][a-z0-9-]*$/i.test(id)) {
      throw new TypeError(`O registro de "${storeName}" precisa de um ID próprio do DEMO com prefixo "demo-".`);
    }
  }

  function assertCompany(company, storeName) {
    if (!COMPANIES.has(company)) {
      throw new TypeError(`A empresa "${company}" não é válida para "${storeName}".`);
    }
  }

  function readRequest(request) {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("A requisição IndexedDB falhou."));
    });
  }

  function watchTransaction(transaction) {
    return new Promise((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error || new Error("A transação foi abortada."));
      transaction.onerror = () => {};
    });
  }

  function ensureIndex(store, [name, keyPath, options]) {
    const expectedOptions = options || {};
    if (store.indexNames.contains(name)) {
      const currentIndex = store.index(name);
      const sameKeyPath = JSON.stringify(currentIndex.keyPath) === JSON.stringify(keyPath);
      const sameUnique = currentIndex.unique === (expectedOptions.unique === true);
      const sameMultiEntry = currentIndex.multiEntry === (expectedOptions.multiEntry === true);
      if (sameKeyPath && sameUnique && sameMultiEntry) return;
      store.deleteIndex(name);
    }
    store.createIndex(name, keyPath, expectedOptions);
  }

  function createProvider(options = {}) {
    const databaseName = options.databaseName || DATABASE_NAME;
    const indexedDBFactory = Object.prototype.hasOwnProperty.call(options, "indexedDB")
      ? options.indexedDB
      : global.indexedDB;
    let database = null;
    let opening = null;

    function open() {
      if (database) return Promise.resolve(database);
      if (opening) return opening;
      if (!indexedDBFactory || typeof indexedDBFactory.open !== "function") {
        return Promise.reject(makeStorageError("abertura", new Error("IndexedDB não está disponível."), STORE_NAMES));
      }

      opening = new Promise((resolve, reject) => {
        let settled = false;
        let upgradeError = null;
        let request;
        try {
          request = indexedDBFactory.open(databaseName, SCHEMA_VERSION);
        } catch (error) {
          reject(makeStorageError("abertura", error, STORE_NAMES));
          return;
        }

        request.onupgradeneeded = () => {
          try {
            const openedDatabase = request.result;
            const transaction = request.transaction;
            STORE_DEFINITIONS.forEach((definition) => {
              const store = openedDatabase.objectStoreNames.contains(definition.name)
                ? transaction.objectStore(definition.name)
                : openedDatabase.createObjectStore(definition.name, { keyPath: definition.keyPath });
              if (JSON.stringify(store.keyPath) !== JSON.stringify(definition.keyPath)) {
                throw new Error(
                  `A chave de "${definition.name}" mudou; é necessária uma migração explícita que preserve os registros.`,
                );
              }
              definition.indexes.forEach((indexDefinition) => ensureIndex(store, indexDefinition));
            });
            transaction.objectStore("metadata").put({
              key: "schemaVersion",
              value: SCHEMA_VERSION,
              updatedAt: new Date().toISOString(),
            });
          } catch (error) {
            upgradeError = error;
            try {
              request.transaction.abort();
            } catch (abortError) {
              console.error("Não foi possível abortar a atualização do schema IndexedDB.", abortError);
            }
          }
        };
        request.onblocked = () => {
          if (settled) return;
          settled = true;
          reject(makeStorageError(
            "abertura bloqueada",
            new Error("Feche outras abas que ainda usam este banco e tente novamente."),
            STORE_NAMES,
          ));
        };
        request.onerror = () => {
          if (settled) return;
          settled = true;
          reject(makeStorageError("abertura", upgradeError || request.error, STORE_NAMES));
        };
        request.onsuccess = () => {
          const openedDatabase = request.result;
          if (settled) {
            openedDatabase.close();
            return;
          }
          settled = true;
          database = openedDatabase;
          database.onversionchange = () => {
            database.close();
            database = null;
          };
          resolve(database);
        };
      }).finally(() => {
        opening = null;
      });

      return opening;
    }

    async function readSnapshot(operation) {
      const currentDatabase = await open();
      let transaction;
      try {
        transaction = currentDatabase.transaction(STORE_NAMES, "readonly");
      } catch (error) {
        throw makeStorageError(operation, error, STORE_NAMES);
      }
      const completed = watchTransaction(transaction);
      try {
        const reads = STORE_NAMES.map((name) => readRequest(transaction.objectStore(name).getAll()));
        const results = await Promise.all(reads);
        const snapshot = Object.fromEntries(STORE_NAMES.map((name, index) => [name, results[index]]));
        await completed;
        validateSnapshot(snapshot);
        return snapshot;
      } catch (error) {
        try {
          transaction.abort();
        } catch (abortError) {
          if (abortError.name !== "InvalidStateError") {
            console.error("Não foi possível abortar a leitura IndexedDB após a falha.", abortError);
          }
        }
        try {
          await completed;
        } catch (transactionError) {
          if (!error) error = transactionError;
        }
        throw makeStorageError(operation, error, STORE_NAMES);
      }
    }

    async function writeSnapshot(operation, storesToWrite, update) {
      const currentDatabase = await open();
      let transaction;
      try {
        transaction = currentDatabase.transaction(STORE_NAMES, "readwrite");
      } catch (error) {
        throw makeStorageError(operation, error, STORE_NAMES);
      }
      const completed = watchTransaction(transaction);
      try {
        const reads = STORE_NAMES.map((name) => readRequest(transaction.objectStore(name).getAll()));
        const results = await Promise.all(reads);
        const snapshot = Object.fromEntries(STORE_NAMES.map((name, index) => [name, results[index]]));
        const previousSnapshot = JSON.parse(JSON.stringify(snapshot));
        const previousStockMovements = new Map(snapshot.stockMovements.map((entry) => [entry.id, JSON.stringify(entry)]));
        const previousPayments = new Map(snapshot.payablePayments.map((entry) => [entry.id, JSON.stringify(entry)]));
        const previousPostings = new Map(snapshot.financialTransactions
          .filter((entry) => entry.payablePaymentId || entry.payableReversalOf)
          .map((entry) => [entry.id, JSON.stringify(entry)]));
        const previousAccounts = new Map(snapshot.accountsPayable.map((entry) => [entry.id, JSON.stringify(entry)]));
        const previousRecurrences = new Map(snapshot.payableRecurrences.map((entry) => [entry.id, JSON.stringify(entry)]));
        const result = update(snapshot);
        const unchanged = (records, previous, label) => {
          const current = new Map(records.map((entry) => [entry.id, JSON.stringify(entry)]));
          previous.forEach((value, id) => {
            if (current.get(id) !== value) throw new TypeError(`${label} "${id}" não pode ser alterado ou removido diretamente.`);
          });
        };
        unchanged(snapshot.payablePayments, previousPayments, "Pagamento");
        unchanged(snapshot.financialTransactions, previousPostings, "Movimentação de pagamento");
        unchanged(snapshot.stockMovements, previousStockMovements, "Movimentação de estoque");
        const previousCatalog = new Map(previousSnapshot.catalogItems.map((item) => [item.id, item]));
        snapshot.catalogItems.forEach((item) => {
          const previous = previousCatalog.get(item.id);
          if (item.deletedAt && (!previous || !previous.deletedAt) && operation !== "exclusão de item do catálogo") {
            throw new TypeError("Itens só podem ser excluídos pela operação de catálogo.");
          }
          if (previous && previous.deletedAt && (item.deletedAt !== previous.deletedAt || item.isActive !== false)) {
            throw new TypeError("Um item excluído não pode ser reativado.");
          }
        });
        if (operation !== "movimentação de estoque" && operation !== "andamento de item da OS"
          && operation !== "registro de material usado na OS"
          && operation !== "recebimento de compra"
          && snapshot.stockMovements.some((entry) => !previousStockMovements.has(entry.id))) {
          throw new TypeError("Movimentações de estoque devem ser registradas pela operação de estoque.");
        }
        if (JSON.stringify(previousSnapshot.orders) !== JSON.stringify(snapshot.orders)
          || JSON.stringify(previousSnapshot.orderItems) !== JSON.stringify(snapshot.orderItems)) {
          if (!global.AceguaStockRules) throw new Error("As regras de estoque não foram carregadas.");
          global.AceguaStockRules.protectOrderHistory(previousSnapshot.orders, snapshot.orders, previousSnapshot.stockMovements);
          if (operation !== "andamento de item da OS" && operation !== "registro de material usado na OS") {
            global.AceguaStockRules.applyOrderChanges({
              previousItems: previousSnapshot.orderItems, currentItems: snapshot.orderItems,
              catalog: previousSnapshot.catalogItems, movements: previousSnapshot.stockMovements,
            });
          }
        }
        if (operation !== "edição de conta a pagar" && operation !== "cancelamento de conta a pagar"
          && operation !== "edição de ocorrências futuras"
          && operation !== "pagamento de conta a pagar"
          && operation !== "estorno de pagamento de conta a pagar") {
          unchanged(snapshot.accountsPayable, previousAccounts, "Conta com pagamentos ou histórico");
        }
        if (!["criação de recorrência", "geração de recorrência", "situação de recorrência",
          "edição de ocorrências futuras", "pagamento de conta a pagar",
          "estorno de pagamento de conta a pagar"].includes(operation)) {
          unchanged(snapshot.payableRecurrences, previousRecurrences, "Recorrência");
          if (snapshot.payableRecurrences.some((entry) => !previousRecurrences.has(entry.id))
            || snapshot.accountsPayable.some((entry) => entry.recurrenceId && !previousAccounts.has(entry.id))) {
            throw new TypeError("Recorrências devem ser registradas pela operação financeira.");
          }
        }
        if ((operation !== "pagamento de conta a pagar"
          && (snapshot.payablePayments.some((entry) => !previousPayments.has(entry.id))
            || snapshot.financialTransactions.some((entry) => entry.payablePaymentId && !previousPostings.has(entry.id))))
          || (operation !== "estorno de pagamento de conta a pagar"
            && snapshot.financialTransactions.some((entry) => entry.payableReversalOf && !previousPostings.has(entry.id)))) {
          throw new TypeError("Pagamentos e suas movimentações devem ser registrados pela operação financeira.");
        }
        assertNoClosedPeriodChanges(previousSnapshot, snapshot);
        if (snapshot.accountsPayable.some((entry) => !previousAccounts.has(entry.id)
          && (entry.cancelled || entry.cancellationReason || entry.cancelledAt || entry.cancelledByName))) {
          throw new TypeError("Uma nova conta não pode ser cadastrada como cancelada.");
        }
        validateSnapshot(snapshot);
        if (result && result[NO_WRITE]) {
          await completed;
          return result.value;
        }
        storesToWrite.forEach((name) => {
          const store = transaction.objectStore(name);
          store.clear();
          snapshot[name].forEach((record) => store.put(record));
        });
        await completed;
        return result;
      } catch (error) {
        try {
          transaction.abort();
        } catch (abortError) {
          if (abortError.name !== "InvalidStateError") {
            console.error("Não foi possível abortar a gravação IndexedDB após a falha.", abortError);
          }
        }
        try {
          await completed;
        } catch (transactionError) {
          if (!error) error = transactionError;
        }
        throw makeStorageError(operation, error, storesToWrite);
      }
    }

    function storeForCollection(collection) {
      const storeName = COLLECTION_STORES[collection];
      if (!storeName || storeName === "metadata") {
        throw new TypeError(`A coleção "${collection}" não possui um store DEMO suportado.`);
      }
      return storeName;
    }

    function companyMatches(storeName, record, company) {
      if (storeName === "roles" || storeName === "metadata") return true;
      if (storeName === "clients") {
        if (record.company) return record.company === company;
        if (Array.isArray(record.companies) && record.companies.length === 1) return record.companies[0] === company;
        return company === "cenoura_tech_solutions";
      }
      if (storeName === "userProfiles") {
        return Array.isArray(record.companies) && record.companies.includes(company);
      }
      return record.company === company;
    }

    function filterByCompany(storeName, records, company) {
      if (company === undefined || company === null || company === "") return records;
      if (Array.isArray(company)) {
        company.forEach((value) => assertCompany(value, storeName));
        const selectedCompanies = new Set(company);
        return records.filter((record) =>
          Array.from(selectedCompanies).some((value) => companyMatches(storeName, record, value)));
      }
      assertCompany(company, storeName);
      return records.filter((record) => companyMatches(storeName, record, company));
    }

    function normalizeCompanyScope(companyScope) {
      if (companyScope === undefined || companyScope === null) return null;
      const companies = Array.isArray(companyScope)
        ? companyScope
        : companyScope instanceof Set
          ? Array.from(companyScope)
          : null;
      if (!companies || companies.length === 0) {
        throw new TypeError("O escopo DEMO precisa conter ao menos uma empresa.");
      }
      const scope = new Set(companies);
      scope.forEach((company) => assertCompany(company, "companyScope"));
      return scope;
    }

    function mergeCompanyScopedRecords(storeName, existingRecords, records, companyScope) {
      const scope = normalizeCompanyScope(companyScope);
      if (!scope || !COMPANY_SCOPED_STORES.has(storeName) && storeName !== "clients") return records;
      const retainedRecords = existingRecords.filter((record) =>
        !Array.from(scope).some((company) => companyMatches(storeName, record, company)));
      records.forEach((record) => {
        if (!Array.from(scope).some((company) => companyMatches(storeName, record, company))) {
          throw new TypeError(`A gravação de "${storeName}" contém um registro fora do escopo de empresa atual.`);
        }
      });
      return [...retainedRecords, ...records];
    }

    function prepareOrder(order) {
      assertDemoId(order && order.id, "orders");
      assertCompany(order.company, "orders");
      const storedOrder = { ...order };
      delete storedOrder.serviceOrderItems;
      const orderItems = (Array.isArray(order.serviceOrderItems) ? order.serviceOrderItems : [])
        .map((item) => ({
          ...item,
          serviceOrderId: order.id,
          company: order.company,
        }));
      return { storedOrder, orderItems };
    }

    function replaceOrders(snapshot, orders) {
      if (!Array.isArray(orders)) throw new TypeError("A gravação de ordens precisa receber uma lista.");
      const prepared = orders.map(prepareOrder);
      snapshot.orders = prepared.map(({ storedOrder }) => storedOrder);
      snapshot.orderItems = prepared.flatMap(({ orderItems }) => orderItems);
    }

    function hydrateOrders(snapshot) {
      const itemsByOrder = new Map();
      snapshot.orderItems.forEach((item) => {
        if (!itemsByOrder.has(item.serviceOrderId)) itemsByOrder.set(item.serviceOrderId, []);
        const { company, ...appItem } = item;
        itemsByOrder.get(item.serviceOrderId).push(appItem);
      });
      return snapshot.orders.map((order) => ({
        ...order,
        serviceOrderItems: itemsByOrder.get(order.id) || [],
      }));
    }

    function assertNoClosedPeriodChanges(previousSnapshot, snapshot) {
      const closedPeriods = (snapshot.financialPeriodClosures || [])
        .filter((entry) => entry.status === "closed");
      if (!closedPeriods.length) return;
      const protectedStores = new Map([
        ["financialTransactions", ["date"]],
        ["financialTransfers", ["transferDate"]],
        ["receivables", ["dueDate"]],
        ["accountsPayable", ["issueDate", "dueDate"]],
        ["payablePayments", ["paymentDate"]],
        ["receivablePayments", ["paymentDate"]],
        ["financialExchangeRates", ["effectiveAt"]],
      ]);
      const isChanged = (left, right) => !right || JSON.stringify(left) !== JSON.stringify(right);
      protectedStores.forEach((dateFields, storeName) => {
        const previous = new Map((previousSnapshot[storeName] || []).map((entry) => [entry.id, entry]));
        const next = new Map((snapshot[storeName] || []).map((entry) => [entry.id, entry]));
        const changed = [];
        previous.forEach((entry, id) => {
          if (isChanged(entry, next.get(id))) changed.push(entry, next.get(id));
        });
        next.forEach((entry, id) => {
          if (!previous.has(id)) changed.push(entry);
        });
        changed.filter(Boolean).forEach((entry) => {
          const periods = closedPeriods.filter((period) => period.company === entry.company);
          if (storeName === "financialExchangeRates") {
            if (periods.some((period) => dateFields.some((field) => entry[field]
              && period.periodEnd >= entry[field]))) {
              throw new TypeError("A cotação afeta uma competência fechada; reabra o período antes de alterá-la.");
            }
            return;
          }
          if (periods.some((period) => dateFields.some((field) => entry[field]
            && entry[field] >= period.periodStart && entry[field] <= period.periodEnd))) {
            throw new TypeError(`A competência ${periods.find((period) => dateFields.some((field) => entry[field]
              && entry[field] >= period.periodStart && entry[field] <= period.periodEnd)).periodStart.slice(0, 7)} está fechada.`);
          }
        });
      });

      const previousWallets = new Map((previousSnapshot.financialWallets || []).map((entry) => [entry.id, entry]));
      const nextWallets = new Map((snapshot.financialWallets || []).map((entry) => [entry.id, entry]));
      const changedWallets = [];
      previousWallets.forEach((entry, id) => {
        if (isChanged(entry, nextWallets.get(id))) changedWallets.push(entry, nextWallets.get(id));
      });
      nextWallets.forEach((entry, id) => {
        if (!previousWallets.has(id)) changedWallets.push(entry);
      });
      changedWallets.filter(Boolean).forEach((wallet) => {
        if (closedPeriods.some((period) => period.company === wallet.company
          && wallet.openingDate && period.periodEnd >= wallet.openingDate)) {
          throw new TypeError("A carteira afeta competência fechada; reabra o período antes de alterá-la.");
        }
      });
    }

    function validateSnapshot(snapshot) {
      const idsByStore = new Map();
      STORE_NAMES.forEach((storeName) => {
        const records = snapshot[storeName] || [];
        if (storeName === "metadata") return;
        const ids = new Set();
        records.forEach((record) => {
          if (!record || typeof record !== "object" || Array.isArray(record)) {
            throw new TypeError(`Há um registro inválido em "${storeName}".`);
          }
          assertDemoId(record.id, storeName);
          if (ids.has(record.id)) throw new TypeError(`ID duplicado em "${storeName}": ${record.id}.`);
          ids.add(record.id);
          if (COMPANY_SCOPED_STORES.has(storeName)) assertCompany(record.company, storeName);
          if (storeName === "clients") {
            if (record.company) assertCompany(record.company, storeName);
            if (Array.isArray(record.companies)) record.companies.forEach((company) => assertCompany(company, storeName));
          }
          if (storeName === "userProfiles") {
            const userId = record.userId || record.user_id;
            assertDemoId(userId, "userProfiles.userId");
            if (record.roleId && record.role_id && record.roleId !== record.role_id) {
              throw new TypeError(`O perfil "${record.id}" contém referências de cargo inconsistentes.`);
            }
            const companies = record.companies;
            if (!Array.isArray(companies) || companies.length === 0) {
              throw new TypeError(`O perfil "${record.id}" precisa estar associado a pelo menos uma empresa.`);
            }
            companies.forEach((company) => assertCompany(company, "userProfiles"));
          }
        });
        idsByStore.set(storeName, ids);
      });

      const byId = (storeName) => new Map((snapshot[storeName] || []).map((record) => [record.id, record]));
      const clients = byId("clients");
      const catalog = byId("catalogItems");
      const orders = byId("orders");
      const wallets = byId("financialWallets");
      const transfers = byId("financialTransfers");
      const declarations = byId("financialDeclarations");
      const receivables = byId("receivables");
      const payables = byId("accountsPayable");
      const recurrences = byId("payableRecurrences");
      const payablePayments = byId("payablePayments");
      const reversedPayments = new Set();
      const roles = byId("roles");
      (snapshot.stockMovements || []).forEach((movement) => {
        const item = catalog.get(movement.catalogItemId);
        if (!item || item.company !== movement.company || !item.tracksStock || item.kind === "servico"
          || item.kind !== movement.itemKind || item.unit !== movement.unit) {
          throw new TypeError("Movimentação de estoque referencia item indisponível ou de outra empresa.");
        }
        if (!["entrada", "saida"].includes(movement.kind)
          || !Number.isFinite(movement.quantity) || movement.quantity <= 0
          || Math.abs(movement.quantity * 1000 - Math.round(movement.quantity * 1000)) > 0.000001
          || !Number.isFinite(movement.balanceAfter) || movement.balanceAfter < 0
          || typeof movement.reason !== "string" || !movement.reason.trim()
          || movement.reason.length > 500 || !movement.actorId || !movement.actorName) {
          throw new TypeError("Movimentação de estoque inválida.");
        }
      });
      const assertClient = (clientId, company, parentLabel) => {
        if (!clientId) return;
        const client = clients.get(clientId);
        if (!client) throw new TypeError(`${parentLabel} referencia cliente inexistente "${clientId}".`);
        if (client.company && client.company !== company) {
          throw new TypeError(`${parentLabel} e cliente pertencem a empresas diferentes.`);
        }
        if (Array.isArray(client.companies) && client.companies.length && !client.companies.includes(company)) {
          throw new TypeError(`${parentLabel} não pode usar o cliente associado a outra empresa.`);
        }
      };
      const assertOrder = (orderId, company, parentLabel) => {
        if (!orderId) return null;
        const order = orders.get(orderId);
        if (!order) throw new TypeError(`${parentLabel} referencia ordem inexistente "${orderId}".`);
        if (order.company !== company) throw new TypeError(`${parentLabel} e ordem pertencem a empresas diferentes.`);
        return order;
      };

      (snapshot.orders || []).forEach((order) => {
        assertClient(order.clientId, order.company, `Ordem "${order.id}"`);
        (Array.isArray(order.quoteItems) ? order.quoteItems : []).forEach((item) => {
          if (!item || !item.catalogItemId) return;
          const catalogItem = catalog.get(item.catalogItemId);
          if (!catalogItem) {
            throw new TypeError(`Ordem "${order.id}" referencia item de catálogo inexistente no orçamento.`);
          }
          if (catalogItem.company !== order.company) {
            throw new TypeError(`Ordem "${order.id}" referencia item de catálogo de outra empresa no orçamento.`);
          }
        });
        if (order.sourceQuoteId) {
          const sourceQuote = orders.get(order.sourceQuoteId);
          if (!sourceQuote) throw new TypeError(`Ordem "${order.id}" referencia orçamento inexistente "${order.sourceQuoteId}".`);
          if (sourceQuote.company !== order.company) {
            throw new TypeError(`Ordem "${order.id}" e orçamento de origem pertencem a empresas diferentes.`);
          }
          const sourceIsQuote = !sourceQuote.sourceQuoteId
            && (sourceQuote.status === "orcamento"
              || (Array.isArray(sourceQuote.quoteItems) && sourceQuote.quoteItems.length > 0));
          if (!sourceIsQuote) throw new TypeError(`A referência de origem da ordem "${order.id}" não é um orçamento.`);
        }
      });

      (snapshot.orderItems || []).forEach((item) => {
        const order = assertOrder(item.serviceOrderId, item.company, `Item de OS "${item.id}"`);
        if (item.catalogItemId) {
          const catalogItem = catalog.get(item.catalogItemId);
          if (!catalogItem) throw new TypeError(`Item de OS "${item.id}" referencia item de catálogo inexistente.`);
          if (catalogItem.company !== item.company || order.company !== item.company) {
            throw new TypeError(`Item de OS "${item.id}" referencia dados de outra empresa.`);
          }
        }
      });

      const transferFeeIds = new Set();
      (snapshot.financialTransactions || []).forEach((transaction) => {
        assertClient(transaction.clientId, transaction.company, `Movimentação "${transaction.id}"`);
        const order = assertOrder(transaction.serviceOrderId, transaction.company, `Movimentação "${transaction.id}"`);
        if (order && transaction.clientId && order.clientId && transaction.clientId !== order.clientId) {
          throw new TypeError(`Movimentação "${transaction.id}" está vinculada a clientes inconsistentes.`);
        }
        if (transaction.walletId) {
          const wallet = wallets.get(transaction.walletId);
          if (!wallet || wallet.company !== transaction.company || wallet.currency !== transaction.currency) {
            throw new TypeError(`Movimentação "${transaction.id}" referencia carteira incompatível.`);
          }
        }
        if (transaction.financialTransferId) {
          const transfer = transfers.get(transaction.financialTransferId);
          if (!transfer || transfer.transferType !== "transfer"
            || transfer.company !== transaction.company
            || transaction.kind !== "despesa"
            || transaction.walletId !== transfer.sourceWalletId
            || transaction.currency !== transfer.sourceCurrency
            || Math.round(Number(transaction.amount) * 100) !== Math.round(Number(transfer.feeAmount) * 100)
            || transaction.date !== transfer.transferDate
            || Number(transfer.feeAmount) <= 0
            || transferFeeIds.has(transfer.id)) {
            throw new TypeError(`Tarifa financeira "${transaction.id}" não corresponde à transferência vinculada.`);
          }
          transferFeeIds.add(transfer.id);
        }
        if (transaction.payablePaymentId) {
          const payment = payablePayments.get(transaction.payablePaymentId);
          const expected = payment && (transaction.payableFee === true ? payment.fee : payment.walletAmount);
          if (!payment || payment.company !== transaction.company || payment.walletId !== transaction.walletId
            || payment.walletCurrency !== transaction.currency || transaction.kind !== "despesa"
            || transaction.date !== payment.paymentDate || Number(expected) <= 0
            || (transaction.fxSnapshotRate || null) !== (payment.fxSnapshotRate || null)
            || (transaction.fxSnapshotEffectiveAt || "") !== (payment.fxSnapshotEffectiveAt || "")
            || Math.round(Number(transaction.amount) * 100) !== Math.round(Number(expected) * 100)) {
            throw new TypeError(`Movimentação "${transaction.id}" não corresponde ao pagamento vinculado.`);
          }
        }
        if (transaction.payableReversalOf) {
          const payment = payablePayments.get(transaction.payableReversalOf);
          if (!payment || transaction.payablePaymentId || transaction.financialTransferId
            || transaction.kind !== "receita" || transaction.company !== payment.company
            || transaction.walletId !== payment.walletId || transaction.currency !== payment.walletCurrency
            || Math.round(Number(transaction.amount) * 100) !== Math.round(Number(payment.walletAmount) * 100)
            || (transaction.fxSnapshotRate || null) !== (payment.fxSnapshotRate || null)
            || (transaction.fxSnapshotEffectiveAt || "") !== (payment.fxSnapshotEffectiveAt || "")
            || transaction.date < payment.paymentDate || !String(transaction.payableReversedByName || "").trim()
            || String(transaction.payableReversalReason || "").trim().length < 10
            || String(transaction.payableReversalReason || "").trim().length > 500
            || reversedPayments.has(payment.id)) {
            throw new TypeError(`Estorno "${transaction.id}" não corresponde ao pagamento vinculado.`);
          }
          assertDemoId(transaction.payableReversalRequestId, "financialTransactions.payableReversalRequestId");
          global.AceguaAccountsPayableRules.status(payables.get(payment.payableId), "0", transaction.date);
          reversedPayments.add(payment.id);
        }
      });

      const reversalSources = new Set();
      (snapshot.financialTransfers || []).forEach((transfer) => {
        const sourceWallet = wallets.get(transfer.sourceWalletId);
        const destinationWallet = wallets.get(transfer.destinationWalletId);
        const sourceCents = Math.round(Number(transfer.sourceAmount) * 100);
        const destinationCents = Math.round(Number(transfer.destinationAmount) * 100);
        const feeCents = Math.round(Number(transfer.feeAmount || 0) * 100);
        const hasCentPrecision = (amount) => Number.isFinite(Number(amount))
          && Math.abs(Math.round(Number(amount) * 100) - Number(amount) * 100) < 0.000001;
        if (!sourceWallet || !destinationWallet
          || sourceWallet.company !== transfer.company
          || destinationWallet.company !== transfer.company
          || sourceWallet.currency !== transfer.sourceCurrency
          || destinationWallet.currency !== transfer.destinationCurrency
          || sourceWallet.id === destinationWallet.id) {
          throw new TypeError(`Transferência "${transfer.id}" referencia carteiras incompatíveis.`);
        }
        if (sourceCents <= 0 || destinationCents <= 0
          || !hasCentPrecision(transfer.sourceAmount)
          || !hasCentPrecision(transfer.destinationAmount)
          || feeCents < 0
          || !hasCentPrecision(transfer.feeAmount || 0)
          || !/^\d{4}-\d{2}-\d{2}$/.test(transfer.transferDate || "")
          || !["completed", "reversed"].includes(transfer.status)
          || !["transfer", "reversal"].includes(transfer.transferType)
          || typeof transfer.requestId !== "string"
          || !transfer.requestId.trim()) {
          throw new TypeError(`Transferência "${transfer.id}" contém valores ou estado inválidos.`);
        }
        if (transfer.fxRateOverridden
          ? String(transfer.fxOverrideReason || "").trim().length < 10
            || String(transfer.fxOverrideReason || "").length > 500
          : Boolean(transfer.fxOverrideReason)) {
          throw new TypeError(`Transferência "${transfer.id}" contém uma justificativa cambial inválida.`);
        }
        if (transfer.sourceCurrency === transfer.destinationCurrency) {
          if (transfer.transferType === "transfer" && sourceCents !== destinationCents
            || transfer.fxSnapshotRate !== null && transfer.fxSnapshotRate !== undefined
            || transfer.fxSnapshotEffectiveAt
            || transfer.fxRateOverridden) {
            throw new TypeError(`Transferência "${transfer.id}" contém câmbio incompatível com as moedas.`);
          }
        } else {
          const rate = Number(transfer.fxSnapshotRate);
          if (!Number.isFinite(rate) || rate <= 0
            || !/^\d{4}-\d{2}-\d{2}$/.test(transfer.fxSnapshotEffectiveAt || "")) {
            throw new TypeError(`Transferência "${transfer.id}" não contém snapshot cambial válido.`);
          }
          if (transfer.transferType === "transfer") {
            const expectedCents = transfer.sourceCurrency === "BRL"
              ? Math.round(sourceCents * rate)
              : Math.round(sourceCents / rate);
            if (expectedCents !== destinationCents) {
              throw new TypeError(`Transferência "${transfer.id}" não corresponde à cotação registrada.`);
            }
          }
        }

        if (transfer.transferType === "transfer") {
          if (transfer.reversalOf) {
            throw new TypeError(`Transferência original "${transfer.id}" não pode apontar para outro estorno.`);
          }
          if (transfer.status === "reversed" && (!transfer.reversalId
            || String(transfer.reversalReason || "").trim().length < 10
            || String(transfer.reversalReason || "").length > 500)) {
            throw new TypeError(`Transferência "${transfer.id}" foi estornada sem trilha de auditoria.`);
          }
          if (transfer.status === "completed" && transfer.reversalId) {
            throw new TypeError(`Transferência "${transfer.id}" contém um estorno sem atualizar seu estado.`);
          }
        } else {
          const original = transfers.get(transfer.reversalOf);
          if (!original || original.transferType !== "transfer"
            || original.status !== "reversed"
            || original.reversalId !== transfer.id
            || original.company !== transfer.company
            || transfer.sourceWalletId !== original.destinationWalletId
            || transfer.destinationWalletId !== original.sourceWalletId
            || transfer.sourceCurrency !== original.destinationCurrency
            || transfer.destinationCurrency !== original.sourceCurrency
            || sourceCents !== Math.round(Number(original.destinationAmount) * 100)
            || destinationCents !== Math.round(Number(original.sourceAmount) * 100)
            || feeCents !== 0
            || transfer.reversalReason !== original.reversalReason) {
            throw new TypeError(`Estorno "${transfer.id}" não corresponde à transferência original.`);
          }
          if (reversalSources.has(transfer.reversalOf)) {
            throw new TypeError(`A transferência "${transfer.reversalOf}" possui estornos duplicados.`);
          }
          reversalSources.add(transfer.reversalOf);
        }
      });
      (snapshot.financialTransfers || []).forEach((transfer) => {
        if (transfer.transferType === "transfer" && transfer.status === "reversed"
          && !reversalSources.has(transfer.id)) {
          throw new TypeError(`A transferência "${transfer.id}" não possui registro de estorno correspondente.`);
        }
        if (transfer.transferType === "transfer"
          && (Number(transfer.feeAmount) > 0) !== transferFeeIds.has(transfer.id)) {
          throw new TypeError(`A tarifa da transferência "${transfer.id}" não está registrada separadamente.`);
        }
      });

      (snapshot.financialDeclarations || []).forEach((declaration) => {
        assertClient(declaration.clientId, declaration.company, `Declaração "${declaration.id}"`);
        const order = assertOrder(declaration.serviceOrderId, declaration.company, `Declaração "${declaration.id}"`);
        if (order && declaration.clientId && order.clientId && declaration.clientId !== order.clientId) {
          throw new TypeError(`Declaração "${declaration.id}" está vinculada a clientes inconsistentes.`);
        }
      });

      (snapshot.receivables || []).forEach((receivable) => {
        const declaration = declarations.get(receivable.declarationId);
        if (!declaration) throw new TypeError(`Recebível "${receivable.id}" referencia declaração inexistente.`);
        if (declaration.company !== receivable.company) {
          throw new TypeError(`Recebível "${receivable.id}" e declaração pertencem a empresas diferentes.`);
        }
        assertClient(receivable.clientId, receivable.company, `Recebível "${receivable.id}"`);
        const order = assertOrder(receivable.serviceOrderId, receivable.company, `Recebível "${receivable.id}"`);
        if (order && receivable.clientId && order.clientId && receivable.clientId !== order.clientId) {
          throw new TypeError(`Recebível "${receivable.id}" está vinculado a clientes inconsistentes.`);
        }
      });

      (snapshot.receivablePayments || []).forEach((payment) => {
        const receivable = receivables.get(payment.receivableId);
        if (!receivable) throw new TypeError(`Pagamento "${payment.id}" referencia recebível inexistente.`);
        if (receivable.company !== payment.company) {
          throw new TypeError(`Pagamento "${payment.id}" e recebível pertencem a empresas diferentes.`);
        }
        if (payment.walletId) {
          const wallet = wallets.get(payment.walletId);
          if (!wallet || wallet.company !== payment.company || wallet.currency !== "BRL") {
            throw new TypeError(`Pagamento "${payment.id}" referencia carteira incompatível.`);
          }
        }
        if (payment.requestId) assertDemoId(payment.requestId, "receivablePayments.requestId");
      });

      const payableTotals = new Map();
      (snapshot.payableRecurrences || []).forEach((recurrence) => {
        assertClient(recurrence.supplierId, recurrence.company, `Recorrência "${recurrence.id}"`);
        if (!["weekly", "monthly", "yearly"].includes(recurrence.frequency)
          || !["active", "paused", "cancelled"].includes(recurrence.status)
          || !Number.isSafeInteger(recurrence.nextIndex) || recurrence.nextIndex < 1
          || recurrence.nextIndex > 12000 || !String(recurrence.createdByName || "").trim()
          || !Array.isArray(recurrence.history)) {
          throw new TypeError(`Recorrência "${recurrence.id}" é inválida.`);
        }
        const rules = global.AceguaAccountsPayableRules;
        rules.status({ ...recurrence, dueDate: recurrence.startDate, cancelled: false }, "0", recurrence.startDate);
        if (recurrence.endDate) {
          rules.status({ ...recurrence, dueDate: recurrence.endDate, cancelled: false }, "0", recurrence.endDate);
          if (recurrence.endDate < recurrence.startDate) throw new TypeError("Fim da recorrência anterior ao início.");
        }
        if (!String(recurrence.description || "").trim() || !String(recurrence.category || "").trim()
          || !["BRL", "UYU"].includes(recurrence.currency)) throw new TypeError(`Recorrência "${recurrence.id}" é inválida.`);
      });
      (snapshot.accountsPayable || []).forEach((account) => {
        assertClient(account.supplierId, account.company, `Conta a pagar "${account.id}"`);
        if (!String(account.description || "").trim() || !String(account.category || "").trim()
          || !["BRL", "UYU"].includes(account.currency) || !Number.isFinite(Number(account.amount))
          || Number(account.amount) <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(account.dueDate || "")
          || typeof account.cancelled !== "boolean") {
          throw new TypeError(`Conta a pagar "${account.id}" é inválida.`);
        }
        if (!global.AceguaAccountsPayableRules) throw new Error("As regras de contas a pagar não foram carregadas.");
        global.AceguaAccountsPayableRules.status(account, "0", account.dueDate);
        if (account.recurrenceId) {
          const recurrence = recurrences.get(account.recurrenceId);
          if (!recurrence || recurrence.company !== account.company || !Number.isSafeInteger(account.recurrenceIndex)
            || account.recurrenceIndex < 0 || account.recurrenceIndex >= recurrence.nextIndex
            || account.recurrenceDate !== global.AceguaAccountsPayableRules.occurrenceDate(recurrence.startDate, recurrence.frequency, account.recurrenceIndex)) {
            throw new TypeError(`Conta "${account.id}" referencia uma recorrência inválida.`);
          }
        }
      });
      (snapshot.payablePayments || []).forEach((payment) => {
        const account = payables.get(payment.payableId);
        const wallet = wallets.get(payment.walletId);
        const postings = (snapshot.financialTransactions || [])
          .filter((entry) => entry.payablePaymentId === payment.id);
        if (!account || !wallet || account.company !== payment.company || wallet.company !== payment.company
          || wallet.currency !== payment.walletCurrency || Number(payment.principal) <= 0
          || postings.filter((entry) => entry.payableFee !== true).length !== 1
          || postings.filter((entry) => entry.payableFee === true).length !== (Number(payment.fee) > 0 ? 1 : 0)) {
          throw new TypeError(`Pagamento "${payment.id}" é incompatível com a conta, carteira ou movimentações.`);
        }
        assertDemoId(payment.requestId, "payablePayments.requestId");
        global.AceguaAccountsPayableRules.status(account, "0", payment.paymentDate);
        const quote = global.AceguaAccountsPayableRules.paymentQuote({
          accountCurrency: account.currency, walletCurrency: wallet.currency,
          balance: String(account.amount), principal: payment.principal,
          interest: payment.interest, discount: payment.discount, fee: payment.fee,
          rate: account.currency !== wallet.currency ? String(payment.fxSnapshotRate) : null,
          conversionReason: payment.conversionReason,
        });
        if (quote.walletAmount !== payment.walletAmount || quote.fee !== payment.fee
          || !payment.paymentMethod || !payment.createdByName
          || (wallet.currency === "UYU" && (!Number.isFinite(Number(payment.fxSnapshotRate))
            || Number(payment.fxSnapshotRate) <= 0))
          || (payment.fxSnapshotRate && (!payment.fxSnapshotEffectiveAt
            || payment.fxSnapshotEffectiveAt > payment.paymentDate))) {
          throw new TypeError(`Pagamento "${payment.id}" contém valores ou snapshot cambial inválidos.`);
        }
        if (!reversedPayments.has(payment.id)) {
          payableTotals.set(account.id, (payableTotals.get(account.id) || 0) + Math.round(Number(payment.principal) * 100));
        }
      });
      (snapshot.accountsPayable || []).forEach((account) => {
        if ((payableTotals.get(account.id) || 0) > Math.round(Number(account.amount) * 100)) {
          throw new TypeError(`Pagamentos excedem o saldo da conta "${account.id}".`);
        }
      });

      (snapshot.completionOverrides || []).forEach((entry) => {
        assertOrder(entry.serviceOrderId, entry.company, `Exceção de conclusão "${entry.id}"`);
      });

      const reconciliationKeys = new Set();
      (snapshot.financialReconciliations || []).forEach((entry) => {
        const wallet = wallets.get(entry.walletId);
        const key = `${entry.walletId}|${entry.periodStart}|${entry.periodEnd}`;
        if (!entry.id || !COMPANIES.has(entry.company) || !wallet || wallet.company !== entry.company
          || !/^\d{4}-\d{2}-\d{2}$/.test(entry.periodStart || "")
          || !/^\d{4}-\d{2}-\d{2}$/.test(entry.periodEnd || "")
          || entry.periodStart > entry.periodEnd || !["open", "reconciled"].includes(entry.status)
          || !Array.isArray(entry.matchedMovementIds) || !Array.isArray(entry.history)
          || !Number.isFinite(Number(entry.statementOpening))
          || !Number.isFinite(Number(entry.statementClosing))
          || reconciliationKeys.has(key)) {
          throw new TypeError(`Conciliação financeira "${entry.id}" inválida.`);
        }
        reconciliationKeys.add(key);
      });

      const closureKeys = new Set();
      (snapshot.financialPeriodClosures || []).forEach((entry) => {
        const key = `${entry.company}|${entry.periodStart}`;
        if (!entry.id || !COMPANIES.has(entry.company)
          || !/^\d{4}-\d{2}-01$/.test(entry.periodStart || "")
          || !/^\d{4}-\d{2}-\d{2}$/.test(entry.periodEnd || "")
          || !["closed", "reopened"].includes(entry.status)
          || !entry.snapshot || typeof entry.snapshot !== "object" || Array.isArray(entry.snapshot)
          || !Array.isArray(entry.history) || closureKeys.has(key)) {
          throw new TypeError(`Fechamento financeiro "${entry.id}" inválido ou duplicado.`);
        }
        closureKeys.add(key);
      });

      (snapshot.userProfiles || []).forEach((profile) => {
        const roleId = profile.roleId || profile.role_id;
        if (!roleId || !roles.has(roleId)) {
          throw new TypeError(`Perfil "${profile.id}" referencia cargo inexistente.`);
        }
      });
    }

    async function readCollection(collection, defaults = [], readOptions = {}) {
      const storeName = storeForCollection(collection);
      if (storeName === "orders") return readOrders(readOptions);
      const snapshot = await readSnapshot(`leitura de ${storeName}`);
      return filterByCompany(storeName, snapshot[storeName], readOptions.company);
    }

    async function readOrders(readOptions = {}) {
      const snapshot = await readSnapshot("leitura de ordens e itens");
      const selectedOrders = filterByCompany("orders", snapshot.orders, readOptions.company);
      const selectedOrderIds = new Set(selectedOrders.map((order) => order.id));
      const itemsByOrder = new Map();
      snapshot.orderItems
        .filter((item) => selectedOrderIds.has(item.serviceOrderId))
        .forEach((item) => {
          if (!itemsByOrder.has(item.serviceOrderId)) itemsByOrder.set(item.serviceOrderId, []);
          const { company, ...appItem } = item;
          itemsByOrder.get(item.serviceOrderId).push(appItem);
        });
      return selectedOrders.map((order) => ({
        ...order,
        serviceOrderItems: itemsByOrder.get(order.id) || [],
      }));
    }

    async function saveCollection(collection, records, change, options = {}) {
      const storeName = storeForCollection(collection);
      if (!Array.isArray(records)) throw makeStorageError(`gravação de ${storeName}`, new TypeError("A coleção precisa ser uma lista."), [storeName]);
      if (storeName === "orders") {
        const companyScope = options.companyScope || change && change.companyScope;
        if (change && change.deletedId) return deleteOrder(change.deletedId, records, companyScope);
        return saveOrders(change && change.record ? change.record : null, Boolean(change && change.isUpdate), records, companyScope);
      }
      return writeSnapshot(`gravação de ${storeName}`, [storeName], (snapshot) => {
        const existingRecords = snapshot[storeName];
        if (storeName === "clients" && change && Array.isArray(change.importRecords)) {
          if (!global.AceguaClientImport || !change.importRecords.length) throw new TypeError("Importação de clientes inválida.");
          const scope = normalizeCompanyScope(options.companyScope || change.companyScope);
          const merged = [...existingRecords];
          change.importRecords.forEach((record) => {
            assertDemoId(record.id, storeName);
            assertCompany(record.company, storeName);
            if (!scope || !scope.has(record.company) || record.isActive !== false
              || global.AceguaClientImport.validate(record).length
              || merged.some((existing) => existing.id === record.id
                || companyMatches(storeName, existing, record.company) && global.AceguaClientImport.duplicate(record, existing))) {
              throw new TypeError("Importação inválida ou cliente possivelmente duplicado; atualize e revise a prévia.");
            }
            merged.push(record);
          });
          snapshot[storeName] = merged;
        } else if (change && change.deletedId) {
          const existing = existingRecords.find((record) => record.id === change.deletedId);
          if (!existing) {
            throw new TypeError(`Não existe registro "${change.deletedId}" em "${storeName}" para excluir.`);
          }
          const scope = normalizeCompanyScope(options.companyScope || change.companyScope);
          if (scope && (COMPANY_SCOPED_STORES.has(storeName) || storeName === "clients")
            && !Array.from(scope).some((company) => companyMatches(storeName, existing, company))) {
            throw new TypeError(`O registro "${change.deletedId}" está fora do escopo de empresa atual.`);
          }
          snapshot[storeName] = existingRecords.filter((record) => record.id !== change.deletedId);
        } else if (change && change.record) {
          const id = change.record.id;
          assertDemoId(id, storeName);
          const exists = existingRecords.some((record) => record.id === id);
          if (change.isUpdate && !exists) throw new TypeError(`Não existe registro "${id}" em "${storeName}" para atualizar.`);
          if (!change.isUpdate && exists) throw new TypeError(`O registro "${id}" já existe em "${storeName}".`);
          const scope = normalizeCompanyScope(options.companyScope || change.companyScope);
          if (scope && (COMPANY_SCOPED_STORES.has(storeName) || storeName === "clients")) {
            const existing = existingRecords.find((record) => record.id === id);
            const isInScope = (record) => Array.from(scope)
              .some((company) => companyMatches(storeName, record, company));
            if (!isInScope(change.record) || existing && !isInScope(existing)) {
              throw new TypeError(`O registro "${id}" está fora do escopo de empresa atual.`);
            }
          }
          snapshot[storeName] = change.isUpdate
            ? existingRecords.map((record) => record.id === id ? change.record : record)
            : [...existingRecords, change.record];
        } else {
          snapshot[storeName] = mergeCompanyScopedRecords(
            storeName,
            existingRecords,
            records,
            options.companyScope || change && change.companyScope,
          );
        }
        return true;
      });
    }

    async function saveOrders(order, isNew = false, currentOrders, companyScope) {
      return writeSnapshot("gravação de ordens e itens", ["orders", "orderItems"], (snapshot) => {
        if (Array.isArray(currentOrders)) {
          if (order && isNew && snapshot.orders.some((record) => record.id === order.id)) {
            throw new TypeError(`A ordem "${order.id}" já existe.`);
          }
          if (order && !isNew && !snapshot.orders.some((record) => record.id === order.id)) {
            throw new TypeError(`A ordem "${order.id}" não existe para atualização.`);
          }
          const scope = normalizeCompanyScope(companyScope);
          const scopedOrders = scope
            ? hydrateOrders(snapshot).filter((record) => !scope.has(record.company))
            : [];
          if (scope && currentOrders.some((record) => !scope.has(record.company))) {
            throw new TypeError("A gravação de ordens contém registros fora do escopo de empresa atual.");
          }
          replaceOrders(snapshot, [...scopedOrders, ...currentOrders]);
          return true;
        }
        if (!order || typeof order !== "object") {
          throw new TypeError("A gravação precisa receber a ordem ou a lista completa de ordens.");
        }
        const prepared = prepareOrder(order);
        const scope = normalizeCompanyScope(companyScope);
        const existingOrder = snapshot.orders.find((record) => record.id === order.id);
        if (scope && (!scope.has(order.company) || existingOrder && !scope.has(existingOrder.company))) {
          throw new TypeError(`A ordem "${order.id}" está fora do escopo de empresa atual.`);
        }
        const exists = snapshot.orders.some((record) => record.id === order.id);
        if (isNew && exists) throw new TypeError(`A ordem "${order.id}" já existe.`);
        if (!isNew && !exists) throw new TypeError(`A ordem "${order.id}" não existe para atualização.`);
        if (!isNew) {
          const submittedItems = new Map(prepared.orderItems.map((item) => [item.id, item]));
          for (const previous of snapshot.orderItems.filter((item) => item.serviceOrderId === order.id)) {
            const submitted = submittedItems.get(previous.id);
            if (!submitted || Number(submitted.executedQuantity || 0) !== Number(previous.executedQuantity || 0)
              || submitted.status !== previous.status || (submitted.notes || "") !== (previous.notes || "")) {
              throw new TypeError("Os itens da OS foram alterados em outra aba. Recarregue antes de salvar.");
            }
          }
        }
        snapshot.orders = isNew
          ? [...snapshot.orders, prepared.storedOrder]
          : snapshot.orders.map((record) => record.id === order.id ? prepared.storedOrder : record);
        snapshot.orderItems = [
          ...snapshot.orderItems.filter((item) => item.serviceOrderId !== order.id),
          ...prepared.orderItems,
        ];
        return true;
      });
    }

    async function deleteOrder(id, remainingOrders, companyScope) {
      return writeSnapshot("exclusão de ordem e itens", ["orders", "orderItems"], (snapshot) => {
        if (!snapshot.orders.some((record) => record.id === id)) {
          throw new TypeError(`A ordem "${id}" não existe para exclusão.`);
        }
        const scope = normalizeCompanyScope(companyScope);
        const existingOrder = snapshot.orders.find((record) => record.id === id);
        if (scope && !scope.has(existingOrder.company)) {
          throw new TypeError(`A ordem "${id}" está fora do escopo de empresa atual.`);
        }
        if (Array.isArray(remainingOrders)) {
          if (remainingOrders.some((record) => record.id === id)) {
            throw new TypeError(`A lista após exclusão ainda contém a ordem "${id}".`);
          }
          const retainedOrders = scope
            ? hydrateOrders(snapshot).filter((record) => !scope.has(record.company))
            : [];
          if (scope && remainingOrders.some((record) => !scope.has(record.company))) {
            throw new TypeError("A gravação de ordens contém registros fora do escopo de empresa atual.");
          }
          replaceOrders(snapshot, [...retainedOrders, ...remainingOrders]);
        } else {
          snapshot.orders = snapshot.orders.filter((record) => record.id !== id);
          snapshot.orderItems = snapshot.orderItems.filter((item) => item.serviceOrderId !== id);
        }
        return true;
      });
    }

    async function saveCollectionsAtomically(collections, options = {}) {
      if (!collections || typeof collections !== "object" || Array.isArray(collections)) {
        throw makeStorageError("gravação financeira agrupada", new TypeError("Informe as coleções a gravar."), STORE_NAMES);
      }
      const storeNames = [];
      const replacements = [];
      Object.entries(collections).forEach(([collection, records]) => {
        const storeName = storeForCollection(collection);
        if (!Array.isArray(records)) throw new TypeError(`A coleção "${collection}" precisa ser uma lista.`);
        if (!storeNames.includes(storeName)) storeNames.push(storeName);
        replacements.push({ storeName, records });
      });
      const companyScope = normalizeCompanyScope(options.companyScope);
      return writeSnapshot("gravação agrupada de coleções", storeNames, (snapshot) => {
        replacements.forEach(({ storeName, records }) => {
          if (storeName === "orders") {
            const retainedOrders = companyScope
              ? hydrateOrders(snapshot).filter((record) => !companyScope.has(record.company))
              : [];
            if (companyScope && records.some((record) => !companyScope.has(record.company))) {
              throw new TypeError("A gravação agrupada de ordens contém registros fora do escopo atual.");
            }
            replaceOrders(snapshot, [...retainedOrders, ...records]);
          } else {
            snapshot[storeName] = mergeCompanyScopedRecords(
              storeName,
              snapshot[storeName],
              records,
              companyScope,
            );
          }
        });
        return true;
      });
    }

    function stockProfile(snapshot, actorId, scope, permission) {
      assertDemoId(actorId, "stock.actorId");
      const profile = snapshot.userProfiles.find((entry) => (entry.userId || entry.user_id) === actorId);
      const role = profile && snapshot.roles.find((entry) => entry.id === (profile.roleId || profile.role_id));
      if (!profile || !Array.isArray(profile.companies) || !scope
        || Array.from(scope).some((company) => !profile.companies.includes(company))
        || !role || !role.permissions || role.permissions["stock.view"] !== true
        || permission === "stock.move" && role.permissions["stock.move"] !== true) {
        throw new TypeError("Perfil sem permissão para acessar o estoque desta empresa.");
      }
      return profile;
    }

    async function listStockBalances(options = {}) {
      const scope = normalizeCompanyScope(options.companyScope);
      const snapshot = await readSnapshot("leitura de saldos de estoque");
      stockProfile(snapshot, options.actorId, scope, "stock.view");
      return snapshot.catalogItems.filter((item) => item.tracksStock && scope.has(item.company))
        .map((item) => ({
          catalogItemId: item.id, company: item.company, name: item.name, unit: item.unit, itemKind: item.kind,
          isActive: item.isActive !== false, isDeleted: Boolean(item.deletedAt), minimumStock: item.minimumStock ?? null,
          quantity: snapshot.stockMovements.filter((entry) => entry.catalogItemId === item.id)
            .reduce((sum, entry) => sum + (entry.kind === "entrada" ? 1 : -1) * Math.round(entry.quantity * 1000), 0) / 1000,
        }));
    }

    async function archiveCatalogItem(input, options = {}) {
      const scope = normalizeCompanyScope(options.companyScope);
      return writeSnapshot("exclusão de item do catálogo", ["catalogItems"], (snapshot) => {
        const profile = snapshot.userProfiles.find((entry) => (entry.userId || entry.user_id) === input.actorId);
        const item = snapshot.catalogItems.find((entry) => entry.id === input.id);
        if (!profile || profile.email !== "coordenacao@demo.invalid" || !item || !scope
          || !scope.has(item.company) || !Array.isArray(profile.companies) || !profile.companies.includes(item.company)) {
          throw new TypeError("Somente Developer pode excluir itens do catálogo.");
        }
        if (item.deletedAt) throw new TypeError("Item de catálogo indisponível.");
        const movements = snapshot.stockMovements.filter((entry) => entry.catalogItemId === item.id);
        const quantity = movements.reduce((sum, entry) =>
          sum + (entry.kind === "entrada" ? 1 : -1) * Math.round(entry.quantity * 1000), 0);
        if (quantity !== 0) throw new TypeError("O saldo de estoque deve ser zero antes de excluir o item.");
        if (snapshot.orderItems.some((orderItem) => orderItem.catalogItemId === item.id
          && movements.filter((entry) => entry.serviceOrderItemId === orderItem.id)
            .reduce((sum, entry) => sum + (entry.kind === "saida" ? 1 : -1) * Math.round(entry.quantity * 1000), 0) > 0)) {
          throw new TypeError("O item possui material baixado em ordens de serviço; uma devolução poderia gerar saldo.");
        }
        if (snapshot.purchaseListItems.some((purchase) => purchase.catalogItemId === item.id
          && !purchase.removedAt && purchase.status === "pending")) {
          throw new TypeError("Conclua ou exclua a compra pendente vinculada antes de excluir o item.");
        }
        item.isActive = false;
        item.deletedAt = new Date().toISOString();
        return item;
      });
    }

    async function listPurchaseItems(options = {}) {
      const scope = normalizeCompanyScope(options.companyScope);
      const snapshot = await readSnapshot("leitura da lista de compras");
      stockProfile(snapshot, options.actorId, scope, "stock.view");
      return snapshot.purchaseListItems.filter((item) => scope.has(item.company) && !item.removedAt);
    }

    async function addPurchaseItem(input, options = {}) {
      const scope = normalizeCompanyScope(options.companyScope);
      if (!input || !scope || !scope.has(input.company)) throw new TypeError("Item fora do escopo de empresa atual.");
      assertDemoId(input.id, "purchaseListItems.id");
      const name = typeof input.name === "string" ? input.name.trim() : "";
      const unit = typeof input.unit === "string" ? input.unit.trim() : "";
      const notes = typeof input.notes === "string" ? input.notes.trim() : "";
      const quantity = input.quantity;
      if (!["produto", "material", "ferramenta"].includes(input.itemKind)
        || !name || name.length > 200 || !unit || unit.length > 30 || notes.length > 500
        || typeof quantity !== "number" || !Number.isFinite(quantity) || quantity <= 0 || quantity > 999999999.999
        || Math.abs(quantity * 1000 - Math.round(quantity * 1000)) > 0.000001) {
        throw new TypeError("Item de compra inválido.");
      }
      return writeSnapshot("adição à lista de compras", ["purchaseListItems"], (snapshot) => {
        const profile = stockProfile(snapshot, input.actorId, scope, "stock.move");
        if (snapshot.purchaseListItems.some((item) => item.id === input.id)) throw new TypeError("Item de compra já cadastrado.");
        const role = snapshot.roles.find((entry) => entry.id === (profile.roleId || profile.role_id));
        const catalogItem = input.catalogItemId
          ? snapshot.catalogItems.find((item) => item.id === input.catalogItemId && item.company === input.company)
          : null;
        if (input.catalogItemId && (!role || !role.permissions || role.permissions["catalog.view"] !== true
          || !catalogItem || !catalogItem.tracksStock || catalogItem.isActive === false
          || catalogItem.kind !== input.itemKind || catalogItem.unit !== unit)) {
          throw new TypeError("O item vinculado precisa estar ativo e corresponder à empresa, categoria e unidade.");
        }
        const item = { id: input.id, company: input.company, name: catalogItem ? catalogItem.name : name, quantity,
          unit: catalogItem ? catalogItem.unit : unit, notes,
          itemKind: catalogItem ? catalogItem.kind : input.itemKind, catalogItemId: catalogItem ? catalogItem.id : null,
          receivedQuantity: 0, revision: 0, status: "pending", createdAt: new Date().toISOString() };
        snapshot.purchaseListItems.push(item);
        return item;
      });
    }

    async function setPurchaseItemStatus(input, options = {}) {
      const scope = normalizeCompanyScope(options.companyScope);
      if (!input || !scope || input.status !== "pending" || input.expectedStatus !== "purchased") throw new TypeError("Situação de compra inválida.");
      return writeSnapshot("situação de compra", ["purchaseListItems"], (snapshot) => {
        stockProfile(snapshot, input.actorId, scope, "stock.move");
        const item = snapshot.purchaseListItems.find((entry) => entry.id === input.id && scope.has(entry.company));
        if (!item || item.removedAt) throw new TypeError("Item não encontrado nesta empresa.");
        if (item.status !== input.expectedStatus) throw new TypeError("A situação mudou em outra aba. Atualize a lista.");
        if (Number(item.receivedQuantity || 0) !== 0) throw new TypeError("Compras recebidas não podem ser reabertas.");
        item.status = input.status;
        item.revision = (item.revision || 0) + 1;
        return item;
      });
    }

    async function editPurchaseItem(input, options = {}) {
      const scope = normalizeCompanyScope(options.companyScope);
      if (!input || !scope || !scope.has(input.company)) throw new TypeError("Item fora do escopo de empresa atual.");
      const name = typeof input.name === "string" ? input.name.trim() : "";
      const unit = typeof input.unit === "string" ? input.unit.trim() : "";
      const notes = typeof input.notes === "string" ? input.notes.trim() : "";
      const quantity = input.quantity;
      if (!["produto", "material", "ferramenta"].includes(input.itemKind)
        || !name || name.length > 200 || !unit || unit.length > 30 || notes.length > 500
        || typeof quantity !== "number" || !Number.isFinite(quantity) || quantity <= 0 || quantity > 999999999.999
        || Math.abs(quantity * 1000 - Math.round(quantity * 1000)) > 0.000001) {
        throw new TypeError("Item de compra inválido.");
      }
      return writeSnapshot("edição de compra", ["purchaseListItems"], (snapshot) => {
        stockProfile(snapshot, input.actorId, scope, "stock.move");
        const item = snapshot.purchaseListItems.find((entry) => entry.id === input.id && scope.has(entry.company));
        if (!item || item.removedAt) throw new TypeError("Item não encontrado nesta empresa.");
        if (!Number.isInteger(input.revision) || (item.revision || 0) !== input.revision) throw new TypeError("A compra foi alterada. Atualize a lista.");
        const received = item.receivedQuantity || 0;
        if (Math.round(quantity * 1000) < Math.round(received * 1000)) throw new TypeError("Quantidade menor que a já recebida.");
        if (item.catalogItemId && (input.company !== item.company || input.itemKind !== item.itemKind
          || unit !== item.unit || name !== item.name)) {
          throw new TypeError("Os dados de um item vinculado ao catálogo não podem ser alterados.");
        }
        if (received && (input.company !== item.company || input.itemKind !== item.itemKind || unit !== item.unit)) {
          throw new TypeError("Empresa, tipo e unidade não podem ser alterados após recebimento.");
        }
        Object.assign(item, { company: input.company, name, unit, notes, quantity, itemKind: input.itemKind,
          revision: (item.revision || 0) + 1 });
        if (received) item.status = quantity === received ? "purchased" : "pending";
        return item;
      });
    }

    async function removePurchaseItem(input, options = {}) {
      const scope = normalizeCompanyScope(options.companyScope);
      if (!input || !scope) throw new TypeError("Item de compra inválido.");
      return writeSnapshot("remoção de compra", ["purchaseListItems"], (snapshot) => {
        stockProfile(snapshot, input.actorId, scope, "stock.move");
        const item = snapshot.purchaseListItems.find((entry) => entry.id === input.id && scope.has(entry.company));
        if (!item || item.removedAt) throw new TypeError("Item não encontrado nesta empresa.");
        if (!Number.isInteger(input.revision) || (item.revision || 0) !== input.revision) throw new TypeError("A compra foi alterada. Atualize a lista.");
        item.removedAt = new Date().toISOString();
        item.revision = (item.revision || 0) + 1;
        return item;
      });
    }

    async function receivePurchaseItem(input, options = {}) {
      const scope = normalizeCompanyScope(options.companyScope);
      if (!input || !scope) throw new TypeError("Recebimento inválido.");
      assertDemoId(input.requestId, "stockMovements.id");
      const quantity = input.quantity;
      if (typeof quantity !== "number" || !Number.isFinite(quantity) || quantity <= 0
        || quantity > 999999999.999 || Math.abs(quantity * 1000 - Math.round(quantity * 1000)) > 0.000001) {
        throw new TypeError("Quantidade de recebimento inválida.");
      }
      const unitCost = input.unitCost;
      if (typeof unitCost !== "number" || !Number.isFinite(unitCost) || unitCost < 0
        || unitCost > 9999999999.99 || Math.abs(unitCost * 100 - Math.round(unitCost * 100)) > 0.000001) {
        throw new TypeError("Valor unitário inválido.");
      }
      return writeSnapshot("recebimento de compra", ["purchaseListItems", "stockMovements", "catalogItems"], (snapshot) => {
        const profile = stockProfile(snapshot, input.actorId, scope, "stock.move");
        const purchase = snapshot.purchaseListItems.find((entry) => entry.id === input.purchaseId && scope.has(entry.company));
        if (!purchase) throw new TypeError("Compra indisponível nesta empresa.");
        const existing = snapshot.stockMovements.find((entry) => entry.id === input.requestId);
        if (existing) {
          if (existing.purchaseItemId !== purchase.id || existing.catalogItemId !== input.catalogItemId
            || existing.quantity !== quantity || existing.unitCost !== unitCost || existing.actorId !== input.actorId) {
            throw new TypeError("Identificador de recebimento já utilizado.");
          }
          return { [NO_WRITE]: true, value: purchase };
        }
        if (purchase.removedAt) throw new TypeError("Item removido da lista de compras.");
        const received = Number(purchase.receivedQuantity || 0);
        if (purchase.status !== "pending" || Math.round(quantity * 1000) > Math.round((purchase.quantity - received) * 1000)) {
          throw new TypeError("Quantidade supera o saldo pendente ou a compra já foi concluída.");
        }
        const item = snapshot.catalogItems.find((entry) => entry.id === input.catalogItemId && entry.company === purchase.company);
        if (!item || !item.tracksStock || item.isActive === false
          || !["produto", "material", "ferramenta"].includes(item.kind)
          || item.unit !== purchase.unit || purchase.itemKind && item.kind !== purchase.itemKind
          || purchase.catalogItemId && purchase.catalogItemId !== item.id) {
          throw new TypeError("Selecione um item ativo da mesma empresa, categoria e unidade.");
        }
        const balance = snapshot.stockMovements.filter((entry) => entry.catalogItemId === item.id)
          .reduce((sum, entry) => sum + (entry.kind === "entrada" ? 1 : -1) * Math.round(entry.quantity * 1000), 0);
        const next = balance + Math.round(quantity * 1000);
        if (next > 999999999999) throw new TypeError("Saldo de estoque excede o limite.");
        snapshot.stockMovements.push({
          id: input.requestId, catalogItemId: item.id, company: item.company, kind: "entrada", quantity,
          unitCost,
          balanceAfter: next / 1000, reason: `Recebimento de compra ${purchase.id}`, itemKind: item.kind,
          unit: item.unit, actorId: input.actorId, actorName: String(profile.full_name || profile.fullName || profile.email || input.actorId),
          createdAt: new Date().toISOString(), purchaseItemId: purchase.id,
        });
        item.costPrice = unitCost;
        purchase.receivedQuantity = (Math.round(received * 1000) + Math.round(quantity * 1000)) / 1000;
        purchase.status = purchase.receivedQuantity === purchase.quantity ? "purchased" : "pending";
        purchase.itemKind = item.kind;
        purchase.catalogItemId = item.id;
        purchase.revision = (purchase.revision || 0) + 1;
        return purchase;
      });
    }

    async function recordStockMovement(input, options = {}) {
      if (!input || typeof input !== "object") throw new TypeError("Informe a movimentação de estoque.");
      const scope = normalizeCompanyScope(options.companyScope);
      if (!scope || !scope.has(input.company)) throw new TypeError("Movimentação fora do escopo de empresa atual.");
      assertDemoId(input.id, "stockMovements.id");
      assertDemoId(input.actorId, "stockMovements.actorId");
      const quantity = input.quantity;
      const reason = typeof input.reason === "string" ? input.reason.trim() : "";
      if (!["entrada", "saida"].includes(input.kind) || typeof quantity !== "number"
        || !Number.isFinite(quantity) || quantity <= 0 || quantity > 999999999.999
        || Math.abs(quantity * 1000 - Math.round(quantity * 1000)) > 0.000001
        || !reason || reason.length > 500) {
        throw new TypeError("Movimentação de estoque inválida.");
      }
      return writeSnapshot("movimentação de estoque", ["stockMovements"], (snapshot) => {
        const profile = stockProfile(snapshot, input.actorId, scope, "stock.move");
        const item = snapshot.catalogItems.find((entry) => entry.id === input.catalogItemId && entry.company === input.company);
        if (!item) throw new TypeError("Item de catálogo não encontrado nesta empresa.");
        const existing = snapshot.stockMovements.find((entry) => entry.id === input.id);
        if (existing) {
          if (existing.catalogItemId !== input.catalogItemId || existing.company !== input.company
            || existing.kind !== input.kind || existing.quantity !== quantity
            || existing.reason !== reason || existing.actorId !== input.actorId) {
            throw new TypeError("Identificador de movimentação já utilizado.");
          }
          return { [NO_WRITE]: true, value: existing };
        }
        if (!item.tracksStock || item.isActive === false || item.kind === "servico") {
          throw new TypeError("O item deve estar ativo e controlar estoque.");
        }
        const current = snapshot.stockMovements.filter((entry) => entry.catalogItemId === item.id)
          .reduce((sum, entry) => sum + (entry.kind === "entrada" ? 1 : -1) * Math.round(entry.quantity * 1000), 0);
        const next = current + (input.kind === "entrada" ? 1 : -1) * Math.round(quantity * 1000);
        if (next < 0) throw new TypeError("Saldo de estoque insuficiente.");
        if (next > 999999999999) throw new TypeError("Saldo de estoque excede o limite.");
        const movement = {
          id: input.id, company: item.company, catalogItemId: item.id, kind: input.kind,
          quantity, balanceAfter: next / 1000, reason, actorId: input.actorId, itemKind: item.kind, unit: item.unit,
          actorName: String(profile.full_name || profile.fullName || profile.email || input.actorId),
          createdAt: new Date().toISOString(),
        };
        snapshot.stockMovements.push(movement);
        return movement;
      });
    }

    async function changeOrderItem(input, options = {}) {
      if (!input || typeof input !== "object") throw new TypeError("Informe o item da OS.");
      const scope = normalizeCompanyScope(options.companyScope);
      assertDemoId(input.actorId, "orderItem.actorId");
      return writeSnapshot("andamento de item da OS", ["orderItems", "stockMovements"], (snapshot) => {
        const order = snapshot.orders.find((entry) => entry.id === input.orderId);
        const item = snapshot.orderItems.find((entry) => entry.id === input.itemId && entry.serviceOrderId === input.orderId);
        const profile = snapshot.userProfiles.find((entry) => (entry.userId || entry.user_id) === input.actorId);
        const role = profile && snapshot.roles.find((entry) => entry.id === (profile.roleId || profile.role_id));
        if (!order || !item || !scope || !scope.has(order.company) || !profile
          || !Array.isArray(profile.companies) || !profile.companies.includes(order.company)
          || !role || !role.permissions || role.permissions["orders.view"] !== true || role.permissions["orders.edit"] !== true) {
          throw new TypeError("Perfil sem permissão para alterar esta ordem.");
        }
        if (order.status === "concluida" || order.status === "orcamento"
          || !order.sourceQuoteId && Array.isArray(order.quoteItems) && order.quoteItems.length) {
          throw new TypeError("Esta ordem não permite alterar itens.");
        }
        if (Number(item.executedQuantity || 0) !== input.expectedQuantity
          || item.status !== input.expectedStatus || (item.notes || "") !== input.expectedNotes) {
          throw new TypeError("O item foi alterado em outra aba. Recarregue antes de salvar.");
        }
        if (!input.remove && (!["pending", "in_progress", "completed", "not_executed"].includes(input.status)
          || typeof input.quantity !== "number" || !Number.isFinite(input.quantity)
          || input.quantity < 0 || input.quantity > 999999999.999
          || Math.abs(input.quantity * 1000 - Math.round(input.quantity * 1000)) > 0.000001
          || input.status === "completed" && input.quantity <= 0
          || ["pending", "not_executed"].includes(input.status) && input.quantity !== 0
          || typeof input.notes !== "string" || input.notes.length > 1000)) {
          throw new TypeError("Andamento de item inválido.");
        }
        const previousItems = snapshot.orderItems;
        const currentItems = input.remove
          ? previousItems.filter((entry) => entry.id !== item.id)
          : previousItems.map((entry) => entry.id === item.id
            ? { ...entry, executedQuantity: input.quantity, status: input.status, notes: input.notes } : entry);
        snapshot.stockMovements = global.AceguaStockRules.applyOrderChanges({
          previousItems, currentItems, catalog: snapshot.catalogItems, movements: snapshot.stockMovements,
          createMovement: (movement) => ({
            ...movement, id: generateId("stock"), actorId: input.actorId,
            actorName: String(profile.full_name || profile.fullName || profile.email || input.actorId),
            createdAt: new Date().toISOString(),
          }),
        });
        snapshot.orderItems = currentItems;
        return true;
      });
    }

    async function addUsedServiceOrderMaterial(input, options = {}) {
      if (!input || typeof input !== "object") throw new TypeError("Informe o material utilizado.");
      const scope = normalizeCompanyScope(options.companyScope);
      assertDemoId(input.actorId, "orderItem.actorId");
      assertDemoId(input.id, "orderItem.id");
      const quantity = input.quantity;
      if (typeof quantity !== "number" || !Number.isFinite(quantity) || quantity <= 0
        || quantity > 999999999.999 || Math.abs(quantity * 1000 - Math.round(quantity * 1000)) > 0.000001
        || typeof input.notes !== "string" || input.notes.length > 1000) {
        throw new TypeError("Quantidade ou observação do material inválida.");
      }
      return writeSnapshot("registro de material usado na OS", ["orders", "orderItems", "stockMovements"], (snapshot) => {
        const order = snapshot.orders.find((entry) => entry.id === input.orderId);
        const profile = snapshot.userProfiles.find((entry) => (entry.userId || entry.user_id) === input.actorId);
        const role = profile && snapshot.roles.find((entry) => entry.id === (profile.roleId || profile.role_id));
        const permissions = role && role.permissions;
        if (!order || !scope || !scope.has(order.company) || !profile
          || !Array.isArray(profile.companies) || !profile.companies.includes(order.company)
          || !permissions || permissions["orders.view"] !== true || permissions["orders.edit"] !== true
          || permissions["catalog.view"] !== true || permissions["stock.view"] !== true
          || permissions["stock.move"] !== true) {
          throw new TypeError("Perfil sem permissão para registrar material nesta OS.");
        }
        if (order.status === "concluida" || order.status === "orcamento"
          || !order.sourceQuoteId && Array.isArray(order.quoteItems) && order.quoteItems.length) {
          throw new TypeError("Esta ordem não permite registrar materiais.");
        }
        const catalogItem = snapshot.catalogItems.find((entry) =>
          entry.id === input.catalogItemId && entry.company === order.company);
        if (!catalogItem || catalogItem.kind !== "material" || !catalogItem.tracksStock
          || catalogItem.isActive === false) {
          throw new TypeError("Selecione um material ativo de estoque desta empresa.");
        }
        const existing = snapshot.orderItems.find((entry) => entry.id === input.id);
        if (existing) {
          if (existing.serviceOrderId !== order.id || existing.catalogItemId !== catalogItem.id
            || existing.isInternalUse !== true || existing.plannedQuantity !== quantity
            || existing.notes !== input.notes) {
            throw new TypeError("Identificador de material já utilizado.");
          }
          return { [NO_WRITE]: true, value: true };
        }
        const item = {
          id: input.id, serviceOrderId: order.id, company: order.company,
          catalogItemId: catalogItem.id, sourceQuoteLineId: null,
          name: catalogItem.name, description: catalogItem.description || "",
          kind: "material", unit: catalogItem.unit, plannedQuantity: quantity,
          executedQuantity: quantity, status: "completed", notes: input.notes,
          isInternalUse: true, costUnitPrice: catalogItem.costPrice, saleUnitPrice: 0,
        };
        const currentItems = [...snapshot.orderItems, item];
        const balance = snapshot.stockMovements.filter((entry) => entry.catalogItemId === catalogItem.id)
          .reduce((sum, entry) => sum + (entry.kind === "entrada" ? 1 : -1) * Math.round(entry.quantity * 1000), 0) / 1000;
        const usage = global.AceguaStockRules.adjustOrderUsage({
          balance, previousUsage: 0, currentUsage: quantity, accountedUsage: 0,
        });
        if (usage.movement < 0 && catalogItem.isActive === false) {
          throw new TypeError("O material de estoque está inativo.");
        }
        snapshot.stockMovements.push({
          id: generateId("stock"), catalogItemId: catalogItem.id, company: order.company,
          kind: "saida", quantity, balanceAfter: usage.balance, itemKind: catalogItem.kind,
          unit: catalogItem.unit, serviceOrderId: order.id, serviceOrderItemId: item.id,
          reason: "Utilização em ordem de serviço", actorId: input.actorId,
          actorName: String(profile.full_name || profile.fullName || profile.email || input.actorId),
          createdAt: new Date().toISOString(),
        });
        snapshot.orderItems = currentItems;
        return true;
      });
    }

    async function createPayableRecurrence(input, options = {}) {
      const scope = normalizeCompanyScope(options.companyScope);
      if (!input || !scope || !scope.has(input.company)) throw new TypeError("Recorrência fora do escopo de empresa atual.");
      assertDemoId(input.id, "payableRecurrences.id");
      assertDemoId(input.firstAccountId, "accountsPayable.id");
      if (!String(input.createdByName || "").trim()) throw new TypeError("Informe o responsável pela recorrência.");
      global.AceguaAccountsPayableRules.status({ amount: input.amount, dueDate: input.startDate, cancelled: false }, "0", input.issueDate);
      return writeSnapshot("criação de recorrência", ["payableRecurrences", "accountsPayable"], (snapshot) => {
        if (snapshot.payableRecurrences.some((entry) => entry.id === input.id)
          || snapshot.accountsPayable.some((entry) => entry.id === input.firstAccountId)) {
          throw new TypeError("Recorrência ou primeira ocorrência já cadastrada.");
        }
        const recurrence = {
          id: input.id, company: input.company, description: String(input.description || "").trim(),
          category: String(input.category || "").trim(), supplierId: input.supplierId || null,
          currency: input.currency, amount: input.amount, documentNumber: String(input.documentNumber || "").trim(),
          notes: String(input.notes || "").trim(), frequency: input.frequency, startDate: input.startDate,
          endDate: input.endDate || "", status: "active", nextIndex: 1,
          createdByName: String(input.createdByName).trim(), createdAt: new Date().toISOString(), history: [],
        };
        snapshot.payableRecurrences.push(recurrence);
        snapshot.accountsPayable.push({
          id: input.firstAccountId, company: recurrence.company, description: recurrence.description,
          category: recurrence.category, supplierId: recurrence.supplierId, currency: recurrence.currency,
          amount: recurrence.amount, issueDate: input.issueDate, dueDate: recurrence.startDate,
          documentNumber: recurrence.documentNumber, notes: recurrence.notes, cancelled: false,
          recurrenceId: recurrence.id, recurrenceIndex: 0, recurrenceDate: recurrence.startDate,
          createdByName: recurrence.createdByName, createdAt: recurrence.createdAt,
        });
        return { recurrenceId: recurrence.id, accountId: input.firstAccountId };
      });
    }

    async function generatePayableOccurrences(input, options = {}) {
      const scope = normalizeCompanyScope(options.companyScope);
      if (!input || !scope || !scope.has(input.company)) throw new TypeError("Recorrência fora do escopo de empresa atual.");
      if (!String(input.createdByName || "").trim()) throw new TypeError("Informe o responsável pela geração.");
      return writeSnapshot("geração de recorrência", ["payableRecurrences", "accountsPayable"], (snapshot) => {
        const recurrence = snapshot.payableRecurrences.find((entry) => entry.id === input.recurrenceId && entry.company === input.company);
        if (!recurrence) throw new TypeError("Recorrência não encontrada na empresa informada.");
        if (recurrence.status !== "active") throw new TypeError("A recorrência não está ativa.");
        const rules = global.AceguaAccountsPayableRules;
        rules.status({ ...recurrence, dueDate: input.throughDate, cancelled: false }, "0", input.throughDate);
        if (recurrence.nextIndex >= 12000) throw new RangeError("Limite de ocorrências da recorrência atingido.");
        const accounts = [];
        let next = recurrence.nextIndex;
        while (next < 12000) {
          const date = rules.occurrenceDate(recurrence.startDate, recurrence.frequency, next);
          if (date > input.throughDate || recurrence.endDate && date > recurrence.endDate) break;
          if (accounts.length >= 500) throw new RangeError("Gere no máximo 500 ocorrências por vez.");
          accounts.push({
            id: generateId("payable"), company: recurrence.company, description: recurrence.description,
            category: recurrence.category, supplierId: recurrence.supplierId, currency: recurrence.currency,
            amount: recurrence.amount, issueDate: date, dueDate: date, documentNumber: recurrence.documentNumber,
            notes: recurrence.notes, status: "pending", cancelled: false, recurrenceId: recurrence.id, recurrenceIndex: next,
            recurrenceDate: date, createdByName: String(input.createdByName).trim(), createdAt: new Date().toISOString(),
          });
          next += 1;
        }
        if (!accounts.length) return { [NO_WRITE]: true, value: { count: 0 } };
        snapshot.accountsPayable.push(...accounts);
        recurrence.nextIndex = next;
        return { count: accounts.length };
      });
    }

    async function setPayableRecurrenceStatus(input, options = {}) {
      const scope = normalizeCompanyScope(options.companyScope);
      if (!input || !scope || !scope.has(input.company)) throw new TypeError("Recorrência fora do escopo de empresa atual.");
      if (!["active", "paused", "cancelled"].includes(input.status) || !String(input.createdByName || "").trim()) {
        throw new TypeError("Informe situação e responsável válidos.");
      }
      const reason = String(input.reason || "").trim();
      if (reason.length < 10 || reason.length > 500) throw new TypeError("Informe justificativa de 10 a 500 caracteres.");
      return writeSnapshot("situação de recorrência", ["payableRecurrences"], (snapshot) => {
        const recurrence = snapshot.payableRecurrences.find((entry) => entry.id === input.recurrenceId && entry.company === input.company);
        if (!recurrence) throw new TypeError("Recorrência não encontrada na empresa informada.");
        if (recurrence.status === "cancelled" || recurrence.status === input.status) throw new TypeError("Mudança de situação inválida.");
        if (recurrence.status !== input.expectedStatus) throw new TypeError("A situação da recorrência mudou. Recarregue.");
        recurrence.history.push({ from: recurrence.status, to: input.status, reason,
          by: String(input.createdByName).trim(), at: new Date().toISOString() });
        recurrence.status = input.status;
        return { status: recurrence.status };
      });
    }

    async function editPayableRecurrenceOccurrences(input, options = {}) {
      const scope = normalizeCompanyScope(options.companyScope);
      if (!input || !scope || !scope.has(input.company)) throw new TypeError("Recorrência fora do escopo de empresa atual.");
      const description = String(input.description || "").trim();
      const category = String(input.category || "").trim();
      const documentNumber = String(input.documentNumber || "").trim();
      const notes = String(input.notes || "").trim();
      const actor = String(input.createdByName || "").trim();
      if (!["next", "future"].includes(input.scope) || !description || description.length > 200
        || !category || category.length > 100 || documentNumber.length > 100 || notes.length > 500 || !actor) {
        throw new TypeError("Informe dados válidos para editar ocorrências futuras.");
      }
      global.AceguaAccountsPayableRules.status(
        { amount: input.amount, dueDate: input.todayDate, cancelled: false }, "0", input.todayDate,
      );
      return writeSnapshot("edição de ocorrências futuras", ["payableRecurrences", "accountsPayable"], (snapshot) => {
        const recurrence = snapshot.payableRecurrences.find((entry) =>
          entry.id === input.recurrenceId && entry.company === input.company);
        if (!recurrence || recurrence.status === "cancelled") {
          throw new TypeError("Recorrência indisponível para edição.");
        }
        if (input.supplierId && !snapshot.clients.some((client) => client.id === input.supplierId)) {
          throw new TypeError("Fornecedor não encontrado.");
        }
        const reversedPayments = new Set(snapshot.financialTransactions
          .filter((entry) => entry.payableReversalOf).map((entry) => entry.payableReversalOf));
        const paidByPayable = new Map();
        snapshot.payablePayments.forEach((payment) => {
          if (!reversedPayments.has(payment.id)) {
            paidByPayable.set(payment.payableId, (paidByPayable.get(payment.payableId) || 0)
              + Math.round(Number(payment.principal) * 100));
          }
        });
        const eligible = snapshot.accountsPayable
          .filter((account) => account.recurrenceId === recurrence.id && account.company === input.company
            && global.AceguaAccountsPayableRules.status(
              account, ((paidByPayable.get(account.id) || 0) / 100).toFixed(2), input.todayDate,
            ) === "pending")
          .sort((left, right) => left.recurrenceIndex - right.recurrenceIndex);
        const targets = input.scope === "next" ? eligible.slice(0, 1) : eligible;
        if (!targets.length) throw new TypeError("Nenhuma ocorrência futura pendente pode ser editada.");
        const fields = ["description", "category", "amount", "supplierId", "documentNumber", "notes"];
        const snapshotFields = (account) => Object.fromEntries(fields.map((field) => [
          field, account[field] == null ? null : account[field],
        ]));
        const before = targets.map((account) => ({ id: account.id, ...snapshotFields(account) }));
        targets.forEach((account) => Object.assign(account, {
          description, category, amount: input.amount, supplierId: input.supplierId || null,
          documentNumber, notes,
        }));
        recurrence.history = Array.isArray(recurrence.history) ? recurrence.history : [];
        recurrence.history.push({
          action: "occurrences_edited", scope: input.scope, count: targets.length,
          by: actor, at: new Date().toISOString(), before,
          after: targets.map((account) => ({ id: account.id, ...snapshotFields(account) })),
        });
        return { updated: targets.length };
      });
    }

    // Baixa a conta paga e gera a próxima ocorrência da recorrência ao quitar.
    function settlePayableInSnapshot(snapshot, account, paidCents, actorName) {
      const totalCents = Math.round(Number(account.amount) * 100);
      account.status = account.cancelled ? "cancelled"
        : paidCents >= totalCents ? "paid" : paidCents > 0 ? "partial" : "pending";
      account.updatedAt = new Date().toISOString();
      if (account.status !== "paid" || !account.recurrenceId) return;
      const recurrence = snapshot.payableRecurrences.find((entry) => entry.id === account.recurrenceId
        && entry.company === account.company && entry.status === "active");
      if (!recurrence || recurrence.nextIndex >= 12000
        || account.recurrenceIndex !== recurrence.nextIndex - 1
        || snapshot.accountsPayable.some((entry) => entry.recurrenceId === recurrence.id
          && entry.recurrenceIndex === recurrence.nextIndex)) return;
      const date = global.AceguaAccountsPayableRules.occurrenceDate(
        recurrence.startDate, recurrence.frequency, recurrence.nextIndex);
      if (recurrence.endDate && date > recurrence.endDate) return;
      snapshot.accountsPayable.push({
        id: generateId("payable"), company: recurrence.company, description: recurrence.description,
        category: recurrence.category, supplierId: recurrence.supplierId, currency: recurrence.currency,
        amount: recurrence.amount, issueDate: date, dueDate: date,
        documentNumber: recurrence.documentNumber, notes: recurrence.notes,
        status: "pending", cancelled: false, recurrenceId: recurrence.id,
        recurrenceIndex: recurrence.nextIndex, recurrenceDate: date,
        createdByName: actorName, createdAt: new Date().toISOString(),
      });
      recurrence.nextIndex += 1;
    }

    async function recordPayablePayment(input, options = {}) {
      const rules = global.AceguaAccountsPayableRules;
      if (!rules) throw new Error("As regras de contas a pagar não foram carregadas.");
      const scope = normalizeCompanyScope(options.companyScope);
      if (!input || !scope || !scope.has(input.company)) {
        throw new TypeError("Pagamento fora do escopo de empresa atual.");
      }
      assertDemoId(input.requestId, "payablePayments.requestId");
      const signature = JSON.stringify([
        input.company, input.payableId, input.walletId, input.principal, input.interest,
        input.discount, input.fee, input.paymentDate, input.paymentMethod, input.notes, input.conversionReason,
      ]);
      return writeSnapshot("pagamento de conta a pagar", ["payablePayments", "financialTransactions", "accountsPayable", "payableRecurrences"], (snapshot) => {
        const existing = snapshot.payablePayments.find((entry) => entry.requestId === input.requestId);
        if (existing) {
          if (existing.requestSignature !== signature) throw new TypeError("Solicitação já utilizada com outros dados.");
          return { [NO_WRITE]: true, value: { id: existing.id, existing: true } };
        }
        const account = snapshot.accountsPayable.find((entry) => entry.id === input.payableId);
        const wallet = snapshot.financialWallets.find((entry) => entry.id === input.walletId);
        if (!account || !wallet || account.company !== input.company || wallet.company !== input.company
          || account.cancelled || wallet.status !== "active"
          || !/^\d{4}-\d{2}-\d{2}$/.test(input.paymentDate || "")
          || wallet.openingDate > input.paymentDate || !String(input.paymentMethod || "").trim()
          || !String(input.createdByName || "").trim()) {
          throw new TypeError("Conta, carteira, data ou forma de pagamento inválida.");
        }
        rules.status(account, "0", input.paymentDate);
        const reversedIds = new Set(snapshot.financialTransactions
          .filter((entry) => entry.payableReversalOf).map((entry) => entry.payableReversalOf));
        const paidCents = snapshot.payablePayments.filter((entry) => entry.payableId === account.id && !reversedIds.has(entry.id))
          .reduce((sum, entry) => sum + Math.round(Number(entry.principal) * 100), 0);
        const balanceCents = Math.round(Number(account.amount) * 100) - paidCents;
        const needsRate = account.currency !== wallet.currency || wallet.currency === "UYU";
        const rate = needsRate ? snapshot.financialExchangeRates
          .filter((entry) => entry.company === account.company && entry.effectiveAt <= input.paymentDate)
          .sort((a, b) => b.effectiveAt.localeCompare(a.effectiveAt)
            || String(b.createdAt || "").localeCompare(String(a.createdAt || "")))[0] : null;
        if (needsRate && !rate) throw new TypeError("Não há cotação vigente para o pagamento.");
        const quote = rules.paymentQuote({
          accountCurrency: account.currency,
          walletCurrency: wallet.currency,
          balance: (balanceCents / 100).toFixed(2),
          principal: input.principal,
          interest: input.interest,
          discount: input.discount,
          fee: input.fee,
          rate: account.currency !== wallet.currency ? String(rate.rate) : null,
          conversionReason: input.conversionReason,
        });
        const transactionCents = snapshot.financialTransactions
          .filter((entry) => entry.walletId === wallet.id && entry.date >= wallet.openingDate)
          .reduce((sum, entry) => sum + Math.round(Number(entry.amount) * 100) * (entry.kind === "receita" ? 1 : -1), 0);
        const transferCents = snapshot.financialTransfers
          .filter((entry) => entry.company === wallet.company && entry.transferDate >= wallet.openingDate
            && ["completed", "reversed"].includes(entry.status))
          .reduce((sum, entry) => sum + (entry.sourceWalletId === wallet.id ? -Math.round(Number(entry.sourceAmount) * 100) : 0)
            + (entry.destinationWalletId === wallet.id ? Math.round(Number(entry.destinationAmount) * 100) : 0), 0);
        const available = Math.round(Number(wallet.openingBalance) * 100) + transactionCents + transferCents;
        if (available < Math.round(Number(quote.walletDebit) * 100)) throw new RangeError("Saldo insuficiente na carteira.");
        const payment = {
          id: generateId("payable-payment"), requestId: input.requestId, requestSignature: signature,
          company: account.company, payableId: account.id, walletId: wallet.id, walletCurrency: wallet.currency,
          principal: quote.principal, interest: input.interest, discount: input.discount, fee: quote.fee,
          walletAmount: quote.walletAmount, paymentDate: input.paymentDate,
          paymentMethod: String(input.paymentMethod).trim(), notes: String(input.notes || "").trim(),
          conversionReason: String(input.conversionReason || "").trim(),
          fxSnapshotRate: rate ? Number(rate.rate) : null, fxSnapshotEffectiveAt: rate ? rate.effectiveAt : "",
          createdByName: String(input.createdByName || "").trim(), createdAt: new Date().toISOString(),
        };
        const posting = (amount, payableFee) => ({
          id: generateId("payable-transaction"), kind: "despesa",
          description: payableFee ? `Tarifa: ${account.description}` : account.description,
          category: payableFee ? "Tarifa bancária ou de conversão" : account.category,
          amount: Number(amount), company: account.company, date: input.paymentDate,
          walletId: wallet.id, currency: wallet.currency, payablePaymentId: payment.id, payableFee,
          fxSnapshotRate: rate ? Number(rate.rate) : null, fxSnapshotEffectiveAt: rate ? rate.effectiveAt : "",
        });
        snapshot.payablePayments.push(payment);
        snapshot.financialTransactions.push(posting(quote.walletAmount, false));
        if (Number(quote.fee) > 0) snapshot.financialTransactions.push(posting(quote.fee, true));
        settlePayableInSnapshot(snapshot, account,
          paidCents + Math.round(Number(quote.principal) * 100), payment.createdByName);
        return { id: payment.id, existing: false };
      });
    }

    // Status e updatedAt são derivados do pagamento; não contam como edição.
    function samePayableSnapshot(left, right) {
      const strip = (entry) => {
        if (!entry) return entry;
        const { status, updatedAt, ...rest } = entry;
        return rest;
      };
      return JSON.stringify(strip(left)) === JSON.stringify(strip(right));
    }

    async function updatePendingPayable(expected, changes, options = {}) {
      const scope = normalizeCompanyScope(options.companyScope);
      if (!expected || !scope || !scope.has(expected.company)) throw new TypeError("Conta fora do escopo de empresa atual.");
      if (!changes || !String(changes.updatedByName || "").trim()) throw new TypeError("Informe o responsável pela edição.");
      if (String(changes.description || "").trim().length > 200 || String(changes.category || "").trim().length > 100
        || String(changes.documentNumber || "").trim().length > 100 || String(changes.notes || "").trim().length > 500) {
        throw new TypeError("Os dados da conta excedem os limites permitidos.");
      }
      return writeSnapshot("edição de conta a pagar", ["accountsPayable"], (snapshot) => {
        const index = snapshot.accountsPayable.findIndex((entry) => entry.id === expected.id);
        const account = snapshot.accountsPayable[index];
        if (account && (account.cancelled
          || snapshot.payablePayments.some((entry) => entry.payableId === account.id))) {
          throw new TypeError("Somente contas sem pagamentos e não canceladas podem ser editadas.");
        }
        if (!account || !samePayableSnapshot(account, expected)) {
          throw new TypeError("A conta foi alterada. Recarregue antes de editar.");
        }
        const updated = {
          ...account,
          description: String(changes.description || "").trim(),
          category: String(changes.category || "").trim(),
          supplierId: changes.supplierId || null,
          currency: changes.currency,
          amount: changes.amount,
          issueDate: changes.issueDate,
          dueDate: changes.dueDate,
          documentNumber: String(changes.documentNumber || "").trim(),
          notes: String(changes.notes || "").trim(),
          updatedByName: String(changes.updatedByName).trim(),
          updatedAt: new Date().toISOString(),
        };
        global.AceguaAccountsPayableRules.status(updated, "0", updated.issueDate);
        snapshot.accountsPayable[index] = updated;
        return updated;
      });
    }

    async function cancelPayable(input, options = {}) {
      const scope = normalizeCompanyScope(options.companyScope);
      if (!input || !scope || !scope.has(input.company)) throw new TypeError("Conta fora do escopo de empresa atual.");
      const reason = String(input.reason || "").trim();
      if (reason.length < 10 || reason.length > 500 || !String(input.createdByName || "").trim()) {
        throw new TypeError("O cancelamento exige responsável e justificativa de 10 a 500 caracteres.");
      }
      return writeSnapshot("cancelamento de conta a pagar", ["accountsPayable"], (snapshot) => {
        const index = snapshot.accountsPayable.findIndex((entry) => entry.id === input.payableId);
        const account = snapshot.accountsPayable[index];
        if (!account || account.company !== input.company) throw new TypeError("Conta não encontrada na empresa informada.");
        if (account.cancelled) throw new TypeError("A conta já foi cancelada.");
        const reversed = new Set(snapshot.financialTransactions.filter((entry) => entry.payableReversalOf)
          .map((entry) => entry.payableReversalOf));
        const paid = snapshot.payablePayments.filter((entry) => entry.payableId === account.id && !reversed.has(entry.id))
          .reduce((sum, entry) => sum + Math.round(Number(entry.principal) * 100), 0);
        if (!samePayableSnapshot(account, input.expectedAccount) || paid !== input.expectedPaidCents) {
          throw new TypeError("A conta ou seus pagamentos foram alterados. Recarregue antes de cancelar.");
        }
        if (paid >= Math.round(Number(account.amount) * 100)) throw new TypeError("Não há saldo pendente para cancelar.");
        snapshot.accountsPayable[index] = {
          ...account, status: "cancelled", cancelled: true, cancellationReason: reason,
          cancelledAmount: ((Math.round(Number(account.amount) * 100) - paid) / 100).toFixed(2),
          cancelledByName: String(input.createdByName).trim(), cancelledAt: new Date().toISOString(),
        };
        return snapshot.accountsPayable[index];
      });
    }

    async function reversePayablePayment(input, options = {}) {
      const scope = normalizeCompanyScope(options.companyScope);
      if (!input || !scope || !scope.has(input.company)) throw new TypeError("Estorno fora do escopo de empresa atual.");
      assertDemoId(input.requestId, "financialTransactions.payableReversalRequestId");
      const reason = String(input.reason || "").trim();
      if (reason.length < 10 || reason.length > 500 || !String(input.createdByName || "").trim()) {
        throw new TypeError("O estorno exige responsável e justificativa de 10 a 500 caracteres.");
      }
      return writeSnapshot("estorno de pagamento de conta a pagar", ["financialTransactions", "accountsPayable", "payableRecurrences"], (snapshot) => {
        const existing = snapshot.financialTransactions.find((entry) => entry.payableReversalRequestId === input.requestId);
        if (existing) {
          if (existing.company !== input.company || existing.payableReversalOf !== input.paymentId
            || existing.date !== input.reversalDate || existing.payableReversalReason !== reason) {
            throw new TypeError("Solicitação de estorno já utilizada com outros dados.");
          }
          return { [NO_WRITE]: true, value: { id: existing.id, existing: true } };
        }
        const payment = snapshot.payablePayments.find((entry) => entry.id === input.paymentId);
        const account = payment && snapshot.accountsPayable.find((entry) => entry.id === payment.payableId);
        if (!payment || !account || payment.company !== input.company || account.company !== input.company) {
          throw new TypeError("Pagamento não encontrado na empresa informada.");
        }
        global.AceguaAccountsPayableRules.status(account, "0", input.reversalDate);
        if (input.reversalDate < payment.paymentDate) throw new TypeError("A data do estorno não pode preceder o pagamento.");
        if (snapshot.financialTransactions.some((entry) => entry.payableReversalOf === payment.id)) {
          throw new TypeError("O pagamento já foi estornado.");
        }
        const reversal = {
          id: generateId("payable-reversal"), kind: "receita",
          description: `Estorno: ${account.description}`, category: account.category,
          amount: Number(payment.walletAmount), company: payment.company, date: input.reversalDate,
          walletId: payment.walletId, currency: payment.walletCurrency,
          payableReversalOf: payment.id, payableReversalRequestId: input.requestId,
          payableReversalReason: reason, payableReversedByName: String(input.createdByName).trim(),
          payableReversedAt: new Date().toISOString(),
          fxSnapshotRate: payment.fxSnapshotRate, fxSnapshotEffectiveAt: payment.fxSnapshotEffectiveAt,
        };
        snapshot.financialTransactions.push(reversal);
        const stillPaidCents = snapshot.payablePayments
          .filter((entry) => entry.payableId === account.id && entry.id !== payment.id
            && !snapshot.financialTransactions.some((tx) => tx.payableReversalOf === entry.id))
          .reduce((sum, entry) => sum + Math.round(Number(entry.principal) * 100), 0);
        settlePayableInSnapshot(snapshot, account, stillPaidCents, reversal.payableReversedByName);
        return { id: reversal.id, existing: false };
      });
    }

    async function submitPendingFinancialDeclaration(declaration, companyScope) {
      const scope = normalizeCompanyScope(companyScope);
      if (!scope || !declaration || !scope.has(declaration.company)) {
        throw makeStorageError("declaração financeira", new TypeError("A declaração está fora do escopo de empresa atual."), ["financialDeclarations"]);
      }
      if (declaration.status !== "pending" || !declaration.serviceOrderId) {
        throw makeStorageError("declaração financeira", new TypeError("Informe uma declaração pendente vinculada a uma ordem."), ["financialDeclarations"]);
      }
      return writeSnapshot("declaração financeira pendente", ["financialDeclarations"], (snapshot) => {
        const existing = snapshot.financialDeclarations.find((entry) =>
          entry.serviceOrderId === declaration.serviceOrderId
          && entry.company === declaration.company
          && (entry.status === "pending" || entry.status === "approved"));
        if (existing) {
          return { [NO_WRITE]: true, value: { id: existing.id, status: existing.status, existing: true } };
        }
        snapshot.financialDeclarations.push(declaration);
        return { id: declaration.id, status: declaration.status, existing: false };
      });
    }

    function deleteDatabase(options = {}) {
      if (!indexedDBFactory || typeof indexedDBFactory.deleteDatabase !== "function") {
        return Promise.reject(makeStorageError("exclusão do banco", new Error("IndexedDB não está disponível."), STORE_NAMES));
      }
      close();
      return new Promise((resolve, reject) => {
        let settled = false;
        let blockedNotified = false;
        let request;
        try {
          request = indexedDBFactory.deleteDatabase(databaseName);
        } catch (error) {
          reject(makeStorageError("exclusão do banco", error, STORE_NAMES));
          return;
        }
        request.onblocked = () => {
          if (settled || blockedNotified) return;
          blockedNotified = true;
          const error = makeStorageError(
            "exclusão bloqueada",
            new Error("Feche outras abas que ainda usam o banco DEMO e tente novamente."),
            STORE_NAMES,
          );
          if (typeof options.onBlocked === "function") {
            try {
              options.onBlocked(error);
            } catch (callbackError) {
              console.error("Não foi possível informar que a exclusão do banco DEMO está bloqueada.", callbackError);
            }
          }
        };
        request.onerror = () => {
          if (settled) return;
          settled = true;
          reject(makeStorageError("exclusão do banco", request.error, STORE_NAMES));
        };
        request.onsuccess = () => {
          if (settled) return;
          settled = true;
          resolve(true);
        };
      });
    }

    async function initializeSeed(seedVersion, collections, seedMetadata = {}) {
      if (!Number.isInteger(seedVersion) || seedVersion < 1) {
        throw makeStorageError("inicialização do seed", new TypeError("A versão do seed precisa ser um inteiro positivo."), ["metadata"]);
      }
      if (!collections || typeof collections !== "object" || Array.isArray(collections)) {
        throw makeStorageError("inicialização do seed", new TypeError("Informe as coleções do seed."), STORE_NAMES);
      }

      const replacements = [];
      const targetStores = new Set(["metadata"]);
      Object.entries(collections).forEach(([collection, records]) => {
        const storeName = storeForCollection(collection);
        if (storeName === "metadata") {
          throw makeStorageError("inicialização do seed", new TypeError("Metadata é administrada pelo provedor."), ["metadata"]);
        }
        if (!Array.isArray(records)) {
          throw makeStorageError("inicialização do seed", new TypeError(`A coleção "${collection}" precisa ser uma lista.`), [storeName]);
        }
        if (targetStores.has(storeName)) {
          throw makeStorageError("inicialização do seed", new TypeError(`A coleção "${storeName}" foi informada mais de uma vez.`), [storeName]);
        }
        targetStores.add(storeName);
        if (storeName === "orders") targetStores.add("orderItems");
        const ids = new Set();
        records.forEach((record) => {
          assertDemoId(record && record.id, storeName);
          if (ids.has(record.id)) throw new TypeError(`O seed contém ID duplicado em "${storeName}": ${record.id}.`);
          ids.add(record.id);
        });
        replacements.push({ storeName, records });
      });

      return writeSnapshot("inicialização do seed", Array.from(targetStores), (snapshot) => {
        const versionEntry = snapshot.metadata.find((entry) => entry.key === "demoSeedVersion");
        const currentVersion = versionEntry ? Number(versionEntry.value) : 0;
        if (!Number.isInteger(currentVersion) || currentVersion < 0) {
          throw new TypeError("A versão de seed registrada na metadata é inválida.");
        }
        if (currentVersion > seedVersion) {
          validateSnapshot(snapshot);
          throw new TypeError(`O seed versão ${seedVersion} não pode substituir a versão atual ${currentVersion}.`);
        }
        if (currentVersion === seedVersion) {
          validateSnapshot(snapshot);
          return {
            [NO_WRITE]: true,
            value: {
              initialized: false,
              version: currentVersion,
              inserted: {},
              seededAt: versionEntry.seededAt,
            },
          };
        }

        const seededIdsEntry = snapshot.metadata.find((entry) => entry.key === "demoSeedRecordIds");
        const seededIdsByStore = Object.create(null);
        if (seededIdsEntry) {
          if (!seededIdsEntry.value || typeof seededIdsEntry.value !== "object" || Array.isArray(seededIdsEntry.value)) {
            throw new TypeError("O registro de IDs do seed na metadata é inválido.");
          }
          Object.entries(seededIdsEntry.value).forEach(([storeName, ids]) => {
            if (!STORE_NAMES.includes(storeName) || storeName === "metadata" || !Array.isArray(ids)) {
              throw new TypeError(`O registro de IDs do seed contém o store inválido "${storeName}".`);
            }
            const uniqueIds = new Set();
            ids.forEach((id) => {
              assertDemoId(id, storeName);
              if (uniqueIds.has(id)) throw new TypeError(`A metadata contém ID de seed duplicado em "${storeName}".`);
              uniqueIds.add(id);
            });
            seededIdsByStore[storeName] = Array.from(uniqueIds);
          });
        }

        function registerSeedIds(storeName, records) {
          const ids = new Set(seededIdsByStore[storeName] || []);
          records.forEach((record) => ids.add(record.id));
          seededIdsByStore[storeName] = Array.from(ids);
        }

        const inserted = {};
        replacements.forEach(({ storeName, records }) => {
          if (storeName === "orders") {
            const existingOrders = hydrateOrders(snapshot);
            const existingIds = new Set(existingOrders.map((order) => order.id));
            const registeredIds = new Set(seededIdsByStore.orders || []);
            const newOrders = records.filter((order) =>
              !registeredIds.has(order.id) && !existingIds.has(order.id));
            replaceOrders(snapshot, [...existingOrders, ...newOrders]);
            inserted.orders = newOrders.length;
            inserted.orderItems = newOrders.reduce(
              (total, order) => total + (Array.isArray(order.serviceOrderItems) ? order.serviceOrderItems.length : 0),
              0,
            );
            registerSeedIds("orders", records);
            return;
          }

          const existingIds = new Set(snapshot[storeName].map((record) => record.id));
          const registeredIds = new Set(seededIdsByStore[storeName] || []);
          const newRecords = records.filter((record) =>
            !registeredIds.has(record.id) && !existingIds.has(record.id));
          snapshot[storeName] = [...snapshot[storeName], ...newRecords];
          inserted[storeName] = newRecords.length;
          registerSeedIds(storeName, records);
        });

        const recordedTransferFees = new Set(
          snapshot.financialTransactions
            .filter((transaction) => transaction.financialTransferId)
            .map((transaction) => transaction.financialTransferId),
        );
        const migratedTransferFees = snapshot.financialTransfers
          .filter((transfer) => transfer.transferType === "transfer"
            && Number(transfer.feeAmount) > 0
            && !recordedTransferFees.has(transfer.id))
          .map((transfer) => ({
            id: `demo-transfer-fee-migrated-${transfer.id}`,
            kind: "despesa",
            description: `Tarifa da transferência ${transfer.id}`,
            category: "Tarifa bancária ou de conversão",
            amount: transfer.feeAmount,
            company: transfer.company,
            date: transfer.transferDate,
            walletId: transfer.sourceWalletId,
            currency: transfer.sourceCurrency,
            fxSnapshotRate: transfer.fxSnapshotRate || null,
            fxSnapshotEffectiveAt: transfer.fxSnapshotEffectiveAt || "",
            financialTransferId: transfer.id,
          }));
        const existingTransactionIds = new Set(snapshot.financialTransactions.map((transaction) => transaction.id));
        if (migratedTransferFees.some((transaction) => existingTransactionIds.has(transaction.id))) {
          throw new TypeError("A atualização do seed encontrou um ID de tarifa já utilizado.");
        }
        snapshot.financialTransactions = [...snapshot.financialTransactions, ...migratedTransferFees];

        const now = new Date().toISOString();
        const seededAt = versionEntry && versionEntry.seededAt || seedMetadata.seededAt || now;
        snapshot.metadata = [
          ...snapshot.metadata.filter((entry) =>
            entry.key !== "demoSeedVersion" && entry.key !== "demoSeedRecordIds"),
          {
            key: "demoSeedVersion",
            value: seedVersion,
            seededAt,
            updatedAt: now,
          },
          {
            key: "demoSeedRecordIds",
            value: seededIdsByStore,
            updatedAt: now,
          },
        ];
        return { initialized: true, version: seedVersion, inserted, seededAt };
      });
    }

    async function readMetadata(key) {
      if (typeof key !== "string" || !key) throw new TypeError("A chave de metadata é obrigatória.");
      const snapshot = await readSnapshot("leitura de metadata");
      return snapshot.metadata.find((entry) => entry.key === key) || null;
    }

    async function writeMetadata(entry) {
      if (!entry || typeof entry.key !== "string" || !entry.key) {
        throw makeStorageError("gravação de metadata", new TypeError("Informe uma chave de metadata."), ["metadata"]);
      }
      return writeSnapshot("gravação de metadata", ["metadata"], (snapshot) => {
        snapshot.metadata = [
          ...snapshot.metadata.filter((record) => record.key !== entry.key),
          entry,
        ];
        return true;
      });
    }

    function generateId(entity = "record") {
      const prefix = String(entity).toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "") || "record";
      const cryptoApi = global.crypto;
      if (!cryptoApi) throw makeStorageError("geração de ID", new Error("A API Crypto não está disponível."), []);
      let randomId;
      if (typeof cryptoApi.randomUUID === "function") {
        randomId = cryptoApi.randomUUID();
      } else if (typeof cryptoApi.getRandomValues === "function") {
        const bytes = new Uint8Array(16);
        cryptoApi.getRandomValues(bytes);
        randomId = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
      } else {
        throw makeStorageError("geração de ID", new Error("Não há fonte segura para gerar IDs."), []);
      }
      return `demo-${prefix}-${randomId}`;
    }

    function close() {
      if (database) {
        database.close();
        database = null;
      }
    }

    return Object.freeze({
      databaseName,
      schemaVersion: SCHEMA_VERSION,
      storeNames: Object.freeze([...STORE_NAMES]),
      open,
      close,
      deleteDatabase,
      generateId,
      readMetadata,
      writeMetadata,
      readCollection,
      readOrders,
      saveCollection,
      saveOrders,
      deleteOrder,
      saveCollectionsAtomically,
      listStockBalances,
      archiveCatalogItem,
      listPurchaseItems,
      addPurchaseItem,
      setPurchaseItemStatus,
      receivePurchaseItem,
      editPurchaseItem,
      removePurchaseItem,
      recordStockMovement,
      changeOrderItem,
      addUsedServiceOrderMaterial,
      recordPayablePayment,
      createPayableRecurrence,
      generatePayableOccurrences,
      setPayableRecurrenceStatus,
      editPayableRecurrenceOccurrences,
      updatePendingPayable,
      cancelPayable,
      reversePayablePayment,
      submitPendingFinancialDeclaration,
      initializeSeed,
    });
  }

  global.AceguaDemoIndexedDB = Object.freeze({
    databaseName: DATABASE_NAME,
    schemaVersion: SCHEMA_VERSION,
    stores: Object.freeze(STORE_DEFINITIONS.map((definition) => Object.freeze({
      name: definition.name,
      keyPath: definition.keyPath,
      indexes: Object.freeze(definition.indexes.map((index) => Object.freeze([...index]))),
    }))),
    createProvider,
  });
})(globalThis);
