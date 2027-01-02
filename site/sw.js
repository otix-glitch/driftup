// Keeps the game playable on a poor or missing connection. Code always comes from the network when there
// is one, so updates arrive at once, and so do car models, which change under the same name; pictures and sounds are kept after their first use. Never touches /api.
'use strict';
const BOX = 'drift-up-2'; // a new name clears every older copy
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== BOX).map(n => caches.delete(n)))).then(() => self.clients.claim())));
const keep = async (req, res) => { if (res.ok && res.status === 200) { const copy = res.clone(); caches.open(BOX).then(c => c.put(req, copy)).catch(() => {}); } return res; }; // a full disk must never stop the game
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/') || e.request.headers.has('range')) return;
  if (u.pathname.startsWith('/assets/') && !u.pathname.startsWith('/assets/m3d/')) return e.respondWith(caches.match(e.request).then(hit => { const net = fetch(e.request).then(r => keep(e.request, r)); if (hit) { e.waitUntil(net.catch(() => {})); return hit; } return net; }));
  e.respondWith(fetch(e.request).then(r => keep(e.request, r)).catch(async () => (await caches.match(e.request)) || (e.request.mode === 'navigate' && ((await caches.match('/')) || new Response('<!doctype html><meta name="viewport" content="width=device-width"><title>Drift Up</title><body style="background:#0a0e1a;color:#fff;font:18px sans-serif;display:grid;place-content:center;height:100vh;margin:0;text-align:center"><h1>You’re offline</h1><p>Connect once to download Drift Up, then try again.</p>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } }))) || Response.error()));
});
