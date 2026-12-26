/**
 * Keeps what was downloaded, so the second visit starts at once, also on a headset with slow Wi-Fi, and a trade that was played before works offline.
 * The page itself always comes from the internet first: a new version is there right away.
 */
const CACHE = 'journeyman-1', HASHED = /-[\w-]{8}\.(js|css|woff2|png)$/;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin || r.headers.has('range')) return;
  if (r.mode === 'navigate') { e.respondWith(page(r)); return; }
  if (u.pathname.includes('/assets/')) e.respondWith(asset(e, r, u));
});
async function page(r) {
  const c = await caches.open(CACHE);
  try { const got = await fetch(r); if (got.ok) await c.put('page', got.clone()); return got; } catch (e) { const old = await c.match('page'); if (old) return old; throw e; }
}
async function asset(e, r, u) {
  const c = await caches.open(CACHE), old = await c.match(r), name = u.pathname;
  const load = async () => { const got = await fetch(r); if (got.status === 200) await keep(c, r, got.clone(), name); return got; };
  if (!old) return load();
  // A file with a code in its name never changes. A picture or a model may, so it is looked at again behind the player's back.
  if (!HASHED.test(name)) e.waitUntil(load().catch(() => {})); return old;
}
/** Stores a file, and throws the older build of the same file away. A full disk is no reason to stop the game. */
async function keep(c, r, got, name) {
  try {
    await c.put(r, got); if (!HASHED.test(name)) return; const stem = name.replace(HASHED, '');
    for (const k of await c.keys()) { const p = new URL(k.url).pathname; if (p !== name && HASHED.test(p) && p.replace(HASHED, '') === stem && p.split('.').at(-1) === name.split('.').at(-1) && Date.now() - Date.parse((await c.match(k))?.headers.get('date') ?? 0) > 864e5) await c.delete(k); }
  } catch { /* full */ }
}
