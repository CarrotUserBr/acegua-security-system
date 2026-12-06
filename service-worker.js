const CACHE_NAME = "acegua-shell-v62";
const APP_SHELL_PATHS = [
  "./index.html",
  "./manifest.webmanifest",
  "./assets/styles/style.css",
  "./assets/scripts/app.js",
  "./assets/scripts/accounts-payable-rules.js",
  "./assets/scripts/financial-workflows.js",
  "./assets/scripts/client-import.js",
  "./assets/scripts/legacy-storage.js",
  "./assets/scripts/stock-rules.js",
  "./assets/scripts/stock-legacy.js",
  "./assets/scripts/demo-indexeddb.js",
  "./assets/scripts/demo-seed.js",
  "./assets/scripts/supabase-config.js",
  "./assets/images/logosVariants/Logo%20padr%C3%A3o.png",
  "./assets/images/logosVariants/Logo%20para%20fundo%20preto.png",
  "./assets/images/pwa/icon-192.png",
  "./assets/images/pwa/icon-512.png",
  "./assets/images/pwa/apple-touch-icon.png",
];
const APP_SHELL_URLS = APP_SHELL_PATHS.map((path) => new URL(path, self.registration.scope).href);

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => Promise.all(
        cacheNames
          .filter((name) => name.startsWith("acegua-shell-") && name !== CACHE_NAME)
          .map((name) => caches.delete(name)),
      ))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const requestUrl = new URL(request.url);
  if (requestUrl.origin !== self.location.origin) return;

  if (request.mode === "navigate" && requestUrl.pathname.startsWith(new URL(self.registration.scope).pathname)) {
    event.respondWith(
      fetch(request).catch(() => caches.match(new URL("./index.html", self.registration.scope).href)),
    );
    return;
  }

  const cachedAsset = APP_SHELL_URLS.find((asset) => new URL(asset).pathname === requestUrl.pathname);
  if (!cachedAsset) return;

  if (requestUrl.pathname.endsWith("/assets/scripts/app.js") || requestUrl.pathname.endsWith("/assets/styles/style.css")) {
    event.respondWith(
      fetch(request, { cache: "no-cache" }).catch(() => caches.match(cachedAsset)),
    );
    return;
  }

  event.respondWith(
    caches.match(cachedAsset).then((response) => response || fetch(request)),
  );
});
