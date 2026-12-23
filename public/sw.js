const CACHE_NAME = 'whatsapp-archive-shell-v1.1.0';
const SHELL_URL = new URL('/', self.location.origin).href;
const STATIC_FILES = ['/manifest.webmanifest', '/icon.svg', '/icon-192.png', '/icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(cacheCurrentApp().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter((name) => name.startsWith('whatsapp-archive-shell-') && name !== CACHE_NAME)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(request);
        if (response.ok) {
          await cache.put(SHELL_URL, response.clone());
          await cacheAssetsReferencedBy(response.clone(), cache);
          return response;
        }
      } catch {}
      return (await cache.match(request)) || (await cache.match(SHELL_URL)) || Response.error();
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response.ok && url.pathname.startsWith('/assets/')) await cache.put(request, response.clone());
      return response;
    } catch {
      return cached || Response.error();
    }
  })());
});

async function cacheCurrentApp() {
  const cache = await caches.open(CACHE_NAME);
  const response = await fetch(SHELL_URL, { cache: 'reload' });
  if (!response.ok) throw new Error('Aplikasi tidak dapat disimpan untuk penggunaan offline.');
  await cache.put(SHELL_URL, response.clone());
  await cacheAssetsReferencedBy(response.clone(), cache);
  for (const path of STATIC_FILES) {
    const assetResponse = await fetch(new URL(path, self.location.origin));
    if (!assetResponse.ok) throw new Error(`Gagal menyimpan ${path}.`);
    await cache.put(new URL(path, self.location.origin), assetResponse.clone());
  }
}

async function cacheAssetsReferencedBy(response, cache) {
  const html = await response.text();
  const references = [...html.matchAll(/(?:src|href)=["']([^"']+)["']/g)].map((match) => match[1]);
  for (const reference of references) {
    const url = new URL(reference, self.location.origin);
    if (url.origin !== self.location.origin || !url.pathname.startsWith('/assets/')) continue;
    const assetResponse = await fetch(url);
    if (assetResponse.ok) await cache.put(url, assetResponse.clone());
  }
}
