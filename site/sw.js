// 네트워크를 먼저 쓰고, 연결이 없을 때만 저장해 둔 파일을 보여준다.
const CACHE = 'lotto-free-v1';
const FILES = ['./', 'styles.css', 'app.js', 'drum.js', 'lotto.js', 'manifest.json', 'icons/icon.svg', 'data/draws.json']
  .map((f) => new URL(f, self.registration.scope).href);

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)));
  self.skipWaiting();
});
self.addEventListener('activate', (e) => {
  // 같은 주소(github.io)의 다른 앱 캐시는 건드리지 않는다.
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('lotto-free-') && k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', (e) => {
  const url = e.request.url.split(/[?#]/)[0];
  if (e.request.method !== 'GET' || !FILES.includes(url)) return;
  e.respondWith(
    fetch(e.request).then((res) => {
      if (res.ok) {
        const copy = res.clone();
        e.waitUntil(caches.open(CACHE).then((c) => c.put(url, copy)));
      }
      return res;
    }).catch(() => caches.match(url))
  );
});
