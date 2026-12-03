(function initializeDemoIndexedDB(global) {
  "use strict";

  const DATABASE_NAME = "acegua-demo";
  const SCHEMA_VERSION = 1;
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
    "orders",
    "orderItems",
    "financialTransactions",
    "financialDeclarations",
    "receivables",
    "receivablePayments",
    "completionOverrides",
  ]);
  const COLLECTION_STORES = Object.freeze({
    "acegua-clients-v1": "clients",
    clients: "clients",
    "acegua-catalog-v1": "catalogItems",
    catalogItems: "catalogItems",
    "acegua-service-orders-v1": "orders",
    orders: "orders",
    "acegua-financial-transactions-v1": "financialTransactions",
    financialTransactions: "financialTransactions",
    "acegua-financial-declarations-v1": "financialDeclarations",
    financialDeclarations: "financialDeclarations",
    "acegua-accounts-receivable-v1": "receivables",
    receivables: "receivables",
    "acegua-receivable-payments-v1": "receivablePayments",
    receivablePayments: "receivablePayments",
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
        const result = update(snapshot);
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
        if (Array.isArray(record.companies) && record.companies.length) return record.companies.includes(company);
        return true;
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
      const declarations = byId("financialDeclarations");
      const receivables = byId("receivables");
      const roles = byId("roles");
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

      (snapshot.financialTransactions || []).forEach((transaction) => {
        assertClient(transaction.clientId, transaction.company, `Movimentação "${transaction.id}"`);
        const order = assertOrder(transaction.serviceOrderId, transaction.company, `Movimentação "${transaction.id}"`);
        if (order && transaction.clientId && order.clientId && transaction.clientId !== order.clientId) {
          throw new TypeError(`Movimentação "${transaction.id}" está vinculada a clientes inconsistentes.`);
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
        if (payment.requestId) assertDemoId(payment.requestId, "receivablePayments.requestId");
      });

      (snapshot.completionOverrides || []).forEach((entry) => {
        assertOrder(entry.serviceOrderId, entry.company, `Exceção de conclusão "${entry.id}"`);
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
        if (change && change.deletedId) {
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
        validateSnapshot(snapshot);
        const versionEntry = snapshot.metadata.find((entry) => entry.key === "demoSeedVersion");
        const currentVersion = versionEntry ? Number(versionEntry.value) : 0;
        if (!Number.isInteger(currentVersion) || currentVersion < 0) {
          throw new TypeError("A versão de seed registrada na metadata é inválida.");
        }
        if (currentVersion > seedVersion) {
          throw new TypeError(`O seed versão ${seedVersion} não pode substituir a versão atual ${currentVersion}.`);
        }
        if (currentVersion === seedVersion) {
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
