// ============================================================
// VetMock Service Worker — true offline support
// ============================================================
// Strategies:
//   • Hashed assets in /assets/ (Vite output): cache-first, immutable
//     — once cached, never re-fetch. Hash in filename guarantees safety.
//   • HTML navigations: network-first with timeout fallback to cache.
//     New deploy → served fresh. Offline → last cached index.html.
//   • Images, audio, manifest icons: stale-while-revalidate.
//   • Same-origin /api requests: network-only, never cached.
//   • Other GETs: network-first; a cached copy after 4 s, else wait up to 15 s.
//
// Install + activate are kept lean. The small static shell is cached
// best-effort; Vite's hashed assets populate a shared immutable cache
// as the browser requests them.
//
// Versioning: bump SW_VERSION for each worker release. Runtime data is
// version-scoped, while immutable hashed assets survive across deploys.
// ============================================================

const SW_VERSION = 'v231-2026-12-02';
const RUNTIME = `vmx-runtime-${SW_VERSION}`;
const ASSETS = 'vmx-assets-v1';
// Atlas verifies content hashes and owns a bounded public-model cache.
const ATLAS_MODELS = 'vmx-atlas-models-v1';
const ATLAS_SHELL = 'vmx-atlas-shell-v1';
// Hashed chunks are immutable, so the assets cache is deliberately kept
// across worker versions — but every deploy mints new hashes and nothing
// ever removed the old ones. Trim to 300 only when no window can still need
// them: one tab updating must never evict another tab's older build. Keep
// the cached dependency graphs of retained HTML even after all tabs close.
// 300 is a soft cleanup target; a complete build can itself exceed it.
const ASSETS_MAX_ENTRIES = 300;
// Library documents, cached by CONTENT HASH (the `h` query param), not by
// URL — the signed token in the URL rotates every mint window, but the same
// bytes keep the same hash forever. Unversioned on purpose: a worker update
// must not throw away a student's downloaded decks.
const LIB_DOCS = 'vmx-lib-docs-v1';
const LIB_DOC_MAX_ENTRIES = 6;
const LIB_DOC_MAX_BYTES = 40 * 1024 * 1024;
// The shelf's catalog snapshot (library.js keeps it here rather than in
// localStorage, which it was filling). Unversioned like LIB_DOCS: a worker
// update must not make the next library visit paint late.
const CATALOG = 'vmx-library-catalog-v1';
const LIB_ACCESS_URL = '/__vmx/library-access.json';
const libraryClients = new Map();
let libraryWrites = Promise.resolve();
const NAV_TIMEOUT_MS = 4000;
// The longest a GET with no cached copy waits on a stalled connection before
// the offline answer (networkFirst, waitWhenUncached).
const UNCACHED_WAIT_MS = 15000;
const ASSET_CLEANUP_DELAY_MS = 1000;

// Every answer this worker makes up because the network could not be reached
// carries this header, so a page tells "offline" from a server fault without
// knowing each body (src/lib/offline-answer.js).
const OFFLINE_HEADER = 'X-VMX-Offline';
const offlineHeaders = (type) => ({ 'Content-Type': type, 'Cache-Control': 'no-store', [OFFLINE_HEADER]: '1' });

// A page the student can read when a navigation has no copy on this device:
// Thai, one action, no network needed to draw it (no font, no stylesheet).
function offlinePage() {
  const html = '<!doctype html><html lang="th"><head><meta charset="utf-8">'
    + '<meta name="viewport" content="width=device-width, initial-scale=1"><title>VetMock</title>'
    + '<style>:root{color-scheme:light dark;--bg:#faf7f0;--ink:#2d2418;--soft:#6b6357;--btn:#2d2418;--btn-ink:#faf7f0}'
    + '@media (prefers-color-scheme:dark){:root{--bg:#1c1915;--ink:#f2ece1;--soft:#b9b0a2;--btn:#f2ece1;--btn-ink:#1c1915}}'
    + 'body{margin:0;min-height:100vh;display:grid;place-items:center;background:var(--bg);color:var(--ink);'
    + 'font-family:system-ui,-apple-system,"Segoe UI",sans-serif;padding:16px;box-sizing:border-box}'
    + 'main{max-width:420px;text-align:center}h1{font-size:20px;line-height:1.2;letter-spacing:0;margin:0 0 8px}'
    + 'p{font-size:16px;line-height:1.6;color:var(--soft);margin:0 0 20px}'
    + 'button{min-height:44px;padding:10px 24px;border-radius:999px;border:0;background:var(--btn);color:var(--btn-ink);font:inherit;font-weight:600}'
    + '</style></head><body><main><h1>ยังไม่ได้ต่ออินเทอร์เน็ต</h1>'
    + '<p>หน้านี้ยังไม่ได้เก็บไว้ในเครื่องนี้ ต่ออินเทอร์เน็ตแล้วลองอีกครั้ง</p>'
    + '<button type="button" onclick="location.reload()">ลองอีกครั้ง</button></main></body></html>';
  return new Response(html, { status: 503, headers: offlineHeaders('text/html; charset=utf-8') });
}

