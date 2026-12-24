/* AcadaBee Website Studio (24 Dec 2026): the founders' brief for AcadaBee's own website, as 16 quick picks on a phone.
   Dad asked for the website to be the founders' own, so they choose its look, its words and what goes on it; Claude builds from the brief.
   - Signed in to AcadaBee on this device as a player: the brief is saved to the family's hive as the note "notes/webbrief-<player>"
     (players may write notes; row-level security in Supabase does the checking). Sending again replaces the same note.
   - Not signed in, or the hive can't be reached: the brief goes to Dad by WhatsApp, or is copied.
   - Dad's sign-in is a preview: nothing is saved.
   The answers also stay on this device (localStorage "ab_studio_v1"), so a half-finished brief is still there after a break.
   No names in this file: the players are p1 / p2, and their names come from the family's own hive row "family/profile". */
(function () {
  "use strict";
  var CFG = window.ACADABEE_CONFIG || {};
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function lsGet(k) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  var KEY = "ab_studio_v1";
  var TITLES = { p1: "Chief Design Officer", p2: "Chief Research Officer" };

  /* ---------- the questions. kind: look (one, with previews) · one · many (max = how many may be picked) · pages (all on at the start).
     own = a text box that counts as the answer when it is filled in; text = an extra, optional text box ---------- */
  var Q = [
    { id: "look", tag: "Look", kind: "look", h: "Pick the look", s: "Which one feels most like AcadaBee's website?",
      opts: [["night", "Night Hive", "Deep blue and honey gold, like the app"], ["sunny", "Sunny Sky", "Bright, light and happy"], ["arcade", "Arcade", "Purple and neon, game vibes"], ["treasure", "Treasure Map", "Sand, sea and islands"]],
      text: { id: "lookNote", tag: "Note", label: "A mix, or your own colours?", ph: "e.g. Night Hive with more orange", max: 80 } },
    { id: "aud", tag: "Talks to", kind: "one", h: "Who is it for?", s: "Who should the home page talk to first?",
      opts: [["kids", "🧒 Kids like me"], ["parents", "🏠 Parents"], ["schools", "🏫 Teachers and schools"], ["all", "🌍 Everyone, with a button for each"]] },
    { id: "feel", tag: "Feel", kind: "many", chips: true, max: 3, h: "Pick 3 words", s: "How should the website feel?",
      opts: [["fun", "Fun"], ["cool", "Cool"], ["smart", "Smart"], ["epic", "Epic"], ["friendly", "Friendly"], ["calm", "Calm"], ["funny", "Funny"], ["pro", "Pro"], ["bright", "Bright"], ["mysterious", "Mysterious"], ["sporty", "Sporty"], ["bold", "Bold"]] },
    { id: "line", tag: "Big line", kind: "one", quote: true, h: "The big line", s: "The first words everyone reads. Pick one, or write your own.",
      opts: [["game", "Learn like it's a game. Win like it's real."], ["islands", "Your school chapters, turned into islands."], ["ten", "10 minutes a day. Ready for every exam."], ["kids", "The learning game made by kids, for kids."]],
      own: { id: "lineOwn", label: "✏️ My own line", ph: "Type your line", max: 90 } },
    { id: "stars", tag: "Star features", kind: "many", max: 3, h: "Star features", s: "Pick the 3 coolest things to show off first.",
      opts: [["map", "🏝️ The island map", "Every chapter is an island"], ["gold", "🌟 Golden islands", "Master every question to turn one gold"], ["rewards", "🎁 Real rewards", "Points turn into treats and trips"], ["team", "🔐 Team Vault", "Win the week together"],
        ["match", "🧩 Match the following", "A quick matching game on every island"], ["bees", "🐝 Build your bee", "Hats, shades and Raybees"], ["hindi", "🇮🇳 Hindi islands", "Double points"], ["books", "📚 Your own school books", "The chapters your class is doing"],
        ["app", "📲 Works like an app", "Even without internet"], ["parents", "👀 Parents' corner", "Grown-ups see the progress"]] },
    { id: "hero", tag: "First picture", kind: "one", h: "The first picture", s: "What do people see at the very top?",
      opts: [["map", "🗺️ The island map"], ["bee", "🐝 A giant bee mascot"], ["phone", "📱 A phone showing the real game"], ["video", "🎬 A short video trailer"], ["crew", "😎 A crew of bee avatars"]] },
    { id: "mascot", tag: "The bee", kind: "one", h: "The bee", s: "Should a bee guide people around the website?",
      opts: [["talks", "🗣️ Yes, a bee that talks in speech bubbles"], ["pics", "🖼️ Bee pictures only, no talking"], ["none", "🚫 No mascot"]],
      text: { id: "beeName", tag: "Name", label: "Name the bee", ph: "e.g. Buzz", max: 20 } },
    { id: "tryit", tag: "Try it", kind: "one", h: "Try before you join", s: "Should visitors play real questions on the website?",
      opts: [["three", "⚡ Yes, 3 quick questions"], ["island", "🏝️ Yes, a whole mini island"], ["no", "🖼️ No, pictures are enough"]] },
    { id: "button", tag: "Join button", kind: "one", quote: true, h: "The big button", s: "What does the Join button say?",
      opts: [["hive", "Join the hive 🐝"], ["island", "Start your first island 🏝️"], ["free", "Play free"], ["tester", "Become a founding tester"]],
      own: { id: "buttonOwn", label: "✏️ My own words", ph: "Type the button words", max: 28 } },
    { id: "friends", tag: "Friends join for", kind: "many", max: 2, h: "Your friends", s: "What would make your friends tap Join? Pick 2.",
      opts: [["free", "🆓 Free for the first 3 months"], ["rewards", "🎁 Real rewards"], ["chapters", "📚 Our class's own chapters"], ["beat", "🏆 Beating friends on a leaderboard"], ["bees", "🐝 Cool bee avatars"], ["merch", "👕 Merch you can only earn"], ["kid", "🧒 A kid from their school made it"]],
      text: { id: "friendsNote", tag: "Also", label: "Something else?", ph: "What would your friends say?", max: 80 } },
    { id: "founders", tag: "Founders", kind: "one", h: "Made by kids", s: "How should the website talk about the founders?",
      opts: [["nick", "🦸 Founder nicknames"], ["first", "🙂 First names only"], ["grade", "🎒 Two brothers in Grade 7 and Grade 4, no names"], ["none", "🤫 Don't mention us"]],
      text: { id: "nicknames", tag: "Nicknames", label: "The nicknames, if you picked them", ph: "e.g. Captain Bee and Professor Ray", max: 50 }, foot: "Dad has the final say on real names and photos." },
    { id: "schools", tag: "For schools", kind: "many", max: 2, h: "For schools", s: "What should we tell teachers first? Pick 2.",
      opts: [["books", "📚 Built on the chapters you teach"], ["ten", "⏱️ Just 10 minutes a day"], ["class", "🏆 Class against class challenges"], ["help", "🔎 See who needs help, chapter by chapter"], ["club", "🧑‍💻 Students help build it"], ["calm", "🧘 Calm in exam weeks"]],
      text: { id: "firstSchool", tag: "First school", label: "Which school should we ask first?", ph: "Type a school", max: 50 } },
    { id: "pages", tag: "Pages", kind: "pages", chips: true, h: "The menu", s: "Which pages does the website need? Switch off any you don't want.",
      opts: [["home", "Home"], ["how", "How it works"], ["features", "Features"], ["try", "Try it"], ["rewards", "Rewards"], ["story", "Made by kids"], ["parents", "For parents"], ["schools", "For schools"], ["join", "Join"], ["faq", "Questions"], ["news", "What's new"], ["merch", "Merch (coming soon)"]],
      text: { id: "pagesNote", tag: "Add", label: "A page I forgot?", ph: "e.g. Hall of fame", max: 50 } },
    { id: "motion", tag: "Moves", kind: "one", h: "Moves and sounds", s: "How lively should the website be?",
      opts: [["calm", "😌 Calm: nothing moves"], ["some", "🙂 Some: bees fly, buttons bounce"], ["lots", "🤩 Lots: confetti and sounds"]] },
    { id: "notbe", tag: "Must not be", kind: "many", chips: true, h: "Taste check", s: "Our website must NOT be…",
      opts: [["boring", "Boring"], ["babyish", "Babyish"], ["wordy", "Too many words"], ["slow", "Slow"], ["schooly", "Like a school website"], ["serious", "Too serious"]],
      text: { id: "loves", tag: "Loves the look of", label: "A website, game or app whose look you love", ph: "e.g. a game you play", max: 60 } },
    { id: "make", tag: "I'll make", kind: "many", h: "Your part", s: "What do you want to make yourself?",
      opts: [["logo", "✏️ The logo"], ["bee", "🐝 The bee drawings"], ["video", "🎬 A video trailer"], ["shots", "📸 Screenshots of the game"], ["story", "📖 The founders' story"], ["home", "🎨 The home page, in Claude Design"], ["boss", "😎 Nothing: I'm the boss, Claude builds"]] }
  ];
  var N = Q.length, REVIEW = N, DONE = N + 1;
  var LOOK_PV = { night: ["Learn like it's a game", "🐝"], sunny: ["Learn like it's a game", "🏝️"], arcade: ["Learn like it's a game", "🕹️"], treasure: ["Learn like it's a game", "🗺️"] };

  /* ---------- state ---------- */
  var st = lsGet(KEY) || {};
  var A = st.a && typeof st.a === "object" ? st.a : {};
  var idx = typeof st.i === "number" && st.i >= -1 && st.i <= DONE ? st.i : -1;   /* -1 start · 0..N-1 questions · N check · N+1 sent */
  var sent = st.sent || null, editing = false, busy = false;
  var who = { role: null, name: "", by: "", fam: null, client: null };
  if (idx === DONE && !sent) idx = REVIEW;
  function allPages() { return Q.filter(function (q) { return q.kind === "pages"; })[0].opts.map(function (o) { return o[0]; }); }
  if (!Array.isArray(A.pages)) A.pages = allPages();
  function keep() { lsSet(KEY, { a: A, i: idx, sent: sent }); }
  function started() { return Q.some(function (q) { return q.kind !== "pages" && has(q); }); }
  function arr(id) { return Array.isArray(A[id]) ? A[id] : []; }
  function txt(id) { return String(A[id] == null ? "" : A[id]).replace(/\s+/g, " ").trim(); }
  function has(q) { return q.kind === "many" || q.kind === "pages" ? arr(q.id).length > 0 : !!A[q.id] && (A[q.id] !== "own" || !!txt(q.own.id)); }

  /* ---------- words for the brief ---------- */
  function plain(s) { return String(s).replace(/^[^A-Za-z0-9]+/, ""); }                    /* a label without its leading emoji */
  function lab(q, id) { var o = q.opts.filter(function (x) { return x[0] === id; })[0]; return o ? plain(o[1]) : ""; }
  function answer(q) {
    var out = "";
    if (q.kind === "many") out = arr(q.id).map(function (id) { return lab(q, id); }).filter(Boolean).join(", ");
    else if (q.kind === "pages") {
      var on = arr(q.id), off = q.opts.filter(function (o) { return on.indexOf(o[0]) < 0; });
      out = !off.length ? "All " + q.opts.length : !on.length ? "" : "Keep " + on.map(function (id) { return lab(q, id); }).join(", ") + ". Drop " + off.map(function (o) { return plain(o[1]); }).join(", ");
    } else if (A[q.id] === "own") out = txt(q.own.id) ? '"' + txt(q.own.id) + '"' : "";
    else if (A[q.id]) out = q.quote ? '"' + lab(q, A[q.id]) + '"' : lab(q, A[q.id]);
    if (!out) out = "Claude picks";
    if (q.text && txt(q.text.id)) out += " (" + q.text.tag + ": " + txt(q.text.id) + ")";
    return out;
  }
  function summary(sep) {
    var from = who.role && TITLES[who.role] ? (who.name ? who.name + ", " : "the ") + TITLES[who.role] : "a founder";
    var lines = ["AcadaBee website brief, from " + from].concat(Q.map(function (q, i) { return (i + 1) + ". " + q.tag + ": " + answer(q); }));
    if (txt("extra")) lines.push("Also: " + txt("extra"));
    return lines.join(sep);
  }

  /* ---------- who is here: a player signed in to AcadaBee on this device, Dad, or nobody ---------- */
  function hello() {
    if (!CFG.supabaseUrl || !window.supabase || !window.supabase.createClient) return Promise.resolve();
    var client;
    try { client = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true } }); } catch (e) { return Promise.resolve(); }
    return client.auth.getSession().then(function (r) {
      if (!r || !r.data || !r.data.session) return;
      return Promise.all([client.rpc("my_family"), client.rpc("my_role"), client.from("hive").select("k,v").like("k", "family/profile")]).then(function (x) {
        var fam = x[0] && x[0].data, role = x[1] && x[1].data, row = x[2] && x[2].data && x[2].data[0], names = (row && row.v) || {};
        if (!fam || !role) return;
        who.fam = fam; who.role = role; who.client = client;
        who.by = role === "p1" || role === "p2" ? String(names[role] || "") : "";
        who.name = who.by.split(" ")[0] || "";
      });
    }).catch(function () {});
  }
  function limit(p, ms) { return Promise.race([p, new Promise(function (r) { setTimeout(r, ms, null); })]); }
  var ready = limit(hello(), 8000);
  function player() { return !!who.client && (who.role === "p1" || who.role === "p2"); }

  /* ---------- saving to the hive: one note per player, replaced when the brief is sent again ---------- */
  function save() {
    var now = Date.now(), id = "webbrief-" + who.role;
    var note = { id: id, p: who.role, by: who.by || "Founder", kind: "idea", about: "Website", q: "website-brief-1", text: summary(" · "), at: now, upd: now, done: false,
      brief: { v: 1, title: TITLES[who.role], answers: JSON.parse(JSON.stringify(A)) } };
    var go;
    try { go = who.client.from("hive").upsert({ owner: who.fam, k: "notes/" + id, v: note, updated_at: new Date(now).toISOString() }, { onConflict: "owner,k" }); } catch (e) { return Promise.resolve(false); }
    return limit(Promise.resolve(go).then(function (r) { return !(r && r.error); }, function () { return false; }), 12000).then(function (ok) { return ok === true; });
  }
  function send() {
    if (busy) return; busy = true; paintNav();
    ready.then(function () { return player() ? save() : false; }).then(function (ok) {
      busy = false; sent = { at: Date.now(), hive: !!ok }; idx = DONE; editing = false; keep(); render(); if (ok) party();
    });
  }

  /* ---------- small helpers for the screen ---------- */
  var toastT = null;
  function toast(m) { var t = $("toast"); t.textContent = m; t.style.display = "block"; clearTimeout(toastT); toastT = setTimeout(function () { t.style.display = "none"; }, 2600); }
  function party() {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var fx = document.createElement("div"), bits = ["🐝", "⭐", "🎉", "🍯", "🏝️"], i; fx.className = "fx";
    for (i = 0; i < 18; i++) { var s = document.createElement("span"); s.textContent = bits[i % bits.length]; s.style.left = (4 + (i * 53) % 92) + "%"; s.style.animationDelay = ((i % 6) * 0.12) + "s"; fx.appendChild(s); }
    document.body.appendChild(fx); setTimeout(function () { fx.remove(); }, 3600);
  }
  function copy(text) {
    var done = function () { toast("📋 Copied. Paste it in a chat to Dad"); };
    var old = function () { try { var ta = document.createElement("textarea"); ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select(); var ok = document.execCommand("copy"); ta.remove(); if (ok) done(); else toast("Press and hold the text to copy it"); } catch (e) { toast("Press and hold the text to copy it"); } };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, old); else old();
  }
  function waLink() { return "https://wa.me/?text=" + encodeURIComponent(summary("\n")); }
  function field(t, big) {
    var v = esc(A[t.id] == null ? "" : A[t.id]), common = ' class="txt" id="t_' + t.id + '" data-text="' + t.id + '" maxlength="' + t.max + '" placeholder="' + esc(t.ph) + '" autocomplete="off"';
    return '<label class="lab" for="t_' + t.id + '">' + esc(t.label) + "</label>" + (big ? "<textarea" + common + ">" + v + "</textarea>" : '<input type="text"' + common + ' value="' + v + '">');
  }
  function pressed(q, id) { return q.kind === "many" || q.kind === "pages" ? arr(q.id).indexOf(id) >= 0 : A[q.id] === id; }
  function countLine(q) { var n = arr(q.id).length; return q.max ? '<span class="count' + (n >= q.max ? " full" : "") + '" id="count">' + (n >= q.max ? "✓ " : "") + n + " of " + q.max + " picked</span>" : ""; }

  /* ---------- the screens ---------- */
  function head() {
    var onQ = idx >= 0 && idx < N, pct = idx < 0 ? 0 : idx >= REVIEW ? 100 : Math.round(idx / N * 100);
    $("step").textContent = onQ ? (idx + 1) + " / " + N : idx === REVIEW ? "Check" : idx === DONE ? "Sent" : "";
    $("barFill").style.width = pct + "%"; $("barBee").style.left = pct + "%";
    $("preview").innerHTML = who.role === "dad" ? '<div class="note">👀 Dad\'s preview. Tap through freely: nothing is saved to the hive.</div>' : "";
  }
  function intro() {
    var title = TITLES[who.role] || "founders", back = started();
    return '<div class="card"><span class="kick">For the ' + esc(title) + "</span><h1>Design the AcadaBee website</h1>" +
      "<p>AcadaBee is getting its own website, to show the game to the world so kids and schools can join.</p>" +
      "<p>" + (who.name ? "Hi " + esc(who.name) + "! " : "") + "It's the founders' website, so you make the calls.</p>" +
      '<ul class="plain"><li>👆 <span>' + N + ' quick picks, mostly taps</span></li><li>⏱️ <span>About 5 minutes</span></li><li>🛠️ <span>Claude builds the first draft from your picks, in Claude Design</span></li><li>✏️ <span>Then you change anything you like</span></li></ul></div>' +
      '<div class="nav">' + (back ? '<button type="button" class="btn soft" data-go="fresh">Start again</button>' : "") + '<button type="button" class="btn gold" data-go="start">' + (back ? "Carry on →" : "Let's design it →") + "</button></div>";
  }
  function question(q) {
    var body = "";
    if (q.kind === "look") body = '<div class="looks">' + q.opts.map(function (o) {
      var pv = LOOK_PV[o[0]];
      return '<button type="button" class="look" data-pick="' + o[0] + '" aria-pressed="' + pressed(q, o[0]) + '"><span class="pv ' + o[0] + '"><b>' + esc(pv[0]) + "</b><u>Join</u><s>" + pv[1] + '</s></span><span class="nm">' + esc(o[1]) + "<small>" + esc(o[2]) + "</small></span></button>";
    }).join("") + "</div>";
    else if (q.chips) body = '<div class="chips">' + q.opts.map(function (o) { return '<button type="button" class="chip" data-pick="' + o[0] + '" aria-pressed="' + pressed(q, o[0]) + '">' + esc(o[1]) + "</button>"; }).join("") + "</div>";
    else body = '<div class="opts">' + q.opts.map(function (o) {
      return '<button type="button" class="opt" data-pick="' + o[0] + '" aria-pressed="' + pressed(q, o[0]) + '"><span>' + esc(o[1]) + (o[2] ? "<small>" + esc(o[2]) + "</small>" : "") + '</span><span class="tick" aria-hidden="true">✓</span></button>';
    }).join("") + "</div>";
    return '<div class="card"><span class="kick">Pick ' + (idx + 1) + " of " + N + '</span><h2 id="qh" tabindex="-1">' + esc(q.h) + "</h2><p>" + esc(q.s) + "</p>" + countLine(q) + body +
      (q.own ? field(q.own) : "") + (q.text ? field(q.text) : "") + (q.foot ? '<p class="small">' + esc(q.foot) + "</p>" : "") + "</div>" + nav();
  }
  function nav() {
    if (idx === REVIEW) return '<div class="nav"><button type="button" class="btn soft" data-go="back" aria-label="Back">←</button><button type="button" class="btn gold" data-go="send"' + (busy ? " disabled" : "") + ">" + (busy ? "Sending…" : "🚀 Send my brief") + "</button></div>";
    if (editing) return '<div class="nav"><button type="button" class="btn soft" data-go="skip">Skip</button><button type="button" class="btn gold" data-go="review">Done ✓</button></div>';
    return '<div class="nav"><button type="button" class="btn soft" data-go="back" aria-label="Back">←</button><button type="button" class="btn soft" data-go="skip">Skip</button><button type="button" class="btn gold" data-go="next">Next →</button></div>';
  }
  function paintNav() { var n = document.querySelector("#screen .nav"); if (n) n.outerHTML = nav(); }
  function review() {
    return '<div class="card"><span class="kick">Last look</span><h2 id="qh" tabindex="-1">Check your brief</h2><p>Tap a line to change it.</p><div class="rev">' +
      Q.map(function (q, i) { return '<button type="button" data-jump="' + i + '"><b>' + esc(q.tag) + "</b><span>" + esc(answer(q)) + "</span><i>change</i></button>"; }).join("") + "</div>" +
      field({ id: "extra", label: "Anything else the website must have?", ph: "Optional. Any idea counts.", max: 200 }, true) + "</div>" + nav();
  }
  function done() {
    var hive = sent && sent.hive, dad = who.role === "dad";
    return '<div class="card"><h1>' + (hive ? "🎉 Brief sent!" : "📲 One more tap") + "</h1>" +
      (hive ? '<div class="ok">✅ Saved to the hive. Claude can read your brief now.</div>' :
        dad ? '<div class="note">👀 Dad\'s preview: nothing was saved. The buttons below work as they will for the founders.</div>' :
          '<div class="warn">Your brief is ready. Send it to Dad on WhatsApp so Claude can start building.</div>') +
      '<a class="btn wa" id="wa" href="' + esc(waLink()) + '" target="_blank" rel="noopener" style="display:flex;align-items:center;justify-content:center;text-decoration:none">📲 ' + (hive ? "Tell Dad on WhatsApp" : "Send to Dad on WhatsApp") + "</a>" +
      '<p class="small">Tap it, choose Dad\'s chat and press send.</p>' +
      '<button type="button" class="btn soft wide" data-go="copy">📋 Copy my brief</button><pre class="sum" id="sum">' + esc(summary("\n")) + "</pre>" +
      '<span class="kick">What happens next</span><ul class="plain"><li>1️⃣ <span>Claude builds the first draft in Claude Design, your way</span></li><li>2️⃣ <span>You get a link to look at it</span></li><li>3️⃣ <span>You change anything you like</span></li></ul>' +
      '<p class="small">Want to say more? Send Dad a voice note.</p></div>' +
      '<div class="nav"><button type="button" class="btn soft" data-go="edit">✏️ Change</button><a class="btn gold" href="./" style="display:flex;align-items:center;justify-content:center;text-decoration:none">Back to AcadaBee</a></div>';
  }
  function render(keepPlace) {
    head();
    $("screen").innerHTML = idx < 0 ? intro() : idx < N ? question(Q[idx]) : idx === REVIEW ? review() : done();
    if (!keepPlace) { try { window.scrollTo(0, 0); } catch (e) {} var h = $("qh"); if (h) { try { h.focus({ preventScroll: true }); } catch (e) {} } }
  }
  /* after a tap on an answer: update what is pressed and the count, without rebuilding the screen (keeps the place and the keyboard focus) */
  function paint(q) {
    var bs = document.querySelectorAll("#screen [data-pick]"), i;
    for (i = 0; i < bs.length; i++) bs[i].setAttribute("aria-pressed", pressed(q, bs[i].getAttribute("data-pick")));
    var c = $("count"); if (c) c.outerHTML = countLine(q);
  }
  function pick(q, id) {
    if (q.kind === "many" || q.kind === "pages") {
      var a = arr(q.id).slice(), at = a.indexOf(id);
      if (at >= 0) a.splice(at, 1);
      else if (q.max && a.length >= q.max) return toast("You've picked " + q.max + ". Tap one to swap it out.");
      else a.push(id);
      A[q.id] = q.opts.map(function (o) { return o[0]; }).filter(function (x) { return a.indexOf(x) >= 0; });
    } else A[q.id] = A[q.id] === id ? "" : id;
    keep(); paint(q);
  }
  function go(to) { idx = to; keep(); render(); }

  document.addEventListener("click", function (e) {
    var b = e.target.closest ? e.target.closest("button") : null; if (!b) return;
    var q = idx >= 0 && idx < N ? Q[idx] : null, act = b.getAttribute("data-go");
    if (b.hasAttribute("data-pick") && q) return pick(q, b.getAttribute("data-pick"));
    if (b.hasAttribute("data-jump")) { editing = true; return go(+b.getAttribute("data-jump")); }
    if (act === "start") { var open = Q.findIndex(function (x) { return !has(x); }); return go(started() ? (open < 0 ? REVIEW : open) : 0); }   /* carry on at the first pick still open */
    if (act === "fresh") { A = { pages: allPages() }; sent = null; editing = false; return go(0); }
    if (act === "back") { editing = false; return go(Math.max(-1, idx - 1)); }
    if (act === "skip" && q) { A[q.id] = q.kind === "many" ? [] : q.kind === "pages" ? allPages() : ""; if (q.own) A[q.own.id] = ""; if (editing) { editing = false; return go(REVIEW); } return go(idx + 1); }
    if (act === "next") return go(Math.min(REVIEW, idx + 1));
    if (act === "review") { editing = false; return go(REVIEW); }
    if (act === "send") return send();
    if (act === "edit") { editing = false; return go(REVIEW); }
    if (act === "copy") return copy(summary("\n"));
  });
  document.addEventListener("input", function (e) {
    var t = e.target, id = t && t.getAttribute && t.getAttribute("data-text"); if (!id) return;
    A[id] = String(t.value || "").slice(0, +t.getAttribute("maxlength") || 200);
    var q = idx >= 0 && idx < N ? Q[idx] : null;
    if (q && q.own && q.own.id === id) { if (txt(id)) A[q.id] = "own"; else if (A[q.id] === "own") A[q.id] = ""; paint(q); }
    keep();
  });

  render();
  ready.then(function () { var typing = document.activeElement && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName); if (idx < 0 || (idx === DONE && !typing)) render(true); else head(); });
  window.__studio = { summary: summary, who: who, answers: function () { return A; } };   /* for the checks */
})();
