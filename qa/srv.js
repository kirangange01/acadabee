/* Test server for AcadaBee: serves the site's files and, in "db" mode, a stand-in for the hive (Supabase).
   The stand-in copies the real database's rules closely enough for app tests: who may write which rows,
   and the reward ledger (2,000 app points a day, +1,000 per golden island, one day played per day, 6 am to 10:15 pm India time). */
const http = require('http'), fs = require('fs'), path = require('path');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.svg': 'image/svg+xml', '.css': 'text/css', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
const STUB = fs.readFileSync(path.join(__dirname, 'stub-supabase.js'), 'utf8');
const IST = 330 * 60000;
function istDay(ms) { return new Date(ms + IST).toISOString().slice(0, 10); }
function istMins(ms) { const d = new Date(ms + IST); return d.getUTCHours() * 60 + d.getUTCMinutes(); }
function makeDb() {
  const db = {
    now: () => Date.now(), users: {}, rows: new Map(), ledger: [], state: {}, writes: [], denied: [],
    addUser(name, role, family = 'fam') { db.users[name + '@acadabee.com'] = { id: 'u-' + name, email: name + '@acadabee.com', role, family, password: 'pw' }; },
    put(k, v, owner = 'fam') { db.rows.set(owner + '|' + k, { owner, k, v: JSON.parse(JSON.stringify(v)), updated_at: new Date(db.now()).toISOString() }); },
    get(k, owner = 'fam') { const r = db.rows.get(owner + '|' + k); return r ? r.v : null; },
    canWrite(role, k) {
      if (role === 'dad' || !role) return true;
      const p = role;
      if (k.startsWith('orders/')) return false; /* the boys insert orders through can_write but can't change them; tests use Dad for orders */
      return k === 'players/' + p || k === 'progress/' + p || k === 'family/profile' || k.startsWith('notes/') || k.startsWith('wishes/') || k.startsWith('activity/' + p + '/');
    },
    track(owner, k, v) { /* stand-in for the rw_track trigger */
      const m = /^players\/(p1|p2)$/.exec(k); if (!m) return; const p = m[1], t = db.now(), day = istDay(t), mins = istMins(t), awake = mins >= 360 && mins <= 22 * 60 + 15;
      const st = db.state[p] || (db.state[p] = { hw: null, fr: null, gold: null });
      const pts = v.points || 0, fr = v.fr || 0, gold = v.gold || 0;
      if (st.hw === null) { st.hw = pts; st.fr = fr; st.gold = gold; db.ledger.push({ p, day, kind: 'open', gold: false, credited: pts - gold * 1000 }); if (gold) db.ledger.push({ p, day, kind: 'open', gold: true, credited: gold * 1000 }); return; }
      const sum = (kind, g) => db.ledger.filter(r => r.p === p && r.day === day && r.kind === kind && r.gold === g).reduce((a, r) => a + r.credited, 0);
      if (gold > st.gold) { const room = Math.max(0, 2 - sum('pts', true) / 1000), add = awake ? Math.min(gold - st.gold, room) : 0; if (add) db.ledger.push({ p, day, kind: 'pts', gold: true, credited: add * 1000 }); st.hw += add * 1000; st.gold += add; }
      if (pts > st.hw) { const rise = pts - st.hw - Math.max(0, (gold - st.gold)) * 1000, cred = awake ? Math.max(0, Math.min(rise, 2000 - sum('pts', false))) : 0; if (cred) db.ledger.push({ p, day, kind: 'pts', gold: false, credited: cred }); st.hw = pts; }
      if (fr > st.fr) { if (awake && !db.ledger.some(r => r.p === p && r.day === day && r.kind === 'day')) db.ledger.push({ p, day, kind: 'day', gold: false, credited: 100 }); st.fr = fr; }
    },
    summary() {
      const out = { now: new Date(db.now()).toISOString(), p: {} };
      ['p1', 'p2'].forEach(p => { const l = db.ledger.filter(r => r.p === p), days = {};
        l.filter(r => r.kind === 'pts' || r.kind === 'day').forEach(r => { const d = days[r.day] || (days[r.day] = { pts: 0, gold: 0, played: false }); if (r.kind === 'day') d.played = true; else if (r.gold) d.gold += r.credited; else d.pts += r.credited; });
        out.p[p] = { pts: l.filter(r => r.kind === 'open' || r.kind === 'pts').reduce((a, r) => a + r.credited, 0), days, flags: [] }; });
      return out;
    }
  };
  db.addUser('one', 'p1'); db.addUser('two', 'p2'); db.addUser('dad', 'dad');
  db.put('family/profile', { p1: 'Ann', p2: 'Ben', p1h: 'ऐन', p2h: 'बेन' });
  return db;
}
function start({ port, root, mode = 'local', extra = {}, prefix = '/' }) {
  const db = makeDb();
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x'); let p = decodeURIComponent(u.pathname);
    const send = (code, body, type = 'application/json') => { res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' }); res.end(typeof body === 'string' ? body : JSON.stringify(body)); };
    if (p.startsWith('/__db/')) {
      let buf = ''; req.on('data', c => buf += c); req.on('end', () => {
        let b = {}; try { b = JSON.parse(buf || '{}'); } catch (e) {}
        const user = b.user && db.users[b.user.email], op = p.slice(6);
        if (srv.hang) return; /* a connection that neither answers nor fails */
        if (srv.offline) return send(503, { error: { message: 'offline' } });
        if (op === 'signin') { const x = db.users[b.email]; if (!x || x.password !== b.password) return send(200, { error: { message: 'Invalid login credentials' } }); return send(200, { session: { user: { id: x.id, email: x.email }, access_token: 't' } }); }
        if (!user) return send(200, { data: null, error: { message: 'permission denied' } });
        if (op === 'rpc') { if (b.name === 'my_family') return send(200, { data: user.family }); if (b.name === 'my_role') return send(200, { data: user.role }); if (b.name === 'rw_summary') return send(200, { data: db.summary() }); return send(200, { data: null, error: { message: 'no such function' } }); }
        if (op === 'upsert') { const r = b.row; if (r.owner !== user.family || !db.canWrite(user.role, r.k)) { db.denied.push({ by: user.role, k: r.k }); return send(200, { error: { message: 'new row violates row-level security policy' } }); }
          db.rows.set(r.owner + '|' + r.k, { owner: r.owner, k: r.k, v: r.v, updated_at: new Date(db.now()).toISOString() }); db.writes.push({ by: user.role, k: r.k, at: db.now() }); db.track(r.owner, r.k, r.v); return send(200, {}); }
        if (op === 'select') { let rows = [...db.rows.values()].filter(r => r.owner === user.family);
          (b.q.filters || []).forEach(([kind, col, pat]) => { const re = new RegExp('^' + pat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*') + '$'); rows = rows.filter(r => kind === 'like' ? re.test(r[col]) : !re.test(r[col])); });
          return send(200, { data: rows.map(r => ({ k: r.k, v: r.v })) }); }
        send(404, { error: { message: 'unknown op' } });
      }); return;
    }
    /* the live site is served from a sub-folder (/acadabee/); prefix makes the test server do the same */
    if (prefix !== '/') { if (p.indexOf(prefix) !== 0) { res.writeHead(404); return res.end('not found'); } p = '/' + p.slice(prefix.length); }
    if (p.endsWith('/')) p += 'index.html';
    if (extra[p] !== undefined) return send(200, extra[p], TYPES[path.extname(p)] || 'text/plain');
    if (p === '/config.js') return send(200, mode === 'db' ? 'window.ACADABEE_CONFIG={supabaseUrl:"http://stand-in.invalid",supabaseKey:"stand-in"};' : 'window.ACADABEE_CONFIG={};', TYPES['.js']);
    if (p === '/vendor/supabase.js' && mode === 'db') return send(200, STUB, TYPES['.js']);
    const f = path.join(root, p);
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('not found'); }
    if (srv.offline) { res.destroy(); return; }
    /* srv.slow = { '/studio.html': 5000 } answers that file after so many milliseconds: a slow connection */
    const serve = () => { res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }); fs.createReadStream(f).pipe(res); };
    const lag = srv.slow && srv.slow[p]; if (lag) setTimeout(serve, lag); else serve();
  });
  return new Promise(r => srv.listen(port, '127.0.0.1', () => r({ srv, db, url: 'http://127.0.0.1:' + port + prefix, close: () => new Promise(c => srv.close(c)) })));
}
module.exports = { start, makeDb, istDay };