self.addEventListener('install', (event) => {
  // Install in the background. The browser activates after old clients close.
  event.waitUntil(
    caches.open(RUNTIME).then(async (cache) =>
      // Best-effort precache of the app shell, one request per entry.
      // addAll is atomic: a single failed icon (a Wi-Fi blip during
      // install) used to leave the NEW worker with no shell at all after
      // activate had already dropped the old one — and every offline
      // navigation depends on '/'.
      Promise.allSettled([
        // Background installation has not loaded this build's entry chunks.
        // Keep the already-used document for offline navigation; a natural
        // online document load will cache the new HTML with its own assets.
        ...((await shouldPrecacheRoot()) ? ['/'] : []),
        '/manifest.webmanifest',
        '/favicon.svg',
        '/icon-192.png',
      ].map((url) => cache.add(url)))
    )
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    Promise.all([
      // Installation is best-effort. Keep the newest previous shell as a
      // fallback even if this install fetched only an icon (or no files).
      // At most the current runtime and one previous runtime are retained.
      caches.keys().then(async (keys) => {
        let previousShell;
        for (const name of keys.filter(k => k.startsWith('vmx-runtime-') && k !== RUNTIME).reverse()) {
          // A failed read is not proof that this shell is absent. Let the
          // outer catch cancel pruning so a transient failure cannot erase it.
          const root = await caches.open(name).then(cache => cache.match('/'));
          if (root?.ok) { previousShell = name; break; }
        }
        const retained = new Set([RUNTIME, previousShell, ASSETS, LIB_DOCS, ATLAS_MODELS, ATLAS_SHELL, CATALOG]);
        await Promise.all(keys.filter(k => k.startsWith('vmx-') && !retained.has(k)).map(k => caches.delete(k)));
      }).catch(() => {}),
      // Optional asset maintenance belongs to departure/cache-write events.
      // Client enumeration must not compete with claim during takeover.
      self.clients.claim(),
    ])
  );
});

// ── Helpers ─────────────────────────────────────────────────────────
async function shouldPrecacheRoot() {
  try {
    for (const name of await caches.keys()) {
      if (!name.startsWith('vmx-runtime-')) continue;
      const root = await (await caches.open(name)).match('/');
      if (root?.ok) return false;
    }
    return true;
  } catch {
    // An unreadable earlier shell may still be usable. Do not displace it
    // with new HTML whose entry chunks this browser has never downloaded.
    return false;
  }
}

// A completed response does not keep the worker alive for detached writes.
// Cache failures must not fail a usable network response or worker upgrade.
function keepAlive(event, work) {
  event.waitUntil(work.catch(() => {}));
}

async function runtimeMatch(request, cacheName) {
  const current = await caches.open(cacheName).then(cache => cache.match(request)).catch(() => undefined);
  if (current) return current;
  // CacheStorage.match searches by creation order, so retaining an older
  // runtime must not make its document win over a newer cached document.
  // Match the exact request in runtime caches only; library/Atlas snapshots
  // belong to their own routes and are not generic navigation fallbacks.
  const names = await caches.keys().catch(() => []);
  for (const name of names.filter(key => key.startsWith('vmx-runtime-') && key !== cacheName).reverse()) {
    const previous = await caches.open(name).then(cache => cache.match(request)).catch(() => undefined);
    if (previous) return previous;
  }
}

