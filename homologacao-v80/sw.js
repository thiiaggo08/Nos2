/* Retira somente o cache de atendimento da rota histórica de homologação.
 * Dados do usuário e caches existentes não são removidos. */
self.addEventListener("install",event=>event.waitUntil(self.skipWaiting()));
self.addEventListener("activate",event=>event.waitUntil(self.clients.claim()));
