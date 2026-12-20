const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

// Fotos das OS no Supabase Storage (v1.16.0): referência "storage:<caminho>",
// caminho começando pela empresa (base das políticas), base64 antigo continua
// reconhecido como foto comum e removidos são detectados para exclusão.
const appSource = fs.readFileSync("assets/scripts/app.js", "utf8");
const migration = fs.readFileSync(
  "supabase/migrations/20261220010000_add_service_order_photos_storage.sql", "utf8");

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

const context = { console, ORDER_PHOTO_STORAGE_PREFIX: "storage:" };
vm.createContext(context);
["isStoragePhotoRef", "storagePhotoPath", "orderPhotoStoragePath", "removedStoragePhotoPaths"]
  .forEach((name) => vm.runInContext(extractFunction(name), context));
const { isStoragePhotoRef, storagePhotoPath, orderPhotoStoragePath, removedStoragePhotoPaths } = context;
const plain = (value) => JSON.parse(JSON.stringify(value));

const ref = "storage:cenoura_tech_solutions/AS-123/arrival/abc.jpg";
assert.equal(isStoragePhotoRef(ref), true);
assert.equal(isStoragePhotoRef("data:image/jpeg;base64,AAAA"), false);
assert.equal(isStoragePhotoRef(""), false);
assert.equal(storagePhotoPath(ref), "cenoura_tech_solutions/AS-123/arrival/abc.jpg");
assert.equal(storagePhotoPath("data:image/jpeg;base64,AAAA"), "");
assert.equal(
  orderPhotoStoragePath("acegua_security", "AS-9", "exit", "x.jpg"),
  "acegua_security/AS-9/exit/x.jpg");

// Removidos: só referências do Storage que saíram da lista; base64 não entra.
assert.deepEqual(plain(removedStoragePhotoPaths(
  [ref, "storage:cenoura_tech_solutions/AS-123/exit/old.jpg", "data:image/jpeg;base64,AAAA"],
  [ref, "data:image/jpeg;base64,BBBB"],
)), ["cenoura_tech_solutions/AS-123/exit/old.jpg"]);
assert.deepEqual(plain(removedStoragePhotoPaths([], [ref])), []);
assert.deepEqual(plain(removedStoragePhotoPaths(null, null)), []);

// Migration: bucket privado e políticas amarradas a permissão + empresa.
assert.match(migration, /'service-order-photos',\s*\n\s*'service-order-photos',\s*\n\s*false,/);
assert.match(migration, /has_permission\('orders\.view'\)/);
assert.match(migration, /has_company_access\(split_part\(name, '\/', 1\)\)/);
assert.equal((migration.match(/create policy/g) || []).length, 4);

// Upload/exibição/exclusão ligados no app; DEMO não toca o Storage real
// (upload e exclusão só no ambiente nuvem).
assert.match(appSource, /storage\.from\(ORDER_PHOTO_BUCKET\)\s*\n?\s*\.upload\(/);
assert.match(appSource, /createSignedUrl\(path, 3600\)/);
assert.match(appSource, /isCloudEnvironment\(\) && shouldPersistOrderDetails/);

console.log("order-photos-storage: ok");
