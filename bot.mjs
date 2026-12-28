// A driver that looks ahead: it tries a few turns on a copy of the game and keeps the one that lays the most new ice.
import { Sim, STEP } from './sim.js';
const WAIT = [0, 0.25, 0.55, 0.95, 1.5], HOLD = [0, 0.35, 0.7, 1.05, 1.5];
export function plan(sim, look = 2.6, miss = 0) {
  let best = -1e9, pick = null;
  for (const w of WAIT) for (const h of HOLD) {
    if (!h && w) continue; const s = sim.clone(), from = s.done, sc = s.score; const n = Math.round(look / STEP); let t = 0;
    for (let i = 0; i < n && s.state === 'play'; i++, t += STEP) { s.press(t >= w && t < w + h); s.step(); }
    const v = s.done - from + s.flow * 260 + (s.score - sc) * 0.02 - (s.crashes - sim.crashes) * 200 + (miss ? (Math.random() - 0.5) * miss : 0);
    if (v > best) { best = v; pick = { wait: w, hold: h }; }
  }
  return pick;
}
