// ONE GOOD TURN: the page. Reads sim.js, draws it, plays it, and hands it one thing: a button that is up or down.
import * as THREE from 'three';
import { Sim, STEP, PERIODS, NX, NZ, RINK } from './sim.js';
import { Audio } from './audio.js';
import * as Art from './art.js';

const $ = id => document.getElementById(id), { C } = Art, TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, damp = (k, dt) => 1 - Math.exp(-k * dt), smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const store = { get() { try { return +localStorage.getItem('one-good-turn-best') || 0; } catch { return 0; } }, set(v) { try { localStorage.setItem('one-good-turn-best', v); } catch { /* private window */ } } };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, num = n => Math.round(n).toLocaleString('en-US');

// ---- the scene
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); document.body.prepend(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color('#0f322c'); const camera = new THREE.PerspectiveCamera(28, 1, 5, 220); camera.layers.enable(2);
const hemi = new THREE.HemisphereLight('#fffaf0', '#4f8f88', 2.1), key = new THREE.DirectionalLight('#fff1d8', 2.2); key.position.set(-6, 14, 5); scene.add(hemi, key);
const spots = [0, 1].map(() => { const s = new THREE.SpotLight('#fff0c8', 0, 60, 0.13, 0.5, 0); s.target = new THREE.Object3D(); scene.add(s, s.target); return s; });
const ice = Art.makeIce(Math.min(1024, Math.round(Math.max(innerWidth, innerHeight) * Math.min(2, devicePixelRatio || 1)))), U = ice.material.uniforms, arena = Art.makeArena(), ceiling = Art.makeCeiling(); scene.add(ice, arena, ceiling);
const machine = Art.makeMachine(false), righty = Art.makeMachine(true), under = Art.shadow(3.9, 5.4), under2 = Art.shadow(3.9, 5.4); scene.add(machine, righty, under, under2);
const kids = Array.from({ length: 6 }, (_, i) => { const m = Art.makeKid(i); m.shade = Art.shadow(1.7, 1.7); scene.add(m, m.shade); m.visible = m.shade.visible = false; return m; });
const hats = new Map(); let trace = null;

// loose snow, water and confetti, in one pool
const dummy = new THREE.Object3D(), tint = new THREE.Color(), N = 420, bits = { m: new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial(), N), p: Array.from({ length: N }, () => ({ life: 0 })), i: 0 };
bits.m.frustumCulled = false; for (let i = 0; i < N; i++) bits.m.setColorAt(i, tint.set('#fff')); scene.add(bits.m);
const bit = o => { const i = bits.i = (bits.i + 1) % N; bits.p[i] = { x: 0, y: 0.1, z: 0, vx: 0, vy: 0, vz: 0, g: 9, s: 0.1, life: 0.6, drag: 1, flat: 1, r: Math.random() * 6, ...o }; bits.p[i].max = bits.p[i].life; bits.m.setColorAt(i, tint.set(o.c || '#ffffff')); bits.m.instanceColor.needsUpdate = true; };
function moveBits(dt) { for (let i = 0; i < N; i++) { const p = bits.p[i]; if (p.life <= 0) dummy.scale.setScalar(0); else { p.life -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const k = 1 - p.drag * dt; p.vx *= k; p.vz *= k; if (p.y < 0.03) { p.y = 0.03; p.vy *= -0.3; } p.r += dt * 5; const s = p.s * Math.min(1, p.life / p.max * 2); dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(p.r, p.r * 0.7, 0); dummy.scale.set(s, s * p.flat, s); } dummy.updateMatrix(); bits.m.setMatrixAt(i, dummy.matrix); } bits.m.instanceMatrix.needsUpdate = true; }

