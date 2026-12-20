const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

// Fotos do catálogo/estoque no Supabase Storage (v1.17.0): referência
// "storage:<empresa>/<item>/<arquivo>", bucket privado, políticas por
// permissão de catálogo + empresa, base64 antigo compatível e migração
// automática idempotente no primeiro acesso de quem tem catalog.edit.
const appSource = fs.readFileSync("assets/scripts/app.js", "utf8");
const migration = fs.readFileSync(
  "supabase/migrations/20261220020000_add_catalog_item_photos_storage.sql", "utf8");
const schema = fs.readFileSync("supabase/schema.sql", "utf8");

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
["isStoragePhotoRef", "storagePhotoPath", "catalogPhotoStoragePath"]
  .forEach((name) => vm.runInContext(extractFunction(name), context));
const { isStoragePhotoRef, storagePhotoPath, catalogPhotoStoragePath } = context;

assert.equal(
  catalogPhotoStoragePath("cenoura_tech_solutions", "CT-123", "abc.jpg"),
  "cenoura_tech_solutions/CT-123/abc.jpg");
assert.equal(isStoragePhotoRef("storage:cenoura_tech_solutions/CT-123/abc.jpg"), true);
assert.equal(storagePhotoPath("storage:cenoura_tech_solutions/CT-123/abc.jpg"),
  "cenoura_tech_solutions/CT-123/abc.jpg");
assert.equal(isStoragePhotoRef("data:image/jpeg;base64,AAAA"), false);

// Migration e schema: bucket privado de 1 MB e 4 políticas amarradas a
// permissão de catálogo + acesso à empresa da primeira pasta.
for (const source of [migration, schema]) {
  assert.match(source, /'catalog-item-photos',\s*\n\s*'catalog-item-photos',\s*\n\s*false,\s*\n\s*1048576,/);
  assert.match(source, /has_permission\('catalog\.view'\)/);
  assert.match(source, /has_permission\('catalog\.create'\) or public\.has_permission\('catalog\.edit'\)/);
  assert.match(source, /has_company_access\(split_part\(name, '\/', 1\)\)/);
}
assert.equal((migration.match(/create policy/g) || []).length, 4);

// Upload/exibição/exclusão/migração ligados no app; DEMO não toca o Storage
// real (upload só no ambiente nuvem) e base64 antigo continua exibindo.
assert.match(appSource, /const CATALOG_PHOTO_BUCKET = "catalog-item-photos";/);
assert.match(appSource, /storage\.from\(CATALOG_PHOTO_BUCKET\)\s*\n?\s*\.upload\(/);
assert.match(appSource, /data-catalog-storage-path/);
assert.match(appSource, /async function migrateCatalogPhotosToStorage\(\)/);
assert.match(appSource, /hasPermission\("catalog\.edit"\)/);
assert.match(appSource, /deleteStoragePhotos\(\[storagePhotoPath\(existingItem\.image\)\], CATALOG_PHOTO_BUCKET\)/);

console.log("catalog-photos-storage: ok");