async function cachedShellAssets(cache, keys) {
  const cachedByPath = new Map(keys.map(key => [new URL(key.url).pathname, key]));
  const protectedPaths = new Set(), pending = [];
  const include = (reference, base) => {
    let url;
    try {
      // Vite mapDeps is rooted at the deployment base; ordinary imports are
      // relative to their JS/CSS file. Neither path ever needs a network read.
      url = new URL(reference.startsWith('assets/') ? `/${reference}` : reference, base);
    } catch { return; }
    if (url.origin !== self.location.origin || !cachedByPath.has(url.pathname) || protectedPaths.has(url.pathname)) return;
    protectedPaths.add(url.pathname);
    pending.push(cachedByPath.get(url.pathname));
  };
  const references = (text, base) => {
    // Cover HTML attributes, static/dynamic imports and Vite mapDeps. Match
    // path-shaped strings, not arbitrary JS strings containing other quotes.
    for (const match of text.matchAll(/["'`]((?:https?:\/\/|\/?assets\/|\.\.?\/)[^"'`\r\n]+|[A-Za-z0-9_.-]+\.[A-Za-z0-9]+(?:[?#][^"'`\r\n]*)?)["'`]/g)) include(match[1], base);
    for (const match of text.matchAll(/url\(\s*["']?([^\s"')]+)["']?\s*\)/g)) include(match[1], base);
  };
  for (const name of await caches.keys()) {
    if (!name.startsWith('vmx-runtime-')) continue;
    const runtime = await caches.open(name);
    for (const key of await runtime.keys()) {
      const document = await runtime.match(key);
      if (!document) throw new Error('Runtime cache changed during cleanup');
      if (new URL(key.url).pathname === '/' || /(?:text\/html|application\/xhtml\+xml)/i.test(document.headers.get('Content-Type') || '')) {
        references(await document.text(), key.url);
      }
    }
  }
  for (let index = 0; index < pending.length; index++) {
    const key = pending[index];
    if (!/\.(?:m?js|css)$/i.test(new URL(key.url).pathname)) continue;
    const asset = await cache.match(key);
    if (!asset) throw new Error('Asset cache changed during cleanup');
    references(await asset.text(), key.url);
  }
  return protectedPaths;
}

async function trimAssetsWhenUnused(cache, incoming = 0) {
  // Fail closed on inspection/read errors. Include uncontrolled older tabs,
  // and check again after the graph scan in case a new window opened meanwhile.
  try {
    const options = { type: 'window', includeUncontrolled: true };
    if ((await self.clients.matchAll(options)).length) return;
    const keys = await cache.keys();
    let excess = keys.length + incoming - ASSETS_MAX_ENTRIES;
    if (excess <= 0) return;
    const protectedPaths = await cachedShellAssets(cache, keys);
    if ((await self.clients.matchAll(options)).length) return;
    for (const key of keys) {
      if (excess <= 0) break;
      if (protectedPaths.has(new URL(key.url).pathname)) continue;
      if (await cache.delete(key)) excess--;
    }
  } catch { /* An uncertain cache graph must never be pruned. */ }
}

function cacheFirst(request, cacheName, event, key = request) {
  return caches.open(cacheName).then((cache) =>
    // A cache read that throws is a miss, as in networkFirst: the Atlas
    // shell copy and then the network still get their turn. A hashed asset's
    // bytes are identical across request headers, as cacheLoaded assumes.
    cache.match(key, { ignoreVary: true }).catch(() => undefined).then(async (hit) => {
      if (hit) return hit;
      if (cacheName === ASSETS) {
        const atlasHit = await caches.open(ATLAS_SHELL).then(atlas => atlas.match(request)).catch(() => undefined);
        if (atlasHit) return atlasHit;
      }
      return fetch(request).then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const clone = res.clone();
          keepAlive(event, (async () => {
            if (cacheName === ASSETS) await trimAssetsWhenUnused(cache, 1);
            await cache.put(key, clone);
          })());
        }
        return res;
      });
    })
  );
}

