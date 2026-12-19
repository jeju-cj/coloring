// 앱 파일을 폰에 담아 두고(오프라인용), 인터넷이 되면 항상 서버에서 새 파일을 먼저 받아요.
const VERSION = '1.3.0';
const CACHE = 'coloring-' + VERSION;
const CORE = ['./', 'index.html', 'app.js', 'engine.js', 'photo.js', 'lineart.js', 'teed.bin', 'dojan.js', 'catalog.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const same = new URL(r.url).origin === location.origin;
  // 같은 사이트 파일은 브라우저 임시 저장(최대 10분)을 건너뛰고 서버에 새로 물어봐요.
  const req = same ? new Request(r, { cache: 'no-cache' }) : r;
  e.respondWith(fetch(req).then(res => { if (res.ok && (same || r.url.includes('pretendard'))) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); } return res; })
    .catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || caches.match('index.html'))));
});
