/* Nós 2 — service worker: põe tudo em cache na primeira abertura; depois funciona sem internet. */
const VERSION = "nos2-v34"; // ao mudar, atualize também VERSAO em js/core.js
const FILES = [
  "./", "./index.html", "./espero.html", "./nosdois.html", "./conversa.html", "./rituais.html",
  "./js/core.js", "./js/espero-data.js", "./js/conversa-data.js", "./js/rituais-data.js", "./js/mcm-data.js", "./js/posicoes-data.js", "./js/vendor/noble-psi.min.js",
  "./manifest.webmanifest", "./icons/apple-touch-icon.png", "./icons/icon-192.png", "./icons/icon-512.png"
];
self.addEventListener("install", e => {
  // A nova versão espera o toque em "Atualizar" (PWA-01). Vindo de uma versão sem esse aviso (até v30), entra direto, uma única vez.
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(u => new Request(u, {cache: "reload"}))))
    .then(() => caches.keys()).then(ks => { if (ks.some(k => /^nos2-v([0-9]|[12][0-9]|30)$/.test(k))) return self.skipWaiting(); }));
});
self.addEventListener("message", e => { if (e.data && e.data.tipo === "atualizar") self.skipWaiting();
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  e.respondWith(caches.match(req, {ignoreSearch: true}).then(hit => hit || fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => req.mode === "navigate" ? caches.match("./index.html") : Response.error())));
});
