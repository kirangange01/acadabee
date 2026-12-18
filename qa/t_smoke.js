const { chromium, server, context, open, signIn, pick, playRound, check, summary, A } = require('./h');
(async () => {
  const b = await chromium.launch(); const errs = [];
  /* local mode */
  let S = await server('local');
  let c = await context(b, { time: '2026-12-18T17:00:00+05:30' }); const others = []; c.on('request', r => { if (!r.url().startsWith(S.url) && !/^(data|blob):/.test(r.url())) others.push(r.url().slice(0, 80)); }); let pg = await open(c, S.url, errs);
  await pick(pg, 'p1');
  check('local: map shows for player 1', await A(pg, () => __ab.state.screen === 'map'));
  const fonts = await pg.evaluate(async () => { await document.fonts.ready; const el = document.querySelector('[data-screen-label="Map"] button'); return { fredoka: document.fonts.check('600 20px Fredoka'), nunito: document.fonts.check('800 14px Nunito'), loaded: [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family).sort().join(), used: getComputedStyle(el).fontFamily }; });
  check('fonts: Fredoka and Nunito load from the app\'s own folder', fonts.fredoka && fonts.nunito && /Fredoka/.test(fonts.loaded) && /Nunito/.test(fonts.loaded), fonts);
  await playRound(pg, 'z-earth');
  const st = await A(pg, () => ({ scr: __ab.state.screen, pts: __ab.P().points, title: __ab.state.doneTitle, prog: Object.keys(__ab.PG().isl) }));
  check('local: a full round on Sky Island ends on the finish screen with points', st.scr === 'done' && st.pts > 0 && /cleared/.test(st.title), st);
  check('privacy: the page asked no other site for anything', others.length === 0, others.slice(0, 5));
  await c.close(); await S.close();
  /* stand-in database */
  S = await server('db');
  S.db.now = () => Date.parse('2026-12-18T17:00:00+05:30');
  c = await context(b, { time: '2026-12-18T17:00:00+05:30' }); pg = await c.newPage(); pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto(S.url); await signIn(pg, 'one');
  const who = await A(pg, () => ({ role: window.ACADABEE_ROLE, player: __ab.state.player, name: __ab.L.NAMES.p1, scr: __ab.state.screen }));
  check('db: signing in as player 1 opens his own game with the family name', who.role === 'p1' && who.player === 'p1' && who.name === 'Ann', who);
  await A(pg, () => __ab.closeAnn && __ab.state.annOn && __ab.closeAnn());
  await playRound(pg, 'z-earth'); await pg.waitForTimeout(500);
  const rows = [...S.db.rows.keys()].map(k => k.split('|')[1]);
  check('db: the round saved his players and progress rows', rows.includes('players/p1') && rows.includes('progress/p1'), rows);
  const sum = S.db.summary();
  check('db: the stand-in ledger credited points and the day', sum.p.p1.days['2026-12-18'] && sum.p.p1.days['2026-12-18'].played && sum.p.p1.days['2026-12-18'].pts > 0, sum.p.p1);
  /* second device: player 2 sees player 1's progress */
  const c2 = await context(b, { time: '2026-12-18T17:05:00+05:30' }); const pg2 = await c2.newPage(); await pg2.goto(S.url); await signIn(pg2, 'two');
  const seen = await A(pg2, () => ({ me: __ab.state.player, other: !!__ab.progOf('p1'), rounds: __ab.roundsByDay('p1') }));
  check('db: player 2\'s device sees player 1\'s round', seen.me === 'p2' && seen.other && seen.rounds['2026-12-18'] === 1, seen);
  check('db: no write was refused', S.db.denied.length === 0, S.db.denied);
  await c.close(); await c2.close(); await S.close(); await b.close();
  check('no page errors', errs.length === 0, errs.slice(0, 5));
  summary('smoke test');
})().catch(e => { console.error(e); process.exit(1); });
