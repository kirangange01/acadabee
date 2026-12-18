/* v2.2: the install card (Android and computers get a button, iPhones get the two taps), and the manifest */
const fs = require('fs'); const { chromium, server, context, open, pick, check, summary, A } = require('./h');
const ROOT = process.env.AB_ROOT || require('path').resolve(__dirname, '..', '..', 'site');
(async () => {
  const b = await chromium.launch(); const errs = []; const S = await server('local');
  /* ---------- manifest ---------- */
  const m = JSON.parse(fs.readFileSync(ROOT + '/manifest.webmanifest', 'utf8'));
  check('manifest: name, start, scope, standalone, colours', m.name === 'AcadaBee' && m.short_name === 'AcadaBee' && m.start_url === './' && m.scope === './' && m.display === 'standalone' && /^#[0-9A-F]{6}$/i.test(m.theme_color) && /^#[0-9A-F]{6}$/i.test(m.background_color), m);
  const icons = m.icons || []; const has = (size, purpose) => icons.some(i => i.sizes === size && i.purpose === purpose && i.type === 'image/png' && fs.existsSync(ROOT + '/' + i.src));
  check('manifest: 192 and 512 icons, each as "any" and as "maskable", files exist', has('192x192', 'any') && has('512x512', 'any') && has('192x192', 'maskable') && has('512x512', 'maskable'), icons);
  const dim = f => { const d = fs.readFileSync(ROOT + '/' + f); return d.readUInt32BE(16) + 'x' + d.readUInt32BE(20); };
  check('manifest: the icon files really are 192 and 512 pixels', dim('icon-192.png') === '192x192' && dim('icon-512.png') === '512x512', [dim('icon-192.png'), dim('icon-512.png')]);
  /* ---------- Android / computer: the browser offers an install ---------- */
  let c = await context(b, { time: '2026-12-17T18:00:00+05:30' }); let pg = await open(c, S.url, errs);
  check('no offer from the browser yet: no install card', await pg.locator('[data-install="1"]').count() === 0);
  await pg.evaluate(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); window.__prompted = 0; e.prompt = () => { window.__prompted++; }; e.userChoice = Promise.resolve({ outcome: 'accepted' }); window.__ev = e; window.dispatchEvent(e); });
  await pg.waitForSelector('[data-install="1"]');
  const card = pg.locator('[data-install="1"]').first(); const t1 = await card.innerText();
  check('the browser\'s own banner is held back and the app shows its card with an Install button', (await pg.evaluate(() => window.__ev.defaultPrevented)) && /Put AcadaBee on this home screen/.test(t1) && /starts even without internet/.test(t1) && await pg.locator('[data-install-go="1"]').count() === 1, t1);
  const box = await card.boundingBox(); check('the card fits the phone screen width', box.x >= 0 && box.x + box.width <= 390 && box.width > 300, box);
  await pg.locator('[data-install-go="1"]').first().click(); await pg.waitForTimeout(200);
  check('tapping Install opens the browser\'s install prompt, then the card goes away', (await pg.evaluate(() => window.__prompted)) === 1 && await pg.locator('[data-install="1"]').count() === 0 && /Installing AcadaBee/.test(await pg.evaluate(() => document.body.innerText)));
  /* shown in Profile too; "Not now" hides it for a week */
  await pg.evaluate(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = () => {}; e.userChoice = Promise.resolve({ outcome: 'dismissed' }); window.dispatchEvent(e); });
  await pick(pg, 'p1'); await A(pg, () => __ab.goProfile()); await pg.waitForSelector('[data-screen-label="Profile"]');
  check('Profile shows the install card too', await pg.locator('[data-screen-label="Profile"] [data-install="1"]').count() === 1);
  await pg.locator('[data-screen-label="Profile"] [data-install="1"] button', { hasText: 'Not now' }).click(); await pg.waitForTimeout(150);
  check('"Not now" hides the card', await pg.locator('[data-install="1"]').count() === 0);
  await c.clock.setFixedTime(new Date('2026-12-23T18:00:00+05:30')); await A(pg, () => __ab.forceUpdate()); await pg.waitForTimeout(100);
  check('…still hidden 6 days later', await pg.locator('[data-install="1"]').count() === 0);
  await c.clock.setFixedTime(new Date('2026-12-25T18:00:00+05:30')); await A(pg, () => __ab.forceUpdate()); await pg.waitForTimeout(100);
  check('…and back after a week', await pg.locator('[data-install="1"]').count() === 1);
  /* installed: appinstalled clears it */
  await pg.evaluate(() => window.dispatchEvent(new Event('appinstalled'))); await pg.waitForTimeout(150);
  check('once installed the card is gone', await pg.locator('[data-install="1"]').count() === 0);
  await c.close();
  /* ---------- running from the home screen: never shown ---------- */
  c = await context(b, { time: '2026-12-17T18:00:00+05:30' }); pg = await c.newPage();
  await pg.addInitScript(() => { const mm = window.matchMedia.bind(window); window.matchMedia = q => /display-mode:\s*standalone/.test(q) ? { matches: true, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} } : mm(q); });
  await pg.goto(S.url); await pg.waitForFunction(() => window.__ab && __ab.state.ready);
  await pg.evaluate(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = () => {}; e.userChoice = Promise.resolve({}); window.dispatchEvent(e); }); await pg.waitForTimeout(200);
  check('opened from the home screen (standalone): no install card', (await pg.evaluate(() => matchMedia('(display-mode: standalone)').matches)) && await pg.locator('[data-install="1"]').count() === 0);
  await c.close();
  /* ---------- iPhone: no button, the two taps instead ---------- */
  c = await b.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Kolkata', serviceWorkers: 'block', userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
  await c.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort()); pg = await c.newPage(); pg.on('pageerror', e => errs.push(String(e))); await pg.goto(S.url); await pg.waitForFunction(() => window.__ab && __ab.state.ready);
  await pg.waitForSelector('[data-install="1"]'); const ti = await pg.locator('[data-install="1"]').first().innerText();
  check('iPhone: the card explains Share, then "Add to Home Screen", with no Install button', /Tap the Share button, then “Add to Home Screen”/.test(ti) && await pg.locator('[data-install-go="1"]').count() === 0, ti);
  await c.close(); await S.close(); await b.close();
  check('no page errors', errs.length === 0, errs.slice(0, 5));
  summary('install card and manifest (v2.2)');
})().catch(e => { console.error(e); process.exit(1); });
