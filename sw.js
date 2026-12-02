/* 发布静态文件有变动时，同时递增修订号。不同子目录的站点独立管理缓存。 */
const prefix = 'yixiang:' + self.registration.scope + ':';
const version = prefix + '2026-12-02.13';
const files = [
  'index.html', 'manifest.webmanifest', 'data/hexagrams.json',
  'assets/icon.svg', 'assets/icon-180.png', 'assets/icon-192.png', 'assets/icon-512.png',
  'styles/core.css', 'styles/atlas.css', 'styles/gua.css', 'styles/bian.css',
  'styles/pages.css', 'styles/extra.css',
  'assets/seals/zhen.svg', 'assets/seals/fu.svg', 'assets/seals/jiu.svg',
  'js/yarrow.js', 'js/app.js', 'js/engine.js', 'js/corpus.js', 'js/store.js',
  'js/views/atlas.js', 'js/views/hex.js', 'js/views/jing.js',
  'js/views/bian.js', 'js/views/lu.js', 'js/views/guide.js',
];
const urls = new Set(files.map(path => new URL(path, self.registration.scope).href));
const entry = new URL('index.html', self.registration.scope).href;

self.addEventListener('install', event => {
  event.waitUntil(caches.open(version).then(cache =>
    cache.addAll([...urls].map(url => new Request(url, { cache: 'reload' })))
  ));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== version) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  url.search = '';
  url.hash = '';
  const isEntry = event.request.mode === 'navigate' &&
    (url.href === self.registration.scope || url.href === entry);
  if (!isEntry && !urls.has(url.href)) return;
  event.respondWith((async () => {
    const cached = await (await caches.open(version)).match(isEntry ? entry : url.href);
    return cached || fetch(event.request);
  })());
});
