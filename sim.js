// ONE GOOD TURN: the whole game, without a pixel or a sound in it.
// An ice machine that only turns left. The page, the bot and the tests all run this same file.
// Units are roughly metres. x is right, z is toward the viewer, heading 0 is up the ice (-z).

export const STEP = 1 / 60;
export const RINK = { hx: 9, hz: 16, r: 6 };
export const CELL = 0.25, NX = RINK.hx * 2 / CELL, NZ = RINK.hz * 2 / CELL;
export const MACHINE = { half: 1.3, rear: 1.35, body: 1.15 };   // half the width of the towel, how far back it sits, clearance to the boards
export const SPOTLESS = 0.985;

export const PERIODS = [
  { name: 'Warm-up', line: 'Hold to turn left. There is no right.', secs: 38, goal: 0.74 },
  { name: 'First intermission', line: 'The juniors scratch the ice. Give them a lift.', secs: 50, goal: 0.66, kids: 4 },
  { name: 'Second intermission', line: 'Hat trick. Mind the hats.', secs: 52, goal: 0.62, kids: 3, hats: 6 },
  { name: 'Overtime', line: 'His machine only turns right.', secs: 58, goal: 0.62, kids: 3, rival: true },
];

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// Distance outside the rounded rink (negative inside) and the outward normal.
export function edge(x, z, out = {}) {
  const { hx, hz, r } = RINK, ax = Math.abs(x) - (hx - r), az = Math.abs(z) - (hz - r), sx = x < 0 ? -1 : 1, sz = z < 0 ? -1 : 1;
  if (ax > 0 && az > 0) { const l = Math.hypot(ax, az) || 1; out.d = l - r; out.nx = sx * ax / l; out.nz = sz * az / l; }
  else if (ax > az) { out.d = ax - r; out.nx = sx; out.nz = 0; } else { out.d = az - r; out.nx = 0; out.nz = sz; }
  return out;
}
export const INSIDE = new Uint8Array(NX * NZ); export let TOTAL = 0;
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) if (edge((i + 0.5) * CELL - RINK.hx, (j + 0.5) * CELL - RINK.hz).d < -0.15) { INSIDE[j * NX + i] = 1; TOTAL++; }