// where the next second goes: dots on the ice, bends and all
const DOTS = 13, dots = new THREE.InstancedMesh(new THREE.CircleGeometry(0.17, 14), new THREE.MeshBasicMaterial({ color: C.red, transparent: true, opacity: 0.85, depthWrite: false }), DOTS); dots.layers.set(2); dots.renderOrder = 2; dots.frustumCulled = false; scene.add(dots);
function preview(s, on) {
  dots.visible = on; if (!on) return; const c = Object.assign(Object.create(Sim.prototype), s, { events: null, path: [], riders: [], kids: [] }); let n = 0, far = 0, x = c.x, z = c.z;
  for (let i = 0; i < 260 && n < DOTS; i++) { c.drive(STEP); far += Math.hypot(c.x - x, c.z - z); x = c.x; z = c.z; if (far > 2.2 + n * 0.72) { dummy.position.set(x, 0.03, z); dummy.rotation.set(-Math.PI / 2, 0, 0); dummy.scale.setScalar(1 - n / DOTS * 0.65); dummy.updateMatrix(); dots.setMatrixAt(n++, dummy.matrix); } if (c.stun > 0) break; }
  dummy.scale.setScalar(0); dummy.updateMatrix(); for (; n < DOTS; n++) dots.setMatrixAt(n, dummy.matrix); dots.instanceMatrix.needsUpdate = true;
}

// ---- the camera: the whole rink, always, lying down on a wide screen and standing up on a tall one
let wide = false, W = 1, H = 1; const v3 = new THREE.Vector3(), cam = { d: 60, off: 0, px: 0, pz: 0 };
function frame(dist, out) { const t = wide ? 0.62 : 0.5; camera.position.set(wide ? Math.sin(t) * dist : 0, Math.cos(t) * dist, wide ? 0 : Math.sin(t) * dist); camera.up.set(0, 1, 0); camera.lookAt(0, 0, 0); camera.updateMatrixWorld(); camera.updateProjectionMatrix(); if (!out) return; out.x = 0; out.lo = 9; out.hi = -9; for (const x of [-1, 1]) for (const z of [-1, 1]) for (const [a, b] of [[RINK.hx + 0.5, RINK.hz - 4], [RINK.hx - 4, RINK.hz + 0.5]]) { v3.set(x * a, 0.8, z * b).project(camera); out.x = Math.max(out.x, Math.abs(v3.x)); out.lo = Math.min(out.lo, v3.y); out.hi = Math.max(out.hi, v3.y); } }
function resize() {
  W = innerWidth; H = innerHeight; const was = wide; wide = W > H; renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)); renderer.setSize(W, H, false); camera.aspect = W / H;
  const top = 1 - 2 * 88 / H, bot = -1 + 2 * (wide ? 8 : 14) / H, o = {}; let d = 25; for (; d < 190; d += 0.5) { frame(d, o); if (o.x < 0.985 && o.hi - o.lo < top - bot) break; }
  cam.d = d; cam.off = (top + bot) / 2 - (o.hi + o.lo) / 2; if (was !== wide || !resize.done) { resize.done = 1; Art.markings(sim.period, wide); }
}

// ---- state that only the picture needs
let sim = new Sim((Math.random() * 1e9) | 0), mode = 'title', acc = 0, last = performance.now(), hold = 0, shake = 0, joy = 0, dark = 0, showT = 0, showing = null, after = null, best = store.get(), lines = [], quakeX = 0, taught = 0, lastPct = -1, demoT = 0;
const audio = new Audio(), wet = new Float32Array(NX * NZ), shine = new Float32Array(NX * NZ);
function word(text, x, z, color) { const e = document.createElement('div'); e.className = 'word ink'; e.textContent = text; if (color) e.style.color = color; v3.set(x, 1.6, z).project(camera); const w = text.length * 7; $('hud').append(e); const l = clamp((v3.x + 1) / 2 * W, w + 8, W - w - 8), t = Math.max(150, (1 - v3.y) / 2 * H); e.animate([{ transform: `translate(${l}px,${t}px) translate(-50%,-50%) scale(1.7)`, opacity: 0 }, { transform: `translate(${l}px,${t - 8}px) translate(-50%,-50%) scale(1)`, opacity: 1, offset: 0.16 }, { transform: `translate(${l}px,${t - 26}px) translate(-50%,-50%)`, opacity: 1, offset: 0.75 }, { transform: `translate(${l}px,${t - 40}px) translate(-50%,-50%)`, opacity: 0 }], 1150).onfinish = () => e.remove(); }
function banner(a, b, quick) { const e = $('banner'); e.children[0].textContent = a; e.children[1].textContent = b || ''; e.className = 'ink'; void e.offsetWidth; e.classList.add(quick ? 'quick' : 'go'); }
function card(kind, head, sub, go) { const c = $('card'); c.className = kind ? 'on ' + kind : ''; if (!kind) return; $('head').textContent = head; $('sub').textContent = sub; $('go').textContent = go; }
const pop = e => { e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); };

