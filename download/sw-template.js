"use strict";
const cacheName = "lowstim-slate-" + "@VERSION@";
const assets = "@ASSETS@";
const shellURLs = new Set(assets.map(path => new URL(path, self.registration.scope).href));
self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await Promise.all(assets.filter(path => path.endsWith(".html")).map(async path => {
      const page = await fetch(new Request(path === "./index.html" ? "./" : path, {cache: "reload"}));
      if (!page.ok) throw new Error(`The offline page could not be loaded: ${path}`);
      const headers = new Headers(page.headers);
      headers.delete("Content-Encoding");
      headers.delete("Content-Length");
      // A navigation request cannot use a cached response with its redirect flag set.
      await cache.put(path, new Response(page.body, {headers}));
    }));
    await cache.addAll(assets.filter(path => !path.endsWith(".html")).map(path => new Request(path, {cache: "reload"})));
  })());
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if ((key.startsWith("lowstim-slate-") || key.startsWith("doodle-forge-shell-")) && key !== cacheName) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", event => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  const isHome = url.pathname === new URL(".", self.registration.scope).pathname;
  const html = req.mode === "navigate" && !url.pathname.endsWith(".html") ?
    new URL(url.pathname+".html",url.origin).href : null;
  if (isHome || shellURLs.has(url.href) || html && shellURLs.has(html)) {
    const key = isHome ? new URL("index.html", self.registration.scope).href : shellURLs.has(url.href) ? req.url : html;
    event.respondWith(caches.open(cacheName).then(async cache => (await cache.match(key)) || fetch(req)));
  }
});