// waitWhenUncached: past the timeout, a request with no cached copy keeps
// waiting for the network instead of answering 503. A slow phone is not an
// offline one; only a cached copy is a reason to stop waiting. Navigations
// keep the fast fallback, since the cached home shell stands in for them.
// Waiting has an end: past UNCACHED_WAIT_MS a stalled request is aborted and
// answered offline, so a connection that never answers cannot hold it forever.
async function networkFirst(request, cacheName, timeoutMs, event, { waitWhenUncached = false } = {}) {
  const offlineResponse = () => new Response('Offline', {
    status: 503,
    headers: { 'Cache-Control': 'no-store', [OFFLINE_HEADER]: '1' },
  });
  const controller = typeof AbortController === 'undefined'
    ? null
    : new AbortController();
  let timer;
  let bound;

  const timeout = new Promise((resolve) => {
    timer = setTimeout(async () => {
      const hit = await runtimeMatch(request, cacheName);
      if (!hit && waitWhenUncached) return;
      controller?.abort();
      resolve(hit || offlineResponse());
    }, timeoutMs);
    if (waitWhenUncached) {
      bound = setTimeout(() => {
        controller?.abort();
        resolve(offlineResponse());
      }, Math.max(timeoutMs, UNCACHED_WAIT_MS));
    }
  });

  const network = fetch(request, controller ? { signal: controller.signal } : undefined)
    .then((res) => {
      // Only a whole answer is kept: a 206 for a Range request is a part.
      if (res && res.ok && res.status === 200) {
        const clone = res.clone();
        keepAlive(event, caches.open(cacheName).then((cache) => cache.put(request, clone)));
      }
      return res;
    })
    .catch(async () => {
      const hit = await runtimeMatch(request, cacheName);
      return hit || offlineResponse();
    });

  try {
    return await Promise.race([network, timeout]);
  } finally {
    clearTimeout(timer);
    clearTimeout(bound);
  }
}

function staleWhileRevalidate(request, cacheName, event) {
  return caches.open(cacheName).then((cache) =>
    // runtimeMatch also reads the previous version's runtime, which activate
    // keeps for exactly this: a figure seen last week still opens offline
    // the day after a worker release.
    runtimeMatch(request, cacheName).then(async (cached) => {
      if (!cached) cached = await caches.open(ATLAS_SHELL).then(atlas => atlas.match(request)).catch(() => undefined);
      const fetchPromise = fetch(request).then((res) => {
        if (res && res.ok) keepAlive(event, cache.put(request, res.clone()));
        return res;
      }).catch(() => cached);
      keepAlive(event, fetchPromise);
      return cached || fetchPromise;
    })
  );
}

// Library blobs: serve the cached copy when the hash matches, otherwise
// stream from the network and remember the bytes. FIFO capped — six recent
// documents at up to 40 MB each is a week of reading, not a hoard.
async function libraryAccess() {
  return caches.open(CATALOG).then(cache => cache.match(LIB_ACCESS_URL)).then(hit => hit?.json()).catch(() => null);
}