function begin(period, score) {
  const s = new Sim((Math.random() * 1e9) | 0); s.results = sim.results; if (period === 0 && !score) { s.results = []; lines = []; } sim = s; s.begin(period, score); mode = 'play'; showing = null; after = null; if (trace) { scene.remove(trace); trace.geometry.dispose(); trace.glow.geometry.dispose(); trace = null; }
  wet.fill(0); shine.fill(0); Art.markings(period, wide); card(); $('top').classList.add('on'); $('mark').style.left = PERIODS[period].goal * 100 + '%'; $('mult').textContent = ''; for (const m of hats.values()) scene.remove(m); hats.clear(); taught = period ? 9 : 0; banner(PERIODS[period].name, PERIODS[period].line); joy = 0.4; lastPct = -1;
}
const go = matchMedia('(pointer: coarse)').matches ? 'Tap' : 'Click or press Space';
function results(r) {
  const P = PERIODS[r.period], pct = Math.floor(r.pct * 100) + '%', lift = r.riders ? `\n${r.riders} ${r.riders === 1 ? 'junior' : 'juniors'} on board, +${num(r.lift)}` : '';
  const record = sim.score > best && r.ok; if (record) { best = sim.score; store.set(best); }
  if (!r.ok) return card('lose', 'Too rough', `${pct} polished. ${P.name} needs ${P.goal * 100}%.`, `${go} to try again`);
  if (sim.state === 'win') return card('win', 'Fresh ice', `${num(sim.score)} points${record ? ', your best yet' : ''}${lift}\nThe line up there is yours.`, `${go} to play again`);
  card('clear', r.spotless ? 'Spotless' : 'Good ice', `${pct} polished${lift}\nBest flow ×${r.mult}`, `${go} to go on`);
}
const on = {
  begin() {}, tick() {}, lose() {}, clear() {}, win() {},
  mult({ n }) { $('mult').textContent = `flow ×${n}`; pop($('mult')); if (n === 5) { word('full flow', sim.x, sim.z, C.sun); joy = Math.max(joy, 0.5); } },
  slow({ n }) { $('mult').textContent = n > 1 ? `flow ×${n}` : ''; },
  bank({ x, z, nx, nz, right }) { shake = 0.12; if (right) word('banked right', x, z, C.sun); for (let i = 0; i < 10; i++) bit({ x, y: 0.3, z, vx: -nx * 3 + (Math.random() - 0.5) * 5, vy: 1 + Math.random() * 3, vz: -nz * 3 + (Math.random() - 0.5) * 5, s: 0.09 }); },
  crash({ x, z, nx, nz }) { shake = 0.7; hold = 0.07; word('bonk', x, z); joy = 0; $('mult').textContent = ''; for (let i = 0; i < 34; i++) bit({ x, y: 0.4, z, vx: -nx * 5 + (Math.random() - 0.5) * 9, vy: 2 + Math.random() * 5, vz: -nz * 5 + (Math.random() - 0.5) * 9, s: 0.1 + Math.random() * 0.12, life: 0.9 }); },
  hop({ x, z, n, riders }) { word(riders === 1 ? `hop on +${n}` : `${riders} on board +${n}`, x, z, C.sun); joy = Math.max(joy, 0.35); },
  spill() { word('hold on!', sim.x, sim.z + 2.5); }, hats() { banner('Hat trick!', '', true); joy = 1; },
  clog({ x, z, c }) { word('hat jam', x, z); shake = 0.25; for (let i = 0; i < 22; i++) bit({ x, y: 0.6, z, c: [C.ink, C.brown, C.red, C.sun][c], vx: (Math.random() - 0.5) * 8, vy: 3 + Math.random() * 4, vz: (Math.random() - 0.5) * 8, s: 0.13, flat: 0.4, life: 0.9 }); },
  ram({ x, z, n }) { word(`spun him +${n}`, x, z, C.sun); shake = 0.5; hold = 0.09; joy = 1; for (let i = 0; i < 26; i++) bit({ x, y: 0.6, z, c: i % 2 ? '#ffffff' : C.sun, vx: (Math.random() - 0.5) * 11, vy: 2 + Math.random() * 5, vz: (Math.random() - 0.5) * 11, s: 0.13, life: 0.8 }); },
  made() { $('fill').classList.add('made'); joy = 1; banner('Good ice!', 'Keep going until the buzzer', true); },
  buzzer(r) { shake = 0.2; mode = 'buzzer'; showT = 0; after = r; dots.visible = false; $('banner').className = ''; if (r.ok) joy = 1; },
};
function lightsOut() { mode = 'show'; showT = 0; audio.on('lights'); trace = Art.ribbon(sim.path); trace.geometry.setDrawRange(0, 0); trace.glow.geometry.setDrawRange(0, 0); scene.add(trace); $('top').classList.remove('on'); showing = after; }

