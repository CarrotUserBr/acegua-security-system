(function initializeLegacyStock(global) {
  "use strict";

  const companies = new Set(["acegua_security", "cenoura_tech_solutions"]);

  function parseList(raw, label) {
    if (raw === null) return [];
    const records = JSON.parse(raw);
    if (!Array.isArray(records)) throw new Error(`${label} local inválido.`);
    return records;
  }

  function validateCatalog(movements, catalog) {
    const balances = new Map();
    const ids = new Set();
    for (const movement of movements) {
      if (!movement || typeof movement.id !== "string" || !movement.id.trim() || ids.has(movement.id)
        || !["entrada", "saida"].includes(movement.kind) || typeof movement.quantity !== "number"
        || !Number.isFinite(movement.quantity) || movement.quantity <= 0 || movement.quantity > 999999999.999
        || Math.abs(movement.quantity * 1000 - Math.round(movement.quantity * 1000)) > 0.000001
        || typeof movement.reason !== "string" || !movement.reason.trim() || movement.reason.length > 500
        || typeof movement.actorName !== "string" || !movement.actorName.trim()) {
        throw new Error("Histórico de estoque local inválido.");
      }
      ids.add(movement.id);
      const item = catalog.find((entry) => entry.id === movement.catalogItemId);
      if (!item || item.company !== movement.company || !item.tracksStock || item.kind === "servico"
        || item.kind !== movement.itemKind || item.unit !== movement.unit) {
        throw new Error("Não é possível remover, transferir ou alterar o tipo, unidade ou controle de um item com histórico de estoque.");
      }
      const balance = (balances.get(item.id) || 0)
        + (movement.kind === "entrada" ? 1 : -1) * Math.round(movement.quantity * 1000);
      if (balance < 0 || balance > 999999999999 || movement.balanceAfter !== balance / 1000) {
        throw new Error("Histórico de estoque local inconsistente.");
      }
      balances.set(item.id, balance);
    }
  }

  function prepare(input, movements, catalog) {
    if (!input || typeof input.id !== "string" || !input.id.trim() || !companies.has(input.company)
      || typeof input.catalogItemId !== "string" || !input.catalogItemId.trim()
      || !["entrada", "saida"].includes(input.kind) || typeof input.quantity !== "number"
      || !Number.isFinite(input.quantity) || input.quantity <= 0 || input.quantity > 999999999.999
      || Math.abs(input.quantity * 1000 - Math.round(input.quantity * 1000)) > 0.000001
      || typeof input.reason !== "string" || !input.reason.trim() || input.reason.trim().length > 500) {
      throw new Error("Movimentação de estoque inválida.");
    }
    validateCatalog(movements, catalog);
    const item = catalog.find((entry) => entry.id === input.catalogItemId && entry.company === input.company);
    if (!item) throw new Error("Item de catálogo não encontrado nesta empresa.");
    const reason = input.reason.trim();
    const existing = movements.find((entry) => entry.id === input.id);
    if (existing) {
      if (existing.catalogItemId !== item.id || existing.company !== input.company || existing.kind !== input.kind
        || existing.quantity !== input.quantity || existing.reason !== reason) {
        throw new Error("Identificador de movimentação já utilizado.");
      }
      return { movement: existing, movements, unchanged: true };
    }
    if (!item.tracksStock || item.isActive === false || item.kind === "servico") {
      throw new Error("O item deve estar ativo e controlar estoque.");
    }
    let balance = 0;
    for (const entry of movements.filter((record) => record.catalogItemId === item.id)) {
      balance += (entry.kind === "entrada" ? 1 : -1) * Math.round(entry.quantity * 1000);
    }
    const next = balance + (input.kind === "entrada" ? 1 : -1) * Math.round(input.quantity * 1000);
    if (next < 0) throw new Error("Saldo de estoque insuficiente.");
    if (next > 999999999999) throw new Error("Saldo de estoque excede o limite.");
    const movement = {
      id: input.id, catalogItemId: item.id, company: item.company, kind: input.kind,
      quantity: input.quantity, balanceAfter: next / 1000, reason, itemKind: item.kind, unit: item.unit,
      actorName: "Usuário local", createdAt: new Date().toISOString(),
    };
    return { movement, movements: [...movements, movement], unchanged: false };
  }

  function listBalances(movements, catalog) {
    validateCatalog(movements, catalog);
    return catalog.filter((item) => item.tracksStock).map((item) => ({
      catalogItemId: item.id, company: item.company, name: item.name, unit: item.unit, itemKind: item.kind,
      isActive: item.isActive !== false, minimumStock: item.minimumStock ?? null,
      quantity: movements.filter((entry) => entry.catalogItemId === item.id)
        .reduce((sum, entry) => sum + (entry.kind === "entrada" ? 1 : -1) * Math.round(entry.quantity * 1000), 0) / 1000,
    }));
  }

  global.AceguaLegacyStock = Object.freeze({ parseList, validateCatalog, prepare, listBalances });
})(globalThis);
