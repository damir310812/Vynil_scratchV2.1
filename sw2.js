const CACHE_NAME_SW2 = 'vinyl-scratch-sw2-index-v1';
const INDEX_URLS = ['./', './index.html'];

function isSw2Script(url) {
  return url.pathname.endsWith('/sw2.js') || url.pathname === 'sw2.js';
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME_SW2).then((cache) => cache.addAll(INDEX_URLS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  // Не удаляем кэши других воркеров — чистим только устаревшие версии самого sw2
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k.startsWith('vinyl-scratch-sw2-') && k !== CACHE_NAME_SW2)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Никогда не кэшируем сам sw2.js, чтобы избежать циклов и залипания воркера
  if (isSw2Script(url)) {
    event.respondWith(fetch(event.request, { cache: 'no-store' }));
    return;
  }

  // Кэшируем и обновляем только индекс / корень приложения
  const isIndexRequest =
    event.request.mode === 'navigate' ||
    url.pathname.endsWith('/') ||
    url.pathname.endsWith('/index.html');

  if (!isIndexRequest) return;

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME_SW2).then((cache) => {
            cache.put('./index.html', copy);
          });
        }
        return response;
      })
      .catch(() =>
        caches.match('./index.html').then((cached) => cached || caches.match('./'))
      )
  );
});