// ---- the hand
let ready = 0; const press = () => { audio.start(); if (mode === 'title') return begin(0, 0); if (mode === 'card' && performance.now() > ready) { const r = showing || after; if (!r.ok) begin(r.period, r.start || 0); else if (sim.state === 'win') begin(0, 0); else begin(r.period + 1, sim.score); return; } if (mode === 'play') sim.press(true); }, release = () => sim.press(false);
addEventListener('pointerdown', e => { if (e.target.closest?.('#sound')) return; press(); }); addEventListener('pointerup', release); addEventListener('pointercancel', release); addEventListener('blur', release); addEventListener('contextmenu', e => e.preventDefault());
const sound = () => { audio.start(); audio.mute(!audio.muted); $('sound').classList.toggle('off', audio.muted); }; $('sound').addEventListener('click', e => { sound(); e.currentTarget.blur(); });
addEventListener('keydown', e => { if (e.key === 'm' || e.key === 'M') return sound(); if (!/^( |Enter|ArrowLeft|a)$/i.test(e.key)) return; e.preventDefault(); if (!e.repeat) press(); }); addEventListener('keyup', e => { if (/^( |Enter|ArrowLeft|a)$/i.test(e.key)) release(); });
document.addEventListener('visibilitychange', () => { audio.pause(document.hidden); release(); last = performance.now(); });
addEventListener('resize', resize);

