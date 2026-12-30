// Ski Map service worker: keeps the app shell, resort data and Mapbox GL JS so the app opens fast and offline.
// - Map tiles this device has loaded itself are kept for up to 30 days (TILES below), so the map you looked at
//   still shows without a connection. Mapbox Product Terms 2.8.1 allow exactly that: an on-device cache, filled only
//   by that device's own requests, at most 30 days. Bulk-downloading an area is not allowed (1.9), so nothing is prefetched.
// - This site's files: answer from the cache at once and refresh it in the background (the next visit gets updates).
//   On localhost it is network first, so a reload always shows the latest code while working on it.
// - config.js (map token): network first.
// - Mapbox GL JS/CSS: the URL carries the version, so cache first.
const CACHE = 'ski-map-v29';
const TILES = 'ski-map-tiles'; // survives app updates; the page reads its size and can empty it
const TILE_DAYS = 30, TILE_MAX = 4000; // ~4000 satellite and terrain tiles is a few hundred MB at most
// The pages load these with integrity= hashes (SRI): when the version changes, update the hashes in index.html
// and dashboard/index.html too, rerun scripts/ski_map_pages.py and bump CACHE.
const MAPBOX_LIB = ['https://api.mapbox.com/mapbox-gl-js/v3.9.4/mapbox-gl.js', 'https://api.mapbox.com/mapbox-gl-js/v3.9.4/mapbox-gl.css'];
const SHELL = [
  './', './index.html', './app.js', './route.js', './lifts3d.js', './winter.js', './day.js', './perf.js', './i18n.js', './runs.js', './resorts.js', './models/spruce.glb', './style.css', './manifest.webmanifest', './analytics.js', './onboarding.js',
  './fonts/inter-latin.woff2', './pistes.geojson', './resorts/drahobrat.geojson', './resorts/goro.geojson', './resorts/plai.geojson', './resorts/pylypets.geojson',
  './drahobrat/', './goro/', './plai/', './pylypets/', // each resort's own page (scripts/ski_map_pages.py)
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png',
];
const DEV = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(async (c) => {
    await c.addAll(SHELL);
    await Promise.all(MAPBOX_LIB.map((u) => c.add(new Request(u, { mode: 'cors' })).catch(() => {})));
  }).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== TILES).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

const put = (req, res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return res; };
const fromCache = (req, ignoreSearch) => caches.match(req, { ignoreSearch }).then((r) => r || Response.error());

// Tiles, tile descriptions and label fonts from Mapbox. The key leaves out the token and the per-session sku,
// so the same tile is found again in the next session.
const isTile = (u) => u.host === 'api.mapbox.com' && /^\/(v4|raster\/v1|rasterarrays\/v1|fonts\/v1)\//.test(u.pathname);
const tileKey = (u) => { const k = new URL(u); k.searchParams.delete('access_token'); k.searchParams.delete('sku'); return k.href; };
const fresh = (res) => Date.now() - (+res.headers.get('x-saved-at') || 0) < TILE_DAYS * 864e5;
let puts = 0;
async function keepTile(key, res) {
  const h = new Headers(res.headers);
  h.set('x-saved-at', String(Date.now()));
  const c = await caches.open(TILES);
  await c.put(key, new Response(await res.blob(), { status: res.status, statusText: res.statusText, headers: h }));
  if (++puts % 500) return;
  // Now and then: drop tiles past 30 days, then the oldest ones over the limit (keys come back oldest first).
  const keys = await c.keys();
  let left = keys.length;
  for (const k of keys) {
    const r = await c.match(k);
    if (!r || !fresh(r) || left > TILE_MAX) { await c.delete(k); left--; }
  }
}
// Network first, so the map is never staler than Mapbox serves it; the saved copy only answers when offline.
function tile(e, url) {
  const key = tileKey(url);
  e.respondWith(fetch(e.request).then((res) => {
    if (res.ok) e.waitUntil(keepTile(key, res.clone()).catch(() => {}));
    return res;
  }).catch(() => caches.open(TILES).then((c) => c.match(key)).then((r) => (r && fresh(r) ? r : Response.error()))));
}

self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (isTile(url)) { tile(e, url); return; }
  if (MAPBOX_LIB.includes(url.href)) {
    e.respondWith(caches.match(req).then((r) => r || fetch(req).then((res) => put(req, res))));
    return;
  }
  // Only the map's own files under /ski-map/ (config.js with the public map token included). Weather goes straight to the network.
  if (url.origin !== location.origin) return;
  if (!url.pathname.startsWith('/ski-map/')) return;
  const page = url.pathname.endsWith('/');
  if (DEV || url.pathname === '/ski-map/config.js') {
    e.respondWith(fetch(req).then((res) => put(req, res)).catch(() => fromCache(req, page)));
    return;
  }
  // Stale while revalidate.
  e.respondWith(caches.match(req, { ignoreSearch: page }).then((hit) => {
    const net = fetch(req).then((res) => put(req, res));
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net.catch(() => fromCache(req, page));
  }));
});
