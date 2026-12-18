/* v2.2: the weekly island goal (option a), the week that doesn't count, saved wins, and the exam-week rules as before */
const { chromium, server, context, open, signIn, pick, playRound, check, summary, A, BOYS, dadLog, seedState } = require('./h');
const clone = x => JSON.parse(JSON.stringify(x));
const ids = l => l.map(x => x.id).sort().join(',');
/* what the vault should hold, worked out from the seed by hand rules (so the app's own code is not used to check itself):
   16 Nov week: won before the +25% rule (gems doubled, at least the team gift); 23 Nov: won (+25%); 30 Nov: missed; 7 Dec: does not count */
const G = p => BOYS ? BOYS[p].gems : {}, W16 = '2026-11-16', W23 = '2026-11-23', W30 = '2026-11-30', W07 = '2026-12-07';
const nf = n => n.toLocaleString('en-US');
require('./h').needSeed('weekly island goal');
(async () => {
  const b = await chromium.launch(); const errs = [];
  let S = await server('local');
  /* ---------- T1: Thursday 17 Dec, the boys as they stand ---------- */
  let c = await context(b, { time: '2026-12-17T18:00:00+05:30' }); let pg = await open(c, S.url, errs);
  await seedState(pg, BOYS, dadLog()); await pick(pg, 'p1');
  let r = await A(pg, () => { const W = __ab.weekInfo(), z = __ab.boyStatus('p1', W), y = __ab.boyStatus('p2', W);
    return { l1: __ab.requiredIslandsFor('p1', W).map(x => x.id).sort().join(','), l2: __ab.requiredIslandsFor('p2', W).map(x => x.id).sort().join(','),
      z: { goalN: z.goalN, doneReq: z.doneReq, togo: z.togo, left: z.left.map(x => x.id).sort().join(','), half: z.half, missed: z.missed.length, need: z.need, extras: z.extras },
      y: { goalN: y.goalN, doneReq: y.doneReq, togo: y.togo, missed: y.missed.length, need: y.need, extras: y.extras },
      w23: __ab.teamWeekStatus(__ab.weekOf('2026-11-23')), w30: __ab.teamWeekStatus(__ab.weekOf('2026-11-30')), w07: __ab.teamWeekStatus(__ab.weekOf('2026-12-07')),
      v1: __ab.vault('p1'), v2: __ab.vault('p2'), wins: __ab.teamWins() }; });
  check('T1 player 1: the list is the 5 open islands not yet fully mastered', r.l1 === 'z-arith,z-earth,z-empires,z-hindi,z-spa', r.l1);
  check('T1 player 2: the list is his 6 open islands not yet fully mastered', r.l2 === 'r-animal,r-eng,r-hindi,r-maths,r-sci,r-sst', r.l2);
  check('T1 player 1: 1 of 5 done this week (Expression on 15 Dec), 4 to go', r.z.goalN === 5 && r.z.doneReq === 1 && r.z.togo === 4 && r.z.left === 'z-earth,z-empires,z-hindi,z-spa' && !r.z.half, r.z);
  check('T1 player 1: 2 missed days so far need 4 make-up rounds, 1 done', r.z.missed === 2 && r.z.need === 4 && r.z.extras === 1, r.z);
  check('T1 player 2: 1 of 6 done (Fibre on 15 Dec), 5 to go', r.y.goalN === 6 && r.y.doneReq === 1 && r.y.togo === 5, r.y);
  check('T1 week of 23 Nov is still won, 30 Nov still missed, 7 Dec does not count', r.w23 === 'ok' && r.w30 === 'missed' && r.w07 === 'void', [r.w23, r.w30, r.w07]);
  const wallet0 = await A(pg, () => ({ p1: __ab.vault('p1').wallet, p2: __ab.vault('p2').wallet }));
  check('T1 player 1 vault: the 30 Nov and 7 Dec gems are waiting again, nothing melted', r.v1.pending === G('p1')[W30] + G('p1')[W07] && r.v1.melted === 0, r.v1);
  check('T1 player 2 vault: the 30 Nov and 7 Dec gems are waiting, nothing melted', r.v2.pending === G('p2')[W30] + G('p2')[W07] && r.v2.melted === 0, r.v2);
  check('T1 wallets: the 23 Nov week opened with +25% and what was spent is taken off', r.v1.wallet >= Math.round(G('p1')[W23] * 1.25) - BOYS.p1.spent && r.v2.wallet >= Math.round(G('p2')[W23] * 1.25) - BOYS.p2.spent && r.v1.jars === 1 && r.v2.jars === 1, [r.v1, r.v2]);
  check('T1 won weeks: 23 Nov only', r.wins.join() === '2026-11-23', r.wins);
  await A(pg, () => __ab.goBoard()); await pg.waitForTimeout(300);
  let txt = await pg.evaluate(() => document.body.innerText);
  check('T1 Board: goal line says "play every day + your 5 open islands"', /play every day \+ your 5 open islands/.test(txt));
  check('T1 Board: "Islands this week: 1/5 · still to visit" lists only open islands', /Islands this week: 1\/5 · still to visit: /.test(txt) && !/Compass Island/.test(txt.split('still to visit:')[1].split('\n')[0]) && /Sky Island/.test(txt), txt.split('still to visit:')[1] && txt.split('still to visit:')[1].slice(0, 200));
  check('T1 Board: player 2 line says his 6 open islands', /play every day \+ your 6 open islands/.test(txt));
  check('T1 Board: blocker line counts 4 more islands for player 1, not 18', /4 more islands/.test(txt) && !/18 more islands/.test(txt) && !/12 more islands/.test(txt));
  check('T1 Board: team rule explains the island list', /one round on each island that was open and not yet fully mastered when the week began/.test(txt));
  await A(pg, () => __ab.goMap()); await pg.waitForTimeout(300); txt = await pg.evaluate(() => document.body.innerText);
  check('T1 Map: vault card says last week does not count and shows the waiting gems', /Last week doesn't count, so its gems are still in here/.test(txt) && txt.includes('Team Vault: ' + nf(G('p1')[W30] + G('p1')[W07]) + ' 💎 waiting'), txt.slice(0, 400));
  const t0 = Date.now(); await A(pg, () => { for (let i = 0; i < 5; i++) { __ab._tw = null; __ab.boardVals(); __ab.mapVals(); } }); const ms = (Date.now() - t0) / 5;
  check('T1 speed: Board + Map values in under 120 ms (' + Math.round(ms) + ' ms)', ms < 120, ms);
  /* ---------- T2: Friday, he fully masters Expression: Compass opens but is not asked for this week ---------- */
  await c.clock.setFixedTime(new Date('2026-12-18T17:00:00+05:30'));
  for (let i = 0; i < 16; i++) { await playRound(pg, 'z-arith'); if (await A(pg, () => __ab.fullyMastered('p1', __ab.lessonById('p1', 'z-arith')))) break; }
  r = await A(pg, () => { const W = __ab.weekInfo(), g = __ab.PG('p1'), isles = __ab.buildIsles('p1'); let compassLocked = null;
    isles.forEach(it => (it.lands ? it.lands.map(l => l.stops) : [it.stops]).forEach(st => st.forEach((Lx, i) => { if (Lx.id === 'z-constr') compassLocked = __ab.stopLocked('p1', st, i); })));
    const z = __ab.boyStatus('p1', W); return { fullAt: g.isl['z-arith'].fullAt, full: __ab.fullyMastered('p1', __ab.lessonById('p1', 'z-arith')), compassLocked, list: __ab.requiredIslandsFor('p1', W).map(x => x.id).sort().join(','), goalN: z.goalN, doneReq: z.doneReq }; });
  check('T2 Expression fully mastered on 18 Dec and the day is saved', r.full && r.fullAt === '2026-12-18', r);
  check('T2 Compass Island is open on the map now', r.compassLocked === false, r);
  check('T2 this week\'s list did not grow: still the same 5, 1 done', r.list === 'z-arith,z-earth,z-empires,z-hindi,z-spa' && r.goalN === 5 && r.doneReq === 1, r);
  /* ---------- T3: Sunday 9:05 pm, the week is missed: the 30 Nov gems melt, the 7 Dec gems wait one more week ---------- */
  await c.clock.setFixedTime(new Date('2026-12-20T21:05:00+05:30')); await pg.reload(); await pg.waitForFunction(() => window.__ab && __ab.state.ready); await pick(pg, 'p1');
  r = await A(pg, () => ({ st: __ab.teamWeekStatus(__ab.weekOf('2026-12-14')), v: __ab.vault('p1'), gw: (__ab.P('p1').gems || []).filter(g => g.w === '2026-12-14').reduce((a, g) => a + g.n, 0) }));
  check('T3 a missed week melts the 30 Nov gems and keeps the 7 Dec gems waiting', r.st === 'missed' && r.v.melted === G('p1')[W30] && r.v.pending === G('p1')[W07] + r.gw, r);
  /* ---------- T2b: Monday 21 Dec, the new week's list: Compass joins, Expression leaves ---------- */
  await c.clock.setFixedTime(new Date('2026-12-21T10:00:00+05:30')); await pg.reload(); await pg.waitForFunction(() => window.__ab && __ab.state.ready); await pick(pg, 'p1');
  r = await A(pg, () => __ab.requiredIslandsFor('p1', __ab.weekInfo()).map(x => x.id).sort().join(','));
  check('T2b next week: Compass is on the list, Expression is off it', r === 'z-constr,z-earth,z-empires,z-hindi,z-spa', r);
  r = await A(pg, () => __ab.requiredIslandsFor('p1', __ab.weekOf('2026-12-14')).map(x => x.id).sort().join(','));
  check('T2b looking back, last week\'s list is unchanged (Expression in, Compass out)', r === 'z-arith,z-earth,z-empires,z-hindi,z-spa', r);
  await c.close();
  /* ---------- T4: a won week: everything opens with +25%, the win is saved and survives a later change ---------- */
  const W1 = clone(BOYS), wk = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'];
  ['z-arith', 'z-earth', 'z-empires', 'z-hindi', 'z-spa'].forEach((id, i) => { W1.p1.isl[id] = W1.p1.isl[id] || { d: {}, m: 6 }; wk.forEach((d, j) => { if (j % 5 === i || id === 'z-arith') W1.p1.isl[id].d[d] = 1; }); });
  ['r-maths', 'r-sci', 'r-sst', 'r-eng', 'r-hindi', 'r-animal'].forEach((id, i) => { W1.p2.isl[id] = W1.p2.isl[id] || { d: {}, m: 6 }; wk.forEach((d, j) => { if (j % 6 === i || id === 'r-sci') W1.p2.isl[id].d[d] = 1; }); });
  W1.p1.gems['2026-12-14'] = 1000; W1.p2.gems['2026-12-14'] = 400;
  const dl = dadLog({ '2026-12-14': 7600 }); wk.forEach(d => { dl.duo[d] = true; });
  c = await context(b, { time: '2026-12-21T12:00:00+05:30' }); pg = await open(c, S.url, errs); await seedState(pg, W1, dl); await pick(pg, 'p1');
  r = await A(pg, () => ({ st: __ab.teamWeekStatus(__ab.weekOf('2026-12-14')), v1: __ab.vault('p1'), v2: __ab.vault('p2'), wins: __ab.teamWins(), saved0: __ab.wonSaved() }));
  check('T4 the week of 14 Dec is won', r.st === 'ok' && r.wins.join() === '2026-11-23,2026-12-14', r);
  const base = await (async () => { const cc = await context(b, { time: '2026-12-17T18:00:00+05:30' }), pp = await open(cc, S.url, errs); await seedState(pp, BOYS, dadLog()); await pick(pp, 'p1'); const w = await A(pp, () => ({ p1: __ab.vault('p1').wallet, p2: __ab.vault('p2').wallet })); await cc.close(); return w; })();
  check('T4 player 1: 30 Nov + 7 Dec + 14 Dec gems open with +25%, nothing melted', r.v1.melted === 0 && r.v1.pending === 0 && r.v1.wallet === base.p1 + Math.round((G('p1')[W30] + G('p1')[W07] + 1000) * 1.25), r.v1);
  check('T4 player 2: 30 Nov + 7 Dec + 14 Dec gems open with +25%', r.v2.melted === 0 && r.v2.wallet === base.p2 + Math.round((G('p2')[W30] + G('p2')[W07] + 400) * 1.25), r.v2);
  await A(pg, () => __ab.keepWins()); r = await A(pg, () => ({ won: __ab.P('p1').won, saved: __ab.wonSaved() }));
  check('T4 the wins are saved in player 1\'s own row', (r.won || []).join() === '2026-11-23,2026-12-14', r);
  r = await A(pg, () => { const g = JSON.parse(localStorage.getItem('ab_prog_p2')); Object.values(g.isl).forEach(ip => { Object.keys(ip.days).forEach(d => { if (d >= '2026-11-23' && d <= '2026-11-29') delete ip.days[d]; }); }); localStorage.setItem('ab_prog_p2', JSON.stringify(g)); __ab._tw = null;
    const live = __ab.boyStatus('p2', __ab.weekOf('2026-11-23')).ok; return { liveOk: live, st: __ab.teamWeekStatus(__ab.weekOf('2026-11-23')), wins: __ab.teamWins() }; });
  check('T4 after a change that would re-judge 23 Nov as missed, the saved win still stands', r.liveOk === false && r.st === 'ok' && r.wins.includes('2026-11-23'), r);
  await c.close();
  /* ---------- T5: exam weeks keep the half rule ---------- */
  c = await context(b, { time: '2026-12-01T10:00:00+05:30' }); pg = await open(c, S.url, errs); await seedState(pg, BOYS, dadLog()); await pick(pg, 'p1');
  r = await A(pg, () => { const W = __ab.weekInfo(), g = __ab.islandGoal('p1', W); return { list: g.list.map(x => x.id).sort().join(','), half: g.half, need: g.need, back: __ab.islandGoal('p1', __ab.weekOf('2026-11-23')).list.map(x => x.id).sort().join(',') }; });
  check('T5 on 1 Dec the goal is half of the islands of the papers still ahead', r.list === 'z-hindi,z-muha,z-spa' && r.half && r.need === 2, r);
  check('T5 looking back at the week of 23 Nov: its exam list is unchanged', r.back === 'z-farm,z-hindi,z-home,z-muha,z-spa,z-sst', r);
  await c.close(); await S.close();
  /* ---------- T6: with the database: the win is written to his players row, and nothing is refused ---------- */
  S = await server('db'); S.db.now = () => Date.parse('2026-12-17T18:00:00+05:30');
  c = await context(b, { time: '2026-12-17T18:00:00+05:30' }); pg = await c.newPage(); pg.on('pageerror', e => errs.push(String(e))); await pg.goto(S.url); await signIn(pg, 'dad');
  await seedState(pg, BOYS, dadLog());   /* build the rows on Dad's device, then push them to the stand-in hive */
  const rows = await A(pg, () => ({ p1: JSON.parse(localStorage.getItem('ab_p1')), p2: JSON.parse(localStorage.getItem('ab_p2')), g1: JSON.parse(localStorage.getItem('ab_prog_p1')), g2: JSON.parse(localStorage.getItem('ab_prog_p2')), dl: JSON.parse(localStorage.getItem('ab_dadlog')) }));
  S.db.put('players/p1', Object.assign({}, rows.p1, { p: 'p1', name: 'Ann' })); S.db.put('players/p2', Object.assign({}, rows.p2, { p: 'p2', name: 'Ben' }));
  S.db.put('progress/p1', { p: 'p1', name: 'Ann', prog: rows.g1 }); S.db.put('progress/p2', { p: 'p2', name: 'Ben', prog: rows.g2 }); S.db.put('dadlog/dad', rows.dl);
  await c.close();
  c = await context(b, { time: '2026-12-17T18:00:00+05:30' }); pg = await c.newPage(); pg.on('pageerror', e => errs.push(String(e))); await pg.goto(S.url); await signIn(pg, 'one'); await pg.waitForTimeout(1500);
  const row = S.db.get('players/p1');
  check('T6 signed in as player 1: his players row now carries the won week', (row.won || []).join() === '2026-11-23', row.won);
  check('T6 his points and gems are untouched by that save', row.points === BOYS.p1.points && row.gems.length === Object.keys(BOYS.p1.gems).length && row.spent === BOYS.p1.spent, { gems: row.gems.length });
  check('T6 no write was refused', S.db.denied.length === 0, S.db.denied);
  r = await A(pg, () => ({ me: __ab.state.player, list: __ab.requiredIslandsFor('p2', __ab.weekInfo()).length, saved: __ab.wonSaved() }));
  check('T6 his device also works out player 2\'s list (6) from the hive', r.me === 'p1' && r.list === 6, r);
  /* merge keeps the mastered day */
  r = await A(pg, () => __ab.L.mergeProg({ v: 1, isl: { a: { rounds: 1, days: {}, q: {}, fullAt: '2026-12-18' } } }, { v: 1, isl: { a: { rounds: 2, days: {}, q: {} } } }).isl.a.fullAt);
  check('T6 merging two devices keeps the day an island was mastered', r === '2026-12-18', r);
  await c.close(); await S.close(); await b.close();
  check('no page errors', errs.length === 0, errs.slice(0, 5));
  summary('weekly island goal (v2.2)');
})().catch(e => { console.error(e); process.exit(1); });
