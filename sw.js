// Service worker da app Finanças. Subir a versão de V quando quiseres forçar uma limpeza da cache.
const V = 'financas-v2';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
const CHART = 'https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.min.js';

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(async c => {
    await c.addAll(CORE);
    try { await c.put(CHART, await fetch(CHART, { mode: 'no-cors' })); } catch (_) {}
  }).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  // Só tratamos o próprio site e o Chart.js. O Worker da Cloudflare (dados, PIN, preços) passa sempre direto à rede.
  if (u.origin !== location.origin && u.hostname !== 'cdnjs.cloudflare.com') return;
  const isPage = r.mode === 'navigate' || u.pathname.endsWith('/') || u.pathname.endsWith('/index.html');
  if (isPage) { // rede primeiro (apanha sempre a versão nova); sem rede, usa a cache
    e.respondWith(fetch(new Request(r.url, { cache: 'no-cache' })).then(res => {
      const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); return res;
    }).catch(() => caches.match(r).then(m => m || caches.match('index.html'))));
  } else { // restante: cache primeiro
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => {
      if (res.ok || res.type === 'opaque') { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); }
      return res;
    })));
  }
});
