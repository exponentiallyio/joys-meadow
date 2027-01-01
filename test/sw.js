// Opened from a phone's Home Screen, Joy's there without a signal too: the page as last seen, kept by the browser. With a
// signal it's always the newest. (The page asks for it to be kept once she's been up a minute: while she's being made ready a
// phone has no memory to spare.)
const KEPT = "joy";
const FILES = ["./", "map.jpg", "near.jpg"];

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

const ours = (url) => FILES.map((f) => new URL(f, self.registration.scope).href).find((f) => f === url.split(/[?#]/)[0]);

self.addEventListener("fetch", (e) => {
  const key = e.request.method === "GET" && ours(e.request.url);
  if (!key) return;
  e.respondWith((async () => {
    const kept = await (await caches.open(KEPT)).match(key);
    if (!kept) return fetch(e.request);
    // (no answer in six seconds: as good as none)
    const late = new AbortController(), t = setTimeout(() => late.abort(), 6000);
    try {
      const got = await fetch(e.request.url, { signal: late.signal, cache: "no-cache" });
      clearTimeout(t);
      return got.ok ? got : kept;
    } catch {
      return kept;
    }
  })());
});

// Keep what's there now, each file only if it's changed since.
self.addEventListener("message", (e) => {
  if (e.data !== "keep") return;
  e.waitUntil((async () => {
    const store = await caches.open(KEPT);
    for (const f of FILES) {
      const url = new URL(f, self.registration.scope).href, old = await store.match(url);
      try {
        const got = await fetch(url, { cache: "no-cache" }), tag = got.headers.get("etag");
        if (got.ok && !(old && tag && old.headers.get("etag") === tag)) await store.put(url, got);
        else if (got.body) await got.body.cancel();
      } catch {}
    }
  })());
});
