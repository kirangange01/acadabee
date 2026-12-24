/* A phone that has the live version with scores on it gets the new version: every score carries over, the hive never goes down,
   and when the live version already runs a service worker, the new one takes over without interrupting anything.
   The versions are read from the two folders (AB_OLD = the live version, AB_ROOT = the new one). */
const fs = require('fs'), cp = require('child_process'); const { chromium, context, signIn, playRound, closePopups, check, summary, A } = require('./h'); const { start } = require('./srv');
const NEW = process.env.AB_ROOT || require('path').resolve(__dirname, '..', '..', 'site'), OLD = process.env.AB_OLD || require('path').resolve(__dirname, '..', '..', 'site-old'), LIVE = require('path').join(require('os').tmpdir(), 'ab-live');
const path = require('path'), verOf = d => (/APP_VERSION="([0-9.]+)"/.exec(fs.readFileSync(path.join(d, 'acadabee-lib.js'), 'utf8')) || [])[1];
const OLDV = verOf(OLD), NEWV = verOf(NEW), OLDSW = fs.existsSync(path.join(OLD, 'sw.js'));
/* the test signs in as player 2, so a What's new item for player 1 only (who:"p1") is not counted */
/* a change inside the same version (a new page, the service worker) shows no What's new again: the phone has seen that version's items */
const NEWITEMS = OLDV === NEWV ? 0 : (fs.readFileSync(path.join(NEW, 'index.html'), 'utf8').match(new RegExp('\\{v:' + NEWV.replace(/\./g, '\\.') + ',key:"[^"]*",(?!who:"(?!p2")[^"]*")', 'g')) || []).length;
/* waits until the page runs the given build and its service worker controls it from that build's cache, across at most a reload or two */
async function settle(pg, stamp) { for (let i = 0; i < 120; i++) { try { const r = await pg.evaluate(async () => ({ v: window.AB_V, ready: !!(window.__ab && window.__ab.state.ready), ctl: !!navigator.serviceWorker.controller, keys: await caches.keys() }));
    if (r.ready && r.v === stamp && r.ctl && r.keys.length === 1 && r.keys[0] === 'acadabee-' + stamp) return r; } catch (e) { } await new Promise(z => setTimeout(z, 250)); } return null; }
