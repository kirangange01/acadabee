/* v2.2: the service worker: start without internet, play offline and sync later, updates arrive and never interrupt a round */
const fs = require('fs'); const { chromium, server, context, signIn, playRound, closePopups, check, summary, A } = require('./h');
const ROOT = process.env.AB_ROOT || require('path').resolve(__dirname, '..', '..', 'site');
const swReady = pg => pg.evaluate(async () => { const r = await navigator.serviceWorker.ready; for (let i = 0; i < 80 && !navigator.serviceWorker.controller; i++) await new Promise(x => setTimeout(x, 100)); const ks = await caches.keys(); const c = await caches.open(ks[0]); return { keys: ks, n: (await c.keys()).length, urls: (await c.keys()).map(q => q.url.replace(location.origin, '')), ctl: !!navigator.serviceWorker.controller, scope: r.scope }; });
(async () => {
  const b = await chromium.launch(); const errs = []; const extra = {}; const S = await server('db', extra); S.db.now = () => Date.now();
  const stamp = (fs.readFileSync(ROOT + '/index.html', 'utf8').match(/window\.AB_V="([0-9a-f]+)"/) || [])[1];
  const c = await context(b, { sw: 'allow' }); const pg = await c.newPage();
  pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto(S.url); await signIn(pg, 'one'); await pg.waitForFunction(() => window.__ab && __ab.state.player === 'p1'); await closePopups(pg);
  let sw = await swReady(pg);
  check('online: the service worker is registered, in control, and its cache is named after the build stamp', sw.ctl && sw.keys.length === 1 && sw.keys[0] === 'acadabee-' + stamp && sw.scope === S.url, sw.keys);
  const PFX = new URL(S.url).pathname; const need = ['/', '/config.js?v=' + stamp, '/site.js?v=' + stamp, '/support.js?v=' + stamp, '/acadabee-lib.js?v=' + stamp, '/acadabee-data.js?v=' + stamp, '/vendor/supabase.js?v=' + stamp, '/vendor/react.production.min.js?v=' + stamp, '/vendor/react-dom.production.min.js?v=' + stamp, '/manifest.webmanifest', '/icon-192.png', '/icon-512.png', '/fonts/fredoka-latin.woff2', '/fonts/fredoka-latin-ext.woff2', '/fonts/nunito-latin.woff2', '/fonts/nunito-latin-ext.woff2'].map(u => PFX + u.slice(1));
  check('online: all 16 files the app needs are saved on the device', need.every(u => sw.urls.includes(u)), need.filter(u => !sw.urls.includes(u)));
  check('online: nothing from the hive is saved in the cache', !sw.urls.some(u => /__db|hive|supabase\.co/.test(u)), sw.urls);
  check('online: this device remembers whose it is (role and family) for an offline start', await pg.evaluate(() => { const m = JSON.parse(localStorage.getItem('ab_me') || 'null'); return !!m && m.role === 'p1' && !!m.family; }));
  const p0 = S.db.get('players/p1'); const pts0 = (p0 && p0.points) || 0;
  /* ---------- offline: reload, the app still starts ---------- */
  S.srv.offline = true; await c.setOffline(true);
  await pg.reload({ waitUntil: 'domcontentloaded' }); await pg.waitForFunction(() => window.__ab && __ab.state.ready && !document.getElementById('abGate'), null, { timeout: 20000 });
  await pg.waitForFunction(() => __ab.state.player === 'p1', null, { timeout: 10000 }); await closePopups(pg);
  let st = await A(pg, () => ({ scr: __ab.state.screen, role: window.ACADABEE_ROLE, name: __ab.L.NAMES.p1, isles: __ab.D.LESSONS.p1.length, match: Object.keys(__ab.D.MATCH).length, online: navigator.onLine }));
  check('offline: the app starts from the saved copy, straight to player 1\'s map, with the family\'s names', st.scr === 'map' && st.role === 'p1' && st.name === 'Ann' && st.isles === 18 && st.match === 30 && st.online === false, st);
  const w0 = S.db.writes.length, loc0 = await pg.evaluate(() => localStorage.getItem('ab_p1'));
  check('offline: the app\'s own fonts are there too', await pg.evaluate(async () => { await document.fonts.ready; return document.fonts.check('600 20px Fredoka') && document.fonts.check('800 14px Nunito') && [...document.fonts].filter(f => f.status === 'loaded').length >= 2; }));
  check('offline: the app knows it has no hive', await A(pg, () => __ab.offNow() === true && window.__abSync === false));
  await A(pg, () => __ab.startLesson(__ab.lessonById('p1', 'z-earth'))); await pg.waitForSelector('[data-screen-label="Quiz"]'); await pg.waitForTimeout(150);
  check('offline: starting a round says it is a practice round because there is no internet', /Can't reach the hive \(no internet\?\): practice round/.test(await pg.evaluate(() => document.body.innerText)) && (await A(pg, () => __ab.state.practice)) === 'offline');
  await A(pg, () => __ab.goMap()); await pg.waitForTimeout(100);
  await playRound(pg, 'z-earth'); await pg.waitForSelector('[data-screen-label="Island cleared"]');
  const doneTxt = await pg.locator('[data-screen-label="Island cleared"]').innerText();
  check('offline: the finish screen says practice, +0, and that what was mastered is saved on the device', /Practice round/.test(doneTxt) && /\+0/.test(doneTxt) && /What you mastered is saved on this device/.test(doneTxt) && !/reward points/.test(doneTxt), doneTxt.slice(0, 300));
  st = await pg.evaluate(() => { const g = JSON.parse(localStorage.getItem('ab_prog_p1')).isl['z-earth']; return { same: localStorage.getItem('ab_p1'), uns: localStorage.getItem('ab_unsynced_p1'), unsg: localStorage.getItem('ab_unsyncedg_p1'), rounds: g.rounds, days: Object.keys(g.days || {}).length, off: Object.values(g.off || {}).reduce((a, b) => a + b, 0), m: Object.values(g.q).filter(q => q.m).length }; });
  check('offline: the player\'s score on the device is untouched (points, streak, gems: byte for byte)', st.same === loc0 && st.uns !== '1', { uns: st.uns });
  check('offline: what was mastered is saved; the round is not a day played and not an island visit', st.m === 6 && st.rounds === 1 && st.days === 0 && st.off === 1 && st.unsg === '1' && S.db.writes.length === w0, st);
  check('offline: the week\'s goal did not move', await A(pg, () => { const s = __ab.boyStatus('p1', __ab.weekInfo()); return Object.values(s.rbd).reduce((a, b) => a + b, 0) === 0 && s.doneReq === 0; }));
  await closePopups(pg); await A(pg, () => __ab.goMap()); await pg.waitForTimeout(200);
  /* ---------- back online: the saved mastery goes to the hive by itself, then rounds earn points again ---------- */
  S.srv.offline = false; await c.setOffline(false);
  await pg.waitForFunction(() => localStorage.getItem('ab_unsyncedg_p1') === '0' && window.__abSync === true, null, { timeout: 30000 }).catch(() => {});
  let p1 = S.db.get('players/p1'), g1 = S.db.get('progress/p1');
  check('back online: the hive has the mastery without anyone tapping anything, and the score row is as it was', !!g1 && g1.prog.isl['z-earth'].rounds === 1 && Object.values(g1.prog.isl['z-earth'].q).filter(q => q.m).length === 6 && ((p1 && p1.points) || 0) === pts0 && (await A(pg, () => __ab.offNow())) === false, { hivePts: p1 && p1.points, pts0 });
  await playRound(pg, 'z-earth'); await pg.waitForSelector('[data-screen-label="Island cleared"]'); await pg.waitForTimeout(400); await closePopups(pg);
  p1 = S.db.get('players/p1'); const locPts = await pg.evaluate(() => JSON.parse(localStorage.getItem('ab_p1')).points);
  check('back online: the next round earns points, and the hive and its ledger have them', locPts > pts0 && !!p1 && p1.points === locPts && (S.db.summary().p.p1.pts || 0) >= locPts - pts0, { locPts, hive: p1 && p1.points });
  check('back online: no write was refused', S.db.denied.length === 0, S.db.denied);
  await A(pg, () => __ab.goMap());
  /* ---------- a device that was away can never put an older score back over a newer one ---------- */
  const newer = Object.assign({}, p1, { points: p1.points + 5000, fr: (p1.fr || 0) + 9, updatedAt: 1000 }); S.db.put('players/p1', newer);   /* another device earned 5,000 more; its clock was far behind */
  await pg.evaluate(() => { const s = JSON.parse(localStorage.getItem('ab_p1')); s.updatedAt = Date.now() + 9e9; s.won = ['2026-11-23']; localStorage.setItem('ab_p1', JSON.stringify(s)); });   /* this device: older score, but a much later time stamp */
  await pg.reload(); await pg.waitForFunction(() => window.__ab && __ab.state.ready && __ab.state.player === 'p1' && window.__abSync === true); await closePopups(pg); await pg.waitForTimeout(600);
  const after = await pg.evaluate(() => JSON.parse(localStorage.getItem('ab_p1')).points);
  check('older score with a later clock: the device takes the hive\'s higher score', after === newer.points, { after, want: newer.points });
  await playRound(pg, 'z-earth'); await pg.waitForSelector('[data-screen-label="Island cleared"]'); await pg.waitForTimeout(400); await closePopups(pg); await A(pg, () => __ab.goMap());
  p1 = S.db.get('players/p1'); check('…and the hive never goes down: it now has the higher score plus the new round', p1.points >= newer.points && p1.fr === newer.fr + 1, { hive: p1.points, was: newer.points, fr: p1.fr });
  /* ---------- a new version is deployed while the app is open ---------- */
  const idx = fs.readFileSync(ROOT + '/index.html', 'utf8'), swjs = fs.readFileSync(ROOT + '/sw.js', 'utf8'), NEW = 'feedfacefe';
  await A(pg, () => { window.__mark = 'old-page'; __ab.startLesson(__ab.lessonById('p1', 'z-earth')); }); await pg.waitForSelector('[data-screen-label="Quiz"]');
  extra['/index.html'] = idx.split(stamp).join(NEW); extra['/sw.js'] = swjs.split(stamp).join(NEW);
  await pg.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); });
  await pg.waitForFunction(async (n) => (await caches.keys()).join() === 'acadabee-' + n, NEW, { timeout: 20000 }).catch(() => {});
  await pg.waitForTimeout(6500);
  st = await pg.evaluate(async () => ({ mark: window.__mark, scr: window.__ab && __ab.state.screen, keys: await caches.keys(), v: window.AB_V }));
  check('update: the new version is installed in the background and the old saved copy is removed', st.keys.join() === 'acadabee-' + NEW, st.keys);
  check('update: the round in progress is NOT interrupted', st.mark === 'old-page' && st.scr === 'lesson' && st.v === stamp, st);
  await A(pg, () => __ab.goMap()); /* back on the map: now it is safe */
  await pg.waitForFunction((n) => window.AB_V === n && window.__ab && __ab.state.ready, NEW, { timeout: 20000 }).catch(() => {});
  st = await pg.evaluate(() => ({ v: window.AB_V, mark: window.__mark || null, ready: !!(window.__ab && __ab.state.ready), srcs: [...document.scripts].map(s => s.src).filter(Boolean).map(s => s.split('/').pop()) }));
  check('update: back on the map the app reloads by itself into the new version', st.v === NEW && st.mark === null && st.ready && st.srcs.every(s => s.includes('?v=' + NEW)), st);
  await pg.waitForFunction(() => __ab.state.player === 'p1'); await closePopups(pg);
  check('update: the player\'s points are unchanged by the update', (await pg.evaluate(() => JSON.parse(localStorage.getItem('ab_p1')).points)) === S.db.get('players/p1').points && S.db.get('players/p1').points === p1.points);
  /* a reload makes this browser install the same worker again: nothing is downloaded again and the page does not reload a second time */
  let gets = 0; const onReq = (req) => { if (/\?v=|sw\.js/.test(req.url) && !/sw\.js/.test(req.url)) gets++; }; S.srv.on('request', onReq); let navs = 0; const onNav = f => { if (f === pg.mainFrame()) navs++; }; pg.on('framenavigated', onNav);
  await A(pg, () => __ab.goMap()); await pg.evaluate(() => { setTimeout(() => location.reload(), 0); }); await pg.waitForTimeout(1500); await pg.waitForFunction(() => window.__ab && __ab.state.ready && __ab.state.player === 'p1', null, { timeout: 20000 }); await closePopups(pg); await A(pg, () => __ab.goMap()); await pg.waitForTimeout(7000);
  S.srv.removeListener('request', onReq); pg.off('framenavigated', onNav);
  check('reload: exactly one navigation (no reload loop) and no stamped file is downloaded again', navs === 1 && gets === 0 && (await pg.evaluate(async () => (await caches.keys()).join())) === 'acadabee-' + NEW, { navs, gets });
  /* the new version also starts offline */
  S.srv.offline = true; await c.setOffline(true); await pg.reload({ waitUntil: 'domcontentloaded' });
  await pg.waitForFunction(() => window.__ab && __ab.state.ready && !document.getElementById('abGate'), null, { timeout: 20000 });
  check('update: the new version starts offline too', (await pg.evaluate(() => window.AB_V)) === NEW);
  S.srv.offline = false; await c.setOffline(false);
  /* ---------- a connection that neither works nor fails: the app still opens, in practice mode, and the hive joins in later ---------- */
  await A(pg, () => __ab.goMap()); S.srv.hang = true; const tH = Date.now();
  await pg.reload({ waitUntil: 'domcontentloaded' }); await pg.waitForFunction(() => window.__ab && __ab.state.ready && !document.getElementById('abGate') && __ab.state.player === 'p1', null, { timeout: 20000 }).catch(() => {});
  const waited = (Date.now() - tH) / 1000; st = await pg.evaluate(() => ({ gate: !!document.getElementById('abGate'), player: window.__ab && __ab.state.player, off: window.__ab && __ab.offNow(), name: window.__ab && __ab.L.NAMES.p1, role: window.ACADABEE_ROLE }));
  check('hanging connection: after about 8 s the app opens anyway, as player 1, with names, in practice mode (' + waited.toFixed(1) + ' s)', !st.gate && st.player === 'p1' && st.off === true && st.name === 'Ann' && st.role === 'p1' && waited >= 7 && waited < 13, st);
  await closePopups(pg); S.srv.hang = false;
  await pg.waitForFunction(() => window.__abSync === true, null, { timeout: 30000 }).catch(() => {});
  check('hanging connection: when the hive answers again (the app retries by itself) rounds count again', await A(pg, () => __ab.offNow() === false && __ab.practiceWhy('p1') !== 'offline'));
  /* ---------- the off switch ---------- */
  await pg.waitForFunction(() => __ab.state.player === 'p1').catch(() => {}); await pg.waitForTimeout(1500);
  await pg.evaluate(() => localStorage.setItem('ab_nosw', '1')); await pg.reload().catch(e => console.log('   (reload note: ' + String(e).split('\n')[0].slice(0, 90) + ')')); await pg.waitForFunction(() => window.__ab && __ab.state.ready); await pg.waitForTimeout(600);
  check('off switch: ab_nosw=1 removes the service worker', (await pg.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)) === 0);
  await c.close();
  /* ---------- a device that never signed in cannot get in offline ---------- */
  const c2 = await context(b, { sw: 'allow' }); const pg2 = await c2.newPage(); await pg2.goto(S.url); await pg2.waitForSelector('#siEmail'); await swReady(pg2);
  S.srv.offline = true; await c2.setOffline(true); await pg2.reload({ waitUntil: 'domcontentloaded' }); await pg2.waitForSelector('#siEmail', { timeout: 15000 });
  await pg2.fill('#siEmail', 'one'); await pg2.fill('#siPass', 'pw'); await pg2.click('#siGo'); await pg2.waitForTimeout(800);
  check('offline and not signed in: still the sign-in screen, no way into the app', await pg2.locator('#abGate').count() === 1 && !(await pg2.evaluate(() => window.__ab && __ab.state.db)));
  await c2.close(); S.srv.offline = false;
  await S.close(); await b.close();
  check('no page errors', errs.filter(e => !/Failed to fetch|NetworkError|ERR_INTERNET_DISCONNECTED/.test(e)).length === 0, errs.slice(0, 5));
  summary('offline start, sync and updates (v2.2)');
})().catch(e => { console.error(e); process.exit(1); });