async function libraryClientAllowed(request, event, access) {
  if (!access?.signedIn || !access.epoch || new URL(request.url).searchParams.get('a') !== access.epoch) return false;
  try {
    const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const nativeClient = clients.find(client => client.id === event.clientId);
    const nativeUrl = nativeClient ? new URL(nativeClient.url) : null;
    const nativeDocument = nativeUrl?.origin === self.location.origin && nativeUrl.pathname === '/api/library-blob'
      && nativeUrl.searchParams.get('a') === access.epoch
      && nativeUrl.searchParams.get('h') === new URL(request.url).searchParams.get('h');
    for (const client of clients) {
      if (client.id === event.excludeClientId) continue;
      // A native PDF tab may issue later range reads under its own client id.
      // Its held document capability still requires a live authorized app.
      if (event.clientId && !nativeDocument ? client.id !== event.clientId : !nativeDocument && request.mode !== 'navigate') continue;
      if (libraryClients.get(client.id) === access.epoch) return true;
      const source = new URL(client.url);
      if (source.origin !== self.location.origin || !(source.pathname === '/' || /^\/(?:app|wiki)\//.test(source.pathname))) continue;
      // Browsers may terminate an idle worker. A held PDF URL must still work
      // after its RAM registration is gone, but only a live signed-in page can
      // answer this fresh challenge; persisted access alone cannot authorize it.
      const allowed = await new Promise(resolve => {
        const channel = new MessageChannel();
        const timer = setTimeout(() => done(false), 1000);
        function done(ok) { clearTimeout(timer); channel.port1.close(); channel.port2.close(); resolve(ok); }
        channel.port1.onmessage = event => done(event.data?.epoch === access.epoch);
        try { client.postMessage({ type: 'LIBRARY_ACCESS_CHECK', epoch: access.epoch }, [channel.port2]); }
        catch { done(false); }
      });
      if (allowed) { libraryClients.set(client.id, access.epoch); return true; }
    }
    return false;
  } catch { return false; }
}

async function verifiedLibraryResponse(response, hash, access) {
  const bytes = await response.arrayBuffer();
  if (bytes.byteLength > LIB_DOC_MAX_BYTES) return null;
  const digest = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(n => n.toString(16).padStart(2, '0')).join('');
  if (digest.slice(0, hash.length) !== hash.toLowerCase()) return null;
  const headers = new Headers(response.headers);
  headers.set('X-VetMock-Library-Access', access);
  headers.set('X-VetMock-Library-Hash', hash.toLowerCase());
  // Every kept copy is the whole file (a whole-object 206 included).
  headers.delete('Content-Range');
  return new Response(bytes, { status: 200, headers });
}

// A video's byte-range reads (Safari plays media only from 206 answers): the
// kept copy is the whole file, so it answers the range itself, offline too. A
// read the copy cannot answer goes to the network with its Range, which
// /api/library-blob answers with 206 (as workers/library-archive.js byteRange).
async function ranged(response, request) {
  const header = request.headers.get('range');
  if (!header || response.status !== 200) return response;
  const blob = await response.blob();
  const size = blob.size;
  const match = /^bytes=(\d*)-(\d*)$/.exec(header);
  const start = !match ? NaN : match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match && match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
  const headers = new Headers(response.headers);
  if (!match || (!match[1] && !match[2]) || !(start >= 0) || start >= size || end < start) {
    headers.set('Content-Range', `bytes */${size}`);
    headers.delete('Content-Length');
    return new Response(null, { status: 416, headers });
  }
  headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
  headers.set('Content-Length', String(end - start + 1));
  headers.set('Accept-Ranges', 'bytes');
  return new Response(blob.slice(start, end + 1), { status: 206, headers });
}

async function libraryDoc(request, hash, event) {
  const cache = await caches.open(LIB_DOCS);
  const key = new Request(`/__lib-doc/${hash}`);
  const access = await libraryAccess();
  const url = new URL(request.url);
  const download = url.searchParams.get('dl') === '1';
  // One copy answers every later read of this hash, so the way it was first
  // fetched must not label them: the stored copy is always the inline open,
  // and a download (?dl=1, the deck's download button) is named per request,
  // cleaned as /api/library-blob cleans it. A filename in this header beats
  // <a download>. Types the server hands over only as downloads stay so.
  const labelled = (response, asDownload) => {
    const headers = new Headers(response.headers);
    const current = headers.get('Content-Disposition') || '';
    const clean = value => String(value || '').replace(/[\r\n"\\/]+/g, ' ').trim().slice(0, 150);
    let name = '';
    try {
      // The storage key's basename, as the server names an inline open. Read
      // for this label only: the token never decides which bytes are served.
      const token = url.searchParams.get('t').replace(/-/g, '+').replace(/_/g, '/');
      const storageKey = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(token), c => c.charCodeAt(0)))).k;
      name = typeof storageKey === 'string' ? storageKey.split('/').pop() : '';
    } catch { name = ''; }
    if (!clean(name)) {
      const encoded = /filename\*=UTF-8''([^;\s]+)/i.exec(current)?.[1];
      try { name = encoded ? decodeURIComponent(encoded) : /filename="([^"]*)"/i.exec(current)?.[1]; } catch { name = ''; }
    }
    name = (asDownload && clean(url.searchParams.get('name'))) || clean(name) || 'document';
    // Office types name "openxmlformats" and are not pages (/api/library-blob OFFICE_MIME).
    const contentType = headers.get('Content-Type') || '';
    const office = /^application\/vnd\.openxmlformats-officedocument\.(?:wordprocessingml\.document|presentationml\.presentation|spreadsheetml\.sheet)$/i.test(contentType);
    const type = asDownload || (!office && /html|xml|javascript|ecmascript|octet-stream/i.test(contentType)) ? 'attachment' : 'inline';
    const ascii = name.replace(/[^\x20-\x7E]/g, '_').replace(/"/g, '').trim() || 'document';
    const utf8 = encodeURIComponent(name).replace(/[!'()*]/g, c => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
    headers.set('Content-Disposition', `${type}; filename="${ascii}"; filename*=UTF-8''${utf8}`);
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  };
  const hit = await cache.match(key);
  if (hit) {
    let kind = hit.headers.get('X-VetMock-Library-Access');
    const verified = hit.headers.get('X-VetMock-Library-Hash') === hash.toLowerCase();
    let response = verified ? hit : null;
    if (!verified) {
      // Legacy caches trusted an unsigned h. Only actual bytes matching a
      // published catalogue hash may become a public offline response.
      const snapshot = await caches.open(CATALOG).then(store => store.match('/__vmx/library-catalog.json'))
        .then(value => value?.json()).catch(() => null);
      const publicHash = snapshot?.docs?.some(doc => doc.status === 'public' && doc.sha256_16 === hash);
      kind = kind === 'restricted' || !publicHash ? 'restricted' : 'public';
      response = await verifiedLibraryResponse(hit, hash, kind).catch(() => null);
    }
    if (response && kind === 'public') return ranged(labelled(response, download), request);
    if (response && await libraryClientAllowed(request, event, access)) {
      const current = await libraryAccess();
      if (current?.signedIn && current.epoch === access?.epoch) return ranged(labelled(response, download), request);
    }
  }

  const offlineOnly = url.searchParams.get('offline') === '1';
  if (offlineOnly) {
    // The page could not even reach the mint endpoint; only the cache can
    // answer. This document was never opened on this device.
    return new Response(JSON.stringify({ error: 'offline_not_cached' }), {
      status: 503,
      headers: offlineHeaders('application/json'),
    });
  }

  const res = await fetch(request);
  // A 206 carrying the whole object (a media player's first `bytes=0-`) is the
  // file too, so a clip opened online is still kept for offline.
  const whole = /^bytes 0-(\d+)\/(\d+)$/.exec((res?.status === 206 && res.headers.get('content-range')) || '');
  if (res && (res.status === 200 || (whole && Number(whole[1]) + 1 === Number(whole[2])))) {
    const len = Number(res.headers.get('content-length'));
    if (Number.isFinite(len) && len > 0 && len <= LIB_DOC_MAX_BYTES) {
      const kind = res.headers.get('X-VetMock-Library-Access') === 'public' ? 'public' : 'restricted';
      const verification = verifiedLibraryResponse(res.clone(), hash, kind).catch(() => null);
      // ponytail: one write queue for six document slots; split only if actual
      // concurrent shelf downloads make this measurable. Streaming is outside it.
      libraryWrites = libraryWrites.catch(() => {}).then(async () => {
        const response = await verification;
        if (!response) return;
        if (kind !== 'public') {
          const current = await libraryAccess();
          if (current?.epoch !== access?.epoch || !await libraryClientAllowed(request, event, current)) return;
        }
        // A logout deletes this named cache; this captured handle then writes
        // only into its detached predecessor, never the replacement cache.
        await cache.put(key, labelled(response, false));
        const keys = await cache.keys();
        for (const old of keys.slice(0, Math.max(0, keys.length - LIB_DOC_MAX_ENTRIES))) await cache.delete(old);
      });
      keepAlive(event, libraryWrites);
    }
  }
  return download && res?.ok ? labelled(res, true) : res;
}

// ── Fetch handler ───────────────────────────────────────────────────
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  // Same-origin only — never intercept cross-origin (Supabase, YouTube,
  // image hosts). Cross-origin caching has CORS pitfalls and gives
  // negligible offline value here since those need network anyway.
  if (url.origin !== self.location.origin) return;

  // Library document bytes — the one API route that IS cached, because the
  // cache key is a content hash, not the rotating signed URL. Lets a deck
  // opened on campus re-open on the train with zero bandwidth.
  if (url.pathname === '/api/library-blob') {
    const hash = url.searchParams.get('h');
    if (hash && /^(?:[a-f0-9]{16}|[a-f0-9]{64})$/i.test(hash)) {
      event.respondWith(libraryDoc(request, hash, event));
      return;
    }
  }

  // User-specific API responses are network-only and never enter CacheStorage.
  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(request).catch(() => new Response(
        JSON.stringify({ error: 'Offline' }),
        { status: 503, headers: offlineHeaders('application/json') },
      ))
    );
    return;
  }

  // Vite-hashed chunks under /assets/ are immutable — perfect for
  // cache-first. Once cached, they survive offline forever.
  if (url.pathname.startsWith('/assets/')) {
    // A question bank retried after a failed import (?retry=N, importBank in
    // src/data/questions.js) is the same immutable file. Kept under its plain
    // URL, an offline reload finds it, and a retry adds no second copy.
    let key = request;
    if (url.searchParams.has('retry')) {
      const plain = new URL(url.href);
      plain.searchParams.delete('retry');
      key = new Request(plain.href);
    }
    event.respondWith(cacheFirst(request, ASSETS, event, key));
    return;
  }

  // The entry is committed to the offline cache only after its full dependency
  // graph is durable. Preserve that last working document across SW upgrades.
  if (['/app/atlas', '/app/atlas/', '/atlas.html'].includes(url.pathname)) {
    event.respondWith((async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), NAV_TIMEOUT_MS);
      try {
        const response = await fetch(request, { signal: controller.signal });
        if (response.ok) return response;
      } catch { /* Use the last complete Atlas entry below. */ }
      finally { clearTimeout(timer); }
      return await caches.open(ATLAS_SHELL).then(cache => cache.match('/app/atlas')) || offlinePage();
    })());
    return;
  }

  // Do not duplicate multi-megabyte geometry in the generic runtime cache.
  // Atlas checks its own content-addressed cache before making this request.
  if (/^\/atlas\/[a-z0-9-]+-[a-f0-9]{12}\.glb$/.test(url.pathname)) {
    event.respondWith(fetch(request).catch(() => new Response('Offline', { status: 503, headers: offlineHeaders('text/plain') })));
    return;
  }

  // Navigation requests (HTML) — network-first so deploys propagate
  // immediately when online; fall back to cached index.html when offline.
  if (request.mode === 'navigate' || (request.headers.get('Accept') || '').includes('text/html')) {
    event.respondWith(
      networkFirst(request, RUNTIME, NAV_TIMEOUT_MS, event).then((res) => {
        // What the server answered goes to the page as is: a redirect
        // (/venipuncture -> /venipuncture/), a Vercel security check
        // (403/429, whose script must run to set its cookie) and a 404 all
        // break when the cached home page stands in for them. Only no
        // answer, the offline 503 from networkFirst or a server error
        // falls back to the cached shell.
        if (res && (res.ok || res.type === 'opaqueredirect' || (res.status >= 400 && res.status < 500))) {
          return res;
        }
        // With no home shell either, the student reads why in Thai instead
        // of a bare "Offline" (a server error with no shell stays as sent).
        return runtimeMatch('/', RUNTIME).then((root) => root
          || (res?.headers?.get(OFFLINE_HEADER) === '1' ? offlinePage() : res));
      })
    );
    return;
  }

  // Images, fonts, manifest, icons → stale-while-revalidate
  if (
    request.destination === 'image' ||
    request.destination === 'font' ||
    request.destination === 'manifest' ||
    url.pathname.endsWith('.webmanifest') ||
    url.pathname.endsWith('.svg') ||
    url.pathname.endsWith('.png') ||
    url.pathname.endsWith('.ico')
  ) {
    event.respondWith(staleWhileRevalidate(request, RUNTIME, event));
    return;
  }

  // Everything else (scripts not under /assets/, data files, etc.):
  // network-first; a cached copy answers after the timeout, and with none the
  // request waits for the network rather than failing as "Offline".
  event.respondWith(networkFirst(request, RUNTIME, NAV_TIMEOUT_MS, event, { waitWhenUncached: true }));
});

