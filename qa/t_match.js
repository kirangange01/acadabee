/* v2.2: match the following on every island, for both boys (free revision) */
const { chromium, server, context, open, pick, closePopups, playRound, check, summary, A, BOYS, dadLog, seedState } = require('./h');
const M = '[data-screen-label="Match"]';
async function tiles(pg) { return { l: await pg.locator(M + ' [data-mcol="l"] button').allInnerTexts(), r: await pg.locator(M + ' [data-mcol="r"] button').allInnerTexts() }; }
/* plays the game on screen by tapping; wrongFirst = make one wrong tap on the first pair */
async function playGame(pg, wrongFirst) { const st = await A(pg, () => ({ pairs: __ab.state.match.pairs.map(w => [w.h, w.e]), set: __ab.state.match.set }));
  for (let k = 0; k < st.pairs.length; k++) { const [h, e] = st.pairs[k];
    if (wrongFirst && k === 0) { await pg.locator(M + ' [data-mcol="l"] button', { hasText: h }).first().click(); const other = st.pairs[1][1]; await pg.locator(M + ' [data-mcol="r"] button').filter({ hasText: other }).first().click(); await pg.waitForTimeout(40); }
    await pg.locator(M + ' [data-mcol="l"] button').nth(await A(pg, (h) => __ab.state.match.left.findIndex(i => __ab.state.match.pairs[i].h === h), h)).click();
    await pg.locator(M + ' [data-mcol="r"] button').nth(await A(pg, (h) => __ab.state.match.right.findIndex(i => __ab.state.match.pairs[i].h === h), h)).click(); await pg.waitForTimeout(40); }
  return st; }
