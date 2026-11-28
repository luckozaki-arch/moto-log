// 改版時把 VERSION 加 1，舊快取會自動清除
const VERSION = 'moto-v2';
const ASSETS = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('moto-v') && k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  // 油價：永遠先走網路，離線就回空值（App 會改用上次存的油價）
  if (new URL(e.request.url).pathname.endsWith('prices.json')) {
    e.respondWith(fetch(e.request).catch(() => new Response('null')));
    return;
  }
  e.respondWith(
    caches.open(VERSION).then(async cache => {
      const hit = await cache.match(e.request, { ignoreSearch: true });
      const net = fetch(e.request).then(res => {
        if (res.ok) cache.put(e.request, res.clone());
        return res;
      }).catch(() => hit || cache.match('./index.html'));
      return hit || net;
    })
  );
});

// 背景檢查「依時間」的到期項目（Android Chrome 已安裝 PWA 才有機會執行，時間由系統決定）
self.addEventListener('periodicsync', e => {
  if (e.tag !== 'due-check') return;
  e.waitUntil((async () => {
    const r = await (await caches.open('moto-meta')).match('due.json');
    if (!r) return;
    const t = new Date(); t.setDate(t.getDate() + 14);
    const f = d => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
    const now = f(new Date()), lim = f(t);
    const lines = (await r.json()).filter(x => x.d <= lim).map(x => x.n + (x.d < now ? ' 已逾期' : ' 即將到期 ' + x.d));
    if (lines.length) await self.registration.showNotification('愛車日誌：保養提醒', { body: lines.join('\n'), icon: 'icon-192.png', badge: 'icon-192.png', tag: 'due' });
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window' }).then(l => l.length ? l[0].focus() : clients.openWindow('./')));
});
