// 인터넷이 되면 항상 새 내용을 받고, 안 되면 저장해 둔 것을 보여줍니다.
const CACHE = 'first-steps-v1';
// './index.html'은 넣지 않습니다. 서버가 './'로 돌려보내면 오프라인에서 열리지 않습니다.
const SHELL = [
  './', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png',
  'css/tokens.css', 'css/app.css', 'js/app.js', 'js/store.js',
  'js/views/home.js', 'js/views/communities.js', 'js/views/church.js', 'js/views/help.js',
  'data/site.json', 'data/communities.json', 'data/newcomer-course.json',
  'data/leader.json', 'data/glossary.json', 'data/contacts.json',
];
const FONTS = ['https://fonts.googleapis.com', 'https://fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('first-steps-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const { request } = e;
  const { origin } = new URL(request.url);
  if (request.method !== 'GET' || (origin !== location.origin && !FONTS.includes(origin))) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(request);
      if ((response.ok || response.type === 'opaque') && !response.redirected) {
        e.waitUntil(cache.put(request, response.clone()));
      }
      return response;
    } catch (error) {
      const saved = await cache.match(request) ?? (request.mode === 'navigate' ? await cache.match('./') : undefined);
      if (saved) return saved;
      throw error;
    }
  })());
});
