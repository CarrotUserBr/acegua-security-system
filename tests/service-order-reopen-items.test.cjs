const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

// Regressão: reabrir uma OS concluída (concluida -> andamento) só mudava a
// memória local; saveOrders nunca era chamado para OS já concluída, então o
// banco continuava "concluida" e add_service_order_item recusava itens com
// "Items cannot be added to a completed service order." numa OS que a tela
// mostrava reaberta.
const appSource = fs.readFileSync("assets/scripts/app.js", "utf8");
const schemaSource = fs.readFileSync("supabase/schema.sql", "utf8");

function extractFunction(name) {
  let start = appSource.indexOf(`function ${name}(`);
  assert.notEqual(start, -1, `função ${name} não encontrada em app.js`);
  let depth = 0;
  for (let index = appSource.indexOf("{", start); index < appSource.length; index += 1) {
    if (appSource[index] === "{") depth += 1;
    if (appSource[index] === "}") {
      depth -= 1;
      if (depth === 0) return appSource.slice(start, index + 1);
    }
  }
  throw new Error(`função ${name} sem fechamento`);
}

const context = {};
vm.createContext(context);
vm.runInContext(extractFunction("shouldPersistOrderDetails"), context);
const { shouldPersistOrderDetails } = context;

// Reabrir OS concluída precisa persistir (é o que libera os itens no banco).
assert.equal(shouldPersistOrderDetails({ status: "concluida" }, { status: "andamento" }), true);
assert.equal(shouldPersistOrderDetails({ status: "concluida" }, { status: "agendada" }), true);

// OS não concluída continua persistindo normalmente (criar/editar/concluir).
assert.equal(shouldPersistOrderDetails({ status: "agendada" }, { status: "andamento" }), true);
assert.equal(shouldPersistOrderDetails({ status: "andamento" }, { status: "concluida" }), true);
assert.equal(shouldPersistOrderDetails({ status: "agendada" }, { status: "agendada" }), true);

// Editar mantendo concluída segue sem persistir (proteção do encerramento
// financeiro já existente; itens continuam bloqueados pela guarda do banco).
assert.equal(shouldPersistOrderDetails({ status: "concluida" }, { status: "concluida" }), false);

// saveOrderDetails precisa usar a regra (não voltar ao "!alreadyCompleted").
assert.match(
  appSource,
  /if \(shouldPersistOrderDetails\(currentOrder, updatedOrder\) && !await saveOrders\(updatedOrder\)\)/,
);

// A guarda do banco é pelo status atual: concluída bloqueia, reaberta libera.
assert.match(schemaSource, /if v_order\.status = 'concluida' then\s*\n\s*raise exception 'Items cannot be added to a completed service order\.'/);
assert.match(schemaSource, /raise exception 'Items cannot be changed after the service order is completed\.'/);

console.log("service-order-reopen-items: ok");
