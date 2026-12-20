const CACHE_NAME = "acegua-shell-v92";
const APP_SHELL_PATHS = [
  "./index.html",
  "./manifest.webmanifest",
  "./assets/styles/style.css?v=1.18.0",
  "./assets/scripts/app.js?v=1.18.0",
  "./assets/scripts/order-receipt.js?v=1.18.0",
  "./assets/scripts/accounts-payable-rules.js?v=1.18.0",
  "./assets/scripts/financial-workflows.js?v=1.18.0",
  "./assets/scripts/client-import.js?v=1.18.0",
  "./assets/scripts/legacy-storage.js?v=1.18.0",
  "./assets/scripts/stock-rules.js?v=1.18.0",
  "./assets/scripts/stock-legacy.js?v=1.18.0",
  "./assets/scripts/demo-indexeddb.js?v=1.18.0",
  "./assets/scripts/demo-seed.js?v=1.18.0",
  "./assets/scripts/supabase-config.js?v=1.18.0",
  "./assets/images/acegua-logo-light.svg",
  "./assets/images/acegua-logo-dark.svg",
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

  // JS/CSS do shell sempre network-first (cache só como fallback offline):
  // servir script antigo com HTML novo descarta campos novos do formulário.
  if (/\.(?:js|css)$/.test(requestUrl.pathname)) {
    event.respondWith(
      fetch(request, { cache: "no-cache" }).catch(() => caches.match(cachedAsset)),
    );
    return;
  }

  event.respondWith(
    caches.match(cachedAsset).then((response) => response || fetch(request)),
  );
});