// ---- each frame
function pose(m, x, z, a, lean, t, speed) { m.position.set(x, 0, z); m.rotation.y = -a; const p = m.parts; p.g.rotation.z += (-lean * 0.13 - p.g.rotation.z) * 0.2; p.g.position.y = Math.abs(Math.sin(t * 21)) * 0.03 * Math.min(1, speed / 4); p.d.rotation.z = -lean * 0.12; p.head.rotation.y = lean * 0.55; p.wheel.rotation.z = lean * 1.4; for (let i = 0; i < 4; i++) { p.wheels[i].children[0].rotation.x -= speed * 0.03; if (i % 2 === 0) p.wheels[i].rotation.y = lean * 0.4; } p.beacon.scale.setScalar(1 + 0.35 * Math.max(0, Math.sin(t * 9))); }
function demo(dt) { demoT += dt; if (sim.state !== 'play') { sim = new Sim(7); sim.begin(0); sim.events.length = 0; demoT = 0; wet.fill(0); shine.fill(0); } const u = demoT % 5.1; sim.press(sim.z < -5 && Math.cos(sim.a) > -0.6 || sim.z > 5 && Math.cos(sim.a) < 0.75 || u > 4.6); if (sim.left < 1) sim.state = 'title'; }
function tickFrame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now; const t = now / 1000;
  if (mode === 'title') demo(dt);
  if (hold > 0) hold -= dt; else if (mode === 'title' || mode === 'play') { acc += dt; while (acc >= STEP) { acc -= STEP; sim.step(); if (mode === 'title') sim.events.length = 0; for (const e of sim.events.splice(0)) { if (e.type === 'buzzer') e.start = sim.score - sim.earned; audio.on(e.type, e); on[e.type]?.(e); } if (mode !== 'title' && mode !== 'play') break; } }
  if (mode === 'buzzer') { showT += dt; if (showT > (after.ok ? 1.3 : 0.9)) { if (after.ok) lightsOut(); else { mode = 'card'; ready = now + 500; results(after); $('top').classList.remove('on'); } } }
  if (mode === 'show' || (mode === 'card' && trace)) {
    showT += dt; const long = sim.state === 'win' ? 6.5 : 4, k = smooth((showT - 0.7) / long); for (const r of [trace, trace.glow]) r.geometry.setDrawRange(0, Math.floor(k * trace.n) * 6); const tip = Math.min(trace.n - 1, Math.floor(k * trace.n));
    if (k > 0 && k < 1) for (let i = 0; i < 2; i++) bit({ x: sim.path[tip * 3], y: 0.2, z: sim.path[tip * 3 + 1], c: C.sun, vx: (Math.random() - 0.5) * 3, vy: 1 + Math.random() * 3, vz: (Math.random() - 0.5) * 3, s: 0.07, life: 0.7 });
    if (sim.state === 'win' && k >= 1 && !calm) bit({ x: (Math.random() - 0.5) * 22, y: 13, z: (Math.random() - 0.5) * 34, c: [C.sun, C.red, C.teal, C.cream][Math.floor(Math.random() * 4)], vy: -2, vx: Math.random() - 0.5, g: 0.6, drag: 0, s: 0.17, flat: 0.25, life: 5 });
    if (mode === 'show' && showT > long + 1.1) { mode = 'card'; ready = now + 300; results(showing); }
    spots.forEach((s, i) => { const j = i ? Math.floor((0.5 + 0.5 * Math.sin(showT * 0.35)) * (trace.n - 1)) : tip; s.position.set(i ? 14 : -14, 26, i ? 14 : -14); s.target.position.lerp(v3.set(sim.path[j * 3], 0, sim.path[j * 3 + 1]), 0.12); s.intensity = 4 * dark; });
  } else spots.forEach(s => s.intensity = 0);
  const night = trace && mode !== 'play' ? 1 : 0; dark += (night - dark) * damp(night ? 7 : 5, dt); U.uDark.value = dark; hemi.intensity = lerp(2.1, 0.32, dark); key.intensity = lerp(2.2, 0.12, dark); ceiling.children.forEach((c, i) => { if (dark > 0.02 || c.dimmed) { c.visible = dark < 0.45; c.dimmed = dark > 0.02; } });
  scene.background.set('#0f322c').multiplyScalar(1 - dark * 0.8);

  // the ice remembers how long ago it was wet
  for (let i = 0; i < NX * NZ; i++) { const to = sim.ice[i]; if (to && wet[i] < 0.3 && shine[i] === 0) shine[i] = 1; wet[i] += (to - wet[i]) * (to ? 0.4 : 0.14); if (!to) shine[i] = 0; else if (shine[i] > 0.02) shine[i] = Math.max(0.011, shine[i] - dt * 0.55); Art.iceData[i * 4] = wet[i] * 255; Art.iceData[i * 4 + 1] = shine[i] > 0.02 ? shine[i] * 255 : 0; Art.iceData[i * 4 + 3] = 255; } Art.iceTex.needsUpdate = true; U.uTime.value = t;

  const s = sim, rem = mode === 'play' && !hold ? acc : 0, x = s.x + Math.sin(s.va) * s.speed * rem, z = s.z - Math.cos(s.va) * s.speed * rem, moving = mode === 'play' || mode === 'title', lean = s.steer * (0.4 + 0.6 * clamp(s.held, 0, 1));
  pose(machine, x, z, s.a, moving ? lean : 0, t, moving ? s.speed : 0); if (s.clog > 0) machine.parts.g.position.y = Math.random() * 0.12; if (s.stun > 0) machine.parts.head.rotation.y = Math.sin(t * 22) * 0.5; under.position.x = x; under.position.z = z; under.rotation.z = -s.a;
  righty.visible = under2.visible = !!s.rival; if (s.rival) { const r = s.rival; pose(righty, r.x, r.z, r.a, moving ? -r.turn : 0, t + 1, moving ? r.speed : 0); under2.position.x = r.x; under2.position.z = r.z; under2.rotation.z = -r.a; if (r.spin <= 0 && moving && Math.random() < 0.6) bit({ x: r.x - Math.sin(r.a) * 1.5 + Math.random() - 0.5, z: r.z + Math.cos(r.a) * 1.5 + Math.random() - 0.5, c: '#6b5b45', vy: 1.5, s: 0.06 }); }
  if (moving && s.speed > 2 && !s.clog) { const fx = Math.sin(s.a), fz = -Math.cos(s.a), slide = Math.abs(Math.atan2(Math.sin(s.a - s.va), Math.cos(s.a - s.va))); for (const e of [-1, 1]) if (Math.random() < s.fresh * 0.5 + slide * 1.2) bit({ x: x - fx * 1.4 - fz * e * 1.3, z: z - fz * 1.4 + fx * e * 1.3, vx: -fz * e * (1 + slide * 7 * (e > 0 ? 1 : 0.3)) + Math.sin(s.va) * 2, vz: fx * e * (1 + slide * 7 * (e > 0 ? 1 : 0.3)) - Math.cos(s.va) * 2, vy: 0.8 + Math.random() * 1.6 + slide * 2, s: 0.06 + Math.random() * 0.07, life: 0.45 }); if (s.mult >= 4 && Math.random() < 0.4) bit({ x: x - fx * 2.4 + (Math.random() - 0.5) * 2, z: z - fz * 2.4 + (Math.random() - 0.5) * 2, c: C.sun, vy: 1.4, g: 1, s: 0.06, life: 0.6 }); }
  const all = [...s.kids, ...s.riders]; kids.forEach((m, i) => {
    let k = all.find(k => k.id % 6 === i); m.visible = m.shade.visible = !!k; if (!k) return; let { x, z, a } = k;
    if (trace && mode !== 'play') { const long = sim.state === 'win' ? 6.5 : 4, tip = Math.floor(smooth((showT - 0.7) / long) * trace.n) - 14 - all.indexOf(k) * 9 + (showT > long + 0.7 ? 0 : 0); const j = clamp(tip, 1, trace.n - 1) * 3; x = s.path[j]; z = s.path[j + 1]; a = s.path[j + 2]; }
    m.position.set(x, 0, z); m.shade.position.x = x; m.shade.position.z = z; m.rotation.y = -a; const ride = s.riders.includes(k); m.body.rotation.set(ride ? -0.1 : 0.12, k.tumble > 0 ? t * 14 : 0, ride ? Math.sin(t * 7 + i) * 0.12 : Math.sin(k.k * 5) * 0.25); m.body.position.y = ride ? Math.abs(Math.sin(t * 8 + i)) * 0.12 : 0;
  });
  for (const h of s.hats) { let m = hats.get(h.id); if (!m) { m = Art.makeHat(h.c); m.add(m.shade = Art.shadow(2.2, 2.2)); hats.set(h.id, m); scene.add(m); } m.position.set(h.x, h.y, h.z); m.rotation.y = h.a + h.y * 0.6; m.shade.position.y = 0.02 - h.y; m.shade.scale.setScalar(1.2 - h.y * 0.05); } for (const [id, m] of hats) if (!s.hats.some(h => h.id === id)) { scene.remove(m); hats.delete(id); }
  preview(s, mode === 'play' && s.stun <= 0); moveBits(dt);

  joy = Math.max(0, joy - dt * (mode === 'card' || mode === 'show' ? 0.12 : 0.4)); if (mode === 'play') joy = Math.max(joy, (s.mult - 1) * 0.07); Art.joy.uT.value = t % 1000; Art.joy.uJoy.value = calm ? 0 : joy;
  shake = Math.max(0, shake - dt * 1.8); frame(cam.d * (1 - 0.05 * dark)); const q = calm ? 0 : shake * shake * 0.05; camera.projectionMatrix.elements[8] = Math.sin(t * 71) * q; camera.projectionMatrix.elements[9] = -cam.off + Math.sin(t * 83) * q; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  if (mode === 'play') {
    const c = Math.max(0, Math.ceil(s.left)), p = Math.floor(s.pct * 100); $('clock').textContent = `${Math.floor(c / 60)}:${String(c % 60).padStart(2, '0')}`; $('clock').classList.toggle('hot', s.left < 10); $('fill').style.width = s.pct * 100 + '%'; $('score').textContent = num(s.score); if (p !== lastPct) { lastPct = p; $('pct').textContent = `${p}% polished`; } if (!s.made) $('fill').classList.remove('made');
    if (taught === 0 && s.time > 5.2) { taught = 1; banner('Follow the snow', 'Rough ice is fast ice.'); } if (taught === 1 && s.time > 13) { taught = 2; banner('Need to go right?', 'Clip the boards at an angle.'); }
  }
  audio.tick({ state: mode === 'card' ? (sim.state === 'lose' ? 'lose' : 'show') : mode === 'show' ? 'show' : mode, speed: s.speed, turn: s.steer * clamp(s.held, 0, 1), fresh: s.fresh, mult: s.mult, left: s.left, joy });
  renderer.render(scene, camera); requestAnimationFrame(tickFrame);
}

