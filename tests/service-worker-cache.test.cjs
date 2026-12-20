const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const handlers = {};
const cached = new Map([
  ["http://localhost/assets/scripts/app.js?v=1.14.0", "cached-app"],
  ["http://localhost/assets/styles/style.css?v=1.14.0", "cached-style"],
  ["http://localhost/assets/scripts/client-import.js?v=1.14.0", "cached-import"],
]);
let offline = false;
let calls = [];
const context = {
  URL,
  self: {
    location: { origin: "http://localhost" },
    registration: { scope: "http://localhost/" },
    addEventListener: (event, handler) => { handlers[event] = handler; },
  },
  caches: { match: async (url) => cached.get(url) },
  fetch: async (request, options) => {
    calls.push({ request, options });
    if (offline) throw new Error("offline");
    return `network:${request.url}`;
  },
};
vm.runInNewContext(fs.readFileSync("service-worker.js", "utf8"), context);

async function request(path) {
  let response;
  handlers.fetch({
    request: { method: "GET", url: `http://localhost${path}`, mode: "cors" },
    respondWith: (promise) => { response = promise; },
  });
  assert.ok(response, `No response for ${path}`);
  return response;
}

(async () => {
  for (const [path, fallback] of [
    ["/assets/scripts/app.js?v=1.14.0", "cached-app"],
    ["/assets/styles/style.css?v=1.14.0", "cached-style"],
  ]) {
    offline = false;
    calls = [];
    assert.equal(await request(path), `network:http://localhost${path}`);
    assert.equal(calls[0].options.cache, "no-cache");
    offline = true;
    assert.equal(await request(path), fallback);
  }
  // Todo JS/CSS do shell é network-first online (nunca HTML novo com script
  // antigo), inclusive com URL versionada; cache só como fallback offline.
  offline = false;
  calls = [];
  assert.equal(
    await request("/assets/scripts/client-import.js?v=1.14.0"),
    "network:http://localhost/assets/scripts/client-import.js?v=1.14.0");
  assert.equal(calls[0].options.cache, "no-cache");
  offline = true;
  assert.equal(await request("/assets/scripts/client-import.js?v=1.14.0"), "cached-import");
  console.log("PASS: online assets use fresh files; offline assets use cache");
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
