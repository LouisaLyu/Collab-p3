const cacheVersion = "dev";
const scope = self.registration.scope;
const cachePrefix = `bagtrace:${scope}:`;
const cacheName = `${cachePrefix}${cacheVersion}`;
const files = ["./", "index.html", "styles.css", "script.js", "data.js", "storage.js", "photos.js", "report.js", "manifest.webmanifest", "assets/bagtrace.svg", "assets/luggage.jpg", "assets/field-case.jpg", "assets/weekender.jpg"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(files)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith(cachePrefix) && key !== cacheName).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET" || !event.request.url.startsWith(scope)) return;
  if (event.request.mode === "navigate") {
    event.respondWith(fetch(event.request).catch(() => caches.match(scope, { cacheName })));
    return;
  }
  if (cacheVersion === "dev") {
    event.respondWith(fetch(event.request).catch(() => caches.match(event.request, { cacheName })));
    return;
  }
  event.respondWith(caches.match(event.request, { cacheName }).then((cached) => cached || fetch(event.request)));
});
