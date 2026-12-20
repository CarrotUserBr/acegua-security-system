const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

// Detalhes da validação em produção (v1.14.1): destaque da barra lateral
// seguindo o módulo aberto, Catálogo abrindo com itens, percentuais pt-BR
// e logo da sidebar sem corte/sobreposição.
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
for (const name of ["formatPercent", "navRouteForHash", "resolveCatalogCompany"]) {
  vm.runInContext(extractFunction(name), context);
}

// Percentuais com vírgula pt-BR.
assert.equal(context.formatPercent(27.7), "27,7%");
assert.equal(context.formatPercent(100), "100,0%");
assert.equal(context.formatPercent(0), "0,0%");
assert.equal(context.formatPercent(null), "—");
assert.equal(context.formatPercent(undefined), "—");
assert.ok(!appSource.includes("percentage.toFixed(1)"), "legenda do gráfico ainda usa ponto decimal");

// Hash -> módulo (destaque e navegação por voltar/avançar/logo).
assert.deepEqual({ ...context.navRouteForHash("#clientes") }, { page: "clientes" });
assert.deepEqual({ ...context.navRouteForHash("#orcamentos") }, { page: "orcamentos" });
assert.deepEqual({ ...context.navRouteForHash("#estoque") }, { page: "estoque" });
assert.deepEqual(
  { ...context.navRouteForHash("#orcamentos/pendentes") },
  { page: "orcamentos", filter: "orcamento_pendente" },
);
assert.deepEqual({ ...context.navRouteForHash("#agenda/hoje") }, { page: "agenda", todayOnly: true });
assert.equal(context.navRouteForHash("#cliente/abc"), null);
assert.equal(context.navRouteForHash(""), null);
assert.equal(context.navRouteForHash("#desconhecido"), null);

// Destaque derivado da página aberta e href de Orçamentos coerente.
assert.ok(appSource.includes('document.querySelector(`.nav-link[data-page="${page}"]`) || activeLink'),
  "destaque não é derivado da página aberta");
assert.ok(html.includes('<a class="nav-link" href="#orcamentos" data-page="orcamentos">'),
  "href de Orçamentos não aponta para #orcamentos");

// Catálogo: abre em todas as empresas quando há acesso às duas; com uma
// empresa só (ou DEMO), abre nela; escolha válida do usuário é mantida.
const CTS = "cenoura_tech_solutions";
const AS = "acegua_security";
assert.equal(context.resolveCatalogCompany("all", [CTS, AS], AS), "all");
assert.equal(context.resolveCatalogCompany(AS, [CTS, AS], AS), AS);
assert.equal(context.resolveCatalogCompany(CTS, [CTS, AS], AS), CTS);
assert.equal(context.resolveCatalogCompany("all", [CTS], AS), CTS);
assert.equal(context.resolveCatalogCompany("all", [AS], AS), AS);
assert.equal(context.resolveCatalogCompany("all", [], AS), "all");
assert.ok(appSource.includes('let activeCatalogCompany = "all";'),
  "catálogo não abre em todas as empresas");

// Logo da sidebar: marca/nav não encolhem no flex (sem corte nem
// sobreposição do rótulo "Operação"), logo inteira com object-fit.
assert.ok(css.includes(".brand { flex: 0 0 auto;"), "marca pode encolher e cortar a logo");
assert.ok(css.includes(".side-nav { flex: 0 0 auto;"), "navegação pode encolher sobre a logo");
assert.ok(css.includes(".brand-logo { width: auto; max-width: min(148px, 100%); height: 96px; object-fit: contain;"),
  "logo desktop sem object-fit/respiro corretos");
assert.ok(css.includes(".sidebar.is-open .brand-logo { width: auto; max-width: min(136px, 100%); height: 88px; object-fit: contain;"),
  "logo mobile/drawer sem object-fit/respiro corretos");

console.log("validation-details: ok");
