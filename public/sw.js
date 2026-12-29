// Only real TVs use this. It keeps the app's own files, so a TV without internet still opens the hotel's screen.
// The network always wins when it answers, and nothing from the server (guests, requests) is ever kept here.
const BOX = 'hotel-tv-app-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim().then(() => fill())));
const mine = u => u.origin === location.origin && u.pathname.startsWith(new URL('./', location).pathname);
async function fill() { // the page loaded before this file did, so fetch what it is using
  const box = await caches.open(BOX), r = await fetch('./', { cache: 'no-cache' }), html = await r.clone().text(); if (!r.ok) return; await box.put('./', r);
  const files = [...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map(m => m[1]);
  const scenes = ['first-light', 'clear-day', 'last-light', 'moonlit-bay', 'high-valley', 'warm-dunes', 'bay-mask', 'high-valley-mask', 'warm-dunes-mask'].map(x => `./scenes/${x}.jpg`);
  const keep = [...files, ...scenes].map(f => new URL(f, location).href); await Promise.all(keep.map(f => box.add(f).catch(() => {})));
  for (const css of keep.filter(f => f.endsWith('.css'))) { const t = await (await box.match(css))?.text(); for (const m of (t || '').matchAll(/url\(([^)]+?-latin-\d+-normal-[^)]+\.woff2)\)/g)) await box.add(new URL(m[1].replace(/["']/g, ''), css).href).catch(() => {}); }
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || !mine(u)) return;
  const key = e.request.mode === 'navigate' ? './' : e.request, stop = new AbortController(), t = setTimeout(() => stop.abort(), 8000);
  e.respondWith(caches.open(BOX).then(box => fetch(e.request.mode === 'navigate' ? './' : e.request, { signal: stop.signal }).then(r => { clearTimeout(t); if (r.ok) e.waitUntil(box.put(key, r.clone())); return r; }, async err => { const hit = await box.match(key, { ignoreSearch: true, ignoreVary: true }); if (hit) return hit; throw err; })));
});
