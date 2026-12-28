// The players who should lose: nothing, holding forever, and tapping steadily at any rate. Then a driver who looks ahead, who should win.
// usage: node mindless.mjs [runs per player] [a number: also drive with the bot, from that seed]
import { Sim, STEP, PERIODS } from './sim.js';
import { plan } from './bot.mjs';
const N = +process.argv[2] || 20; let bad = 0;
const run = (p, seed, act) => { const s = new Sim(seed); s.begin(p); s.x += (seed % 7 - 3) * 0.2; while (s.state === 'play') { act(s); s.step(); s.events.length = 0; } return s; };
const players = { nothing: () => () => {}, 'hold forever': () => s => s.press(true) };
for (const [on, off] of [[0.2, 0.4], [0.3, 0.9], [0.5, 0.5], [0.5, 1], [0.6, 1.5], [0.7, 2], [0.9, 1.2], [1, 2.5], [1.2, 0.6]]) players[`${on}s on, ${off}s off`] = i => { const k = i / N * (on + off); return s => s.press((s.time + k) % (on + off) < on); };
for (const [name, make] of Object.entries(players)) {
  const out = PERIODS.map((P, p) => { const r = Array.from({ length: N }, (_, i) => run(p, 1000 + i * 7919, make(i))); const w = r.filter(s => s.made && s.state !== 'lose').length; bad += w; return `${(r.reduce((a, s) => a + s.pct, 0) / N * 100).toFixed(0)}%${w ? `(${w} won)` : ''}`; });
  console.log(name.padEnd(20), out.join('  '));
}
if (process.argv[3]) {for (const [name, every, miss, lag] of [['careful driver', 0.25, 0, 0], ['ordinary driver', 0.4, 130, 0.09]]) console.log(name.padEnd(20), PERIODS.map((P, p) => { const r = [1, 2, 3, 4].map(k => k + 10 * process.argv[3]).map(i => { let next = 0, at = 0, m = null; return run(p, i * 77, s => { if (s.time >= next) { next = s.time + every; m = plan(s, 2.6, miss); at = s.time + lag; } const t = s.time - at; s.press(t >= m.wait && t < m.wait + m.hold); }); }); return r.map(s => (s.pct * 100).toFixed(0) + (s.state === 'lose' ? '-' : '')).join('/') + '% x' + r[0].bestMult; }).join('  '));}
console.log('goals'.padEnd(20), PERIODS.map(p => p.goal * 100 + '%').join('  ')); console.log(bad ? `${bad} mindless wins` : 'PASS: no mindless wins');
