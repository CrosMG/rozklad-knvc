// Сервіс-воркер «Розклад викладачів».
// Спершу завжди бере свіжі дані з мережі; без інтернету показує останню збережену копію.
const CACHE = "rozklad-v1";
const CORE = ["./", "./index.html", "./rozklad.csv", "./manifest.json", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const own = url.origin === location.origin;
  const fonts = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!own && !fonts) return; // аналітику та інше не чіпаємо

  if (fonts) { // шрифти не змінюються: спершу з кешу
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return res;
    })));
    return;
  }

  // свої файли: спершу мережа, без мережі — кеш
  const key = url.pathname.endsWith("rozklad.csv") ? new Request(url.origin + url.pathname) : req;
  e.respondWith(
    fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(key, copy)); }
      return res;
    }).catch(() => caches.match(key, { ignoreSearch: true }).then((hit) => hit || caches.match("./index.html")))
  );
});
