/* Checks that need no browser: the files agree with each other, the content is well formed, and no family names are in the public files.
   The names to look for are never written in this file: pass them as AB_BANNED="name1,name2" (see the private runbook). */
const fs = require('fs'), path = require('path'), cp = require('child_process');
const { check, summary } = require('./h');
const ROOT = process.env.AB_ROOT || require('path').resolve(__dirname, '..', '..', 'site');
const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
(async () => {
  const idx = rd('index.html'), sw = rd('sw.js'), site = rd('site.js'), lib = rd('acadabee-lib.js');
  /* ---- syntax ---- */
  const comp = idx.slice(idx.search(/<script type="text\/x-dc"[^>]*>/)).replace(/^<script[^>]*>/, ''); const compJs = comp.slice(0, comp.indexOf('</script>'));
  const tmp = path.join(require('os').tmpdir(), 'ab-component-check.js'); fs.writeFileSync(tmp, 'class DCLogic{}\nconst React={createRef(){return {}}};\n' + compJs);
  const syn = f => { try { cp.execFileSync('node', ['--check', f], { stdio: 'pipe' }); return true; } catch (e) { return String(e.stderr).slice(0, 300); } };
  check('syntax: the app component parses', syn(tmp) === true, syn(tmp));
  check('syntax: site.js and sw.js parse', syn(path.join(ROOT, 'site.js')) === true && syn(path.join(ROOT, 'sw.js')) === true);
  const D = await import(path.join(ROOT, 'acadabee-data.js')), L = await import(path.join(ROOT, 'acadabee-lib.js'));
  check('content: the data and library files load as modules', !!D.LESSONS && !!D.BANK && !!D.MATCH && typeof L.mergeProg === 'function');
  /* ---- template tags balance ---- */
  const cnt = re => (idx.match(re) || []).length;
  check('template: every <sc-if> and <sc-for> is closed', cnt(/<sc-if\b/g) === cnt(/<\/sc-if>/g) && cnt(/<sc-for\b/g) === cnt(/<\/sc-for>/g), [cnt(/<sc-if\b/g), cnt(/<\/sc-if>/g), cnt(/<sc-for\b/g), cnt(/<\/sc-for>/g)]);
  /* every {{ name }} in the template is a value the app provides somewhere (a typo would show as blank) */
  const tpl = idx.slice(idx.indexOf('<x-dc>'), idx.search(/<script type="text\/x-dc"/));
  const loopVars = new Set((tpl.match(/ as="(\w+)"/g) || []).map(s => s.slice(5, -1)));
  const used = [...new Set((tpl.match(/\{\{\s*([\w.]+)\s*\}\}/g) || []).map(s => s.replace(/[{}\s]/g, '')))].filter(n => !loopVars.has(n.split('.')[0]) && !/^(true|false)$/.test(n));
  const dyn = /o\[c\+"AvUrl"\]/.test(compJs) ? /^[zrd](AvUrl|NoAv|Prev|World|Name|Role)$/ : /^$/; /* the three player cards are filled in a loop */
  const missing = used.filter(n => !dyn.test(n) && !new RegExp('(?:o\\.' + n + '\\b|\\b' + n + '\\s*:|\\b' + n + '\\b\\s*[,}])').test(compJs));
  check('template: all ' + used.length + ' values used on screen are provided by the app', missing.length === 0, missing);
  /* ---- versions ---- */
  const ver = (lib.match(/APP_VERSION="([\d.]+)"/) || [])[1];
  const firstNew = (compJs.match(/whatsNew\(\)\{[^\n]*\n\s*\{v:([\d.]+)/) || [])[1];
  /* a version with nothing new for the boys (2.21: the ask with text boxes speaks for itself) has no "What's new" item, so the newest item may be older, never newer */
  check('version: library ' + ver + ' and the footer agree, and no "What\'s new" item is newer than the library', !!ver && !!firstNew && parseFloat(firstNew) <= parseFloat(ver) && idx.includes('AcadaBee v' + ver + ' · Season 1'), { ver, firstNew });
  /* ---- stamp and saved-file list ---- */
  const stamp = (idx.match(/window\.AB_V="([0-9a-f]{10})"/) || [])[1], swStamp = (sw.match(/const V = "([0-9a-f]{10})";/) || [])[1];
  check('stamp: index.html and sw.js carry the same build stamp', !!stamp && stamp === swStamp, { stamp, swStamp });
  const tags = (idx.match(/<script src="\.\/([^"]+)"/g) || []).map(s => s.replace(/<script src="\.\//, '').replace(/"$/, ''));
  check('stamp: all 6 script tags carry it', tags.length === 6 && tags.every(t => t.endsWith('?v=' + stamp)), tags);
  const core = eval(sw.slice(sw.indexOf('const CORE = ') + 13, sw.indexOf('];', sw.indexOf('const CORE = ')) + 1).replace(/q\b/g, JSON.stringify('?v=' + stamp)));
  const fonts = (idx.match(/url\(fonts\/[^)]+\)/g) || []).map(u => u.slice(4, -1));
  const want = ['./', ...tags, 'acadabee-lib.js?v=' + stamp, 'acadabee-data.js?v=' + stamp, 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', ...fonts];
  check('offline: the worker saves exactly the files the page loads', want.every(u => core.includes(u)) && core.length === want.length && core.every(u => u === './' || fs.existsSync(path.join(ROOT, u.split('?')[0]))), { core, want });
  check('offline: both the page and the app import the content files with the stamp', /import\(base \+ "acadabee-data\.js" \+ VQ\), import\(base \+ "acadabee-lib\.js" \+ VQ\)/.test(site) && /import\(base\+"acadabee-data\.js"\+VQ\),import\(base\+"acadabee-lib\.js"\+VQ\)/.test(compJs));
  check('fonts: 4 font files travel with the app, each with its licence, and the page asks no other site for anything', fonts.length === 4 && fonts.every(f => fs.existsSync(path.join(ROOT, f))) && fs.existsSync(path.join(ROOT, 'fonts/OFL-Fredoka.txt')) && fs.existsSync(path.join(ROOT, 'fonts/OFL-Nunito.txt'))
    && !/googleapis|gstatic|googletagmanager|google-analytics|cdn\.|unpkg|jsdelivr/i.test(idx + site + sw) && (idx.match(/<(?:script|link|img)[^>]+(?:src|href)="https?:[^"]+"/g) || []).length === 0, fonts);
  /* ---- questions ---- */
  let nq = 0, badQ = []; for (const p of ['p1', 'p2', 'dad']) for (const Lx of D.LESSONS[p]) for (const Q of (D.BANK[Lx.id] || [])) { nq++; if (!Q.q || !Array.isArray(Q.o) || Q.o.length < 2 || !(Q.a >= 0 && Q.a < Q.o.length) || !Q.why || !Q.hint || new Set(Q.o).size !== Q.o.length) badQ.push(Lx.id + ': ' + String(Q.q).slice(0, 40)); }
  check('questions: all ' + nq + ' have a question, distinct options, a valid answer, a clue and an explanation', badQ.length === 0, badQ.slice(0, 5));
  /* ---- match sets ---- */
  const prob = []; let pairs = 0; const boyIds = [...D.LESSONS.p1, ...D.LESSONS.p2].map(x => x.id);
  for (const id of boyIds) { const set = D.MATCH[id]; if (!set) { prob.push('no set: ' + id); continue; } if (set.length < 10) prob.push('short: ' + id);
    const ls = new Set(), rs = new Set(); for (const pr of set) { pairs++; if (!Array.isArray(pr) || pr.length !== 2) { prob.push('shape: ' + id); continue; } const [l, r] = pr, lk = l.trim().toLowerCase(), rk = r.trim().toLowerCase();
      if (!l || !r || l !== l.trim() || r !== r.trim()) prob.push('blank/space: ' + id + ' ' + l); if (ls.has(lk) || rs.has(rk)) prob.push('duplicate: ' + id + ' ' + l + ' | ' + r); if (ls.has(rk) || rs.has(lk)) prob.push('same text on both sides: ' + id + ' ' + l + ' | ' + r); ls.add(lk); rs.add(rk);
      if ([...l].length > 40) prob.push('left too long: ' + id + ' ' + l); if ([...r].length > 46) prob.push('right too long: ' + id + ' ' + r); if (/[{}]/.test(l + r)) prob.push('token: ' + id + ' ' + l); } }
  Object.keys(D.MATCH).forEach(id => { if (!boyIds.includes(id)) prob.push('unknown island: ' + id); });
  check('match: all ' + boyIds.length + ' islands have a set (' + pairs + ' pairs), unique on both sides, short enough for a phone tile', prob.length === 0 && boyIds.length >= 30 && Object.keys(D.MATCH).length === boyIds.length, prob.slice(0, 6));
  /* the Hindi word list is unchanged in shape */
  check('match: the Hindi word list is intact (' + D.WORDS.length + ' words)', D.WORDS.length >= 700 && D.WORDS.every(w => w.h && w.e && w.c));
  /* ---- manifest ---- */
  let man = null; try { man = JSON.parse(rd('manifest.webmanifest')); } catch (e) {}
  check('manifest: valid JSON with icons', !!man && Array.isArray(man.icons) && man.icons.length >= 2);
  /* ---- privacy: no family names in any public file ---- */
  const banned = (process.env.AB_BANNED || '').split(',').map(s => s.trim()).filter(Boolean);
  const files = cp.execFileSync('git', ['-C', ROOT, 'ls-files', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' }).split('\n').filter(Boolean);
  if (!banned.length) check('privacy: the names list was given (set AB_BANNED)', false, 'AB_BANNED is empty');
  else { const hits = []; for (const f of files) { let t; try { t = fs.readFileSync(path.join(ROOT, f)); } catch (e) { continue; } const s = t.toString('utf8').toLowerCase(), s2 = t.toString('latin1').toLowerCase(); banned.forEach((w, i) => { if (s.includes(w.toLowerCase()) || s2.includes(w.toLowerCase())) hits.push(f + ' (name ' + (i + 1) + ')'); }); if (banned.some(w => f.toLowerCase().includes(w.toLowerCase()))) hits.push('file name ' + f); }
    check('privacy: none of the ' + banned.length + ' family names appears in the ' + files.length + ' public files or their names', hits.length === 0, hits.slice(0, 8)); }
  /* commit messages are public too: check every commit that is not pushed yet (or the last one, when the branch has no upstream) */
  let msgs = ''; try { msgs = cp.execFileSync('git', ['-C', ROOT, 'log', '--format=%s%n%b', '@{upstream}..HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { try { msgs = cp.execFileSync('git', ['-C', ROOT, 'log', '-1', '--format=%s%n%b'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e2) { msgs = ''; } }
  check('privacy: no family name in the message of any commit that is not pushed yet', banned.length > 0 && !banned.some(w => msgs.toLowerCase().includes(w.toLowerCase())));
  check('privacy: names are only ever tokens in the content', /\{Z\}/.test(rd('acadabee-data.js')) && /\{R\}/.test(rd('acadabee-data.js')));
  /* no secrets: only the publishable key may be in config.js */
  const cfg = rd('config.js'); const mine = files.filter(f => !f.startsWith('vendor/')).map(f => { try { return fs.readFileSync(path.join(ROOT, f), 'utf8'); } catch (e) { return ''; } }).join('\n'); /* vendor/ is the Supabase and React libraries, unchanged */
  check('secrets: no secret key, service-role key, password or keystore in the public files', !/sb_secret_|service_role|BEGIN (RSA |EC )?PRIVATE KEY|storepass|keystore\.jks/i.test(mine) && !files.some(f => /\.(jks|keystore|p12|pem)$/i.test(f)) && /sb_publishable_|eyJ/.test(cfg) === /supabaseKey/.test(cfg), files.filter(f => /\.(jks|keystore|p12|pem)$/i.test(f)));
  summary('static checks');
})().catch(e => { console.error(e); process.exit(1); });
