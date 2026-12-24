/* AcadaBee service worker (v2.2): lets the installed app start without internet, and makes repeat visits load fast.
   V is the build stamp: tools/stamp.py writes the same stamp here and into index.html whenever a file changes.
   - The page itself: network first (so a new version arrives as soon as there is internet), the saved copy after 3.5 s or when offline.
   - The site's other pages (School board, Website Studio): network first, their own saved copy after 3.5 s or when offline, never the app.
   - Files with ?v=<stamp>: saved copy first. The stamp is part of the address, so a saved file can never be a stale version.
   - The fonts (in fonts/): saved copy first.
   - Icons and the manifest: network first, saved copy when offline.
   - Everything else (the family's hive): straight to the network. Nothing from the hive is ever saved here.
   The app asks no other site for anything. */
const V = "767a690159";
const CACHE = "acadabee-" + V;
const q = "?v=" + V;
const CORE = ["./", "config.js" + q, "vendor/supabase.js" + q, "vendor/react.production.min.js" + q, "vendor/react-dom.production.min.js" + q,
  "site.js" + q, "support.js" + q, "acadabee-lib.js" + q, "acadabee-data.js" + q, "manifest.webmanifest", "icon-192.png", "icon-512.png",
  "fonts/fredoka-latin.woff2", "fonts/fredoka-latin-ext.woff2", "fonts/nunito-latin.woff2", "fonts/nunito-latin-ext.woff2"];
const SCOPE = new URL("./", self.location.href);

/* Install: save every file the app needs. A file that is already saved under this stamp is not downloaded again, so a repeated install costs nothing. */
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(CORE.map((u) => c.match(u).then((hit) => hit || c.add(new Request(u, { cache: "reload" })))))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.indexOf("acadabee-") === 0 && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

function save(req, res) { if (res && res.ok && (res.type === "basic" || res.type === "cors")) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {}); } return res; }
function saved(req, opts) { return caches.open(CACHE).then((c) => c.match(req, opts)); }
/* every request has a time limit, so a connection that neither works nor fails can never keep this worker (or an update of it) waiting */
function net(req, ms) { return new Promise((ok, no) => { const t = setTimeout(() => no(new Error("timeout")), ms); fetch(req).then((r) => { clearTimeout(t); ok(r); }, (e) => { clearTimeout(t); no(e); }); }); }
/* app = the app's own address. Only that one falls back to the saved app; another page of the site (the School board, the Website Studio)
   gets its own saved copy or waits for the network, so a slow connection can never show the app in its place */
function page(req, app) {
  const live = net(req, 30000).then((res) => save(req, res));
  const wait = new Promise((r) => setTimeout(r, 3500, null));
  return Promise.race([live.catch(() => null), wait]).then((res) => res || saved(req, { ignoreSearch: true }).then((hit) => hit || (app ? saved("./") : null)).then((hit) => hit || live));
}
function stamped(req) { return saved(req).then((hit) => hit || net(req, 30000).then((res) => save(req, res))); }
function fresh(req) { return net(req, 15000).then((res) => save(req, res)).catch(() => saved(req).then((hit) => hit || Promise.reject(new Error("offline")))); }

self.addEventListener("fetch", (e) => {
  const req = e.request; if (req.method !== "GET") return;
  const u = new URL(req.url);
  if (u.origin === self.location.origin) {
    if (u.pathname.indexOf(SCOPE.pathname) !== 0 || /\/sw\.js$/.test(u.pathname)) return;
    /* the page's template holds <img src="{{ name }}"> until the app fills it in; the browser asks for those addresses once. Answer here, not on the network */
    if (u.pathname.indexOf("%7B%7B") >= 0 || u.pathname.indexOf("{{") >= 0) { e.respondWith(new Response("", { status: 204 })); return; }
    if (req.mode === "navigate") { e.respondWith(page(req, u.pathname === SCOPE.pathname || u.pathname === SCOPE.pathname + "index.html")); return; }
    e.respondWith(u.searchParams.has("v") || u.pathname.indexOf(SCOPE.pathname + "fonts/") === 0 ? stamped(req) : fresh(req));
  }
});
