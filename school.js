/* AcadaBee School board (v2.25): homework and school notices from the class groups, one card per message.
   The family's hive rows "school/<id>" hold the text; the private "school" storage folder of the family holds the photos and PDFs.
   Everyone in the family can read; only Dad's account adds or removes (row-level security in Supabase does the checking).
   No names in this file: the boys are p1 / p2, and their names come from the family's own hive row "family/profile". */
(function () {
  "use strict";
  var CFG = window.ACADABEE_CONFIG || {};
  var $ = function (id) { return document.getElementById(id); };
  var list = $("list");
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function say(html) { list.innerHTML = '<div class="msg">' + html + "</div>"; }
  if (!CFG.supabaseUrl || !window.supabase) return say("The School board needs the family hive.");
  var client = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true } });
  var items = [], urls = {}, names = { p1: "Player 1", p2: "Player 2" }, role = null, kid = "all", kind = "all", shown = [];
  function lsGet(k) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  var KINDS = [["all", "Everything"], ["homework", "📝 Homework"], ["notice", "📣 Notices"], ["event", "🎉 Events"]];
  var LABEL = { homework: "Homework", notice: "Notice", event: "Event" };

  function dayName(d) {
    var t = new Date(d + "T00:00:00"), now = new Date(); now.setHours(0, 0, 0, 0);
    var diff = Math.round((now - t) / 864e5);
    var s = t.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short" });
    return diff === 0 ? "Today · " + s : diff === 1 ? "Yesterday · " + s : s;
  }
  function tabs() {
    var k = [["all", "Both"], ["p1", names.p1], ["p2", names.p2]];
    if (role === "p1" || role === "p2") { k = [[role, names[role]]]; kid = role; }
    $("kids").innerHTML = k.length > 1 ? k.map(function (x) { return '<button type="button" data-kid="' + x[0] + '" aria-pressed="' + (kid === x[0]) + '">' + esc(x[1]) + "</button>"; }).join("") : "";
    $("kinds").innerHTML = KINDS.map(function (x) { return '<button type="button" data-kind="' + x[0] + '" aria-pressed="' + (kind === x[0]) + '">' + x[1] + "</button>"; }).join("");
  }
  function render() {
    tabs();
    var rows = items.filter(function (it) { return (kid === "all" || it.v.kid === kid) && (kind === "all" || it.v.kind === kind); });
    if (!rows.length) return say(items.length ? "Nothing here yet." : "Nothing from school yet. Homework and notices from the class groups show up here every evening.");
    var html = "", last = "";
    shown = [];
    rows.forEach(function (it) {
      var v = it.v;
      if (v.date !== last) { html += '<div class="day">' + esc(dayName(v.date)) + "</div>"; last = v.date; }
      var files = (v.files || []).map(function (f) {
        var u = urls[f.path];
        if (/^image\//.test(f.type)) { shown.push(f.path); return '<button type="button" data-img="' + esc(f.path) + '" aria-label="Open photo">' + (u ? '<img loading="lazy" alt="" src="' + esc(u) + '">' : "") + "</button>"; }
        return '<a href="' + esc(u || "#") + '" target="_blank" rel="noopener">📄 ' + esc(f.name || "PDF") + "</a>";
      }).join("");
      html += '<div class="card"><div class="top"><span class="tag ' + esc(v.kind) + '">' + esc(LABEL[v.kind] || "School") + "</span>" +
        (v.subject ? '<span class="tag" style="background:rgba(255,255,255,.16);color:#fff">' + esc(v.subject) + "</span>" : "") +
        '<span class="who">' + esc(kid === "all" ? names[v.kid] || "" : "") + (v.time ? " · " + esc(v.time) : "") +
        (role === "dad" ? '<button type="button" class="del" data-del="' + esc(it.k) + '">remove</button>' : "") + "</span></div>" +
        (v.title ? '<div class="title">' + esc(v.title) + "</div>" : "") +
        (v.text ? '<p class="text">' + esc(v.text) + "</p>" : "") +
        (files ? '<div class="files">' + files + "</div>" : "") + "</div>";
    });
    list.innerHTML = html;
  }
  function load() {
    return client.from("hive").select("k,v").like("k", "school/%").then(function (r) {
      if (r.error) throw r.error;
      items = (r.data || []).filter(function (x) { return x.v && x.v.date; });
      items.sort(function (a, b) { return (b.v.date + (b.v.time || "")).localeCompare(a.v.date + (a.v.time || "")); });
      var paths = [];
      items.forEach(function (it) { (it.v.files || []).forEach(function (f) { if (f.path) paths.push(f.path); }); });
      if (!paths.length) return;
      return client.storage.from("school").createSignedUrls(paths, 3600).then(function (s) {
        (s.data || []).forEach(function (x) { if (x.signedUrl) urls[x.path] = x.signedUrl; });
      });
    });
  }
  var vi = -1;
  function view(i) {
    if (i < 0 || i >= shown.length) return; vi = i;
    var u = urls[shown[i]]; $("view").querySelector("img").src = u || ""; $("vOpen").href = u || "#"; $("view").style.display = "flex";
  }
  function close() { $("view").style.display = "none"; vi = -1; }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    if (b.dataset.kid) { kid = b.dataset.kid; render(); }
    else if (b.dataset.kind) { kind = b.dataset.kind; render(); }
    else if (b.dataset.img) view(shown.indexOf(b.dataset.img));
    else if (b.id === "vClose") close();
    else if (b.id === "vPrev") view(vi - 1);
    else if (b.id === "vNext") view(vi + 1);
    else if (b.dataset.del) {
      var it = items.filter(function (x) { return x.k === b.dataset.del; })[0];
      if (!it || !confirm("Remove this from the School board? It stays in WhatsApp.")) return;
      var paths = (it.v.files || []).map(function (f) { return f.path; });
      (paths.length ? client.storage.from("school").remove(paths) : Promise.resolve()).then(function () {
        return client.from("hive").delete().eq("k", it.k);
      }).then(function () { items = items.filter(function (x) { return x !== it; }); render(); });
    }
  });
  document.addEventListener("keydown", function (e) {
    if (vi < 0) return;
    if (e.key === "Escape") close(); else if (e.key === "ArrowLeft") view(vi - 1); else if (e.key === "ArrowRight") view(vi + 1);
  });

  var fam = lsGet("ab_family"); if (fam && fam.p1) names = { p1: fam.p1, p2: fam.p2 };
  client.auth.getSession().then(function (r) {
    if (!r.data || !r.data.session) return say('Sign in to AcadaBee first, then come back. <a href="./">Open AcadaBee</a>');
    return Promise.all([client.rpc("my_role"), client.from("hive").select("v").eq("k", "family/profile").maybeSingle()]).then(function (x) {
      role = (x[0] && x[0].data) || null;
      var p = x[1] && x[1].data && x[1].data.v; if (p && p.p1) { names = { p1: p.p1, p2: p.p2 }; lsSet("ab_family", p); }
      return load();
    }).then(render);
  }).catch(function () { say("Couldn't reach the family hive. Check the internet and try again."); });
})();
