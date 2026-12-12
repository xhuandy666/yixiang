/* 发布静态文件有变动时，同时递增修订号。不同子目录的站点独立管理缓存。 */
const prefix = 'yixiang:' + self.registration.scope + ':';
const version = prefix + '2026-12-12.22';
const files = [
  'index.html', 'manifest.webmanifest', 'data/hexagrams.json',
  'assets/icon.svg', 'assets/icon-180.png', 'assets/icon-192.png', 'assets/icon-512.png',
  'styles/core.css', 'styles/atlas.css', 'styles/gua.css', 'styles/bian.css',
  'styles/pages.css', 'styles/extra.css',
  'assets/seals/zhen.svg', 'assets/seals/fu.svg', 'assets/seals/jiu.svg',
  'styles/lookup.css', 'styles/sources.css', 'styles/lesson.css', 'styles/transform.css',
  'assets/reading.webp', 'assets/compare.webp', 'assets/atlas.webp', 'assets/moon.webp',
  'assets/learn.webp', 'styles/learn.css', 'js/learn.js', 'js/views/learn.js',
  'js/comparisons.js', 'js/views/compare.js', 'styles/compare.css',
  'assets/compare-dragon.webp', 'assets/compare-gates.webp', 'assets/compare-roots.webp',
  'js/home.js', 'js/reading.js', 'styles/home.css', 'assets/home.webp', 'assets/taiji.webp',
  'js/sources.js', 'js/views/lesson.js', 'js/views/study.js', 'js/views/transform.js',
  'js/yarrow.js', 'js/app.js', 'js/engine.js', 'js/corpus.js', 'js/store.js', 'js/wheel.js', 'js/cmdk.js', 'js/sound.js',
  'js/views/atlas.js', 'js/views/hex.js', 'js/views/jing.js',
  'js/views/bian.js', 'js/views/lu.js', 'js/views/guide.js',
];
const urls = new Set(files.map(path => new URL(path, self.registration.scope).href));
const entry = new URL('index.html', self.registration.scope).href;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(version);
    // 插画不可用时，仍须能装好完整的经传和交互功能。
    const requests = [...urls].map(url => new Request(url, { cache: 'reload' }));
    await cache.addAll(requests.filter(req => !req.url.endsWith('.webp')));
    await Promise.allSettled(requests.filter(req => req.url.endsWith('.webp')).map(req => cache.add(req)));
    /* 不主动接管的话，新版本要等到本站所有标签页关闭才激活，用户会一直看到旧缓存。
       本站模块在 app.js 里一次性 import，没有懒加载，接管后不会新旧混用。 */
    await self.skipWaiting();
  })());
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
