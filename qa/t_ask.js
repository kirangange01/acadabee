/* v2.21: Dad's ask can carry text boxes (used for the fun-island topics). The answers land in Notes as one note
   from the player; an ask without boxes works as before. Runs against the stand-in hive; no real account is touched. */
const { chromium, server, context, signIn, check, summary, A } = require('./h');
(async () => {
  const b = await chromium.launch(); const errs = [];
  const S = await server('db'); const T = '2026-12-18T17:00:00+05:30'; S.db.now = () => Date.parse(T);
  /* off:true keeps versions before 2.21 (no text boxes) from showing it; 2.21 shows an ask with boxes anyway and switches it off with stop:true */
  const ASK = { id: 'fun-topics-1', off: true, title: 'Fun Islands are coming!', text: 'Type up to 3 topics you would love an island about.', inputs: 3,
    ph: ['e.g. ocean life', 'e.g. a sport or a game', 'anything else you love'], need: 1, label: 'Topic', about: 'Fun islands', kind: 'idea',
    yes: 'Send my topics', thanks: 'Got them!', empty: 'Type at least one topic first' };
  S.db.put('asks/p1', ASK);
  const OLD = { id: 'old-style-1', title: 'Quick ask', text: 'Two things are missing.', items: ['first thing', 'second thing'], yes: 'I will send them', thanks: 'Thanks!' };
  S.db.put('asks/p2', Object.assign({ off: true }, OLD));
  const notesOf = () => [...S.db.rows.values()].filter(r => r.k.startsWith('notes/')).map(r => r.v);
  const openAsk = async pg => { await A(pg, () => window.__ab.state.annOn && window.__ab.closeAnn()); await pg.waitForSelector('[data-ask="1"]', { timeout: 8000 }); };

  /* player 1: the ask with three boxes */
  const c = await context(b, { time: T }); const pg = await c.newPage(); pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto(S.url); await signIn(pg, 'one'); await openAsk(pg);
  const box = pg.locator('[data-ask-in="1"] input');
  check('A1: the ask shows 3 text boxes with their placeholders', (await box.count()) === 3 && (await box.first().getAttribute('placeholder')) === 'e.g. ocean life', await box.count());
  await pg.getByRole('button', { name: 'Send my topics' }).click(); await pg.waitForTimeout(300);
  const empty = await A(pg, () => ({ on: window.__ab.state.askOn, toast: window.__ab.state.toast }));
  check('A2: sending with no topic keeps the ask open, says why and saves nothing', empty.on === true && /at least one topic/.test(empty.toast || '') && notesOf().length === 0, empty);
  await box.nth(0).fill('Ocean life'); await box.nth(2).fill('  Jujutsu Kaisen  ');
  await pg.getByRole('button', { name: 'Send my topics' }).click(); await pg.waitForTimeout(700);
  const n1 = notesOf(), p1 = S.db.get('players/p1');
  check('A3: the two topics are saved as one note from player 1, trimmed, in the box order', n1.length === 1 && n1[0].text === 'Ocean life · Jujutsu Kaisen' && n1[0].p === 'p1' && n1[0].about === 'Fun islands' && n1[0].q === 'fun-topics-1' && n1[0].kind === 'idea' && n1[0].done === false, n1);
  check('A4: the ask closes and is marked done in his own players row', !(await A(pg, () => window.__ab.state.askOn)) && !!p1 && (p1.asksDone || []).includes('fun-topics-1'), p1 && p1.asksDone);
  check('A5: the thank-you shows', /Got them/.test((await A(pg, () => window.__ab.state.toast)) || ''));
  await pg.reload({ waitUntil: 'load' }); await pg.waitForFunction(() => window.__ab && window.__ab.state.ready && window.__ab.state.player === 'p1', null, { timeout: 20000 }); await pg.waitForTimeout(1800);
  check('A6: after a reload the same ask does not come back', !(await A(pg, () => window.__ab.state.askOn)));

  /* Dad sees the topics in Notes */
  const cd = await context(b, { time: T }); const pd = await cd.newPage(); pd.on('pageerror', e => errs.push(String(e)));
  await pd.goto(S.url); await signIn(pd, 'dad'); await pd.waitForTimeout(800);
  const dadSees = await A(pd, () => window.__ab.notesAll().some(n => n.text === 'Ocean life · Jujutsu Kaisen' && n.about === 'Fun islands'));
  check('A7: Dad\'s device lists the topics note', dadSees);

  /* player 2: an ask without boxes still works as before, and off still switches it off */
  const c2 = await context(b, { time: T }); const pg2 = await c2.newPage(); pg2.on('pageerror', e => errs.push(String(e)));
  await pg2.goto(S.url); await signIn(pg2, 'two'); await A(pg2, () => window.__ab.state.annOn && window.__ab.closeAnn()); await pg2.waitForTimeout(2500);
  check('A8a: an ask without boxes that is switched off does not show', !(await A(pg2, () => window.__ab.state.askOn)));
  S.db.put('asks/p2', OLD); await pg2.reload({ waitUntil: 'load' }); await pg2.waitForFunction(() => window.__ab && window.__ab.state.ready && window.__ab.state.player === 'p2', null, { timeout: 20000 });
  await openAsk(pg2);
  const items = await pg2.locator('[data-ask="1"]').innerText();
  check('A8: an ask without boxes shows its items and no text box', /first thing/.test(items) && /second thing/.test(items) && (await pg2.locator('[data-ask-in="1"] input').count()) === 0);
  await pg2.getByRole('button', { name: 'I will send them' }).click(); await pg2.waitForTimeout(600);
  const p2 = S.db.get('players/p2');
  check('A9: its yes is saved and no note is made', !!p2 && (p2.asksDone || []).includes('old-style-1') && notesOf().length === 1, { done: p2 && p2.asksDone, notes: notesOf().length });

  check('A10: no write was refused', S.db.denied.length === 0, S.db.denied);
  await c.close(); await cd.close(); await c2.close(); await S.close(); await b.close();
  check('no page errors', errs.length === 0, errs.slice(0, 5));
  summary('ask with text boxes (v2.21)');
})().catch(e => { console.error(e); process.exit(1); });
