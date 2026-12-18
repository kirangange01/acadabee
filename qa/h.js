/* Helpers for AcadaBee browser tests. */
const { chromium } = require('playwright');
const { start } = require('./srv');
const ROOT = process.env.AB_ROOT || require('path').resolve(__dirname, '..', '..', 'site');
let PORT = 8800 + Math.floor(Math.random() * 900);
const results = [];
function check(name, cond, detail) { results.push({ name, ok: !!cond }); console.log((cond ? '  ok   ' : '  FAIL ') + name + (cond || detail === undefined ? '' : '   -> ' + JSON.stringify(detail).slice(0, 400))); return !!cond; }
function summary(title) { const bad = results.filter(r => !r.ok); console.log((bad.length ? 'FAILED ' : 'PASSED ') + title + ': ' + (results.length - bad.length) + '/' + results.length + ' checks'); if (bad.length) process.exitCode = 1; return bad.length; }
async function server(mode = 'local', extra) { return start({ port: PORT++, root: ROOT, mode, extra, prefix: process.env.AB_PREFIX || '/' }); }
async function context(browser, { time, seed = {}, width = 390, height = 844, sw = 'block' } = {}) {
  const c = await browser.newContext({ viewport: { width, height }, timezoneId: 'Asia/Kolkata', locale: 'en-IN', serviceWorkers: sw });
  if (time) await c.clock.setFixedTime(new Date(time));
  await c.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const s = Object.assign({ ab_seen_ver: '99' }, seed);
  await c.addInitScript(seed => { if (localStorage.getItem('__seeded')) return; Object.keys(seed).forEach(k => localStorage.setItem(k, typeof seed[k] === 'string' ? seed[k] : JSON.stringify(seed[k]))); localStorage.setItem('__seeded', '1'); }, s);
  return c;
}
async function open(c, url, errs) {
  const pg = await c.newPage();
  pg.on('pageerror', e => errs && errs.push(String(e)));
  pg.on('console', m => { if (m.type() === 'error' && errs && !/Failed to load resource|net::ERR/.test(m.text())) errs.push(m.text()); });
  await pg.goto(url, { waitUntil: 'load' });
  await pg.waitForFunction(() => window.__ab && window.__ab.state.ready, null, { timeout: 20000 });
  return pg;
}
async function signIn(pg, user) { await pg.waitForSelector('#siEmail'); await pg.fill('#siEmail', user); await pg.fill('#siPass', 'pw'); await pg.click('#siGo'); await pg.waitForFunction(() => !document.getElementById('abGate') && window.__ab && window.__ab.state.db, null, { timeout: 20000 }); await pg.waitForTimeout(400); }
async function pick(pg, p) { await pg.evaluate(p => window.__ab.pick(p), p); await pg.waitForFunction((p) => window.__ab.state.player === p && window.__ab.state.screen !== 'pick', p); await closePopups(pg); }
async function closePopups(pg) { for (let i = 0; i < 6; i++) { const did = await pg.evaluate(() => { const A = window.__ab, S = A.state; if (S.annOn) { A.closeAnn(); return 'ann'; } if (S.askOn) { A.setState({ askOn: false }); return 'ask'; } if (S.rareOn) { A.setState({ rareOn: false }); return 'rare'; } if (!S.newClosed && A.L && A.load('ab_seen_ver', null) !== A.L.APP_VERSION && A.whatsNew().length) { A.store('ab_seen_ver', A.L.APP_VERSION); A.setState({ newClosed: true }); return 'new'; } return null; }); if (!did) break; await pg.waitForTimeout(150); } }
/* play one round on an island through the screen; wrong = how many questions to get wrong on the first try */
async function playRound(pg, id, { wrong = 0, sting = false } = {}) {
  await pg.evaluate(id => { const A = window.__ab; A.startLesson(A.lessonById(A.state.player, id)); }, id);
  await pg.waitForFunction(() => window.__ab.state.screen === 'lesson');
  let wrongLeft = sting ? 3 : wrong;
  for (let n = 0; n < 12; n++) {
    const st = await pg.evaluate(() => { const S = window.__ab.state, Q = S.round[S.qi]; return S.screen === 'lesson' && Q ? { right: Q.o[Q.a], wrongOpt: Q.o[(Q.a + 1) % Q.o.length], next: S.nextOn } : null; });
    if (!st) break;
    if (!st.next) {
      if (wrongLeft > 0) { wrongLeft--; await pg.getByRole('button', { name: st.wrongOpt, exact: true }).last().click(); await pg.waitForTimeout(60);
        if (await pg.evaluate(() => window.__ab.state.nextOn)) { await pg.evaluate(() => window.__ab.nextQ()); await pg.waitForTimeout(60); continue; } }
      await pg.getByRole('button', { name: st.right, exact: true }).last().click();
      await pg.waitForFunction(() => window.__ab.state.nextOn);
    }
    await pg.evaluate(() => window.__ab.nextQ()); await pg.waitForTimeout(50);
  }
  await pg.waitForFunction(() => window.__ab.state.screen === 'done', null, { timeout: 8000 });
  await pg.waitForTimeout(80); await closePopups(pg);
}
const A = (pg, fn, arg) => pg.evaluate(fn, arg);
module.exports = { chromium, server, context, open, signIn, pick, closePopups, playRound, check, summary, results, A, ROOT };

