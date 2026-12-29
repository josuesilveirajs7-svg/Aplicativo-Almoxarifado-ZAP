/* ZAP Almoxarifado: guarda o app no celular. A página vem da internet quando há sinal (atualiza sozinha); sem sinal, abre a última versão. */
const VERSAO = 'zap-almox-v10';
const ARQUIVOS = ['./', 'index.html', 'app.js', 'logo.svg', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSAO);
    try {
      const r = await Promise.race([fetch(req, { cache: 'no-store' }), new Promise((_, n) => setTimeout(() => n(new Error('lento')), 5000))]);
      if (r && r.ok) cache.put(req, r.clone());
      return r;
    } catch (err) {
      return (await cache.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' ? await cache.match('index.html') : Response.error());
    }
  })());
});
