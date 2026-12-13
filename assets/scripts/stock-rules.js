(function initializeStockRules(global) {
  "use strict";

  const MAX_QUANTITY = 999999999.999;

  function toThousandths(value, name) {
    if (typeof value !== "number" || !Number.isFinite(value)
      || value < 0 || value > MAX_QUANTITY
      || Math.abs(value * 1000 - Math.round(value * 1000)) > 0.000001) {
      throw new Error(`${name} deve ser uma quantidade não negativa com até três casas decimais.`);
    }
    return Math.round(value * 1000);
  }

  function stockLevel(balance, minimum) {
    if (minimum === null || minimum === undefined) return null;
    const available = toThousandths(balance, "O saldo");
    const threshold = toThousandths(minimum, "O estoque mínimo");
    if (available <= threshold) return "low";
    return available * 10 <= threshold * 13 ? "near" : "ok";
  }

  function adjustOrderUsage({ balance, previousUsage, currentUsage, accountedUsage }) {
    const available = toThousandths(balance, "O saldo");
    const previous = toThousandths(previousUsage, "A quantidade anterior");
    const current = toThousandths(currentUsage, "A quantidade atual");
    const accounted = toThousandths(accountedUsage, "A quantidade já baixada");
    if (accounted > previous) throw new Error("A quantidade baixada não pode superar a quantidade anterior.");

    const change = current - previous;
    const movement = change > 0 ? -change : change < 0 ? Math.min(-change, accounted) : 0;
    if (available + movement < 0) throw new Error("Saldo de estoque insuficiente.");
    if (available + movement > MAX_QUANTITY * 1000) throw new Error("O saldo excede o limite permitido.");
    return {
      balance: (available + movement) / 1000,
      accountedUsage: (accounted - movement) / 1000,
      movement: movement / 1000,
    };
  }

  function applyOrderChanges({ previousItems, currentItems, catalog, movements, createMovement }) {
    const updated = [...movements];
    const currentById = new Map(currentItems.map((item) => [item.id, item]));
    for (const previous of previousItems) {
      const current = currentById.get(previous.id);
      const linked = updated.filter((entry) => entry.serviceOrderItemId === previous.id);
      const accountedUsage = linked.reduce((sum, entry) =>
        sum + (entry.kind === "saida" ? 1 : -1) * Math.round(entry.quantity * 1000), 0) / 1000;
      if (current && linked.length && (current.company !== previous.company
        || current.catalogItemId !== previous.catalogItemId || current.serviceOrderId !== previous.serviceOrderId
        || current.unit !== previous.unit || current.kind !== previous.kind)) {
        throw new Error("Não é possível alterar o vínculo de um item com histórico de estoque.");
      }
      const previousUsage = Number(previous.executedQuantity || 0);
      const currentUsage = current ? Number(current.executedQuantity || 0) : 0;
      if (previousUsage === currentUsage) continue;
      const item = catalog.find((entry) => entry.id === previous.catalogItemId);
      if (!item || !item.tracksStock || previous.kind === "servico") {
        if (accountedUsage !== 0) throw new Error("Item com estoque baixado não possui vínculo válido.");
        continue;
      }
      if (item.company !== previous.company || item.kind !== previous.kind || item.unit !== previous.unit) {
        throw new Error("O item da OS não corresponde ao catálogo desta empresa e unidade.");
      }
      const balance = updated.filter((entry) => entry.catalogItemId === item.id)
        .reduce((sum, entry) => sum + (entry.kind === "entrada" ? 1 : -1) * Math.round(entry.quantity * 1000), 0) / 1000;
      const result = adjustOrderUsage({ balance, previousUsage, currentUsage, accountedUsage });
      if (!result.movement) continue;
      if (result.movement < 0 && item.isActive === false) {
        throw new Error("O item de estoque está inativo; não é possível registrar nova utilização.");
      }
      if (typeof createMovement !== "function") throw new Error("A alteração da OS exige uma operação de estoque autorizada.");
      updated.push(createMovement({
        catalogItemId: item.id, company: item.company, kind: result.movement < 0 ? "saida" : "entrada",
        quantity: Math.abs(result.movement), balanceAfter: result.balance, itemKind: item.kind, unit: item.unit,
        serviceOrderId: previous.serviceOrderId, serviceOrderItemId: previous.id,
        reason: !current ? "Devolução por remoção de item da OS"
          : result.movement < 0 ? "Utilização em ordem de serviço" : "Devolução por ajuste de ordem de serviço",
      }));
    }
    return updated;
  }

  function flattenOrderItems(orders) {
    return orders.flatMap((order) => (Array.isArray(order.serviceOrderItems) ? order.serviceOrderItems : [])
      .map((item) => ({ ...item, serviceOrderId: order.id, company: order.company })));
  }

  function protectOrderHistory(previousOrders, currentOrders, movements) {
    const currentById = new Map(currentOrders.map((order) => [order.id, order]));
    for (const previous of previousOrders) {
      if (!movements.some((entry) => entry.serviceOrderId === previous.id)) continue;
      const current = currentById.get(previous.id);
      if (!current || current.company !== previous.company) {
        throw new Error("Não é possível excluir ou mudar a empresa de uma OS com histórico de estoque.");
      }
    }
  }

  global.AceguaStockRules = Object.freeze({ adjustOrderUsage, applyOrderChanges, flattenOrderItems, protectOrderHistory, stockLevel });
})(globalThis);
