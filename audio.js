// The arena organ, the machine and the crowd, made by hand with WebAudio. Nothing here is needed for the game to run.
const mtof = m => 440 * 2 ** ((m - 69) / 12);
// A waltz in F: [bass, chord] for each bar, and a tune that enters as the flow builds. Numbers are midi notes, null holds.
const F = [41, [65, 69, 72]], C7 = [36, [64, 70, 72]], Bb = [46, [65, 70, 74]], Dm = [38, [65, 69, 74]], Gm = [43, [62, 67, 70]], A7 = [45, [64, 67, 73]];
const BARS = [F, Dm, Gm, C7, F, A7, Dm, Dm, Bb, F, Gm, C7, F, C7, F, F];
const TUNE = [[72, null, 77], [81, null, 77], [79, 77, 74], [72, null, 70], [69, null, 72], [76, null, 79], [77, null, null], [null, 76, 74], [77, null, 74], [72, null, 69], [70, 72, 74], [76, null, 72], [77, 76, 77], [79, null, 76], [77, null, null], [null, null, 72]];
const BELL = [65, 69, 72, 77, 81, 84];

export class Audio {
  constructor() { this.ac = null; this.muted = false; this.next = 0; this.n = 0; }
  start() {
    if (this.ac) { if (this.ac.state !== 'running') this.ac.resume().catch(() => {}); return; }
    try {
      const ac = this.ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
      this.out = ac.createGain(); this.out.gain.value = this.muted ? 0 : 0.8; const lim = ac.createDynamicsCompressor(); lim.threshold.value = -12; lim.ratio.value = 12; lim.attack.value = 0.003; lim.release.value = 0.16; lim.connect(this.out); this.out.connect(ac.destination);
      this.noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const a = this.noise.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
      // a big empty hall
      const ir = ac.createBuffer(2, ac.sampleRate * 1.7, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3.2; }
      const rev = ac.createConvolver(), wet = ac.createGain(), lp = ac.createBiquadFilter(); rev.buffer = ir; wet.gain.value = 0.34; lp.frequency.value = 3200; this.hall = ac.createGain(); this.hall.connect(rev); rev.connect(lp); lp.connect(wet); wet.connect(lim);
      this.fx = ac.createGain(); this.fx.connect(lim); this.music = ac.createGain(); this.music.gain.value = 0.55; this.muse = ac.createBiquadFilter(); this.muse.frequency.value = 5200; this.music.connect(this.muse); this.muse.connect(lim); this.muse.connect(this.hall);
      // the machine: a putter, a hum, and the towel on the ice
      const loop = (f, q, type) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = this.noise; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b); b.connect(g); g.connect(this.fx); s.start(); return { b, g: g.gain }; };
      this.towel = loop(3600, 0.7, 'bandpass'); this.crowd = loop(620, 0.6, 'bandpass'); this.slide = loop(1500, 2.5, 'bandpass');
      const o = ac.createOscillator(), o2 = ac.createOscillator(), am = ac.createOscillator(), amg = ac.createGain(), f = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; o2.type = 'triangle'; am.type = 'square'; f.frequency.value = 300; g.gain.value = 0; amg.gain.value = 0;
      am.connect(amg); amg.connect(g.gain); o.connect(f); o2.connect(f); f.connect(g); g.connect(this.fx); o.start(); o2.start(); am.start(); this.engine = { o, o2, am, amg, g, f };
      this.next = ac.currentTime + 0.1; ac.resume().catch(() => {});
    } catch { this.ac = null; }
  }
  mute(m) { this.muted = m; if (this.ac) this.out.gain.setTargetAtTime(m ? 0 : 0.8, this.ac.currentTime, 0.02); }
  pause(p) { if (this.ac) (p ? this.ac.suspend() : this.ac.resume()).catch(() => {}); }
  tone({ t = this.ac.currentTime, f = 220, to = f, type = 'sine', a = 0.003, d = 0.2, g = 0.2, bus = this.fx, hall = 0 }) {
    const o = this.ac.createOscillator(), v = this.ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + d);
    v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + a); v.gain.exponentialRampToValueAtTime(0.0005, t + a + d); o.connect(v); v.connect(bus); if (hall) v.connect(this.hall); o.start(t); o.stop(t + a + d + 0.03);
  }
  hiss({ t = this.ac.currentTime, f = 1200, to = f, q = 1, a = 0.002, d = 0.15, g = 0.3, bus = this.fx, hall = 0 }) {
    const s = this.ac.createBufferSource(), b = this.ac.createBiquadFilter(), v = this.ac.createGain(); s.buffer = this.noise; s.loop = true; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + a + d);
    v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + a); v.gain.exponentialRampToValueAtTime(0.0005, t + a + d); s.connect(b); b.connect(v); v.connect(bus); if (hall) v.connect(this.hall); s.start(t, Math.random()); s.stop(t + a + d + 0.03);
  }
  organ(m, t, d, g, bus = this.music) {   // drawbars, with a little rotating speaker
    const v = this.ac.createGain(), l = this.ac.createOscillator(), lg = this.ac.createGain(); l.frequency.value = 6.3; lg.gain.value = 5; l.connect(lg); l.start(t); l.stop(t + d + 0.08);
    v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + 0.012); v.gain.setValueAtTime(g, t + d); v.gain.linearRampToValueAtTime(0, t + d + 0.06); v.connect(bus);
    for (const [k, a] of [[0.5, 0.5], [1, 1], [2, 0.6], [3, 0.35], [4, 0.22]]) { const o = this.ac.createOscillator(), x = this.ac.createGain(); o.frequency.value = mtof(m) * k; lg.connect(o.detune); x.gain.value = a; o.connect(x); x.connect(v); o.start(t); o.stop(t + d + 0.08); }
  }

  tick(s) {   // s: state, speed, turn, fresh, mult, left, joy
    const ac = this.ac; if (!ac || ac.state !== 'running') return; const now = ac.currentTime, set = (p, v, k = 0.06) => p.setTargetAtTime(v, now, k), run = s.state === 'play' ? 1 : s.state === 'title' ? 0.25 : 0, e = this.engine, v = s.speed / 10;
    set(e.o.frequency, 46 + v * 44); set(e.o2.frequency, 92 + v * 90); set(e.am.frequency, 9 + v * 15); set(e.g.gain, 0.055 * run * (0.4 + v)); set(e.amg.gain, 0.035 * run * (0.4 + v)); set(e.f.frequency, 240 + v * 420);
    set(this.towel.g, 0.075 * run * v * s.fresh); set(this.slide.g, 0.06 * run * v * s.turn); set(this.crowd.g, 0.012 + 0.075 * s.joy, 0.3); set(this.muse.frequency, s.state === 'show' ? 1300 : s.state === 'lose' ? 700 : 5200, 0.3);
    if (this.next < now - 0.4) this.next = now + 0.05;
    while (this.next < now + 0.14) { const beat = 60 / (s.state === 'show' ? 112 : s.left < 10 && s.state === 'play' ? 196 : 158 + (s.mult - 1) * 4); this.note(this.n++, this.next, beat, s); this.next += beat; }
  }
  note(n, t, b, s) {
    const bar = Math.floor(n / 3), k = n % 3, [bass, chord] = BARS[bar % 16], quiet = s.state === 'lose', show = s.state === 'show';
    if (quiet) { if (k === 0) this.organ(bass + 12, t, b * 0.8, 0.05); return; }
    if (k === 0) { this.organ(bass, t, b * 0.8, 0.1); if (!show) this.tone({ t, f: 110, to: 52, d: 0.16, g: 0.32, bus: this.music }); } else { for (const m of chord) this.organ(m - (show ? 0 : 0), t, b * (show ? 0.9 : 0.35), 0.026); }
    if (!show) this.hiss({ t, f: 7600, q: 1.4, d: 0.04, g: k ? 0.05 : 0.02, bus: this.music });
    const tune = TUNE[bar % 16]; const m = tune[k];
    if (m && (s.mult > 1 || show || s.state === 'title' || s.state === 'win')) { let len = 1; for (let i = k + 1; i < 3 && tune[i] === null; i++) len++; this.organ(m, t, b * len * 0.92, 0.05); if (s.mult > 2 || show) this.organ(m + 12, t, b * len * 0.92, 0.016); }
    if (s.mult > 3 && !show) for (const i of [0, 0.5]) this.tone({ t: t + i * b, f: mtof(BELL[(n * 2 + i * 2) % 6] + 12), d: 0.12, g: 0.035, bus: this.music });
  }

  on(type, e = {}) {
    if (!this.ac) return; const t = this.ac.currentTime;
    if (type === 'mult') for (let i = 0; i <= e.n; i++) this.tone({ t: t + i * 0.055, f: mtof(BELL[Math.min(5, i)] + 12), d: 0.25, g: 0.12, hall: 1 });
    if (type === 'slow') this.tone({ f: 330, to: 200, type: 'triangle', d: 0.25, g: 0.1 });
    if (type === 'bank') { this.tone({ f: 150, to: 80, d: 0.14, g: 0.4 }); this.hiss({ f: 900, d: 0.08, g: 0.3, hall: 1 }); if (e.right) this.tone({ t: t + 0.05, f: 660, to: 990, type: 'triangle', d: 0.12, g: 0.1 }); }
    if (type === 'crash') { this.tone({ f: 120, to: 38, d: 0.4, g: 0.7 }); this.hiss({ f: 500, d: 0.3, g: 0.6, hall: 1 }); for (let i = 0; i < 6; i++) this.hiss({ t: t + 0.05 + i * 0.045, f: 1900 + Math.random() * 900, q: 6, d: 0.05, g: 0.22 / (1 + i * 0.4), hall: 1 }); this.ooh(); }
    if (type === 'hop') { const f = 700 + e.riders * 110; this.tone({ f, to: f * 1.6, type: 'triangle', d: 0.09, g: 0.16, hall: 1 }); this.tone({ t: t + 0.1, f: f * 1.2, to: f * 2, type: 'triangle', d: 0.1, g: 0.16, hall: 1 }); }
    if (type === 'spill') for (let i = 0; i < e.n; i++) this.tone({ t: t + i * 0.07, f: 1500 - i * 60, to: 700, type: 'triangle', d: 0.16, g: 0.1 });
    if (type === 'hats') { this.cheer(0.5); this.fanfare([65, 69, 72, 77]); }
    if (type === 'clog') { this.hiss({ f: 400, to: 120, d: 0.4, g: 0.6 }); for (let i = 0; i < 5; i++) this.tone({ t: t + i * 0.09, f: 130 - i * 12, type: 'square', d: 0.05, g: 0.12 }); }
    if (type === 'ram') { this.tone({ f: 220, to: 50, type: 'sawtooth', d: 0.3, g: 0.35 }); this.hiss({ f: 2400, q: 3, d: 0.25, g: 0.4, hall: 1 }); this.honk(t + 0.12); this.cheer(0.7); }
    if (type === 'made') { this.cheer(1); this.fanfare([72, 77, 81, 84]); }
    if (type === 'tick') this.tone({ f: e.n <= 3 ? 1320 : 990, type: 'square', d: 0.05, g: 0.07, hall: 1 });
    if (type === 'buzzer') for (const f of [174, 220, 277]) { const o = this.ac.createOscillator(), g = this.ac.createGain(); o.type = 'sawtooth'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.11, t + 0.02); g.gain.setValueAtTime(0.11, t + 0.8); g.gain.linearRampToValueAtTime(0, t + 0.9); o.connect(g); g.connect(this.fx); g.connect(this.hall); o.start(t); o.stop(t + 1); }
    if (type === 'clear' || type === 'win') { this.cheer(1.4, t + 0.5); this.cheer(1, t + 2.2); } if (type === 'lose') this.ooh(t + 0.8);
    if (type === 'begin') this.honk(t);
    if (type === 'lights') this.tone({ f: 90, to: 45, type: 'square', d: 0.12, g: 0.25, hall: 1 });
  }
  honk(t) { for (const f of [311, 392]) this.tone({ t, f, type: 'sawtooth', a: 0.01, d: 0.22, g: 0.08, hall: 1 }); }
  fanfare(m) { m.forEach((x, i) => this.organ(x, this.ac.currentTime + i * 0.1, i === m.length - 1 ? 0.4 : 0.08, 0.09, this.fx)); }
  cheer(g = 1, t = this.ac.currentTime) { for (const f of [700, 1250, 2300]) this.hiss({ t, f, q: 0.9, a: 0.25, d: 1.7, g: 0.13 * g, hall: 1 }); for (let i = 0; i < 26 * g; i++) this.hiss({ t: t + Math.random() * 1.5, f: 1100 + Math.random() * 1200, q: 2, d: 0.03, g: 0.08 }); }
  ooh(t = this.ac.currentTime) { for (const f of [380, 760]) this.hiss({ t, f, to: f * 0.7, q: 5, a: 0.12, d: 0.7, g: 0.35, hall: 1 }); }
}
