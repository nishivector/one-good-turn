// Plays the whole game from the title with a real key. usage: node play.cjs [phone|desktop] [port]
// The driver in bot.mjs looks at copies of the game and says when to hold; nothing is skipped, slowed or set.
const { open } = require('./lab.cjs'); const mode = process.argv[2] || 'phone', port = +process.argv[3] || 8431, shots = process.env.SHOTS, sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const phone = mode === 'phone', lab = await open('', { port, viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 720 }, touch: phone }), { page } = lab;
  if (process.env.FONT) { const b = require('fs').readFileSync(process.env.FONT).toString('base64'); await page.evaluate(b => new FontFace('Shrikhand', `url(data:font/woff2;base64,${b})`).load().then(f => document.fonts.add(f)), b); }
  const G = () => page.evaluate(() => window.__game()), snap = async n => { if (shots) await page.screenshot({ path: `${shots}/${mode}-${n}.png` }); }, tap = async () => { await page.keyboard.down('Space'); await page.keyboard.up('Space'); };
  await page.waitForFunction(() => window.__game); await page.evaluate(async () => { const { plan } = await import('./bot.mjs'); window.__plan = () => { const c = window.__copy(); return { ...plan(c, 2.4), at: c.time }; }; });
  await sleep(1500); await snap('title'); await tap(); const out = [], done = {}; let down = false, m = null, t0 = Date.now(), quit = 0;
  const set = async on => { if (on !== down) { down = on; await page.keyboard[on ? 'down' : 'up']('Space'); } };
  while (Date.now() - t0 < 540000) {
    const g = await G();
    if (g.mode === 'play') {
      if (!m || g.time - m.at > 0.3) m = await page.evaluate(() => window.__plan()); const now = (await G()).time - m.at; await set(now >= m.wait && now < m.wait + m.hold);
      for (const [n, ok] of [['mid', g.pct > 0.35], ['late', g.pct > 0.6]]) if (ok && !done[n + g.period]) { done[n + g.period] = 1; await snap(n + g.period); }
    } else if (g.mode === 'show') { await set(false); if (g.dark > 0.9 && !done['show' + g.period]) { await sleep(5000); await snap('show' + g.period); done['show' + g.period] = 1; } await sleep(200); }
    else if (g.mode === 'card') { await sleep(900); await snap('card' + g.period + g.state); out.push({ period: g.period, state: g.state, pct: +g.pct.toFixed(3), score: g.score, crashes: g.crashes, banks: g.banks }); if (g.state === 'win') break; if (g.state === 'lose' && ++quit > 4) break; await sleep(400); m = null; await tap(); await sleep(200); }
    else await sleep(60);
  }
  const bad = lab.errors.filter(e => !/ERR_FAILED/.test(e)); console.log(JSON.stringify({ mode, out, secs: Math.round((Date.now() - t0) / 1000), errors: [...new Set(bad)] })); await lab.close(); process.exit(out.at(-1)?.state === 'win' && !bad.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
