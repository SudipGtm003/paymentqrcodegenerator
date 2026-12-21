const CACHE = "pay-profile-BUILD_ID";
const ASSETS = [
  "./",
  "./index.html",
  "./about.html",
  "./services.html",
  "./contact.html",
  "./icons/mark.svg",
  "./js/pay.js",
  "./js/pay.css",
  "./js/theme.js",
  "./js/site.js",
  "./js/jsqr.js",
  "./js/qrcode.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
];
self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(ASSETS))
      .then(() => self.skipWaiting()),
  );
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("pay-profile-") && k !== CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});
const urls = new Set(
  ASSETS.map((path) => new URL(path, self.location.href).href),
);
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  url.search = "";
  url.hash = "";
  if (request.method !== "GET" || !urls.has(url.href)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      return (await cache.match(url.href)) || fetch(request);
    })(),
  );
});
