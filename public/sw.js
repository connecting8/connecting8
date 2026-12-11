// Service worker: เก็บตัวแอปไว้ในเครื่องเพื่อใช้ออฟไลน์ (ข้อมูลอยู่ใน localStorage อยู่แล้ว)
const CACHE = 'c8-v2';
const SHELL = ['/', '/index.html', '/style.css', '/app.js', '/planner.js', '/logic.js', '/buzzer.js', '/sync.js',
  '/widget/scriptable.js', '/manifest.webmanifest', '/icon.svg', '/icon-192.png', '/apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/') || u.pathname === '/teacher') return;
  // เสิร์ฟจากแคชทันที แล้วอัปเดตแคชเงียบๆ จากเน็ต
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => null);
    return hit || (await net) || (e.request.mode === 'navigate' ? c.match('/') : Response.error());
  }));
});