require('./h').needSeed('match the following');
(async () => {
  const b = await chromium.launch(); const errs = []; const S = await server('local');
  /* ---------- player 2 ---------- */
  let c = await context(b, { time: '2026-12-17T18:00:00+05:30' }); let pg = await open(c, S.url, errs); await seedState(pg, BOYS, dadLog()); await pick(pg, 'p2');
  const before = await pg.evaluate(() => [localStorage.getItem('ab_p2'), localStorage.getItem('ab_prog_p2')]);
  const ban = pg.locator('[data-screen-label="Map"] button', { hasText: 'Match the following' });
  check('P2 map: the "Match the following" banner is there', await ban.count() === 1 && /Every island has a set of pairs/.test(await ban.innerText()), await ban.count());
  await ban.click(); await pg.waitForSelector(M);
  let st = await A(pg, () => ({ set: __ab.state.match.set, n: __ab.state.match.pairs.length, req: __ab.boyStatus('p2', __ab.weekInfo()).left.map(x => x.id) }));
  check('P2: first visit opens an island still to play this week, with 5 pairs', st.req.includes(st.set) && st.n === 5, st);
  const chips = await pg.locator(M + ' [data-msets] button').allInnerTexts(), n2 = await A(pg, () => __ab.D.LESSONS.p2.length);
  check('P2: one chip per island (' + n2 + '), no Hindi word list', n2 >= 12 && chips.length === n2 && !chips.some(t => /Hindi words/.test(t)), chips);
  check('P2: the open set\'s chip is highlighted', await pg.locator(M + ' [data-mset="1"]').count() === 1);
  let t = await tiles(pg); check('P2: 5 tiles on each side, all different', t.l.length === 5 && t.r.length === 5 && new Set(t.l).size === 5 && new Set(t.r).size === 5, t);
  const txt0 = await pg.locator(M).innerText(); check('P2: help text says it is revision with no points, and shows progress', /Revision only: no points/.test(txt0) && /Learned 0 of \d+ pairs on /.test(txt0), txt0.slice(0, 300));
  /* layout: everything fits on a phone screen without scrolling, tiles do not overflow */
  const lay = await pg.evaluate((M) => { const bs = [...document.querySelectorAll(M + ' [data-mcol] button')]; const bot = Math.max(...bs.map(x => x.getBoundingClientRect().bottom)); const nav = [...document.querySelectorAll('nav,[data-nav]')].map(x => x.getBoundingClientRect().top);
    return { bot, vh: innerHeight, over: bs.filter(x => x.scrollWidth > x.clientWidth + 1).length, minH: Math.min(...bs.map(x => x.getBoundingClientRect().height)), sw: document.documentElement.scrollWidth, vw: innerWidth }; }, M);
  check('P2 layout: no tile overflows, tiles at least 58 px high, page not wider than the screen', lay.over === 0 && lay.minH >= 58 && lay.sw <= lay.vw, lay);
  /* tap a right-side tile first */
  await pg.locator(M + ' [data-mcol="r"] button').first().click(); await pg.waitForTimeout(40);
  check('P2: tapping the right side first asks to tap the left first', /Tap one on the left first/.test(await pg.locator(M).innerText()));
  const sn0 = await A(pg, () => Object.assign({}, __ab._sndN || {}));
  const g1 = await playGame(pg, true); const txt1 = await pg.locator(M).innerText(); const sn1 = await A(pg, () => Object.assign({}, __ab._sndN || {}));
  check('P2: a wrong tap says "Not that one" (seen via sound) and the game still finishes', (sn1.bad || 0) - (sn0.bad || 0) === 1 && /All matched! Another five/.test(txt1), txt1.slice(-200));
  check('P2: sounds: 4 pair blips and the finish tune', (sn1.pair || 0) - (sn0.pair || 0) === 4 && (sn1.done || 0) - (sn0.done || 0) === 1, { sn0, sn1 });
  let got = await pg.evaluate((set) => Object.keys((JSON.parse(localStorage.getItem('ab_mpairs_p2') || '{}'))[set] || {}), g1.set);
  check('P2: 4 pairs learned (the one with a wrong tap is not)', got.length === 4 && !got.includes(g1.pairs[0][0]), got);
  check('P2: progress line shows 4 learned', /Learned 4 of \d+ pairs on /.test(txt1), txt1.slice(0, 200));
  await pg.locator(M + ' button', { hasText: 'All matched! Another five' }).click(); await pg.waitForTimeout(80);
  const g2p = await A(pg, () => __ab.state.match.pairs.map(w => w.h));
  check('P2: the next game brings pairs not learned yet (none of the 4 learned)', g2p.length === 5 && !g2p.some(h => got.includes(h)), g2p);
  /* learn the whole island */
  const total = await A(pg, (set) => __ab.D.MATCH[set].length, g1.set);
  for (let k = 0; k < 8; k++) { await playGame(pg, false); if (await A(pg, (set) => Object.keys(__ab.mGot(set)).length, g1.set) >= total) break; await pg.locator(M + ' button', { hasText: 'All matched! Another five' }).click(); await pg.waitForTimeout(60); }
  check('P2: after a few games every pair of the island is learned and the screen says so', new RegExp('All ' + total + ' pairs learned on ').test(await pg.locator(M).innerText()), (await pg.locator(M).innerText()).slice(0, 200));
  const after = await pg.evaluate(() => [localStorage.getItem('ab_p2'), localStorage.getItem('ab_prog_p2')]);
  check('P2: no points, gems, rounds or days changed by matching', before[0] === after[0] && before[1] === after[1]);
  /* switch island by chip, including one that is locked on the map */
  const lockedId = await A(pg, () => { let id = null; __ab.buildIsles('p2').forEach(it => (it.lands ? it.lands.map(l => l.stops) : [it.stops]).forEach(stp => stp.forEach((Lx, i) => { if (!id && __ab.stopLocked('p2', stp, i)) id = Lx.id; }))); return id; });
  const lockedTitle = await A(pg, (id) => __ab.lessonById('p2', id).title.replace(/ Island$/, ''), lockedId);
  await pg.locator(M + ' [data-msets] button', { hasText: lockedTitle }).first().click(); await pg.waitForTimeout(80);
  check('P2: a chip opens another island\'s set, also one still locked on the map (' + lockedId + ')', await A(pg, () => __ab.state.match.set) === lockedId && (await tiles(pg)).l.length === 5);
  await pg.locator(M + ' button[aria-label="Back to map"]').click(); await pg.waitForSelector('[data-screen-label="Map"]');
  await pg.locator('[data-screen-label="Map"] button', { hasText: 'Match the following' }).click(); await pg.waitForSelector(M);
  check('P2: coming back from the Map opens the set used last', await A(pg, () => __ab.state.match.set) === lockedId);
  /* from the finish screen */
  await A(pg, () => __ab.goMap()); await playRound(pg, 'r-sci'); await pg.waitForSelector('[data-screen-label="Island cleared"]'); await closePopups(pg);
  const dm = pg.locator('[data-done-match="1"]'); check('P2 finish screen: "Match this island\'s pairs" button', await dm.count() === 1 && /Match this island/.test(await dm.innerText()));
  await dm.click(); await pg.waitForSelector(M); check('P2: it opens that island\'s set', await A(pg, () => __ab.state.match.set) === 'r-sci');
  await c.close();
  /* ---------- player 1: the Hindi word list is still there, plus the island sets ---------- */
  c = await context(b, { time: '2026-12-17T18:00:00+05:30' }); pg = await open(c, S.url, errs); await seedState(pg, BOYS, dadLog());
  await pg.evaluate(() => { localStorage.setItem('ab_words_p1', JSON.stringify({ 'चेटी': 1, 'हठी': 1 })); }); await pick(pg, 'p1');
  const ban1 = pg.locator('[data-screen-label="Map"] button', { hasText: 'Match the following' });
  check('P1 map: banner mentions his Hindi words too', /plus your Hindi words/.test(await ban1.innerText()), await ban1.innerText());
  await ban1.click(); await pg.waitForSelector(M);
  const chips1 = await pg.locator(M + ' [data-msets] button').allInnerTexts();
  check('P1: chips = Hindi words + his 18 islands', chips1.length === 19 && /Hindi words/.test(chips1[0]), chips1.length + ' ' + chips1.slice(0, 3));
  await pg.locator(M + ' [data-msets] button', { hasText: 'Hindi words' }).click(); await pg.waitForTimeout(80);
  st = await A(pg, () => ({ set: __ab.state.match.set, n: __ab.state.match.pairs.length })); const txtW = await pg.locator(M).innerText();
  check('P1: the word list still gives 6 pairs, chapter chips, and keeps his learned words (2 of 724)', st.set === 'words' && st.n === 6 && /Ch 10/.test(txtW) && /Learned 2 of 724 words/.test(txtW) && /Tap a Hindi word, then its English meaning/.test(txtW), txtW.slice(0, 260));
  await playGame(pg, false); check('P1: finishing a word game adds 6 learned words and offers another six', (await pg.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('ab_words_p1'))).length)) === 8 && /Another six/.test(await pg.locator(M).innerText()));
  await pg.locator(M + ' [data-msets] button', { hasText: 'मुहावरा' }).click(); await pg.waitForTimeout(80); t = await tiles(pg);
  check('P1: मुहावरा Island set shows Hindi idioms and meanings', await A(pg, () => __ab.state.match.set) === 'z-muha' && t.l.length === 5 && /[\u0900-\u097f]/.test(t.l[0]) && !/Ch 10/.test(await pg.locator(M).innerText()), t);
  /* every chip opens a full game */
  const all1 = await A(pg, () => __ab.mSets('p1').map(x => x.id)); let okAll = true; for (const id of all1) { const n = await A(pg, (id) => { __ab.goMatchSet(id); return 1; }, id); await pg.waitForTimeout(30); const s2 = await A(pg, () => ({ set: __ab.state.match.set, n: __ab.state.match.pairs.length, u: new Set(__ab.state.match.pairs.map(w => w.e)).size })); if (s2.set !== id || s2.n !== 5 || s2.u !== 5) okAll = false; }
  check('P1: all 18 island sets open a 5-pair game', okAll && all1.length === 18, all1);
  await c.close();
  /* ---------- Dad: nothing changes ---------- */
  c = await context(b, { time: '2026-12-17T18:00:00+05:30' }); pg = await open(c, S.url, errs); await pick(pg, 'dad');
  check('Dad: no match banner', await pg.locator('button', { hasText: 'Match the following' }).count() === 0);
  await c.close(); await S.close(); await b.close();
  check('no page errors', errs.length === 0, errs.slice(0, 5));
  summary('match the following (v2.2)');
})().catch(e => { console.error(e); process.exit(1); });
