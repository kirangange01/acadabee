/* AcadaBee website layer: family sign-in, the private "hive" (Supabase) and names.
   Names are never in the public code: the players are p1 / p2 / dad, and the family's
   names live only in the family's own hive row "family/profile". */
(function () {
  "use strict";
  var CFG = window.ACADABEE_CONFIG || {};
  var configured = !!(CFG.supabaseUrl && CFG.supabaseKey && window.supabase && window.supabase.createClient);
  var base = new URL(".", document.currentScript.src).href;
  var VQ = window.AB_V ? "?v=" + window.AB_V : ""; /* v2.2 build stamp: the page and the app import the two content files by the same address */
  var client = null, session = null, names = null, mods = null, dbResolve, family = null, role = null;
  var USER_DOMAIN = "@acadabee.com"; /* a username like "sam" signs in as sam@acadabee.com */
  function toEmail(u) { u = String(u || "").trim().toLowerCase(); return u.indexOf("@") >= 0 ? u : (u ? u + USER_DOMAIN : ""); }
  var dbReady = new Promise(function (r) { dbResolve = r; });
  window.claude = { use: function (k) { return k === "db" ? dbReady : Promise.resolve(null); } };

  /* ---------- small UI (overlay above the app until we're ready) ---------- */
  var css = "#abGate{position:fixed;inset:0;z-index:200;display:flex;align-items:center;justify-content:center;padding:22px;background:linear-gradient(180deg,#0B1E3A 0%,#10637A 55%,#2FC2D9 100%);font-family:Nunito,system-ui,sans-serif;color:#fff}" +
    "#abGate .bx{width:100%;max-width:400px;padding:24px 22px;border-radius:26px;background:linear-gradient(160deg,#1E4F7A,#0E2C4F);box-shadow:inset 0 3px 0 rgba(255,255,255,.14),inset 0 -8px 0 rgba(0,0,0,.35),0 18px 30px -12px rgba(0,0,0,.6);display:flex;flex-direction:column;gap:12px}" +
    "#abGate h1{margin:0;font:700 28px/1.1 Fredoka,Nunito,sans-serif}#abGate p{margin:0;font:700 14px/1.45 Nunito,sans-serif;color:#C9F3FF}" +
    "#abGate label{font:800 11px/1 Nunito,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#8FD9E8}" +
    "#abGate input{width:100%;box-sizing:border-box;border:0;padding:13px 14px;border-radius:14px;background:rgba(0,0,0,.28);color:#fff;font:700 16px/1.2 Nunito,sans-serif}" +
    "#abGate button{border:0;cursor:pointer;padding:15px;border-radius:18px;background:linear-gradient(180deg,#FFE680,#FFC61A);color:#3A2600;font:700 18px/1 Fredoka,Nunito,sans-serif;box-shadow:inset 0 3px 0 rgba(255,255,255,.6),inset 0 -6px 0 rgba(160,100,0,.35)}" +
    "#abGate .err{color:#FFB5A8;font-weight:800}#abGate .row{display:flex;flex-direction:column;gap:6px}#abGate .two{display:grid;grid-template-columns:1fr 1fr;gap:10px}" +
    "#abOut{position:fixed;right:12px;bottom:12px;z-index:150;border:0;cursor:pointer;padding:8px 12px;border-radius:999px;background:rgba(0,0,0,.35);color:#fff;font:800 12px/1 Nunito,sans-serif;display:none}";
  function el(html) { var d = document.createElement("div"); d.innerHTML = html; return d.firstElementChild; }
  function gate(html) {
    var g = document.getElementById("abGate");
    if (!g) { var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st); g = el('<div id="abGate" role="dialog" aria-modal="true"></div>'); document.body.appendChild(g); }
    g.innerHTML = '<div class="bx">' + html + "</div>"; g.style.display = "flex"; return g;
  }
  function ungate() { var g = document.getElementById("abGate"); if (g) g.remove(); }
  function esc(s) { return String(s || "").replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  /* ---------- names: tokens {Z} {R} {ZH} {RH} → the family's names ---------- */
  function loadMods() {
    if (!mods) mods = Promise.all([import(base + "acadabee-data.js" + VQ), import(base + "acadabee-lib.js" + VQ)]).then(function (m) {
      m[1].prepPools(m[0].LESSONS, m[0].BANK); /* question ids come from the tokenised text, so they never depend on names */
      return { D: m[0], L: m[1] };
    });
    return mods;
  }
  function applyNames(n) {
    return loadMods().then(function (M) {
      var p1 = (n && n.p1) || "Player 1", p2 = (n && n.p2) || "Player 2";
      var map = { "{Z}": p1, "{R}": p2, "{ZH}": (n && n.p1h) || p1, "{RH}": (n && n.p2h) || p2 };
      M.L.NAMES.p1 = p1; M.L.NAMES.p2 = p2;
      var fix = function (s) { return s.replace(/\{(?:ZH|RH|Z|R)\}/g, function (t) { return map[t]; }); };
      var seen = new Set();
      (function walk(o) {
        if (!o || typeof o !== "object" || seen.has(o)) return; seen.add(o);
        Object.keys(o).forEach(function (k) { var v = o[k]; if (typeof v === "string") { if (v.indexOf("{") >= 0) o[k] = fix(v); } else walk(v); });
      })([M.D.LESSONS, M.D.BANK, M.D.CHAPTERS, M.D.LEARN, M.L.BEES, M.L.BADGES, M.L.ROLE, M.L.WORLD]);
      document.title = "AcadaBee";
      return M;
    });
  }

  /* ---------- the hive (Supabase) behind the app's db interface ---------- */
  function shimDb() {
    var owner = family || session.user.id;
    return {
      doc: function (path) {
        return { set: function (obj) {
          return client.from("hive").upsert({ owner: owner, k: path, v: obj, updated_at: new Date().toISOString() }, { onConflict: "owner,k" })
            .then(function (r) { if (r.error) throw r.error; return true; });
        } };
      },
      rw: function () { /* v2.0: reward points as the hive credits them, plus the hive's clock */
        return client.rpc("rw_summary").then(function (r) { if (r.error) throw r.error; return r.data; });
      },
      collection: function (name) {
        return { get: function () {
          return client.from("hive").select("k,v").like("k", name + "/%").then(function (r) {
            if (r.error) throw r.error; var rows = r.data || [];
            return { forEach: function (fn) { rows.forEach(function (x) { fn({ id: x.k.slice(name.length + 1), data: function () { return x.v; } }); }); }, size: rows.length };
          });
        } };
      }
    };
  }
  /* app activity (v1.92): sign-ins and sign-outs, shown in Dad's corner */
  function devId() { var d = lsGet("ab_dev"); if (!d) { d = Math.random().toString(36).slice(2, 8); lsSet("ab_dev", d); } return d; }
  function devType() { var u = navigator.userAgent || ""; return /iPad|Tablet/i.test(u) ? "tablet" : (/Mobi|Android|iPhone/i.test(u) ? "phone" : "computer"); }
  function logAuth(ev) {
    if (!session || !client) return Promise.resolve();
    var t = Date.now(), who = role || "family";
    return shimDb().doc("activity/" + who + "/" + t.toString(36) + "-" + ev).set({ ev: ev, t: t, role: role || null, dev: devType(), did: devId() }).then(function () {}, function () {});
  }
  function lsGet(k) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  /* merge the hive into this device before the app reads it: newer season state wins, progress is merged */
  function hydrate() {
    return Promise.all([loadMods(), client.from("hive").select("k,v").not("k", "like", "activity/%")]).then(function (res) {
      var L = res[0].L, r = res[1]; if (r.error) throw r.error;
      (r.data || []).forEach(function (row) {
        var i = row.k.indexOf("/"), col = row.k.slice(0, i), id = row.k.slice(i + 1), v = row.v;
        if (!v) return;
        if (col === "players") {
          var loc = lsGet("ab_" + id);
          /* v2.2: the hive also wins when it is ahead on anything that only ever grows (points, full rounds, gems earned, gems spent).
             So a device that was away, whatever its clock says, can never put an older score back over a newer one */
          var ahead = !!loc && loc.season === v.season && ((v.points || 0) > (loc.points || 0) || (v.fr || 0) > (loc.fr || 0) || (v.spent || 0) > (loc.spent || 0) || (v.gems || []).length > (loc.gems || []).length);
          if (v.season && (!loc || loc.season !== v.season || (v.updatedAt || 0) > (loc.updatedAt || 0) || ahead)) {
            var c = Object.assign({}, v); delete c.p; delete c.name; delete c.av; lsSet("ab_" + id, c);
          }
          if (v.av) { var la = lsGet("ab_av_" + id); if (!la || (v.av.t || 0) > (la.t || 0)) lsSet("ab_av_" + id, v.av); }
        } else if (col === "progress" && v.prog && v.prog.isl) {
          var lp = lsGet("ab_prog_" + id); lsSet("ab_prog_" + id, (lp && lp.isl) ? L.mergeProg(lp, v.prog) : v.prog);
        } else if (col === "family" && id === "profile") { names = v; lsSet("ab_family", v); }
      });
      window.__abSync = true; /* this device has the hive's latest: rounds can earn points */
    }).catch(function (e) { window.__abSync = false; throw e; });
  }
  function ready(db) {
    return applyNames(names).then(function () {
      ungate(); dbResolve(db);
      window.dispatchEvent(new Event("ab-hydrated"));
      showSignOut();
    });
  }
  function showSignOut() {
    if (!session) return; var b = document.getElementById("abOut");
    if (!b) { b = el('<button id="abOut" type="button">Sign out</button>'); document.body.appendChild(b);
      b.onclick = function () { if (confirm("Sign this device out of the family hive?")) Promise.race([logAuth("out"), new Promise(function (r) { setTimeout(r, 1500); })]).then(function () { return client.auth.signOut(); }).then(function () { location.reload(); }); }; }
    var tick = function () { b.style.display = document.querySelector('[data-screen-label="Who\'s playing"]') ? "block" : "none"; };
    new MutationObserver(tick).observe(document.body, { childList: true, subtree: true }); tick();
  }

  /* ---------- screens ---------- */
  function signInScreen(msg) {
    var g = gate('<h1>🐝 AcadaBee</h1><p>Sign in once on this device with your AcadaBee username. Dad has them.</p>' +
      '<div class="row"><label for="siEmail">Username</label><input id="siEmail" type="text" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="your username"></div>' +
      '<div class="row"><label for="siPass">Password</label><input id="siPass" type="password" autocomplete="current-password"></div>' +
      (msg ? '<p class="err" id="siErr">' + esc(msg) + "</p>" : "") + '<button id="siGo" type="button">Sign in</button>');
    var go = function () {
      var e = toEmail(g.querySelector("#siEmail").value), p = g.querySelector("#siPass").value;
      if (!e || !p) return signInScreen("Type your username and password.");
      g.querySelector("#siGo").textContent = "Signing in…";
      client.auth.signInWithPassword({ email: e, password: p }).then(function (r) {
        if (r.error || !r.data || !r.data.session) return signInScreen("That didn't work. Check your username and password.");
        session = r.data.session; afterSignIn(true);
      });
    };
    g.querySelector("#siGo").onclick = go;
    g.querySelector("#siPass").onkeydown = function (ev) { if (ev.key === "Enter") go(); };
  }
  function familyScreen(msg) {
    var g = gate('<h1>Who\'s in the family?</h1><p>Type the two founders\' names once: Founder 1 is the Chief Design Officer, Founder 2 the Chief Research Officer. They stay in your private hive, never in the app\'s public code.</p>' +
      '<div class="two"><div class="row"><label for="fmP1">Founder 1</label><input id="fmP1" placeholder="name"></div><div class="row"><label for="fmP1h">in Hindi</label><input id="fmP1h" placeholder="हिंदी में"></div></div>' +
      '<div class="two"><div class="row"><label for="fmP2">Founder 2</label><input id="fmP2" placeholder="name"></div><div class="row"><label for="fmP2h">in Hindi</label><input id="fmP2h" placeholder="हिंदी में"></div></div>' +
      (msg ? '<p class="err">' + esc(msg) + "</p>" : "") + '<button id="fmGo" type="button">Save</button>');
    g.querySelector("#fmGo").onclick = function () {
      var v = { p1: g.querySelector("#fmP1").value.trim(), p1h: g.querySelector("#fmP1h").value.trim(), p2: g.querySelector("#fmP2").value.trim(), p2h: g.querySelector("#fmP2h").value.trim() };
      if (!v.p1 || !v.p2) return familyScreen("Type both names.");
      shimDb().doc("family/profile").set(v).then(function () { names = v; lsSet("ab_family", v); ready(shimDb()); }, function () { familyScreen("Couldn't save. Check the internet and try again."); });
    };
  }
  function whoAmI() {
    /* v2.2: the answer is remembered on this device (ab_me), so a start without internet still knows whose device this is
       and which family's hive it writes to once the internet is back */
    var uid = session.user.id, fromCache = function () { var me = lsGet("ab_me"); if (me && me.u === uid) { family = me.family || uid; role = me.role || null; } else { family = uid; role = null; } };
    return Promise.all([client.rpc("my_family"), client.rpc("my_role")]).then(function (r) {
      if (!r[0] || r[0].error || !r[1] || r[1].error) return fromCache();
      family = r[0].data || uid; role = r[1].data || null; lsSet("ab_me", { u: uid, family: family, role: role });
    }, fromCache).then(function () { window.ACADABEE_ROLE = role; });
  }
  function afterSignIn(fresh) {
    gate("<h1>🐝 AcadaBee</h1><p>Opening the hive…</p>");
    var done = false, t = null, knownNames = lsGet("ab_family"), me = lsGet("ab_me");
    var go = function (ok) {
      if (done) { if (ok) window.dispatchEvent(new Event("ab-hydrated")); return; } /* the hive answered after the app had opened: tell the app */
      done = true; clearTimeout(t);
      if (ok && (!names || !names.p1)) return familyScreen();
      if (!ok) names = names || knownNames; /* offline or blocked: open from what this device knows; rounds are practice until the hive answers */
      ready(shimDb());
    };
    /* v2.2: a connection that neither works nor fails must not leave the app on "Opening the hive" for minutes. A device that has been
       signed in before opens after 8 seconds from what it knows; the hive joins in when it answers */
    if (knownNames && knownNames.p1 && me && me.u === session.user.id) t = setTimeout(function () {
      if (done) return; window.__abSync = false; family = me.family || session.user.id; role = me.role || null; window.ACADABEE_ROLE = role; go(false);
    }, 8000);
    whoAmI().then(function () { if (fresh) logAuth("in"); }).then(hydrate).then(function () { go(true); }, function () { go(false); });
  }
  function start() {
    if (!configured) { /* not connected yet: everything stays on this device */ applyNames(null).then(function () { dbResolve(null); window.dispatchEvent(new Event("ab-hydrated")); }); return; }
    client = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true } });
    gate("<h1>🐝 AcadaBee</h1><p>Loading…</p>");
    client.auth.getSession().then(function (r) { session = r.data && r.data.session; if (session) afterSignIn(); else signInScreen(); }, function () { signInScreen(); });
    var busy = false, again = function () {
      if (document.visibilityState !== "visible" || !session || busy) return; busy = true;
      hydrate().then(function () { busy = false; window.dispatchEvent(new Event("ab-hydrated")); }, function () { busy = false; });
    };
    document.addEventListener("visibilitychange", again);
    window.addEventListener("online", again); /* v2.2: back online: pull the hive, then the app sends anything it saved while offline */
    window.addEventListener("offline", function () { window.__abSync = false; window.dispatchEvent(new Event("ab-install")); });
    setInterval(function () { if (window.__abSync === false) again(); }, 20000); /* no hive yet: keep trying while the app is open */
  }
  /* ---------- the installed app (v2.2): start without internet, updates, the install button ---------- */
  (function () {
    /* Chrome offers "install" through this event. We keep it for the app's own Install button. */
    window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); window.__abInstall = e; window.dispatchEvent(new Event("ab-install")); });
    window.addEventListener("appinstalled", function () { window.__abInstall = null; lsSet("ab_installed", 1); window.dispatchEvent(new Event("ab-install")); });
    if (!("serviceWorker" in navigator) || !/^https?:$/.test(location.protocol)) return;
    var off = false; try { off = localStorage.getItem("ab_nosw") === "1" || /[?&]nosw=1/.test(location.search); } catch (e) {}
    if (off) { navigator.serviceWorker.getRegistrations().then(function (rs) { rs.forEach(function (r) { r.unregister(); }); }, function () {}); return; }
    /* A new version is on this device when the saved copy is named after another build stamp than this page's. Then reload, once, when it is safe
       (never in the middle of a round). Browsers sometimes reinstall the same worker (for example on a reload): the stamp is the same, so nothing happens. */
    var pending = null, last = Date.now();
    var safe = function () { var a = window.__ab, s = a && a.state; return !s || ((s.screen === "pick" || s.screen === "map") && !s.annOn && !s.askOn && !s.rareOn && !s.learnOpen); };
    var tryReload = function () {
      if (!pending || document.visibilityState !== "visible" || !safe()) return;
      var target = pending; pending = null;
      try { if (sessionStorage.getItem("ab_reloaded") === target) return; sessionStorage.setItem("ab_reloaded", target); } catch (e) {}
      location.reload();
    };
    var checkNew = function () {
      if (!window.caches || !window.AB_V) return;
      caches.keys().then(function (ks) {
        var mine = "acadabee-" + window.AB_V, other = ks.filter(function (k) { return k.indexOf("acadabee-") === 0 && k !== mine; });
        if (other.length && ks.indexOf(mine) < 0) { pending = other[other.length - 1]; tryReload(); }
      }, function () {});
    };
    /* the new worker takes over a moment before it removes the old saved copy, so look again shortly after */
    navigator.serviceWorker.addEventListener("controllerchange", function () { [0, 1500, 5000, 15000].forEach(function (ms) { setTimeout(checkNew, ms); }); });
    setInterval(tryReload, 5000);
    var reg = function () {
      navigator.serviceWorker.register(base + "sw.js", { scope: base }).then(function (r) {
        document.addEventListener("visibilitychange", function () { if (document.visibilityState !== "visible") return; checkNew(); if (Date.now() - last > 30 * 60000) { last = Date.now(); r.update().catch(function () {}); } });
      }, function () {});
    };
    if (document.readyState === "complete") reg(); else window.addEventListener("load", reg);
  })();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
