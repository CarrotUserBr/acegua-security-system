const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

// Barra lateral reorganizada: seções por permissão e limpeza dos rótulos
// genéricos ("sistema operacional/gestão", caixa de ajuda).
const appSource = fs.readFileSync("assets/scripts/app.js", "utf8");
const html = fs.readFileSync("index.html", "utf8");
const css = fs.readFileSync("assets/styles/style.css", "utf8");

function extractFunction(name) {
  const start = appSource.indexOf(`function ${name}(`);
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

const context = { console };
vm.createContext(context);
vm.runInContext(extractFunction("navSectionVisible"), context);

// Seção só aparece se tiver ao menos um item visível (permissão).
assert.equal(context.navSectionVisible(0), false);
assert.equal(context.navSectionVisible(1), true);
assert.equal(context.navSectionVisible(3), true);

// Rótulos genéricos removidos da tela e do CSS.
for (const label of ["SISTEMA OPERACIONAL", "SISTEMA DE GESTÃO", "CENTRAL OPERACIONAL", "Precisa de ajuda?", "Estamos aqui para você.", "Modo local"]) {
  assert.ok(!html.includes(label), `index.html ainda contém "${label}"`);
  assert.ok(!appSource.includes(label), `app.js ainda contém "${label}"`);
}
assert.ok(!css.includes('content: "SISTEMA OPERACIONAL"') || css.includes('.brand::after { content: none; }'));

// Navegação agrupada nas três seções, com todos os módulos.
for (const section of ["Operação", "Comercial", "Gestão"]) {
  assert.ok(html.includes(`<p class="nav-section-label">${section}</p>`), `seção ${section} ausente`);
}
assert.equal((html.match(/data-nav-section/g) || []).length, 3);
for (const page of ["inicio", "ordens", "agenda", "orcamentos", "clientes", "catalogo", "estoque", "equipe", "financeiro"]) {
  assert.ok(html.includes(`data-page="${page}"`), `módulo ${page} ausente da navegação`);
}
// Ações da conta preservadas.
for (const id of ["account-menu-toggle", "account-change-password", "enter-demo", "exit-demo", "cloud-sign-out", "sidebar-version", "nav-open-count"]) {
  assert.ok(html.includes(`id="${id}"`), `#${id} removido`);
}
assert.ok(appSource.includes("syncNavSections();"), "syncNavSections não é chamada");

console.log("sidebar-reorganization: ok");
