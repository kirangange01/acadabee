/* v2.22: bonus points for work outside the app (Kiran chose 1,000 per marked Hindi page scoring 6/10 or more, up to 2 a week).
   They live in the hive row rewards/bonus, which only Dad can write, and count for the shop and the trip. Also the queue of asks
   (next, with from and until) that carries the weekly writing prompts, and the week's task on the Rewards tab.
   Runs against the stand-in hive; no real account is touched. */
const { chromium, server, context, signIn, check, summary, A } = require('./h');
(async () => {
  const b = await chromium.launch(); const errs = [];
  const S = await server('db'); const T = '2026-12-22T17:00:00+05:30'; S.db.now = () => Date.parse(T);
  S.db.put('rewards/bonus', { upd: Date.parse('2026-12-22T10:00:00+05:30'), items: [
    { id: 'b1', p: 'p1', d: '2026-12-21', t: 'Hindi page 1 · 7/10', pts: 1000, by: 'claude', at: 1 },
    { id: 'b2', p: 'p1', d: '2026-12-22', t: 'Hindi page 2 · 6/10', pts: 1000, by: 'claude', at: 2 },
    { id: 'b3', p: 'p1', d: '2026-12-22', t: 'a removed one', pts: 1000, by: 'dad', at: 3, del: true },
    { id: 'b4', p: 'p1', d: '2027-04-02', t: 'after the season', pts: 1000, by: 'dad', at: 4 },
    { id: 'b5', p: 'p2', d: '2026-12-22', t: 'zero points', pts: 0, by: 'dad', at: 5 }] });
  const W = (id, from, until, title) => ({ id, task: true, from, until, title, text: 'In your Hindi notebook.', items: [title + ' · page 1', title + ' · page 2', 'Send Dad a photo of each page'], yes: 'On it!', thanks: 'Send Dad the photos!' });
  S.db.put('asks/p1', { id: 'fun-topics-1', off: true, title: 'Fun Islands are coming!', text: 'Type a topic.', inputs: 1, ph: ['e.g. football'], need: 1, label: 'Topic', about: 'Fun islands', kind: 'idea', yes: 'Send my topics', thanks: 'Got them!',
    next: [W('hw-w0', '2026-12-14', '2026-12-20', 'Last week'), W('hw-w1', '2026-12-21', '2026-12-27', 'This week'), W('hw-w2', '2026-12-28', '2027-01-03', 'Next week')] });
  const openAsk = async pg => { await A(pg, () => window.__ab.state.annOn && window.__ab.closeAnn()); await pg.waitForSelector('[data-ask="1"]', { timeout: 8000 }); };
  const reload = async (pg, p) => { await pg.reload({ waitUntil: 'load' }); await pg.waitForFunction(p => window.__ab && window.__ab.state.ready && window.__ab.state.player === p, p, { timeout: 20000 }); await pg.waitForTimeout(1500); };
  const extraOf = (pg, p) => A(pg, p => window.__ab.rw(p).extra, p);

  /* player 1: the queue, What's new, the Rewards tab */
  const c1 = await context(b, { time: T, seed: { ab_seen_ver: '2.21' } }); const pg = await c1.newPage(); pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto(S.url); await signIn(pg, 'one'); await openAsk(pg);
  const first = await A(pg, () => window.__ab.state.ask && window.__ab.state.ask.id);
  check('B1: the queue starts with the first ask not done (the fun-island topics)', first === 'fun-topics-1', first);
  await pg.locator('[data-ask-in="1"] input').first().fill('Football'); await pg.getByRole('button', { name: 'Send my topics' }).click(); await pg.waitForTimeout(700);
  const chained = await A(pg, () => ({ on: window.__ab.state.askOn, id: window.__ab.state.ask && window.__ab.state.ask.id }));
  check('B1b: right after the topics are sent, the week\'s prompt follows at once, without a new sign-in (v2.23)', chained.on && chained.id === 'hw-w1', chained);
  await reload(pg, 'p1'); await openAsk(pg);
  const second = await A(pg, () => { const a = window.__ab.state.ask; return a && { id: a.id, text: document.querySelector('[data-ask="1"]').innerText }; });
  check('B2: next time the week\'s writing prompt shows, not last week\'s and not next week\'s', !!second && second.id === 'hw-w1' && /This week · page 1/.test(second.text), second);
  await pg.getByRole('button', { name: 'On it!' }).click(); await pg.waitForTimeout(700);
  const p1row = S.db.get('players/p1') || {};
  check('B3: "On it!" marks the prompt done in his players row', (p1row.asksDone || []).includes('hw-w1') && (p1row.asksDone || []).includes('fun-topics-1'), p1row.asksDone);
  await reload(pg, 'p1'); await A(pg, () => window.__ab.state.annOn && window.__ab.closeAnn()); await pg.waitForTimeout(2200);
  check('B4: then nothing pops up: next week\'s prompt waits for its Monday', !(await A(pg, () => window.__ab.state.askOn)));
  const news = await A(pg, () => window.__ab.whatsNew().map(x => x.key));
  check('B5: player 1\'s What\'s new tells him about bonus tasks', news.includes('bonus'), news);
  await A(pg, () => window.__ab.goRewards()); await pg.waitForSelector('[data-task="1"]', { timeout: 8000 });
  const rw = await A(pg, () => { const r = window.__ab.rw('p1'); return { extra: r.extra, earned: r.earned, sum: r.app + r.dayPts + r.marks + r.extra + r.bonus }; });
  check('B6: his bonus tasks count 2,000 (a removed one, one after the season and his brother\'s are left out)', rw.extra === 2000, rw);
  check('B7: they are part of his trip points', rw.earned === rw.sum && rw.earned >= 2000, rw);
  const card = await pg.locator('[data-screen-label="Rewards"]').innerText();
  check('B8: the Rewards tab shows Bonus tasks 2,000 and both pages, newest first, and nothing removed', /Bonus tasks\s*2,000/.test(card) && card.indexOf('Hindi page 2') > -1 && card.indexOf('Hindi page 2') < card.indexOf('Hindi page 1') && !/a removed one|after the season/.test(card), card.slice(0, 400));
  const task = await pg.locator('[data-task="1"]').innerText();
  check('B9: the week\'s task stays on the Rewards tab after the pop-up is closed', /This week/.test(task) && /page 2/.test(task) && !/Next week|Last week/.test(task), task);
  const before = JSON.stringify(S.db.get('rewards/bonus'));
  await A(pg, () => new Promise(r => { try { Promise.resolve(window.__ab.state.db.doc('rewards/bonus').set({ items: [] })).then(r, r); } catch (e) { r(); } }));
  await pg.waitForTimeout(400);
  check('B10: player 1 cannot write the bonus row', JSON.stringify(S.db.get('rewards/bonus')) === before && S.db.denied.some(d => d.by === 'p1' && d.k === 'rewards/bonus'), S.db.denied);

  /* player 2: none of it */
  const c2 = await context(b, { time: T, seed: { ab_seen_ver: '2.21' } }); const pg2 = await c2.newPage(); pg2.on('pageerror', e => errs.push(String(e)));
  await pg2.goto(S.url); await signIn(pg2, 'two'); await A(pg2, () => window.__ab.state.annOn && window.__ab.closeAnn()); await pg2.waitForTimeout(1500);
  await A(pg2, () => window.__ab.goRewards()); await pg2.waitForTimeout(900);
  const r2 = await A(pg2, () => ({ extra: window.__ab.rw('p2').extra, news: window.__ab.whatsNew().map(x => x.key), task: !!document.querySelector('[data-task="1"]'), rows: !!document.querySelector('[data-bonus-rows="1"]'), line: /Bonus tasks/.test(document.querySelector('[data-screen-label="Rewards"]').innerText) }));
  check('B11: player 2 gets no bonus line, list, task card or What\'s new item', r2.extra === 0 && !r2.task && !r2.rows && !r2.line && !r2.news.includes('bonus'), r2);

  /* v2.23: Later on the first ask brings the next one at once */
  const LONG = Array.from({ length: 7 }, (_, i) => 'Item ' + (i + 1) + ': a long line of news that wraps onto two or three lines on a small phone, like the welcome card.');
  S.db.put('asks/p2', { id: 'w-a', title: 'Welcome A', text: 'first card', items: LONG, yes: 'Got it A', next: [{ id: 'w-b', title: 'Welcome B', text: 'second card', items: ['two'], yes: 'Got it B' }] });
  const c3 = await context(b, { time: T, width: 360, height: 640 }); const pg3 = await c3.newPage(); pg3.on('pageerror', e => errs.push(String(e)));
  await pg3.goto(S.url); await signIn(pg3, 'two'); await openAsk(pg3); await pg3.waitForTimeout(300);
  const f3 = await A(pg3, () => window.__ab.state.ask && window.__ab.state.ask.id);
  const fit = await A(pg3, () => { const d = document.querySelector('[data-ask="1"]'), t = document.getElementById('askTitle').getBoundingClientRect(); const tall = d.scrollHeight > d.clientHeight;
    d.scrollTop = d.scrollHeight; const y = [...d.querySelectorAll('button')].find(x => /Got it A/.test(x.textContent)).getBoundingClientRect(); return { tall, titleTop: Math.round(t.top), yesBottom: Math.round(y.bottom), vh: innerHeight }; });
  check('B19: on a 360 x 640 phone a long ask starts at its title and scrolls down to its button (v2.23)', fit.tall && fit.titleTop >= 0 && fit.yesBottom <= fit.vh, fit);
  await pg3.getByRole('button', { name: 'Later' }).click(); await pg3.waitForTimeout(300);
  const n3 = await A(pg3, () => ({ on: window.__ab.state.askOn, id: window.__ab.state.ask && window.__ab.state.ask.id }));
  await pg3.getByRole('button', { name: 'Got it B' }).click(); await pg3.waitForTimeout(600);
  const e3 = await A(pg3, () => window.__ab.state.askOn), p2row = S.db.get('players/p2') || {};
  check('B18: Later on the first ask brings the next at once; after it nothing more pops up, and only the second is saved as done', f3 === 'w-a' && n3.on && n3.id === 'w-b' && !e3 && (p2row.asksDone || []).includes('w-b') && !(p2row.asksDone || []).includes('w-a'), { f3, n3, e3, done: p2row.asksDone });

  /* Dad: add and remove */
  const cd = await context(b, { time: T }); const pd = await cd.newPage(); pd.on('pageerror', e => errs.push(String(e)));
  await pd.goto(S.url); await signIn(pd, 'dad'); await pd.waitForTimeout(800);
  await A(pd, () => window.__ab.goRewards()); await pd.waitForSelector('[data-bonus="1"]', { timeout: 8000 });
  await pd.locator('[data-bonus-add="1"]').click(); await pd.waitForTimeout(300);
  const t1 = await A(pd, () => window.__ab.state.toast);
  check('B12: Add with nothing typed says why and saves nothing', /what the bonus is for/.test(t1 || '') && S.db.get('rewards/bonus').items.length === 5, t1);
  await pd.getByLabel('Bonus: what for').fill('Hindi page 3 · 8/10'); await pd.locator('[data-bonus-add="1"]').click(); await pd.waitForTimeout(800);
  const row = S.db.get('rewards/bonus'), added = (row.items || []).find(x => x.t === 'Hindi page 3 · 8/10');
  check('B13: Dad adds 1,000 for player 1 and the earlier items stay', !!added && added.p === 'p1' && added.pts === 1000 && added.by === 'dad' && added.d === '2026-12-22' && row.items.length === 6, row.items);
  const dadLine = await pd.locator('[data-screen-label="Rewards"]').innerText();
  check('B14: Dad\'s line for player 1 shows bonus tasks 3,000', /bonus tasks 3,000/.test(dadLine), dadLine.slice(0, 400));
  await reload(pg, 'p1'); const afterAdd = await extraOf(pg, 'p1');
  const del = pd.locator('[data-bonus-del="' + added.id + '"]'); await del.click(); await pd.waitForTimeout(250);
  const armed = await del.innerText(); const stillThere = !!(S.db.get('rewards/bonus').items.find(x => x.id === added.id && !x.del));
  await del.click(); await pd.waitForTimeout(800);
  const gone = S.db.get('rewards/bonus').items.find(x => x.id === added.id);
  check('B15: removing takes two taps and keeps the item, marked removed', /Sure/.test(armed) && stillThere && !!gone && gone.del === true, { armed, gone });
  await reload(pg, 'p1'); const afterDel = await extraOf(pg, 'p1');
  check('B16: player 1\'s device follows: 3,000 after the add, 2,000 after the remove', afterAdd === 3000 && afterDel === 2000, { afterAdd, afterDel });

  check('B17: no other write was refused', S.db.denied.filter(d => !(d.by === 'p1' && d.k === 'rewards/bonus')).length === 0, S.db.denied);
  await c1.close(); await c2.close(); await c3.close(); await cd.close(); await S.close(); await b.close();
  check('no page errors', errs.length === 0, errs.slice(0, 5));
  summary('bonus points and the queue of asks (v2.22–v2.23)');
})().catch(e => { console.error(e); process.exit(1); });
