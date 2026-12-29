// Service worker mínimo — existe só para o site poder ser instalado como
// app (critério do Chrome/Android exige um fetch handler registrado).
// Não guarda nada em cache de propósito, para sempre mostrar a versão
// mais nova do site logo após cada publicação.
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  event.respondWith(fetch(event.request));
});