// the sign on the title: three words, three stripes, and a turn to the left
$('logo').innerHTML = (() => { const o = []; for (const [c, r] of [[C.ink, 0], [C.red, 1], [C.sun, 2], [C.teal, 3]]) o.push(r ? `<path d="M${436 - r * 17} 300 V${168} A${150 - r * 17 + 20} ${150 - r * 17 + 20} 0 0 0 ${286 - 20} ${-2 + r * 17} H120" fill="none" stroke="${c}" stroke-width="17"/>` : `<path d="M402 300 V168 A136 136 0 0 0 266 32 H92" fill="none" stroke="${c}" stroke-width="65"/>`); o.push(`<path d="M124 -18 L58 32 L124 82 Z" fill="${C.ink}"/><path d="M118 -4 L70 32 L118 68 Z" fill="${C.cream}"/>`); [['One', 14, 132, 84], ['Good', 14, 206, 100], ['Turn', 58, 286, 104]].forEach(([w, x, y, s]) => { const a = `x="${x}" y="${y}" font-size="${s}" font-family="Shrikhand,'Cooper Black','Arial Black',Georgia,serif"`; o.push(`<text ${a} transform="translate(4 6)" fill="${C.ink}" stroke="${C.ink}" stroke-width="18" stroke-linejoin="round">${w}</text><text ${a} fill="${C.cream}" stroke="${C.ink}" stroke-width="10" paint-order="stroke" stroke-linejoin="round">${w}</text>`); }); return o.join(''); })();
resize(); card('title', 'One Good Turn', best ? `Your best: ${num(best)}` : 'You drive the ice machine.\nIt only turns left.', `${go} to start`);
window.__game = () => JSON.parse(JSON.stringify({ mode, state: sim.state, period: sim.period, pct: sim.pct, goal: sim.rules.goal, left: sim.left, score: sim.score, mult: sim.mult, time: sim.time, riders: sim.riders.length, kids: sim.kids.length, hats: sim.hats.length, x: sim.x, z: sim.z, a: sim.a, speed: sim.speed, crashes: sim.crashes, banks: sim.banks, rival: sim.rival, dark }));
window.__copy = () => sim.clone();   // a copy, for the driver in play.cjs
requestAnimationFrame(tickFrame);