(async () => {
  cp.execSync('rm -rf ' + LIVE + ' && cp -r ' + OLD + ' ' + LIVE);
  const S = await start({ port: 8700 + Math.floor(Math.random() * 90), root: LIVE, mode: 'db' }); S.db.now = () => Date.now();
  const b = await chromium.launch(); const errs = [];
  const c = await context(b, { sw: 'allow', seed: { ab_seen_ver: OLDV } }); const pg = await c.newPage(); pg.on('pageerror', e => errs.push(String(e)));
  /* ---- the old version: sign in and play, like the boys have ---- */
  await pg.goto(S.url); await signIn(pg, 'two'); await pg.waitForFunction(() => window.__ab && __ab.state.player === 'p2'); await closePopups(pg);
  const oldStamp = await pg.evaluate(() => window.AB_V || null);
  const oldSw = OLDSW ? await settle(pg, oldStamp) : null;
  check('before: this is the live version (v' + OLDV + ')' + (OLDSW ? ', its service worker in charge' : ', no service worker'), (await A(pg, () => __ab.L.APP_VERSION)) === OLDV && (OLDSW ? !!oldSw : (await pg.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)) === 0), oldSw);
  for (const id of ['r-sci', 'r-sci', 'r-maths']) { await playRound(pg, id, { wrong: 1 }); await pg.waitForTimeout(250); await closePopups(pg); await A(pg, () => __ab.goMap()); }
  await pg.waitForTimeout(500);
  const before = await pg.evaluate(() => ({ p: JSON.parse(localStorage.getItem('ab_p2')), g: localStorage.getItem('ab_prog_p2'), av: localStorage.getItem('ab_av_p2'), seen: localStorage.getItem('ab_seen_ver') }));
  const hive0 = JSON.parse(JSON.stringify({ p: S.db.get('players/p2'), g: S.db.get('progress/p2') })), led0 = JSON.stringify(S.db.summary().p.p2);
  check('before: three rounds played, points and gems on the device and in the hive', before.p.points > 0 && hive0.p.points === before.p.points && before.p.fr === 3, { pts: before.p.points, fr: before.p.fr });
  /* ---- deploy: the site's files are replaced by the new version ---- */
  cp.execSync('cp -r ' + NEW + '/. ' + LIVE + '/ && rm -rf ' + LIVE + '/.git');
  const newStamp = (/AB_V="([0-9a-f]{10})"/.exec(fs.readFileSync(path.join(NEW, 'index.html'), 'utf8')) || [])[1];
  let navs = 0; pg.on('framenavigated', f => { if (f === pg.mainFrame()) navs++; });
  await pg.reload(); await pg.waitForFunction(() => window.__ab && __ab.state.ready && __ab.state.player === 'p2', null, { timeout: 20000 });
  const sw = await settle(pg, newStamp); await pg.waitForTimeout(600);
  check('after: the phone now runs v' + NEWV, (await A(pg, () => __ab.L.APP_VERSION)) === NEWV && (await pg.evaluate(() => window.AB_V)) === newStamp);
  check('after: the new service worker took over from its own cache, with at most one quiet reload', !!sw && navs <= 2, { sw, navs });
  const news = (await pg.evaluate(() => [...document.querySelectorAll('[aria-labelledby="newTitle"] span.sc-interp')].map(x => x.innerText))).filter(t => t.length > 8);
  check('after: "What\'s new" ' + (NEWITEMS ? 'opens once with the ' + NEWITEMS + ' new items' : 'stays closed: this version has no new items for the boys'), NEWITEMS ? news.length === NEWITEMS : news.length === 0, news.map(t => t.slice(0, 40)));
  if (news.length) { await pg.locator('[aria-labelledby="newTitle"] button').last().click(); await pg.waitForTimeout(300); } await closePopups(pg);
  const after = await pg.evaluate(() => ({ p: JSON.parse(localStorage.getItem('ab_p2')), g: localStorage.getItem('ab_prog_p2'), av: localStorage.getItem('ab_av_p2') }));
  const same = k => JSON.stringify(after.p[k]) === JSON.stringify(before.p[k]);
  check('after: points, gems, streak, days, golden, items, spent: all exactly as before', ['points', 'gems', 'streak', 'bestStreak', 'lastDay', 'days', 'golden', 'owned', 'spent', 'fr', 'cells', 'hives', 'freezers', 'pd', 'season'].every(same), ['points', 'gems', 'streak', 'days', 'fr', 'cells'].filter(k => !same(k)));
  const gb = JSON.parse(before.g), ga = JSON.parse(after.g), lost = [];
  Object.keys(gb.isl).forEach(id => { const x = gb.isl[id], y = ga.isl[id]; if (!y) { lost.push('island ' + id); return; } if ((y.rounds || 0) < (x.rounds || 0)) lost.push('rounds ' + id); Object.keys(x.days || {}).forEach(d => { if (((y.days || {})[d] || 0) < x.days[d]) lost.push('day ' + id + ' ' + d); });
    Object.keys(x.q || {}).forEach(q => { const a = x.q[q], z = (y.q || {})[q]; if (!z || (a.m && !z.m) || (a.sc && !z.sc) || (z.ok || 0) < (a.ok || 0) || (z.seen || 0) < (a.seen || 0)) lost.push('question ' + id + ' ' + q); }); });
  check('after: every island, round, day played and mastered question is still there', lost.length === 0 && Object.keys(gb.isl).length === 2 && after.av === before.av, lost.slice(0, 5));
  await pg.waitForTimeout(800); const hive1 = { p: S.db.get('players/p2'), g: S.db.get('progress/p2') };
  check('after: the hive row has the same score (nothing went down), and the ledger is unchanged', hive1.p.points === hive0.p.points && hive1.p.fr === hive0.p.fr && JSON.stringify(hive1.p.gems) === JSON.stringify(hive0.p.gems) && JSON.stringify(S.db.summary().p.p2) === led0, { was: hive0.p.points, now: hive1.p.points });
  check('after: no write was refused', S.db.denied.length === 0, S.db.denied);
  /* ---- the new version works on the old data ---- */
  const wk = await A(pg, () => { const W = __ab.weekInfo(), s = __ab.boyStatus('p2', W); return { goal: s.goalN, list: __ab.requiredIslandsFor('p2', W).map(x => x.id) }; });
  check('after: the week\'s island list is worked out from the old data (islands without a "fully mastered" date count as long ago)', wk.list.length >= 1 && wk.list.includes('r-sci') && wk.list.includes('r-maths'), wk);
  await playRound(pg, 'r-sci'); await pg.waitForTimeout(400); await closePopups(pg);
  const p2 = await pg.evaluate(() => JSON.parse(localStorage.getItem('ab_p2'))); const hive2 = S.db.get('players/p2');
  check('after: the next round adds to the old score, on the device and in the hive', p2.points > before.p.points && p2.fr === 4 && hive2.points === p2.points && (S.db.summary().p.p2.pts || 0) > JSON.parse(led0).pts, { before: before.p.points, now: p2.points });
  await A(pg, () => __ab.goMap()); await pg.locator('[data-screen-label="Map"] button', { hasText: 'Match the following' }).click(); await pg.waitForSelector('[data-screen-label="Match"]');
  check('after: match the following opens', (await A(pg, () => __ab.state.match.pairs.length)) === 5);
  await c.close(); await b.close(); await S.close();
  check('no page errors', errs.length === 0, errs.slice(0, 5));
  summary('upgrade from the live version (v' + OLDV + ' → v' + NEWV + ')');
})().catch(e => { console.error(e); process.exit(1); });
