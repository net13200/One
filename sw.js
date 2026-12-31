/* Offline support: the game is cached on install; the recorded voice's packs
 * are kept by js/voice.js itself in their own cache ("hebrew-voice").
 * Bump CACHE on every release, or installed phones keep the old version. */
const CACHE = "one-v7";
const VOICE = "hebrew-voice";
const SHELL = [
  "./",
  "index.html",
  "css/app.css",
  "js/data.js",
  "js/audio.js",
  "js/store.js",
  "js/app.js",
  "js/splash.js",
  "js/voice.js",
  "js/player.js",
  "js/voice-bridge.js",
  "voice/clips.json",
  "manifest.webmanifest",
  "icons/icon.svg",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/apple-touch-icon.png",
  "icons/icon-maskable-192.png",
  "icons/icon-maskable-512.png",
  "icons/favicon-32.png",
  "fonts/noto-sans-hebrew-hebrew.woff2",
  "fonts/noto-sans-hebrew-latin.woff2",
  "fonts/baloo2-sugigames.woff2",
];

self.addEventListener("install", (e) => {
  // "reload": from the site itself, so no file of the last version comes from the browser's own cache.
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== VOICE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.pathname.endsWith(".pack") || url.search === "?now") return; // js/voice.js handles these
  if (url.pathname.endsWith("/listen.html")) return e.respondWith(fetch(url, { cache: "no-cache" })); // never an old one
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(
      (hit) =>
        hit ||
        fetch(e.request).then((res) => {
          if (res.ok && url.origin === location.origin) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(e.request, copy));
          }
          return res;
        })
    )
  );
});
