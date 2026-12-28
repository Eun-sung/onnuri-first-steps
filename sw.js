// 인터넷이 되면 항상 새 내용을 받고, 안 되면 저장해 둔 것을 보여줍니다.
const CACHE = 'first-steps-v3';
const SHELL = [
  './', 'communities.html', 'newcomers.html', 'leaders.html', 'church.html', 'help.html',
  'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'css/tokens.css', 'css/app.css',
  'js/app.js', 'js/store.js', 'js/parts.js', 'js/pages/home.js', 'js/pages/communities.js',
  'js/pages/newcomers.js', 'js/pages/leaders.js', 'js/pages/church.js', 'js/pages/help.js',
  'data/site.json', 'data/communities.json', 'data/newcomer-course.json', 'data/leader.json',
  'data/glossary.json', 'data/contacts.json', 'data/history.json', 'data/faq.json', 'data/directions.json',
];
const FONTS = ['https://fonts.googleapis.com', 'https://fonts.gstatic.com'];

// 서버에 따라 help.html과 help, index.html과 /가 같은 페이지라서 하나로 맞춰 저장합니다.
function keyOf(address) {
  const url = new URL(address, location.href);
  if (url.origin !== location.origin) return url.href;
  return url.origin + url.pathname.replace(/index\.html$/, '').replace(/\.html$/, '');
}
// 다른 주소로 넘겨받은 응답은 페이지로 다시 열 수 없어서 새 응답으로 옮겨 담습니다.
const plain = r => r.redirected ? new Response(r.body, { status: r.status, headers: r.headers }) : r;

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(SHELL.map(async path => {
      const response = await fetch(path, { cache: 'reload' });
      if (!response.ok) throw new Error(`${path}: ${response.status}`);
      await cache.put(keyOf(path), plain(response));
    }));
    await self.skipWaiting();
  })());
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
      if (response.ok || response.type === 'opaque') e.waitUntil(cache.put(keyOf(request.url), plain(response.clone())));
      return response;
    } catch (error) {
      const saved = await cache.match(keyOf(request.url));
      if (saved) return saved;
      throw error;
    }
  })());
});
