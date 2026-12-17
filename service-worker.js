const CACHE_VERSION = "fisioplus-v16";
const STATIC_ASSETS = [
  "/",
  "/index.html",
  "/app.js",
  "/manifest.json",
  "/fisioplus.css",
  "/fisioplus-perfil.js",
  "/fp-modulo-auth.js",
  "/fp-pacientes.js",
  "/fp-avaliacoes.js",
  "/fp-migrar-mq.js",
  "/logo-mark.png",
  "/logo-mark-hub.png",
  "/icon-192.png",
  "/icon-512.png"
];

// ─── INSTALL: cacheia assets estáticos ───────────────────────────────────
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll(STATIC_ASSETS))
  );
  // Força ativação imediata sem esperar o SW antigo fechar
  self.skipWaiting();
});

// ─── ACTIVATE: remove caches antigos e assume controle imediato ──────────
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== CACHE_VERSION && k !== CDN_CACHE)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

// ─── FETCH ────────────────────────────────────────────────────────────────
// • Bibliotecas do Firebase (www.gstatic.com/firebasejs/<versão>/) e arquivos
//   de fonte: nunca mudam para a mesma URL → cache primeiro (abre sem rede).
// • CSS do Google Fonts: usa o cache e atualiza em segundo plano.
// • Arquivos do próprio site (hub e módulos): rede primeiro; se a rede
//   demorar ou cair, usa a cópia salva.
// • Banco de dados, login, EmailJS, Analytics e o painel admin: sempre direto
//   da rede, sem passar pelo Service Worker.
const CDN_CACHE = "fisioplus-cdn-v1";
const NET_TIMEOUT_MS = 4000;

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  let url;
  try { url = new URL(req.url); } catch (_) { return; }

  if (url.hostname === "www.gstatic.com" && url.pathname.startsWith("/firebasejs/")) {
    event.respondWith(cacheFirst(req));
    return;
  }
  if (url.hostname === "fonts.gstatic.com") {
    event.respondWith(cacheFirst(req));
    return;
  }
  if (url.hostname === "fonts.googleapis.com") {
    event.respondWith(staleWhileRevalidate(req));
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/painel")) return;

  event.respondWith(networkFirst(event, req));
});

async function cacheFirst(req) {
  const cache = await caches.open(CDN_CACHE);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res && (res.ok || res.type === "opaque")) cache.put(req, res.clone());
  return res;
}

async function staleWhileRevalidate(req) {
  const cache = await caches.open(CDN_CACHE);
  const hit = await cache.match(req);
  const net = fetch(req).then((res) => {
    if (res && res.ok) cache.put(req, res.clone());
    return res;
  }).catch(() => hit);
  return hit || net;
}

async function networkFirst(event, req) {
  const cache = await caches.open(CACHE_VERSION);
  const net = fetch(req).then((res) => {
    if (res && res.status === 200) {
      const copy = res.clone();
      event.waitUntil(cache.put(req, copy));
    }
    return res;
  });
  // Página aberta com parâmetros (ex.: /?plan=...) usa a mesma cópia salva.
  const fromCache = () => caches.match(req, { ignoreSearch: req.mode === "navigate" });
  let timer;
  const slow = new Promise((resolve) => {
    timer = setTimeout(async () => resolve(await fromCache()), NET_TIMEOUT_MS);
  });
  try {
    const res = await Promise.race([net, slow.then((c) => c || net)]);
    clearTimeout(timer);
    return res;
  } catch (_) {
    clearTimeout(timer);
    const c = await fromCache();
    if (c) return c;
    if (req.mode === "navigate") {
      const home = await caches.match("/index.html");
      if (home) return home;
    }
    return Response.error();
  }
}

// ─── MESSAGE: força update quando solicitado pelo app ────────────────────
self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") {
    self.skipWaiting();
  }
});