// Allow the page to ask "are you ready?" (used by main.jsx to detect
// successful activation without a reload race).
self.addEventListener('message', (event) => {
  if (event.data?.type === 'LIBRARY_ACCESS_REVOKE') {
    libraryClients.delete(event.source?.id);
    keepAlive(event, libraryAccess().then(async access => {
      const request = { url: `${self.location.origin}/api/library-blob?a=${encodeURIComponent(event.data.epoch)}`, mode: 'navigate' };
      const active = await libraryClientAllowed(request, { excludeClientId: event.source?.id }, access);
      event.ports?.[0]?.postMessage({ active });
    }));
  }
  if (event.data?.type === 'LIBRARY_ACCESS') {
    // Only a live app client can register itself. The persisted access epoch
    // alone cannot carry a session-only login into a later direct navigation.
    try {
      const source = new URL(event.source?.url);
      if (source.origin === self.location.origin && (source.pathname === '/' || /^\/(?:app|wiki)\//.test(source.pathname))) {
        libraryClients.set(event.source.id, event.data.epoch);
      }
    } catch { /* Unidentified clients cannot read restricted offline bytes. */ }
    event.ports?.[0]?.postMessage({ ready: true });
  }
  // Ignore early-activation messages, including legacy SKIP_WAITING. The
  // browser waits until old documents close; none can receive a forced switch.
  if (event.data === 'TRIM_ASSETS_IF_UNUSED') {
    // pagehide runs before the departing window disappears from clients.
    // Keep this one cleanup opportunity alive, then recheck all windows;
    // another tab (or a newly opened one) still protects its cached build.
    keepAlive(event, new Promise(resolve => setTimeout(resolve, ASSET_CLEANUP_DELAY_MS))
      .then(() => caches.open(ASSETS))
      .then(cache => trimAssetsWhenUnused(cache)));
  }
  if (event.data === 'GET_VERSION') {
    event.ports?.[0]?.postMessage({ version: SW_VERSION });
  }
  if (event.data === 'ATLAS_OFFLINE_CAPABILITY') event.ports?.[0]?.postMessage({ atlasShell: true });
  // The first visit loaded its files before this worker controlled the page,
  // so none went through it, and an offline reload drew a blank page. The
  // page names them once it is controlled (app-lifecycle.js) and they are
  // kept here, mostly straight from the browser's own HTTP cache.
  if (event.data?.type === 'CACHE_LOADED' && Array.isArray(event.data.urls)) {
    keepAlive(event, cacheLoaded(event.data.urls));
  }
});

async function cacheLoaded(urls) {
  const assets = await caches.open(ASSETS);
  const runtime = await caches.open(RUNTIME);
  for (const raw of urls.slice(0, 300)) {
    let url;
    try { url = new URL(raw, self.location.origin); } catch { continue; }
    if (url.origin !== self.location.origin || url.search) continue;
    const cache = /^\/assets\/[\w.-]+\.(?:js|css)$/.test(url.pathname) ? assets
      : /^\/fonts\/[\w.-]+\.woff2$/.test(url.pathname) ? runtime : null;
    // ignoreVary: a copy the page's own request already stored (it may carry
    // headers this list's request lacks) is never replaced.
    if (!cache || await cache.match(url.href, { ignoreVary: true }).catch(() => undefined)) continue;
    try {
      const res = await fetch(url.href);
      if (!res || !res.ok || res.type !== 'basic') continue;
      // The bytes of a hashed file do not vary by request. A "Vary: Origin"
      // kept here would make the page's own module request (which carries an
      // Origin this one lacks) miss the copy offline.
      const headers = new Headers(res.headers);
      headers.delete('vary');
      await cache.put(url.href, new Response(await res.arrayBuffer(), { status: res.status, statusText: res.statusText, headers }));
    } catch { /* Best effort: a file not kept is fetched on its next use. */ }
  }
}