/* ---- the realistic state the week and match tests start from. It is real play history, so it is NOT in this repository:
   it is read from seed.json (or the file named in AB_SEED), kept with the private project notes. Without it those tests are skipped. ---- */
const SEED = (() => { try { return JSON.parse(require('fs').readFileSync(process.env.AB_SEED || require('path').join(__dirname, 'seed.json'), 'utf8')); } catch (e) { return null; } })();
const BOYS = SEED ? { p1: SEED.p1, p2: SEED.p2 } : null;
function needSeed(title) { if (BOYS) return; console.log('SKIPPED ' + title + ': no seed.json (see the private runbook)'); process.exit(0); }
function dadLog(extraAvg) { const duo = {}; for (let t = Date.parse('2026-11-15T00:00:00Z'); t <= Date.parse('2026-12-16T00:00:00Z'); t += 864e5) duo[new Date(t).toISOString().slice(0, 10)] = true;
  return { duo, steps: {}, sick: {}, avg: Object.assign({}, (SEED && SEED.dadAvg) || { '2026-11-16': 7500, '2026-11-23': 7500, '2026-11-30': 7500, '2026-12-07': 7500 }, extraAvg || {}), target: 35000, avgTarget: 7000, updatedAt: 1 }; }
/* builds the localStorage state inside the page (question ids come from the app's own data), then reloads */
async function seedState(pg, spec, dad) {
  const out = await pg.evaluate(async ({ spec, dad }) => {
    const A = window.__ab, D = A.D, L = A.L, res = {};
    Object.keys(spec).forEach(p => { const B = spec[p], isl = {};
      Object.keys(B.isl || {}).forEach(id => { const Lx = D.LESSONS[p].find(x => x.id === id), x = B.isl[id], n = x.m === 'all' ? Lx.qs.length : (x.m || 0), q = {}, days = Object.keys(x.d || {}).sort();
        Lx.qs.slice(0, n).forEach(Q => { q[Q.id] = { m: 1, ok: 2, sc: 1, seen: 2, miss: 0, last: days[days.length - 1] || '2026-11-25' }; });
        isl[id] = { rounds: Object.values(x.d || {}).reduce((a, b) => a + b, 0) || 1, days: Object.assign({}, x.d || {}), firstDone: days[0] || '2026-11-25', lastDone: days[days.length - 1] || '2026-11-25', q };
        if (x.fullAt) isl[id].fullAt = x.fullAt; });
      localStorage.setItem('ab_prog_' + p, JSON.stringify({ v: 1, isl }));
      const s = L.freshSeason(); s.points = B.points || 0; s.spent = B.spent || 0; s.golden = B.golden || []; s.gold = (B.golden || []).length; s.rwSeen = 1; s.updatedAt = 5;
      s.gems = Object.keys(B.gems || {}).map(w => ({ w, d: w, n: B.gems[w], why: 'seed' })); s.days = [...new Set(Object.values(B.isl || {}).flatMap(x => Object.keys(x.d || {})))].sort(); s.lastDay = s.days[s.days.length - 1] || null; s.streak = 1; s.fr = s.days.length;
      if (B.won) s.won = B.won;
      localStorage.setItem('ab_' + p, JSON.stringify(s)); res[p] = Object.keys(isl).length; });
    if (dad) localStorage.setItem('ab_dadlog', JSON.stringify(dad));
    return res;
  }, { spec, dad });
  await pg.reload({ waitUntil: 'load' }); await pg.waitForFunction(() => window.__ab && window.__ab.state.ready);
  return out;
}
module.exports.BOYS = BOYS; module.exports.needSeed = needSeed; module.exports.dadLog = dadLog; module.exports.seedState = seedState;
