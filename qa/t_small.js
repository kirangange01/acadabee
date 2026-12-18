/* small phone (360 x 640): the new screens still fit and every button can be reached */
const { chromium, server, context, open, pick, closePopups, check, summary, A, BOYS, dadLog, seedState } = require('./h');
require('./h').needSeed('small phone');
(async () => {
  const b = await chromium.launch(); const S = await server('local'); const errs = [];
  const c = await context(b, { time: '2026-12-17T18:00:00+05:30', width: 360, height: 640, seed: { ab_seen_ver: '2.11' } }); const pg = await open(c, S.url, errs); await seedState(pg, BOYS, dadLog());
  await pg.evaluate(() => window.__ab.pick('p2')); await pg.waitForSelector('[aria-labelledby="newTitle"]');
  const d = await pg.evaluate(() => { const dlg = document.querySelector('[aria-labelledby="newTitle"]'), box = dlg.firstElementChild, btn = [...dlg.querySelectorAll('button')].pop(), r = box.getBoundingClientRect(), rb = btn.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, h: innerHeight, scroll: box.scrollHeight > box.clientHeight + 1, btnBottom: rb.bottom, items: dlg.querySelectorAll('span.sc-interp').length }; });
  check('What\'s new on a small phone: the box stays on screen and scrolls inside, so "Got it" can be reached', d.top >= 0 && d.bottom <= d.h + 1, d);
  const btn = pg.locator('[aria-labelledby="newTitle"] button').last(); await btn.scrollIntoViewIfNeeded(); await btn.click(); await pg.waitForTimeout(200);
  check('…and tapping "Got it" closes it', await pg.locator('[aria-labelledby="newTitle"]').count() === 0);
  await closePopups(pg);
  /* every match set, both boys: no tile overflows sideways, and the page is never wider than the screen */
  let worst = { h: 0 }, bad = [];
  for (const p of ['p2', 'p1']) { await pg.evaluate(p => window.__ab.pick(p), p); await pg.waitForTimeout(150); await closePopups(pg);
    const ids = await A(pg, (p) => __ab.mSets(p).map(x => x.id), p);
    for (const id of ids) { const n = await A(pg, (id) => __ab.D.MATCH[id].length, id);
      /* show every pair of the set, five at a time */
      for (let off = 0; off < n; off += 5) { await A(pg, ({ id, off }) => { const all = __ab.mPool(id), W = all.slice(off, off + 5).concat(all.slice(0, Math.max(0, off + 5 - all.length))); __ab.setState({ screen: 'match', match: { set: id, tag: '', pairs: W, left: W.map((w, i) => i), right: W.map((w, i) => i), sel: null, won: {}, bad: {}, msg: '' } }); }, { id, off }); await pg.waitForTimeout(25);
        const m = await pg.evaluate(() => { const bs = [...document.querySelectorAll('[data-screen-label="Match"] [data-mcol] button')]; return { over: bs.filter(x => x.scrollWidth > x.clientWidth + 1).map(x => x.innerText), maxH: Math.max(...bs.map(x => x.getBoundingClientRect().height)), bot: Math.max(...bs.map(x => x.getBoundingClientRect().bottom)) + scrollY, sw: document.documentElement.scrollWidth, vw: innerWidth }; });
        if (m.over.length || m.sw > m.vw) bad.push(id + ': ' + JSON.stringify(m.over).slice(0, 80)); if (m.maxH > worst.h) worst = { h: Math.round(m.maxH), id, off, bot: Math.round(m.bot) }; } } }
  check('match on a small phone: no tile of any of the 30 sets overflows, page never wider than the screen', bad.length === 0, bad.slice(0, 5));
  check('match on a small phone: the tallest tile is at most 4 lines (' + worst.h + ' px, ' + worst.id + ')', worst.h <= 92, worst);
  await A(pg, ({ id, off }) => { const all = __ab.mPool(id), W = all.slice(off, off + 5); __ab.setState({ screen: 'match', match: { set: id, tag: '', pairs: W, left: W.map((w, i) => i), right: W.map((w, i) => i), sel: null, won: {}, bad: {}, msg: '' } }); }, worst); await pg.waitForTimeout(80);
  /* quiz: the sound button does not cover the bee or the card on a narrow screen */
  await A(pg, () => __ab.startLesson(__ab.lessonById('p1', 'z-earth'))); await pg.waitForSelector('[data-screen-label="Quiz"]');
  const q = await pg.evaluate(() => { const s = document.querySelector('[data-screen-label="Quiz"] [data-snd="1"]').getBoundingClientRect(), card = document.querySelectorAll('[data-screen-label="Quiz"] > div')[1], bee = card.querySelector('div[style*="rbFloat"]').getBoundingClientRect(), cr = card.getBoundingClientRect(); return { sndRight: s.right, beeLeft: bee.left, sndBottom: s.bottom, cardTop: cr.top }; });
  check('quiz on a small phone: the sound button clears the bee and the question card', q.sndRight < q.beeLeft && q.sndBottom <= q.cardTop + 1, q);
  await c.close(); await b.close(); await S.close(); check('no page errors', errs.length === 0, errs.slice(0, 3)); summary('small phone (360 x 640)');
})().catch(e => { console.error(e); process.exit(1); });
