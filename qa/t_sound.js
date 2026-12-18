/* v2.2: sound with a mute button */
const { chromium, server, context, open, pick, closePopups, playRound, check, summary, A } = require('./h');
(async () => {
  const b = await chromium.launch(); const errs = []; const S = await server('local');
  const c = await context(b, { time: '2026-12-17T18:00:00+05:30' }); const pg = await open(c, S.url, errs); await pick(pg, 'p1');
  check('sound is on by default', await A(pg, () => __ab.sndOn()) === true);
  /* a full round by tapping: first question wrong once then right, the rest right */
  await A(pg, () => __ab.startLesson(__ab.lessonById('p1', 'z-earth'))); await pg.waitForSelector('[data-screen-label="Quiz"]');
  check('start of a round plays the start sound', (await A(pg, () => __ab._sndN.go)) === 1);
  const btn = pg.locator('[data-screen-label="Quiz"] [data-snd="1"]');
  check('the sound button is on the question screen and says the sound is on', await btn.count() === 1 && (await btn.innerText()).includes('🔊') && /Sound is on/.test(await btn.getAttribute('aria-label')), await btn.getAttribute('aria-label'));
  const box = await btn.boundingBox(); const hdr = await pg.locator('[data-screen-label="Quiz"] > div').first().boundingBox(); const card = await pg.locator('[data-screen-label="Quiz"] > div').nth(1).boundingBox();
  check('the button is 44 px, sits between the top row and the question card, and overlaps neither', Math.round(box.width) === 44 && Math.round(box.height) === 44 && box.y >= hdr.y + hdr.height && box.y + box.height <= card.y + 1, { box, hdr, card });
  const tapOpt = async (right) => { const t = await A(pg, (right) => { const S = __ab.state, Q = S.round[S.qi]; return Q.o[right ? Q.a : [0, 1, 2, 3].filter(x => x !== Q.a && x < Q.o.length && !S.dimmed.includes(x))[0]]; }, right);
    await pg.getByRole('button', { name: t, exact: true }).last().click(); await pg.waitForTimeout(80); };
  await tapOpt(false); check('a wrong answer plays the soft low sound', (await A(pg, () => __ab._sndN.bad)) === 1);
  await tapOpt(true); check('right on the second try plays the single note', (await A(pg, () => __ab._sndN.half)) === 1);
  await A(pg, () => __ab.nextQ());
  for (let q = 1; q < 6; q++) { await tapOpt(true); await A(pg, () => __ab.nextQ()); }
  await pg.waitForSelector('[data-screen-label="Island cleared"]');
  let n = await A(pg, () => Object.assign({}, __ab._sndN));
  check('five right first time = five right-answer sounds, and the round ends with the finish tune', n.good === 5 && (n.done === 1 || n.gold === 1), n);
  check('the audio engine really started (Web Audio context is running or ready)', await A(pg, () => !!__ab._ac && ['running', 'suspended'].includes(__ab._ac.state)));
  /* mute, then play again: nothing is counted */
  await A(pg, () => __ab.goProfile()); await pg.waitForSelector('[data-screen-label="Profile"]');
  const pb = pg.locator('[data-screen-label="Profile"] [data-snd="2"]'); check('Profile has the sound switch, showing on', /Sound: on/.test(await pb.innerText()));
  await pb.click(); await pg.waitForTimeout(200);
  check('one tap turns it off, the switch and the toast say so', /Sound: off/.test(await pb.innerText()) && /Sound is off/.test(await pg.evaluate(() => document.body.innerText)) && (await pg.evaluate(() => localStorage.getItem('ab_snd'))) === '0');
  const before = JSON.stringify(await A(pg, () => __ab._sndN));
  await playRound(pg, 'z-empires'); await closePopups(pg);
  check('with sound off a whole round plays nothing', JSON.stringify(await A(pg, () => __ab._sndN)) === before, await A(pg, () => __ab._sndN));
  await pg.reload(); await pg.waitForFunction(() => window.__ab && __ab.state.ready); await pick(pg, 'p1');
  check('the choice is remembered after a reload', await A(pg, () => __ab.sndOn()) === false);
  await A(pg, () => __ab.startLesson(__ab.lessonById('p1', 'z-earth'))); await pg.waitForSelector('[data-screen-label="Quiz"]');
  const b2 = pg.locator('[data-screen-label="Quiz"] [data-snd="1"]'); check('the question screen button shows muted', (await b2.innerText()).includes('🔇') && (await b2.getAttribute('aria-pressed')) === 'false', await b2.getAttribute('aria-pressed'));
  await b2.click(); await pg.waitForTimeout(150);
  check('tapping it on the question screen turns sound back on and plays a note', await A(pg, () => __ab.sndOn() && __ab._sndN.good >= 1) && (await b2.innerText()).includes('🔊'));
  /* bee sting sound */
  for (let k = 0; k < 3; k++) { const st = await A(pg, () => { const S = __ab.state, Q = S.round[S.qi]; __ab.answer([0, 1, 2, 3].filter(x => x !== Q.a)[0], null); return __ab.state.stung; }); await pg.waitForTimeout(60); if (st) break; await A(pg, () => { const S = __ab.state; __ab.answer(S.round[S.qi].a, null); }); await pg.waitForTimeout(60); await A(pg, () => __ab.nextQ()); await pg.waitForTimeout(60); }
  n = await A(pg, () => Object.assign({ stung: __ab.state.stung }, __ab._sndN));
  check('the third wrong first try plays the bee-sting buzz', n.stung === true && n.sting === 1, n);
  await c.close(); await S.close(); await b.close();
  check('no page errors', errs.length === 0, errs.slice(0, 5));
  summary('sound (v2.2)');
})().catch(e => { console.error(e); process.exit(1); });
