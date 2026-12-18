/* v2.24 (Kiran, 18 Dec): marksheet grades are typed in when they come, but their points are added only after the final
   exams (MARKS_FROM in the library: the day after each boy's last final paper). Runs against the stand-in hive; no real account is touched. */
const { chromium, server, context, signIn, check, summary, A } = require('./h');
(async () => {
  const b = await chromium.launch(); const errs = [];
  const S = await server('db');
  S.db.put('marks/p1', { p: 'p1', upd: 1, sheets: { pa2: { English: 'A+', Maths: 'A', Science: 'B+' } } });   /* 1,500 + 1,000 + 600 = 3,100 */
  const BEFORE = '2026-12-22T17:00:00+05:30', AFTER = '2027-03-14T17:00:00+05:30';
  const view = async (T, user, p) => {
    S.db.now = () => Date.parse(T);
    const c = await context(b, { time: T, seed: { ab_seen_ver: '2.23' } }); const pg = await c.newPage(); pg.on('pageerror', e => errs.push(String(e)));
    await pg.goto(S.url); await signIn(pg, user); await pg.waitForTimeout(600);
    await A(pg, () => { const a = window.__ab; if (a.state.annOn) a.closeAnn(); a.setState({ askOn: false }); });
    await A(pg, () => window.__ab.goRewards()); await pg.waitForTimeout(900);
    const r = await A(pg, p => { const a = window.__ab, x = a.rw(p); return { marks: x.marks, all: x.marksAll, on: x.marksOn, earned: x.earned, rest: x.app + x.dayPts + x.extra + x.bonus,
      news: a.whatsNew().map(i => i.key), text: document.querySelector('[data-screen-label="Rewards"]').innerText }; }, p);
    await c.close(); return r;
  };
  const before = await view(BEFORE, 'one', 'p1');
  check('M1: before the finals the grades are kept but add nothing yet', before.all === 3100 && before.marks === 0 && !before.on && before.earned === before.rest, before);
  check('M2: his Rewards tab says they are added after the finals and shows 3,100 waiting', /Marksheet grades: added after your finals/.test(before.text) && /3,100 ⏳/.test(before.text), before.text.slice(0, 300));
  check('M3: player 1\'s What\'s new tells him', before.news.includes('marksafter'), before.news);
  const two = await view(BEFORE, 'two', 'p2');
  check('M4: player 2\'s What\'s new tells him too, and his line waits as well', two.news.includes('marksafter') && /Marksheet grades: added after your finals/.test(two.text) && two.all === 0, { news: two.news, all: two.all });
  const dad = await view(BEFORE, 'dad', 'p1');
  check('M5: Dad sees the grades as waiting, with the day they are added', /marks 0 \+ 3,100 after the finals/.test(dad.text) && /3,100 points from marks, added from Sat, 13 Mar/.test(dad.text), dad.text.slice(0, 600));
  const after = await view(AFTER, 'one', 'p1');
  check('M6: from the day after the finals the same grades count in full', after.on && after.marks === 3100 && after.earned === after.rest + 3100 && /Marksheet grades\s*3,100/.test(after.text), { on: after.on, marks: after.marks, earned: after.earned, rest: after.rest });
  check('M7: no write was refused', S.db.denied.length === 0, S.db.denied);
  await S.close(); await b.close();
  check('no page errors', errs.length === 0, errs.slice(0, 5));
  summary('marksheet grades count after the finals (v2.24)');
})().catch(e => { console.error(e); process.exit(1); });
