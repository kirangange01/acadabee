/* Generates the Android wrapper project (a Trusted Web Activity) for AcadaBee with Bubblewrap's own generator.
   Usage:  AB_SITE=<folder with the site (the main branch)> node gen.js <output folder> [host] [start path]
   Examples:
     AB_SITE=../../site node gen.js ..                        today's address: kirangange01.github.io/acadabee/
     AB_SITE=../../site node gen.js .. acadabee.com /         after the move to acadabee.com
   AB_VERSION (like 2.3) and AB_VERSION_CODE (a whole number that must go up with every upload to Google Play) set the version.
   The icons and the web manifest are read from the site folder, so no network is needed.
   The output folder is replaced, apart from .git, .github, tools, README.md and .gitignore. */
const path = require('path'), fs = require('fs'), http = require('http');
const { TwaManifest, TwaGenerator, ConsoleLog } = require('@bubblewrap/core');
const SITE = process.env.AB_SITE; if (!SITE || !fs.existsSync(path.join(SITE || '', 'manifest.webmanifest'))) { console.error('Set AB_SITE to the folder that holds the site (index.html, manifest.webmanifest, icon-512.png).'); process.exit(1); }
const out = path.resolve(process.argv[2] || 'project'), host = process.argv[3] || 'kirangange01.github.io', start = process.argv[4] || '/acadabee/';
(async () => {
  const web = JSON.parse(fs.readFileSync(path.join(SITE, 'manifest.webmanifest'), 'utf8'));
  /* a tiny local server for the icons and the web manifest */
  const srv = http.createServer((q, r) => { const f = path.join(SITE, path.basename(q.url.split('?')[0])); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.png') ? 'image/png' : 'application/manifest+json' }); fs.createReadStream(f).pipe(r); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const local = 'http://127.0.0.1:' + srv.address().port + '/';
  const live = 'https://' + host + start;
  const twa = new TwaManifest({
    packageId: 'com.acadabee.app', host, name: web.name, launcherName: web.short_name, display: 'standalone', orientation: 'portrait',
    themeColor: web.theme_color, themeColorDark: web.theme_color, navigationColor: web.background_color, navigationColorDark: web.background_color,
    navigationDividerColor: web.background_color, navigationDividerColorDark: web.background_color, backgroundColor: web.background_color,
    enableNotifications: false, startUrl: start, iconUrl: local + 'icon-512.png', maskableIconUrl: local + 'icon-512.png',
    splashScreenFadeOutDuration: 300, signingKey: { path: './android.keystore', alias: 'android' }, appVersion: process.env.AB_VERSION || '2.2', appVersionCode: +(process.env.AB_VERSION_CODE || 220),
    shortcuts: [], generatorApp: 'bubblewrap-core', webManifestUrl: local + 'manifest.webmanifest', fallbackType: 'customtabs', features: {},
    alphaDependencies: { enabled: false }, enableSiteSettingsShortcut: true, isChromeOSOnly: false, isMetaQuest: false, fullScopeUrl: live,
    minSdkVersion: 24, fingerprints: [], additionalTrustedOrigins: [], retainedBundles: []
  });
  const err = twa.validate(); if (err) throw new Error('twa manifest: ' + err);
  const keep = new Set(['.git', '.github', 'tools', 'README.md', '.gitignore']); fs.mkdirSync(out, { recursive: true }); for (const f of fs.readdirSync(out)) if (!keep.has(f)) fs.rmSync(path.join(out, f), { recursive: true, force: true });
  await new TwaGenerator().createTwaProject(out, twa, new ConsoleLog('gen'));
  /* the saved settings point at the live icons, so the project can be regenerated anywhere */
  /* the generator wrote the local address of the web manifest into the build file: put the live one back */
  const bg = path.join(out, 'app/build.gradle'); let g = fs.readFileSync(bg, 'utf8'); if (!g.includes(local + 'manifest.webmanifest')) throw new Error('web manifest address not found in build.gradle'); g = g.split(local + 'manifest.webmanifest').join(live + 'manifest.webmanifest'); fs.writeFileSync(bg, g);
  /* jcenter is retired: Maven Central has everything the build needs */
  const rb = path.join(out, 'build.gradle'); let r = fs.readFileSync(rb, 'utf8'); if ((r.match(/jcenter\(\)/g) || []).length !== 2) throw new Error('unexpected repositories in build.gradle'); fs.writeFileSync(rb, r.replace(/jcenter\(\)/g, 'mavenCentral()'));
  twa.iconUrl = live + 'icon-512.png'; twa.maskableIconUrl = live + 'icon-512.png'; twa.webManifestUrl = new URL(live + 'manifest.webmanifest'); await twa.saveToFile(path.join(out, 'twa-manifest.json'));
  console.log('generated in', out); srv.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
