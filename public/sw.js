/* DineFlow service worker: keeps the POS shell, code and product images available offline. */
const VERSION = new URL(self.location.href).searchParams.get('v') || 'v1';
const CACHE = `dineflow-${VERSION}`;
const SHELL = ['/pos', '/offline', '/manifest.json', '/icons/icon-192.png', '/icons/icon-512.png'];
const PAGES = ['/pos', '/offline'];

async function put(cache, url) {
  try {
    const res = await fetch(url, { credentials: 'same-origin' });
    if (!res.ok || res.redirected) return null; // never cache a login redirect as the POS
    await cache.put(url, res.clone());
    return res;
  } catch { return null; }
}
async function precache() {
  const cache = await caches.open(CACHE);
  for (const url of SHELL) {
    const res = await put(cache, url);
    if (res && PAGES.includes(url)) {
      const html = await res.text();
      const assets = [...new Set(html.match(/\/_next\/static\/[^"'\\\s)]+/g) || [])];
      await Promise.all(assets.map((a) => put(cache, a)));
    }
  }
}
self.addEventListener('install', (e) => e.waitUntil(precache().then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  const keys = (await caches.keys()).filter((k) => k.startsWith('dineflow-') && k !== CACHE);
  // keep the previous version until this one has a usable POS page
  if (await (await caches.open(CACHE)).match('/pos')) await Promise.all(keys.map((k) => caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener('message', (e) => {
  if (e.data?.type !== 'cache') return;
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    for (const u of e.data.urls) if (new URL(u).origin === self.location.origin && !(await cache.match(u))) await put(cache, u);
    if (!(await cache.match('/pos'))) await precache();
  })());
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const isImage = url.pathname.includes('/storage/v1/object/public/');
  if (url.origin !== self.location.origin && !isImage) return; // Supabase API calls are never cached

  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        // on a weak connection, fall back to the saved POS after 4 seconds
        const res = await fetch(req, url.pathname === '/pos' && (await caches.match('/pos')) ? { signal: AbortSignal.timeout(4000) } : undefined);
        if (url.pathname === '/pos' && res.ok && !res.redirected) (await caches.open(CACHE)).put('/pos', res.clone());
        return res;
      } catch {
        return (await caches.match(url.pathname, { ignoreSearch: true })) || (await caches.match('/offline')) || Response.error();
      }
    })());
    return;
  }
  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/icons/') || url.pathname.startsWith('/images/') || url.pathname === '/manifest.json' || isImage) {
    e.respondWith((async () => {
      const hit = await caches.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok || res.type === 'opaque') (await caches.open(CACHE)).put(req, res.clone());
      return res;
    })());
  }
});
