/* AcadaBee School import (v2.25). The evening scan opens this page from the WhatsApp Web tab (window.open) and hands it the day's
   homework and notices with postMessage: text plus the photos / PDFs as Blobs. WhatsApp Web does not let its own page talk to Supabase,
   so this page, on AcadaBee's own address and with the family sign-in of this browser, does the saving.
   - It only listens to https://web.whatsapp.com, and only answers there.
   - It only works when Dad's account is signed in here (Supabase checks that too: only Dad may add school files and "school/" rows).
   - A message already on the board is not saved twice (its id is the WhatsApp message id). */
(function () {
  "use strict";
  var WA = "https://web.whatsapp.com";
  var CFG = window.ACADABEE_CONFIG || {};
  var st = document.getElementById("state"), lg = document.getElementById("log");
  var status = { ready: false, why: "starting", done: null };
  window.__abImport = status;
  function state(s) { st.textContent = s; }
  function log(s) { lg.textContent += s + "\n"; }
  function tell(msg) { try { if (window.opener) window.opener.postMessage(msg, WA); } catch (e) {} }
  function fail(why) { status.why = why; state("Not ready: " + why); tell({ type: "ab-import-ready", ok: false, why: why }); }
  if (!CFG.supabaseUrl || !window.supabase) return fail("no hive configured");
  var client = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true } });
  var family = null;
  var TYPES = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/heic": ".heic", "application/pdf": ".pdf" };
  var KINDS = { homework: 1, notice: 1, event: 1 };
  function clean(s, n) { return String(s == null ? "" : s).slice(0, n); }
  function safeId(s) { return String(s || "").replace(/[^A-Za-z0-9_-]/g, "").slice(-60); }

  function saveOne(it) {
    var id = safeId(it.id);
    if (!id) return Promise.reject(new Error("no id"));
    if (it.kid !== "p1" && it.kid !== "p2") return Promise.reject(new Error("kid must be p1 or p2"));
    if (!KINDS[it.kind]) return Promise.reject(new Error("kind must be homework, notice or event"));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(it.date || "")) return Promise.reject(new Error("bad date"));
    var key = "school/" + id;
    return client.from("hive").select("k").eq("k", key).maybeSingle().then(function (r) {
      if (r.error) throw r.error;
      if (r.data && !it.replace) return { id: it.id, skipped: true };
      var files = (it.files || []).slice(0, 20), out = [];
      return files.reduce(function (p, f, n) {
        return p.then(function () {
          var b = f && f.blob, type = (f && f.type) || (b && b.type) || "";
          if (!(b instanceof Blob)) throw new Error("file " + (n + 1) + " is not a Blob");
          if (type === "image/jpg") type = "image/jpeg";
          if (!TYPES[type]) throw new Error("file " + (n + 1) + ": type " + type + " not allowed");
          if (b.size > 20 * 1024 * 1024) throw new Error("file " + (n + 1) + " is over 20 MB");
          var path = family + "/" + it.date + "/" + id + "-" + (n + 1) + TYPES[type];
          return client.storage.from("school").upload(path, b, { contentType: type, upsert: true }).then(function (u) {
            if (u.error) throw u.error;
            out.push({ path: path, type: type, name: clean(f.name, 120) || (type === "application/pdf" ? "PDF" : "photo"), size: b.size });
          });
        });
      }, Promise.resolve()).then(function () {
        var v = { kid: it.kid, kind: it.kind, date: it.date, time: clean(it.time, 5), subject: clean(it.subject, 40), title: clean(it.title, 140),
          text: clean(it.text, 5000), from: clean(it.from, 40), files: out, src: "whatsapp", addedAt: Date.now() };
        return client.from("hive").upsert({ owner: family, k: key, v: v, updated_at: new Date().toISOString() }, { onConflict: "owner,k" }).then(function (w) {
          if (w.error) throw w.error;
          return { id: it.id, saved: true, files: out.length };
        });
      });
    });
  }

  window.addEventListener("message", function (e) {
    if (e.origin !== WA || !e.data || e.data.type !== "ab-school-items") return;
    if (!status.ready) return tell({ type: "ab-school-done", ok: false, why: status.why });
    var items = Array.isArray(e.data.items) ? e.data.items.slice(0, 60) : [], res = { saved: [], skipped: [], failed: [] };
    state("Saving " + items.length + " item(s)…");
    items.reduce(function (p, it) {
      return p.then(function () { return saveOne(it); }).then(function (r) {
        if (r.skipped) { res.skipped.push(r.id); log("· already on the board: " + r.id); } else { res.saved.push(r.id); log("✓ saved " + r.id + " (" + r.files + " file(s))"); }
      }, function (err) { res.failed.push({ id: it && it.id, why: String(err && err.message || err) }); log("✗ " + (it && it.id) + ": " + (err && err.message || err)); });
    }, Promise.resolve()).then(function () {
      status.done = res;
      state("Done: " + res.saved.length + " saved, " + res.skipped.length + " already there, " + res.failed.length + " failed.");
      tell({ type: "ab-school-done", ok: true, result: res });
    });
  });

  client.auth.getSession().then(function (r) {
    if (!r.data || !r.data.session) return fail("AcadaBee is not signed in in this browser (sign in with Dad's account)");
    return Promise.all([client.rpc("my_role"), client.rpc("my_family")]).then(function (x) {
      if (x[0].error || x[1].error) return fail("couldn't reach the family hive");
      if (x[0].data !== "dad") return fail("this browser is signed in to AcadaBee as " + (x[0].data || "an unknown account") + ", not Dad");
      family = x[1].data; status.ready = true; status.why = "ready";
      state("Ready. Waiting for the WhatsApp tab…");
      tell({ type: "ab-import-ready", ok: true });
    });
  }).catch(function () { fail("couldn't reach the family hive"); });
})();
