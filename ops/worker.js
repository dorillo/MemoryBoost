// Установка завершается только после получения полного набора файлов.
self.addEventListener("install", (event) =>
  event.waitUntil(
    caches
      .open(version)
      .then((cache) =>
        cache.addAll(
          assets.map((url) => new Request(url, { cache: "reload" })),
        ),
      ),
  ),
);
// Браузер активирует новую версию, когда закроются вкладки со старой.
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith("mb-static-") && key !== version)
          await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const request = event.request,
    url = new URL(request.url);
  if (
    request.method !== "GET" ||
    url.origin !== location.origin ||
    url.pathname.startsWith("/api/")
  )
    return;
  const page = request.mode === "navigate";
  if (!page && !assets.includes(url.pathname)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(version);
      const cached = await cache.match(page ? "/index.html" : url.pathname);
      return cached || fetch(request);
    })(),
  );
});
