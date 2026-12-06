const assert = require("node:assert/strict");
require("../assets/scripts/client-import.js");

const { parseCsv, duplicate, validate } = globalThis.AceguaClientImport;
const parsed = parseCsv('\uFEFFnome;endereço;telefone\r\n"Ana; Silva";"Rua ""A"", 1";123\r\n');
assert.deepEqual(parsed.headers, ["nome", "endereço", "telefone"]);
assert.deepEqual(parsed.rows, [["Ana; Silva", 'Rua "A", 1', "123"]]);
assert.throws(() => parseCsv('nome\n"não fechado'), /aspas não fechadas/);
assert.throws(() => parseCsv('nome\n"ana"x'), /conteúdo após aspas/);
assert(duplicate({ name: "Outro", documentNumber: "123.456.789-00" }, { name: "Ana", documentNumber: "12345678900" }));
assert(duplicate({ name: "ANA" }, { name: " Ana " }));
assert(!duplicate({ name: "Ana" }, { name: "Bia" }));
assert(validate({ name: "", documentNumber: "123", email: "errado" }).length === 3);
assert.deepEqual(validate({ name: "Ana", documentNumber: "12345678900", email: "ana@example.test" }), []);
console.log("PASS: leitura CSV, validação e identificação de possíveis duplicados");
