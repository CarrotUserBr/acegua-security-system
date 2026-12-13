const assert = require("node:assert/strict");
require("../assets/scripts/stock-rules.js");
require("../assets/scripts/stock-legacy.js");

const { adjustOrderUsage, applyOrderChanges, stockLevel } = globalThis.AceguaStockRules;
assert.equal(stockLevel(0, null), null);
assert.equal(stockLevel(0, 0), "low");
assert.equal(stockLevel(0.001, 0), "ok");
assert.equal(stockLevel(10, 10), "low");
assert.equal(stockLevel(13, 10), "near");
assert.equal(stockLevel(13.001, 10), "ok");
assert.equal(stockLevel(0.013, 0.01), "near");
assert.equal(stockLevel(0.014, 0.01), "ok");
assert.throws(() => stockLevel(0, 0.0001), /três casas/);
assert.throws(() => stockLevel(0, -1), /não negativa/);
const localBalances = globalThis.AceguaLegacyStock.listBalances([], [
  { id: "configured", company: "acegua_security", name: "Item", unit: "un", kind: "produto", tracksStock: true, minimumStock: 0 },
  { id: "unset", company: "acegua_security", name: "Material", unit: "un", kind: "material", tracksStock: true },
]);
assert.deepEqual(localBalances.map((item) => item.minimumStock), [0, null]);
let state = adjustOrderUsage({ balance: 5, previousUsage: 10, currentUsage: 12, accountedUsage: 0 });
assert.deepEqual(state, { balance: 3, accountedUsage: 2, movement: -2 });
state = adjustOrderUsage({ balance: state.balance, previousUsage: 12, currentUsage: 5, accountedUsage: state.accountedUsage });
assert.deepEqual(state, { balance: 5, accountedUsage: 0, movement: 2 });
state = adjustOrderUsage({ balance: state.balance, previousUsage: 5, currentUsage: 8, accountedUsage: state.accountedUsage });
assert.deepEqual(state, { balance: 2, accountedUsage: 3, movement: -3 });
assert.deepEqual(
  adjustOrderUsage({ balance: 0.003, previousUsage: 0, currentUsage: 0.002, accountedUsage: 0 }),
  { balance: 0.001, accountedUsage: 0.002, movement: -0.002 },
);
assert.deepEqual(
  adjustOrderUsage({ balance: 1, previousUsage: 1, currentUsage: 1, accountedUsage: 0 }),
  { balance: 1, accountedUsage: 0, movement: 0 },
);
assert.throws(() => adjustOrderUsage({ balance: 1, previousUsage: 0, currentUsage: 2, accountedUsage: 0 }), /insuficiente/);
assert.throws(() => adjustOrderUsage({ balance: 1, previousUsage: 0, currentUsage: 0.0001, accountedUsage: 0 }), /três casas/);
assert.throws(() => adjustOrderUsage({ balance: 1, previousUsage: 1, currentUsage: 0, accountedUsage: 2 }), /superar/);
const catalog = [{ id: "p", company: "cts", kind: "produto", unit: "un", tracksStock: true }];
const item = { id: "i", serviceOrderId: "os", catalogItemId: "p", company: "cts", kind: "produto", unit: "un", executedQuantity: 10 };
const opening = [{ id: "entrada", catalogItemId: "p", kind: "entrada", quantity: 5 }];
const createMovement = (data) => ({ ...data, id: "movimento" });
const increased = applyOrderChanges({ previousItems: [item], currentItems: [{ ...item, executedQuantity: 12 }], catalog, movements: opening, createMovement });
assert.equal(increased[1].quantity, 2);
assert.equal(increased[1].balanceAfter, 3);
const reduced = applyOrderChanges({ previousItems: [{ ...item, executedQuantity: 12 }], currentItems: [{ ...item, executedQuantity: 5 }], catalog, movements: increased, createMovement });
assert.equal(reduced[2].quantity, 2);
assert.equal(reduced[2].balanceAfter, 5);
assert.throws(() => applyOrderChanges({ previousItems: [item], currentItems: [{ ...item, executedQuantity: 16 }], catalog, movements: opening, createMovement }), /insuficiente/);
assert.equal(opening.length, 1);
console.log("PASS: histórico, devoluções, precisão e saldo insuficiente");
