/* The Website Studio (studio.html, 24 Dec 2026): the founders' brief for AcadaBee's own website, 16 picks on a phone.
   - nobody signed in: the brief goes out by WhatsApp or copy, and nothing is written to the hive;
   - a player signed in: it is saved as the note notes/webbrief-<player>, replaced when sent again, and the app's Notes show it;
   - Dad: a preview, nothing saved;
   - the service worker never shows the app in place of another page of the site, however slow the connection.
   Runs against the stand-in hive; no real account is touched. */
const { chromium, server, context, signIn, closePopups, check, summary, A } = require('./h');
(async () => {
  const b = await chromium.launch(); const errs = [];
  const S = await server('db'); const T = '2026-12-24T17:00:00+05:30'; S.db.now = () => Date.parse(T);
  const STUDIO = S.url + 'studio.html';
  let quiet = false; /* the browser's own error page (an offline address that was never saved) can't be read by the test's start-up script: not the site's error */
  const watch = pg => { pg.on('pageerror', e => { if (!quiet) errs.push(String(e)); }); pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errs.push(m.text()); }); return pg; };
  const openStudio = async c => { const pg = watch(await c.newPage()); await pg.goto(STUDIO, { waitUntil: 'load' }); await pg.waitForSelector('#screen h1, #screen h2'); return pg; };
  const tap = (pg, id) => pg.locator('#screen [data-pick="' + id + '"]').click();
  const go = (pg, act) => pg.locator('#screen [data-go="' + act + '"]').click();
  const head = pg => pg.locator('#screen h1, #screen h2').first().innerText();
  const pressed = pg => pg.evaluate(() => [...document.querySelectorAll('#screen [data-pick][aria-pressed="true"]')].map(x => x.getAttribute('data-pick')));
  const fits = pg => pg.evaluate(() => document.scrollingElement.scrollWidth <= window.innerWidth + 1);
  const briefs = () => [...S.db.rows.keys()].filter(k => /\|notes\/webbrief-/.test(k));

  /* ---------- nobody signed in, on a 360 x 640 phone ---------- */
  const c0 = await context(b, { time: T, width: 360, height: 640 }); await c0.grantPermissions(['clipboard-read', 'clipboard-write']);
  let pg = await openStudio(c0);
  const intro = await pg.locator('#screen').innerText();
  check('W1: the start screen says what this is: 16 quick picks, about 5 minutes, for the founders', /Design the AcadaBee website/.test(intro) && /16 quick picks/.test(intro) && /About 5 minutes/.test(intro) && /For the founders/i.test(intro) && await fits(pg), intro.slice(0, 200));
  await go(pg, 'start');
  const looks = await pg.locator('#screen .look').count(); await tap(pg, 'arcade'); await tap(pg, 'night');
  check('W2: pick 1 shows four looks with a preview each, one can be chosen, and it fits the phone', (await head(pg)) === 'Pick the look' && looks === 4 && (await pressed(pg)).join() === 'night' && await fits(pg), await pressed(pg));
  await pg.fill('#t_lookNote', 'more orange'); await go(pg, 'next'); await tap(pg, 'kids'); await go(pg, 'next');
  await tap(pg, 'fun'); await tap(pg, 'cool'); await tap(pg, 'epic'); await tap(pg, 'calm'); await pg.waitForTimeout(150);
  const feel = await pressed(pg), count = await pg.locator('#count').innerText(), toast = await pg.locator('#toast').innerText();
  check('W3: "Pick 3 words" stops at 3 and says how to swap', feel.join() === 'fun,cool,epic' && /3 of 3/.test(count) && /Tap one to swap/.test(toast), { feel, count, toast });
  await go(pg, 'next'); await tap(pg, 'kids'); await pg.fill('#t_lineOwn', 'Bee smart. Play hard.');
  check('W4: typing your own big line makes it the answer', (await pressed(pg)).length === 0 && (await pg.evaluate(() => window.__studio.answers().line)) === 'own');
  await go(pg, 'next'); for (const x of ['map', 'gold', 'rewards']) await tap(pg, x); await go(pg, 'next');
  await tap(pg, 'map'); await go(pg, 'next'); await tap(pg, 'talks'); await pg.fill('#t_beeName', 'Buzz'); await go(pg, 'next');
  await tap(pg, 'three'); await go(pg, 'next'); await tap(pg, 'hive'); await go(pg, 'next');
  await tap(pg, 'free'); await tap(pg, 'kid'); await go(pg, 'next'); await tap(pg, 'nick'); await pg.fill('#t_nicknames', 'Captain Bee and Professor Ray'); await go(pg, 'next');
  await tap(pg, 'books'); await tap(pg, 'club'); await pg.fill('#t_firstSchool', 'Our school'); await go(pg, 'next');
  const pagesOn = (await pressed(pg)).length; await tap(pg, 'news'); await tap(pg, 'merch');
  check('W5: the menu starts with all 12 pages on, and a tap switches one off', pagesOn === 12 && (await pressed(pg)).length === 10 && await fits(pg), pagesOn);
  await go(pg, 'next'); await tap(pg, 'some'); await go(pg, 'next'); await tap(pg, 'boring'); await tap(pg, 'babyish'); await pg.fill('#t_loves', 'A game I play'); await go(pg, 'next');
  await tap(pg, 'logo'); await tap(pg, 'video'); await go(pg, 'next');
  const rev = await pg.locator('#screen .rev button').allInnerTexts(); const row = t => (rev.find(x => x.toUpperCase().startsWith(t.toUpperCase())) || '');
  check('W6: after pick 16 comes "Check your brief", one line per pick, in his own words',
    (await head(pg)) === 'Check your brief' && rev.length === 16 && /Kids like me/.test(row('Talks to')) && /Night Hive \(Note: more orange\)/.test(row('Look')) && /"Bee smart\. Play hard\."/.test(row('Big line')) && /Fun, Cool, Epic/.test(row('Feel')) &&
    /Founder nicknames \(Nicknames: Captain Bee and Professor Ray\)/.test(row('Founders')) && /Drop What's new, Merch \(coming soon\)/.test(row('Pages')) && /The logo, A video trailer/.test(row("I'll make")) && await fits(pg), rev);
  await pg.reload({ waitUntil: 'load' }); await pg.waitForSelector('#screen h2');
  check('W7: a break loses nothing: after a reload the brief is still there, at the same place', (await head(pg)) === 'Check your brief' && /Night Hive/.test(await pg.locator('#screen .rev').innerText()));
  await pg.locator('#screen [data-jump="2"]').click(); await tap(pg, 'epic'); await tap(pg, 'calm'); const navEdit = await pg.locator('#screen .nav').innerText(); await go(pg, 'review');
  check('W8: a tap on a line opens that pick, and "Done" comes back to the brief with the change', /Done/.test(navEdit) && /Fun, Cool, Calm/.test(await pg.locator('#screen .rev').innerText()), navEdit);
  await pg.fill('#t_extra', 'A hall of fame'); await go(pg, 'send'); await pg.waitForSelector('#wa');
  const href = await pg.locator('#wa').getAttribute('href'), msg = decodeURIComponent(href.replace('https://wa.me/?text=', '')), shown = await pg.locator('#sum').innerText();
  check('W9: with nobody signed in, the brief goes to Dad by WhatsApp: the link carries every pick', href.startsWith('https://wa.me/?text=') && href.length < 4000 && /^AcadaBee website brief, from a founder\n1\. Look: Night Hive/.test(msg) &&
    /\n2\. Talks to: Kids like me\n/.test(msg) && /\n16\. I'll make: The logo, A video trailer\nAlso: A hall of fame$/.test(msg) && msg.split('\n').length === 18 && msg === shown && /One more tap/.test(await head(pg)), { len: href.length, msg: msg.slice(0, 160) });
  await go(pg, 'copy'); await pg.waitForTimeout(200);
  check('W10: "Copy my brief" puts the same text on the clipboard', (await pg.evaluate(() => navigator.clipboard.readText())) === msg);
  check('W11: nothing was written to the hive', briefs().length === 0 && S.db.writes.length === 0, S.db.writes);
  await c0.close();

  /* ---------- player 1, signed in to AcadaBee on this device ---------- */
  const c1 = await context(b, { time: T, width: 360, height: 640 }); const app = watch(await c1.newPage()); await app.goto(S.url); await signIn(app, 'one'); await closePopups(app);
  pg = await openStudio(c1); await pg.waitForFunction(() => /Hi Ann!/.test(document.getElementById('screen').innerText), null, { timeout: 8000 });
  check('W12: a signed-in player is greeted by first name and title', /For the Chief Design Officer/i.test(await pg.locator('#screen').innerText()));
  await go(pg, 'start'); await tap(pg, 'night'); await go(pg, 'next'); await go(pg, 'skip'); for (let i = 0; i < 14; i++) await go(pg, 'next');
  await go(pg, 'send'); await pg.waitForSelector('#wa');
  let note = S.db.get('notes/webbrief-p1') || {};
  check('W13: his brief is saved to the hive as his own note', /Brief sent/.test(await head(pg)) && (await pg.locator('#screen .ok').count()) === 1 && note.id === 'webbrief-p1' && note.p === 'p1' && note.by === 'Ann' && note.kind === 'idea' && note.about === 'Website' &&
    note.done === false && /^AcadaBee website brief, from Ann, Chief Design Officer · 1\. Look: Night Hive · 2\. Talks to: Claude picks · 3\. Feel: Claude picks/.test(note.text) && note.brief && note.brief.answers.look === 'night' && note.brief.answers.pages.length === 12, note);
  await go(pg, 'edit'); await pg.locator('#screen [data-jump="0"]').click(); await tap(pg, 'sunny'); await go(pg, 'review'); await go(pg, 'send'); await pg.waitForSelector('#wa');
  note = S.db.get('notes/webbrief-p1') || {};
  check('W14: sending again replaces the same note', briefs().length === 1 && note.brief.answers.look === 'sunny' && /1\. Look: Sunny Sky/.test(note.text), briefs());
  await app.reload({ waitUntil: 'load' }); await app.waitForFunction(() => window.__ab && window.__ab.state.ready && window.__ab.state.player === 'p1'); await closePopups(app);
  await A(app, () => window.__ab.goNotes()); await app.waitForTimeout(400);
  check('W15: the app shows the brief among his notes', await A(app, () => window.__ab.notesAll().some(n => n.id === 'webbrief-p1')) && /AcadaBee website brief/.test(await app.locator('body').innerText()));
  await c1.close();

  /* ---------- Dad: sees the note in the app; in the Studio he only previews ---------- */
  const cd = await context(b, { time: T }); const dapp = watch(await cd.newPage()); await dapp.goto(S.url); await signIn(dapp, 'dad'); await dapp.waitForTimeout(500);
  check('W16: Dad finds the brief as a new note from player 1', await A(dapp, () => window.__ab.notesAll().some(n => n.id === 'webbrief-p1' && n.p === 'p1') && window.__ab.newNotesForDad().some(n => n.id === 'webbrief-p1')));
  pg = await openStudio(cd); await pg.waitForSelector('#preview .note');
  await go(pg, 'start'); await tap(pg, 'treasure'); for (let i = 0; i < 16; i++) await go(pg, 'next'); const w0 = S.db.writes.length; await go(pg, 'send'); await pg.waitForSelector('#wa');
  check('W17: Dad\'s sign-in is a preview: he can tap through, and nothing is saved', /Dad's preview/.test(await pg.locator('#preview').innerText()) && /nothing was saved/.test(await pg.locator('#screen').innerText()) && S.db.writes.length === w0 && briefs().length === 1 && !S.db.get('notes/webbrief-dad'));
  check('W18: no write was refused', S.db.denied.length === 0, S.db.denied);
  await cd.close();

  /* ---------- the service worker and the site's other pages ---------- */
  const cs = await context(b, { sw: 'allow' }); const sp = watch(await cs.newPage()); await sp.goto(S.url); await signIn(sp, 'one');
  await sp.evaluate(async () => { await navigator.serviceWorker.ready; for (let i = 0; i < 80 && !navigator.serviceWorker.controller; i++) await new Promise(x => setTimeout(x, 100)); });
  S.srv.slow = { '/studio.html': 5000 }; const t0 = Date.now(); await sp.goto(STUDIO, { waitUntil: 'load', timeout: 20000 }); const took = Date.now() - t0; S.srv.slow = null;
  const slow = await sp.evaluate(() => ({ title: document.title, studio: !!document.getElementById('screen'), app: !!window.__ab || !!document.getElementById('abGate') }));
  check('W19: on a slow connection (5 s) the Studio link still opens the Studio, not the app', took >= 4500 && slow.studio && !slow.app && /Website Studio/.test(slow.title), { took, slow });
  await sp.waitForSelector('#screen h1'); await sp.waitForTimeout(600);
  S.srv.offline = true; await cs.setOffline(true); await sp.reload({ waitUntil: 'domcontentloaded' });
  const off = await sp.evaluate(() => ({ title: document.title, studio: !!document.getElementById('screen') })).catch(() => ({}));
  check('W20: without internet, a Studio that was opened before starts from its saved copy', off.studio && /Website Studio/.test(off.title || ''), off);
  let other = 'error'; quiet = true; try { await sp.goto(S.url + 'school.html', { waitUntil: 'domcontentloaded', timeout: 45000 }); other = await sp.evaluate(() => (window.__ab || document.getElementById('abGate')) ? 'app' : document.title); } catch (e) { other = 'error'; }
  check('W21: without internet, a page never opened before is not replaced by the app', other !== 'app', other);
  S.srv.offline = false; await cs.setOffline(false); await sp.goto(S.url, { waitUntil: 'load' }); quiet = false; await sp.waitForFunction(() => window.__ab && window.__ab.state.ready, null, { timeout: 20000 });
  check('W22: the app itself still opens as before', await sp.evaluate(() => !!window.__ab && window.__ab.state.player === 'p1'));
  await cs.close(); await S.close(); await b.close();
  check('no page errors', errs.length === 0, errs.slice(0, 5));
  summary('Website Studio (24 Dec)');
})().catch(e => { console.error(e); process.exit(1); });
