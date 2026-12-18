/* renders each sound offline (same notes and envelope as the app) and checks it is audible, short and does not clip */
const { chromium, server, context, open, pick, check, summary, A } = require('./h');
(async () => {
  const b = await chromium.launch(); const errs = []; const S = await server('local');
  const c = await context(b, { time: '2026-12-17T18:00:00+05:30' }); const pg = await open(c, S.url, errs); await pick(pg, 'p1');
  const r = await pg.evaluate(async () => { const out = {};
    for (const kind of ['go', 'good', 'half', 'bad', 'sting', 'pair', 'done', 'gold']) { const N = __ab.sndNotes(kind), len = Math.max(...N.map(n => n[1] + n[2])) + 0.1, ac = new OfflineAudioContext(1, Math.ceil(44100 * len), 44100), m = ac.createGain(); m.gain.value = 0.9; m.connect(ac.destination);
      N.forEach(([f, at, dur, type, vol]) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, at); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, at + dur); o.connect(g); g.connect(m); o.start(at); o.stop(at + dur + 0.03); });
      const buf = await ac.startRendering(), d = buf.getChannelData(0); let peak = 0, sq = 0; for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > peak) peak = v; sq += v * v; }
      out[kind] = { len: +len.toFixed(2), peak: +peak.toFixed(3), rms: +Math.sqrt(sq / d.length).toFixed(4) }; }
    return out; });
  console.log(JSON.stringify(r));
  Object.keys(r).forEach(k => check(k + ': audible, under 1.4 s, no clipping (peak ' + r[k].peak + ')', r[k].peak > 0.15 && r[k].peak < 0.6 && r[k].len <= 1.4 && r[k].rms > 0.004, r[k]));
  check('unknown sound name is ignored', await A(pg, () => { __ab.snd('nope'); return true; }));
  await c.close(); await S.close(); await b.close(); check('no page errors', errs.length === 0, errs); summary('sound waveforms');
})().catch(e => { console.error(e); process.exit(1); });