const E = {};
export class Sim {
  constructor(seed = 1) { this.seed = seed >>> 0; this.score = 0; this.events = []; this.state = 'title'; this.period = 0; this.time = 0; this.results = []; this.reset(0); }
  rnd() { let t = (this.seed = (this.seed + 0x6D2B79F5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  emit(type, data) { if (this.events) this.events.push({ type, ...data }); }
  get rules() { return PERIODS[this.period]; }
  get pct() { return this.done / TOTAL; }
  get mult() { return 1 + Math.min(4, Math.floor(this.flow * 5)); }

  reset(period) {
    this.period = period; const R = PERIODS[period];
    this.ice = new Uint8Array(NX * NZ); this.done = 0; this.left = R.secs; this.earned = 0;
    this.x = 5.4; this.z = 11; this.a = 0; this.va = 0; this.speed = 0; this.steer = 0; this.held = 0; this.hold = false;
    this.bank = null; this.stun = 0; this.clog = 0; this.flow = 0; this.fresh = 1; this.stale = 0; this.made = false; this.bestMult = 1; this.crashes = 0; this.banks = 0;
    this.path = []; this.kids = []; this.riders = []; this.hats = []; this.nextHats = R.hats ? 5 : Infinity; this.rival = null; this.id = 0;
    for (let i = 0; i < (R.kids || 0); i++) this.kids.push(this.kid(i));
    if (R.rival) this.rival = { x: -4.5, z: -11.5, a: Math.PI, spin: 0, turn: 0, think: 2, speed: 0 };
  }
  kid(i) { return { id: ++this.id, x: (this.rnd() - 0.5) * 7, z: -6 - this.rnd() * 6 + i * 1.4, a: this.rnd() * TAU, tx: 0, tz: 0, wait: 1 + i * 0.5, tumble: 0, k: this.rnd() * 9, new: true }; }
  begin(period = 0, score = 0) { this.reset(period); this.score = score; this.state = 'play'; this.emit('begin', { period }); }

  // The verb: hold to turn left, let go to run straight.
  press(on) { this.hold = on; }

  step() {
    this.time += STEP; if (this.state !== 'play') return;
    const R = this.rules, dt = STEP;
    this.drive(dt); this.polish();
    if (this.kids.length || this.riders.length) this.children(dt);
    if (R.hats) this.hatRain(dt);
    if (this.rival) this.righty(dt);
    if (!this.made && this.pct >= R.goal) { this.made = true; this.emit('made'); }
    const was = this.left; this.left -= dt;
    if (this.left < 10 && Math.ceil(was) !== Math.ceil(this.left) && this.left > 0) this.emit('tick', { n: Math.ceil(this.left) });
    if (this.pct >= SPOTLESS || this.left <= 0) this.buzzer();
  }

  drive(dt) {
    this.stun = Math.max(0, this.stun - dt); this.clog = Math.max(0, this.clog - dt);
    const on = this.hold && this.stun <= 0 && !this.bank;
    this.held = on ? this.held + dt : 0;
    this.steer = clamp(this.steer + (on ? 5.5 : -9) * dt, 0, 1);
    // A longer hold turns tighter, and the back end starts to slide.
    this.a -= this.steer * lerp(1.25, 3.0, clamp(this.held / 0.95, 0, 1)) * dt;
    if (this.bank) { const b = this.bank, d = wrap(b.to - this.a); this.a += clamp(d, -7 * dt, 7 * dt); this.va = b.to; if (Math.abs(d) < 0.03) this.bank = null; }
    else this.va += wrap(this.a - this.va) * Math.min(1, 5.2 * dt);
    const top = (this.clog > 0 ? 2.4 : 4.9 + 5.4 * this.flow) * (1 - 0.16 * this.steer * clamp(this.held / 0.95, 0, 1));
    if (this.stun <= 0) this.speed += clamp(top - this.speed, -7 * dt, 4.2 * dt);
    this.x += Math.sin(this.va) * this.speed * dt; this.z -= Math.cos(this.va) * this.speed * dt;
    const e = edge(this.x, this.z, E), over = e.d + MACHINE.body;
    if (over > 0) {
      this.x -= e.nx * over; this.z -= e.nz * over;
      const into = Math.sin(this.va) * e.nx - Math.cos(this.va) * e.nz;
      if (into > 0.02) {
        const g = Math.asin(clamp(into, 0, 1)), tx = -e.nz, tz = e.nx, along = Math.sin(this.va) * tx - Math.cos(this.va) * tz, s = along < 0 ? -1 : 1;
        const soft = g < 0.62, out = soft ? Math.max(0.05, g * 0.62) : g * 0.75;
        const vx = tx * s * Math.cos(out) - e.nx * Math.sin(out), vz = tz * s * Math.cos(out) - e.nz * Math.sin(out), to = Math.atan2(vx, -vz);
        const right = wrap(to - this.va) > 0.15, hit = { x: this.x + e.nx * 1.1, z: this.z + e.nz * 1.1, nx: e.nx, nz: e.nz, g };
        this.bank = { to }; this.steer = 0; this.held = 0;
        if (!soft) { this.crashes++; this.stun = 0.7; this.speed = 1.2; this.flow *= 0.2; this.spill(); this.emit('crash', hit); }
        else if (g > 0.16) { this.speed *= 1 - g * 0.3; this.flow *= 0.86; this.banks++; this.emit('bank', { ...hit, right }); }
      }
    }
    this.path.push(this.x, this.z, this.a);
  }

  // Lay fresh ice behind the machine. Only new ice feeds the flow, and flow is speed.
  polish() {
    if (this.clog > 0 || this.speed < 0.3) return;
    const fx = Math.sin(this.a), fz = -Math.cos(this.a), cx = this.x - fx * MACHINE.rear, cz = this.z - fz * MACHINE.rear;
    let all = 0, now = 0; const w = MACHINE.half;
    for (let u = -w; u <= w + 0.001; u += CELL * 0.6) for (let v = 0; v < 2; v++) {
      const i = Math.floor((cx - fz * u - fx * v * 0.2 + RINK.hx) / CELL), j = Math.floor((cz + fx * u - fz * v * 0.2 + RINK.hz) / CELL);
      if (i < 0 || j < 0 || i >= NX || j >= NZ) continue; const k = j * NX + i; if (!INSIDE[k]) continue;
      if (!v) all++; if (!this.ice[k]) { this.ice[k] = 1; this.done++; now++; }
    }
    // how much of the towel is on rough ice, measured just ahead of it
    let rough = 0, seen = 0; for (let u = -w; u <= w; u += 0.52) { const i = Math.floor((cx - fz * u + fx * 0.6 + RINK.hx) / CELL), j = Math.floor((cz + fx * u + fz * 0.6 + RINK.hz) / CELL), k = j * NX + i; if (i >= 0 && j >= 0 && i < NX && j < NZ && INSIDE[k]) { seen++; if (!this.ice[k]) rough++; } }
    this.fresh += ((seen ? rough / seen : 0) - this.fresh) * 0.09;
    const m = this.mult;
    if (this.fresh > 0.42) { this.flow = Math.min(1, this.flow + STEP * 0.16 * this.fresh); this.stale = 0; }
    else if (this.fresh < 0.25) { this.stale += STEP; if (this.stale > 0.35) this.flow = Math.max(0, this.flow - STEP * 0.42); }
    if (this.mult !== m) { if (this.mult > m) { this.bestMult = Math.max(this.bestMult, this.mult); this.emit('mult', { n: this.mult }); } else this.emit('slow', { n: this.mult }); }
    const p = now * this.mult; this.score += p; this.earned += p;
  }

  scuff(x, z, r) { const a = Math.max(0, Math.floor((x - r + RINK.hx) / CELL)), b = Math.min(NX - 1, Math.floor((x + r + RINK.hx) / CELL)), c = Math.max(0, Math.floor((z - r + RINK.hz) / CELL)), d = Math.min(NZ - 1, Math.floor((z + r + RINK.hz) / CELL));
    for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { const k = j * NX + i; if (this.ice[k] && Math.hypot((i + 0.5) * CELL - RINK.hx - x, (j + 0.5) * CELL - RINK.hz - z) < r) { this.ice[k] = 0; this.done--; } } }

  children(dt) {
    for (const k of [...this.kids]) {
      k.k += dt; if (k.tumble > 0) { k.tumble -= dt; k.x += k.vx * dt; k.z += k.vz * dt; const e = edge(k.x, k.z, E); if (e.d > -0.6) { k.x -= e.nx * (e.d + 0.6); k.z -= e.nz * (e.d + 0.6); } continue; }
      if ((k.wait -= dt) < 0 || Math.hypot(k.tx - k.x, k.tz - k.z) < 1) { k.wait = 3 + this.rnd() * 2; let n = 0; do { k.tx = (this.rnd() * 2 - 1) * (RINK.hx - 1.8); k.tz = (this.rnd() * 2 - 1) * (RINK.hz - 1.8); } while (edge(k.tx, k.tz, E).d > -1.6 && n++ < 9); }
      k.a += clamp(wrap(Math.atan2(k.tx - k.x, -(k.tz - k.z)) - k.a), -2.2 * dt, 2.2 * dt); const w = k.a + Math.sin(k.k * 5) * 0.35, v = 3.1;
      k.x += Math.sin(w) * v * dt; k.z -= Math.cos(w) * v * dt; const e = edge(k.x, k.z, E); if (e.d > -0.7) { k.x -= e.nx * (e.d + 0.7); k.z -= e.nz * (e.d + 0.7); k.wait = 0; }
      this.scuff(k.x, k.z, 0.36);
      if (Math.hypot(k.x - this.x, k.z - this.z) < 1.95 && this.stun <= 0) { this.kids.splice(this.kids.indexOf(k), 1); this.riders.push(k); const n = 150 * this.riders.length * this.mult; this.score += n; this.earned += n; this.emit('hop', { x: k.x, z: k.z, n, riders: this.riders.length }); }
    }
    // Riders hold on behind, on the line the machine drew.
    this.riders.forEach((k, i) => { let d = 2.3 + i * 1.05, n = this.path.length - 3; while (n > 3 && d > 0) { d -= Math.hypot(this.path[n] - this.path[n - 3], this.path[n + 1] - this.path[n - 2]); n -= 3; } k.x += (this.path[n] - k.x) * 0.3; k.z += (this.path[n + 1] - k.z) * 0.3; k.a = this.path[n + 2]; });
  }
  spill() { this.riders.forEach((k, i) => { const a = this.a + Math.PI + (i % 2 ? 1 : -1) * (0.4 + i * 0.35); k.tumble = 1.1; k.vx = Math.sin(a) * 4; k.vz = -Math.cos(a) * 4; k.wait = 0; this.kids.push(k); }); if (this.riders.length) this.emit('spill', { n: this.riders.length }); this.riders = []; }

  hatRain(dt) {
    this.nextHats -= dt;
    if (this.nextHats <= 0 && this.left > 6) { this.nextHats = 8.5; const n = this.rules.hats; this.emit('hats'); for (let i = 0; i < n; i++) { let x, z, t = 0; do { x = (this.rnd() * 2 - 1) * 7.6; z = (this.rnd() * 2 - 1) * 14.4; } while ((edge(x, z, E).d > -1.2 || Math.hypot(x - this.x, z - this.z) < 5) && t++ < 20); this.hats.push({ id: ++this.id, x, z, y: 9 + this.rnd() * 5, a: this.rnd() * TAU, c: Math.floor(this.rnd() * 4) }); } }
    for (const h of [...this.hats]) {
      if (h.y > 0) { h.y = Math.max(0, h.y - 7.5 * dt); continue; }
      if (Math.hypot(h.x - this.x, h.z - this.z) < 1.25) { this.hats.splice(this.hats.indexOf(h), 1); this.clog = 0.85; this.flow *= 0.45; this.emit('clog', { x: h.x, z: h.z, c: h.c }); }
    }
  }

  righty(dt) {   // the other machine: same idea, wrong way round
    const r = this.rival;
    if (r.spin > 0) { r.spin -= dt; r.a += r.spin * 5 * dt; r.speed = 0; r.x += r.vx * dt; r.z += r.vz * dt; r.vx *= 1 - 1.6 * dt; r.vz *= 1 - 1.6 * dt; }
    else {
      r.speed = Math.min(5.4, r.speed + 3 * dt);
      const ahead = edge(r.x + Math.sin(r.a) * 4.6, r.z - Math.cos(r.a) * 4.6, E).d > -1; r.think -= dt;
      if (r.think < 0) { r.think = 1.6 + this.rnd() * 2.6; r.want = this.rnd() * 1.1; } r.want = Math.max(0, (r.want || 0) - dt);
      r.turn += ((ahead ? 1 : r.want > 0 ? 0.6 : 0) - r.turn) * Math.min(1, 6 * dt); r.a += r.turn * 1.9 * dt;
      r.x += Math.sin(r.a) * r.speed * dt; r.z -= Math.cos(r.a) * r.speed * dt; this.scuff(r.x - Math.sin(r.a), r.z + Math.cos(r.a), 0.72);
    }
    const e = edge(r.x, r.z, E); if (e.d > -1.15) { r.x -= e.nx * (e.d + 1.15); r.z -= e.nz * (e.d + 1.15); }
    const dx = r.x - this.x, dz = r.z - this.z, d = Math.hypot(dx, dz);
    if (d < 2.5) {
      const nx = dx / (d || 1), nz = dz / (d || 1); r.x = this.x + nx * 2.5; r.z = this.z + nz * 2.5;
      if (r.spin <= 0.8 && this.speed > 3) { const n = 400 * this.mult; r.spin = 3.6; r.vx = nx * 7; r.vz = nz * 7; this.speed *= 0.75; this.score += n; this.earned += n; this.emit('ram', { x: r.x, z: r.z, n }); }
    }
  }

  buzzer() {
    const spotless = this.pct >= SPOTLESS, ok = this.pct >= this.rules.goal, lift = this.riders.length * 500, extra = ok ? Math.round((this.pct - this.rules.goal) * 100) * 100 + (spotless ? 5000 + Math.ceil(this.left) * 200 : 0) : 0;
    this.score += ok ? lift + extra : 0; const r = { period: this.period, pct: this.pct, ok, spotless, riders: this.riders.length, lift, extra, banks: this.banks, mult: this.bestMult }; this.results[this.period] = r;
    this.hold = false; this.state = !ok ? 'lose' : this.period === PERIODS.length - 1 ? 'win' : 'clear'; this.emit('buzzer', r); this.emit(this.state, r);
  }
  clone() { const c = Object.assign(Object.create(Sim.prototype), this); c.events = null; c.ice = this.ice.slice(); c.path = this.path.slice(-900); c.kids = this.kids.map(k => ({ ...k })); c.riders = this.riders.map(k => ({ ...k })); c.hats = this.hats.map(k => ({ ...k })); c.bank = this.bank && { ...this.bank }; c.rival = this.rival && { ...this.rival }; c.results = []; return c; }
}
