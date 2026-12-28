// Everything you see that is not the game's rules: the rink, the stands, the machine, the walrus, the juniors.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { RINK, NX, NZ } from './sim.js';

export const C = { ink: '#0d2b27', green: '#1b5a4d', deep: '#123a33', cream: '#fff3dc', red: '#e8442e', sun: '#f7b52c', teal: '#58b9bd', brown: '#8a5a3c', black: '#1f2a33', orange: '#ff8a2b', blue: '#2f6fa8' };
const TAU = Math.PI * 2, mats = {};
export const mat = (c, o = {}) => mats[c + JSON.stringify(o)] ||= new THREE.MeshLambertMaterial({ color: c, ...o });
const mesh = (g, c, x = 0, y = 0, z = 0, p) => { const m = new THREE.Mesh(g, typeof c === 'string' ? mat(c) : c); m.position.set(x, y, z); p?.add(m); return m; };
const box = (w, h, d, r = 0.12) => new RoundedBoxGeometry(w, h, d, 3, r), ball = (r, a = 18, b = 14) => new THREE.SphereGeometry(r, a, b), tube = (a, b, h, n = 18) => new THREE.CylinderGeometry(a, b, h, n);

// ---- the ice
export const paint = document.createElement('canvas'); paint.width = 1024; paint.height = 1820; const P = paint.getContext('2d');
export const paintTex = new THREE.CanvasTexture(paint); paintTex.colorSpace = THREE.SRGBColorSpace; paintTex.anisotropy = 8;
export function markings(period, wide) {
  const S = 1024 / 18, line = (z, w, c) => { P.fillStyle = c; P.fillRect(0, (z + 16) * S - w * S / 2, 1024, w * S); }, ring = (x, z, r, w, c) => { P.strokeStyle = c; P.lineWidth = w * S; P.beginPath(); P.arc((x + 9) * S, (z + 16) * S, r * S, 0, TAU); P.stroke(); }, dot = (x, z, r, c) => { P.fillStyle = c; P.beginPath(); P.arc((x + 9) * S, (z + 16) * S, r * S, 0, TAU); P.fill(); };
  P.setTransform(1, 0, 0, 1, 0, 0); P.fillStyle = '#66c3cb'; P.fillRect(0, 0, 1024, 1820);
  line(0, 0.34, C.red); line(-5.4, 0.42, C.blue); line(5.4, 0.42, C.blue); line(-13.2, 0.12, C.red); line(13.2, 0.12, C.red);
  for (const x of [-4.6, 4.6]) for (const z of [-9.4, 9.4]) { ring(x, z, 2.3, 0.14, C.red); dot(x, z, 0.36, C.red); }
  for (const z of [-13.2, 13.2]) { P.fillStyle = '#4fa9c9'; P.beginPath(); P.arc(9 * S, (z + 16) * S, 1.5 * S, z < 0 ? 0 : Math.PI, z < 0 ? Math.PI : TAU); P.fill(); }
  dot(0, 0, 3.7, C.cream); ring(0, 0, 3.55, 0.3, C.red); ring(0, 0, 3.1, 0.12, C.sun);
  P.save(); P.translate(9 * S, 16 * S); if (wide) P.rotate(-Math.PI / 2); P.scale(S, S); P.lineCap = 'round'; P.lineJoin = 'round';
  const disc = (x, y, r, c, sy = 1) => { P.fillStyle = c; P.beginPath(); P.ellipse(x, y, r, r * sy, 0, 0, TAU); P.fill(); }, poly = (c, ...p) => { P.fillStyle = c; P.beginPath(); for (let i = 0; i < p.length; i += 2) P.lineTo(p[i], p[i + 1]); P.closePath(); P.fill(); };
  const arrow = (s, c, x = 0, k = 1) => { P.save(); P.translate(x, 0); P.scale(s * k, k); for (const [col, r] of [[C.red, 1.75], [C.sun, 1.3], [C.teal, 0.85]]) { P.strokeStyle = c || col; P.lineWidth = 0.42; P.beginPath(); P.moveTo(r, 1.9); P.lineTo(r, 0.2); P.arc(0, 0.2, r, 0, -Math.PI * 0.62, true); P.stroke(); } poly(c || C.ink, -2.45, -0.15, -0.75, -2.35, 0.25, -0.15); P.restore(); };
  if (period === 0) arrow(1);
  if (period === 1) { disc(0, 0.1, 2.2, C.black, 1.05); disc(-0.75, 0.45, 1, C.cream, 1.15); disc(0.75, 0.45, 1, C.cream, 1.15); disc(0, 1.2, 1.3, C.cream, 0.7); disc(-0.75, 0.05, 0.27, C.black); disc(0.75, 0.05, 0.27, C.black); poly(C.orange, -0.6, 0.55, 0.6, 0.55, 0, 1.35); P.strokeStyle = C.red; P.lineWidth = 0.6; P.beginPath(); P.arc(0, 0.2, 2.15, Math.PI * 1.15, Math.PI * 1.85); P.stroke(); disc(0, -2.3, 0.45, C.sun); }
  if (period === 2) { disc(0, 1.35, 2.35, C.ink, 0.3); poly(C.ink, -1.35, 1.4, -1.6, -1.9, 1.6, -1.9, 1.35, 1.4); disc(0, -1.9, 1.6, '#24524a', 0.25); poly(C.red, -1.39, 1.05, -1.45, 0.25, 1.45, 0.25, 1.39, 1.05); disc(0, 1.05, 1.39, C.red, 0.16); }
  if (period === 3) { arrow(1, C.red, -1.05, 0.62); arrow(-1, C.black, 1.05, 0.62); }
  P.restore(); paintTex.needsUpdate = true;
}
const scratch = document.createElement('canvas'); scratch.width = scratch.height = 1024; {
  const g = scratch.getContext('2d'); g.fillStyle = '#808080'; g.fillRect(0, 0, 1024, 1024); g.lineCap = 'round';
  for (let i = 0; i < 900; i++) { const x = Math.random() * 1024, y = Math.random() * 1024, r = 30 + Math.random() ** 2 * 300, a = Math.random() * TAU; g.strokeStyle = Math.random() < 0.55 ? `rgba(20,20,20,${0.12 + Math.random() * 0.3})` : `rgba(255,255,255,${0.15 + Math.random() * 0.4})`; g.lineWidth = 0.8 + Math.random() * 1.8; for (const ox of [-1024, 0, 1024]) for (const oy of [-1024, 0, 1024]) { g.beginPath(); g.arc(x + ox, y + oy, r, a, a + 0.2 + Math.random() * 0.9); g.stroke(); } }
}
const scratchTex = new THREE.CanvasTexture(scratch); scratchTex.wrapS = scratchTex.wrapT = THREE.RepeatWrapping; scratchTex.anisotropy = 8; scratchTex.generateMipmaps = true;
export const iceData = new Uint8Array(NX * NZ * 4), iceTex = new THREE.DataTexture(iceData, NX, NZ); iceTex.magFilter = iceTex.minFilter = THREE.LinearFilter;

function rinkShape(o) { const s = new THREE.Shape(), x = RINK.hx + o, z = RINK.hz + o, r = RINK.r + o; s.moveTo(-x + r, -z); s.lineTo(x - r, -z); s.absarc(x - r, -z + r, r, -Math.PI / 2, 0); s.lineTo(x, z - r); s.absarc(x - r, z - r, r, 0, Math.PI / 2); s.lineTo(-x + r, z); s.absarc(-x + r, z - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -z + r); s.absarc(-x + r, -z + r, r, Math.PI, Math.PI * 1.5); return s; }
export function makeIce(size) {
  const ice = new Reflector(new THREE.ShapeGeometry(rinkShape(0.05), 20), { textureWidth: size, textureHeight: size, clipBias: 0.002, multisample: 4, shader: { name: 'ice',
    uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, tIce: { value: null }, tPaint: { value: null }, tScratch: { value: null }, uTime: { value: 0 }, uDark: { value: 0 } },
    vertexShader: `uniform mat4 textureMatrix; varying vec4 vM; varying vec2 vP; void main(){ vP = vec2(position.x, -position.y); vM = textureMatrix * vec4(position,1.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `uniform sampler2D tDiffuse, tIce, tPaint, tScratch; uniform float uTime, uDark; varying vec4 vM; varying vec2 vP;
      void main(){
        vec2 uv = vP / vec2(18., 32.) + .5; float s1 = texture2D(tScratch, vP * .11).r, s2 = texture2D(tScratch, vP.yx * .047 + .3).r, s = s1 * .6 + s2 * .4;
        vec2 q = vec2(1. / 72., 1. / 128.) * .9; vec4 d = texture2D(tIce, uv) * .2; for (int i = 0; i < 8; i++) { float a = float(i) * .7854; d += texture2D(tIce, uv + vec2(cos(a), sin(a)) * q * (i / 2 * 2 == i ? 1. : 1.5)) * .1; } float k = smoothstep(.42, .58, d.r + (s - .5) * .22), wet = d.g * k, rim = k * (1. - smoothstep(.55, .95, d.r));
        vec3 paint = texture2D(tPaint, vec2(uv.x, 1. - uv.y)).rgb;
        vec2 wob = (vec2(s1, s2) - .5) * (.004 + .02 * wet); vec2 m = vM.xy / vM.w + wob;
        vec3 refl = texture2D(tDiffuse, m).rgb * .5 + (texture2D(tDiffuse, m + vec2(.0035, .002)).rgb + texture2D(tDiffuse, m - vec2(.0035, -.003)).rgb) * .25;
        vec3 glass = paint * (.8 - .12 * wet) + refl * .62; glass = mix(glass, vec3(.72, .95, .95), rim * .35);
        vec3 snow = mix(vec3(.86, .89, .88), paint, .13) * (.74 + s * .5); snow += smoothstep(.62, .8, s) * .12;
        vec3 c = mix(snow, glass, k);
        vec3 night = mix(vec3(.03, .05, .065) * (.6 + s), paint * .03 + refl * .5, k); c = mix(c, night, uDark);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }` } });
  const u = ice.material.uniforms; u.tIce.value = iceTex; u.tPaint.value = paintTex; u.tScratch.value = scratchTex; ice.rotation.x = -Math.PI / 2;
  const base = ice.getReflectionCamera; ice.getReflectionCamera = function (c) { const r = base.call(this, c); r.layers.enable(1); r.layers.disable(2); return r; };   // layer 1: only in the mirror. 2: never in it
  return ice;
}

// ---- the arena: strips swept round the rink
function loop(o, n = 14) { const out = [], { hx, hz } = RINK, r = RINK.r, R = r + o; for (const [cx, cz, a] of [[hx - r, -hz + r, -Math.PI / 2], [hx - r, hz - r, 0], [-hx + r, hz - r, Math.PI / 2], [-hx + r, -hz + r, Math.PI]]) for (let i = 0; i <= n; i++) { const t = a + i / n * Math.PI / 2; out.push([cx + Math.cos(t) * R, cz + Math.sin(t) * R, Math.cos(t), Math.sin(t)]); } out.push(out[0]); return out; }
function sweep(o0, y0, o1, y1, c) { const a = loop(o0), b = loop(o1), v = []; for (let i = 0; i < a.length - 1; i++) { const p = [a[i][0], y0, a[i][1]], q = [a[i + 1][0], y0, a[i + 1][1]], r = [b[i][0], y1, b[i][1]], s = [b[i + 1][0], y1, b[i + 1][1]]; v.push(...p, ...r, ...q, ...q, ...r, ...s); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return new THREE.Mesh(g, mat(c, { side: THREE.DoubleSide })); }
export const joy = { uT: { value: 0 }, uJoy: { value: 0 } };
export function makeArena() {
  const g = new THREE.Group(); g.add(sweep(0, 0, 0, 0.26, C.sun), sweep(0, 0.26, 0, 1.0, C.cream), sweep(0, 1, 0.3, 1, C.red), sweep(0.3, 1, 0.3, 0, C.cream), sweep(0.3, 0.02, 2.1, 0.02, '#2b3f3c'));
  const rows = 8, D = 1.55, H = 0.75; for (let i = 0; i < rows; i++) { const o = 2.1 + i * D, y = 0.5 + i * H; g.add(sweep(o, i ? y - H : 0, o, y, i % 2 ? '#174c41' : '#1a5447'), sweep(o, y, o + D, y, i % 2 ? '#1f6a5a' : '#23735f')); }
  g.add(sweep(2.1 + rows * D, 0.5 + (rows - 1) * H, 60, 8, '#0f322c'));
  // advertisements on the boards, as plain shapes
  const ring = loop(-0.01, 10); for (let i = 0; i < ring.length - 1; i++) { const a = ring[i], b = ring[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 3) continue; const n = Math.floor(len / 3); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, m = mesh(new THREE.PlaneGeometry(1.9, 0.5), [C.red, C.teal, C.sun, C.green][(k + i) % 4], a[0] + (b[0] - a[0]) * t - a[2] * 0.02, 0.63, a[1] + (b[1] - a[1]) * t - a[3] * 0.02, g); m.rotation.y = Math.atan2(-a[2], -a[3]); } }
  // the crowd
  const seats = []; for (let i = 0; i < rows; i++) { const l = loop(2.1 + i * D + D * 0.55, 8); for (let j = 0; j < l.length - 1; j++) { const a = l[j], b = l[j + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / 1.12)); for (let k = 0; k < n; k++) if (Math.random() < 0.8) { const t = (k + 0.5) / n; seats.push([a[0] + (b[0] - a[0]) * t, 0.5 + i * H, a[1] + (b[1] - a[1]) * t, Math.atan2(-a[2], -a[3])]); } } }
  const crowdMat = new THREE.MeshLambertMaterial(); crowdMat.onBeforeCompile = s => { s.uniforms.uT = joy.uT; s.uniforms.uJoy = joy.uJoy; s.vertexShader = 'uniform float uT, uJoy;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n float ph = instanceMatrix[3].x * 3.7 + instanceMatrix[3].z * 5.3; transformed.y += abs(sin(uT * (5. + fract(ph) * 3.) + ph)) * uJoy * .7 + sin(uT * 1.7 + ph) * .04;`); };
  const body = new THREE.CapsuleGeometry(0.36, 0.34, 3, 8); body.translate(0, 0.45, 0); const head = ball(0.27, 10, 8); head.translate(0, 1.13, 0.03); const hat = new THREE.SphereGeometry(0.3, 10, 6, 0, TAU, 0, Math.PI * 0.52); hat.translate(0, 1.18, 0);
  const pick = a => a[Math.floor(Math.random() * a.length)], M = new THREE.Matrix4(), col = new THREE.Color(), parts = [[body, [C.red, C.cream, C.sun, C.teal, '#c9dcd2', C.red, '#f08a5d', '#386f8a']], [head, ['#f3c9a5', '#c98d63', '#8d5a3b', '#e9b48b', '#5d3a28']], [hat, [C.red, C.sun, C.cream, C.teal, C.ink]]];
  for (const [geo, cols] of parts) { const m = new THREE.InstancedMesh(geo, crowdMat, seats.length); seats.forEach((s, i) => { M.makeRotationY(s[3]); M.setPosition(s[0], s[1], s[2]); m.setMatrixAt(i, M); m.setColorAt(i, col.set(pick(cols))); }); m.frustumCulled = false; g.add(m); }
  // nets
  for (const s of [-1, 1]) { const n = new THREE.Group(); const post = t => mesh(tube(0.07, 0.07, t, 8), C.red, 0, 0, 0, n); for (const x of [-1, 1]) post(1.1).position.set(x, 0.55, 0); const bar = post(2.1); bar.rotation.z = Math.PI / 2; bar.position.y = 1.1; n.position.set(0, 0, s * 17.2); n.visible = false; g.add(n); }
  return g;
}
// The ceiling is only ever seen in the ice.
export function makeCeiling() {
  const g = new THREE.Group(), lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.42, 1.2) }), shade = new THREE.MeshBasicMaterial({ color: '#0b2a26' });
  for (const x of [-7.5, -2.5, 2.5, 7.5]) for (let z = -18; z <= 18; z += 4.5) { mesh(new THREE.CircleGeometry(0.62, 22), lamp, x, 13, z, g).rotation.x = Math.PI / 2; mesh(new THREE.RingGeometry(0.62, 0.95, 22), shade, x, 13, z, g).rotation.x = Math.PI / 2; }
  const flags = [C.red, C.cream, C.sun, C.teal]; for (const z of [-15.7, -6.7, 6.7, 15.7]) for (let i = 0; i < 17; i++) { const s = new THREE.Shape(); s.moveTo(-0.45, 0); s.lineTo(0.45, 0); s.lineTo(0, 1.2); const m = mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color: flags[i % 4], side: THREE.DoubleSide }), -9 + i * 1.12, 11 - Math.sin(i / 16 * Math.PI) * 1.2, z, g); m.rotation.x = Math.PI / 2; }
  mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshBasicMaterial({ color: '#14423a', side: THREE.DoubleSide }), 0, 18, 0, g).rotation.x = Math.PI / 2;
  g.traverse(o => o.layers.set(1)); return g;
}

// ---- the machines
export function makeMachine(rival) {
  const root = new THREE.Group(), g = new THREE.Group(); root.add(g); const A = rival ? '#2c3a40' : C.red, B = rival ? '#8e9c98' : C.cream, D = rival ? C.sun : C.sun;
  mesh(box(1.9, 0.75, 3.1, 0.2), A, 0, 0.72, 0, g); const nose = mesh(box(1.8, 0.95, 1.5, 0.28), B, 0, 1.25, -0.72, g); nose.rotation.x = -0.12; mesh(box(1.92, 0.14, 3.12, 0.06), D, 0, 0.6, 0, g);
  const wheels = []; for (const x of [-0.98, 0.98]) for (const z of [-1, 0.85]) { const w = new THREE.Group(); w.position.set(x, 0.42, z); const t = mesh(tube(0.42, 0.42, 0.3, 20), C.black, 0, 0, 0, w); t.rotation.z = Math.PI / 2; const h = mesh(tube(0.2, 0.2, 0.33, 12), B, 0, 0, 0, w); h.rotation.z = Math.PI / 2; g.add(w); wheels.push(w); }
  mesh(box(2.6, 0.34, 0.62, 0.12), A, 0, 0.3, 1.72, g); mesh(box(2.55, 0.1, 0.4, 0.04), rival ? '#6b5b45' : C.teal, 0, 0.09, 2.1, g); for (const x of [-0.55, 0.55]) mesh(box(0.16, 0.16, 0.8, 0.05), D, x, 0.62, 1.5, g).rotation.x = 0.4;
  const beacon = mesh(ball(0.19, 12, 8), new THREE.MeshBasicMaterial({ color: C.sun }), 0.68, 1.86, -1.1, g);
  for (const x of [-0.6, 0.6]) mesh(ball(0.17, 12, 8), new THREE.MeshBasicMaterial({ color: '#fff7cf' }), x, 0.95, -1.56, g);
  // the driver
  const d = new THREE.Group(); d.position.set(0, 1.0, 0.72); g.add(d); const skin = rival ? '#c9d3d6' : C.brown; mesh(ball(0.66), rival ? '#aa2f2a' : C.green, 0, 0.35, 0.05, d).scale.set(1, 1.05, 0.9); const head = new THREE.Group(); head.position.y = 1.12; d.add(head); mesh(ball(0.5), skin, 0, 0, 0, head);
  for (const x of [-0.17, 0.17]) { mesh(ball(0.22, 12, 10), rival ? '#e8eef0' : '#b98a68', x, -0.12, -0.4, head); const t = mesh(new THREE.ConeGeometry(0.08, rival ? 0.3 : 0.5, 10), C.cream, x, -0.42, -0.46, head); t.rotation.x = Math.PI + 0.15; mesh(ball(0.07, 8, 8), C.black, x * 1.25, 0.16, -0.43, head); mesh(tube(0.13, 0.13, 0.8, 10), rival ? '#aa2f2a' : C.green, x * 3.1, 0.45, -0.42, d).rotation.x = 1.25; }
  mesh(ball(0.1, 10, 8), C.black, 0, 0, -0.55, head);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.53, 18, 8, 0, TAU, 0, Math.PI * 0.42), mat(rival ? C.black : C.sun)); cap.position.y = 0.08; head.add(cap); const peak = mesh(tube(0.42, 0.42, 0.06, 18), rival ? C.black : C.red, 0, 0.3, -0.34, head); peak.scale.z = 0.8;
  const wheel = mesh(new THREE.TorusGeometry(0.34, 0.06, 8, 20), C.black, 0, 0.62, -0.85, d); wheel.rotation.x = -0.7;
  root.parts = { g, d, head, wheel, wheels, beacon }; return root;
}
export function makeKid(i) {
  const root = new THREE.Group(), g = new THREE.Group(); root.add(g); const c = [C.red, C.sun, C.teal, C.orange, C.cream][i % 5]; mesh(ball(0.48), C.black, 0, 0.6, 0, g).scale.set(1, 1.2, 0.95); mesh(ball(0.4), '#ffffff', 0, 0.55, -0.15, g).scale.set(0.95, 1.15, 0.9); const head = mesh(ball(0.36), C.black, 0, 1.28, 0, g);
  for (const s of [-1, 1]) { mesh(ball(0.17, 10, 8), '#ffffff', s * 0.14, 0.02, -0.25, head); mesh(ball(0.06, 8, 8), C.black, s * 0.14, 0.05, -0.41, head); const f = mesh(ball(0.2, 10, 8), C.black, s * 0.5, 0.75, 0, g); f.scale.set(0.35, 1.6, 0.8); f.rotation.z = s * 0.5; mesh(box(0.24, 0.12, 0.5, 0.05), C.orange, s * 0.2, 0.08, -0.08, g); }
  const beak = mesh(new THREE.ConeGeometry(0.1, 0.24, 8), C.orange, 0, -0.06, -0.42, head); beak.rotation.x = -Math.PI / 2; const hat = new THREE.Mesh(new THREE.SphereGeometry(0.39, 14, 8, 0, TAU, 0, Math.PI * 0.45), mat(c)); hat.position.y = 0.05; head.add(hat); mesh(ball(0.11, 8, 8), C.cream, 0, 0.45, 0, head); const sc = mesh(new THREE.TorusGeometry(0.33, 0.1, 8, 16), c, 0, 0.98, 0, g); sc.rotation.x = Math.PI / 2;
  root.body = g; return root;
}
export function makeHat(c) {
  const g = new THREE.Group(), k = [C.ink, C.brown, C.red, C.sun][c]; if (c === 2) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 8, 0, TAU, 0, Math.PI / 2), mat(k)); g.add(m); mesh(ball(0.17, 10, 8), C.cream, 0, 0.55, 0, g); mesh(new THREE.TorusGeometry(0.47, 0.11, 8, 18), C.cream, 0, 0.06, 0, g).rotation.x = Math.PI / 2; }
  else { mesh(tube(0.85, 0.85, 0.08, 24), k, 0, 0.05, 0, g).scale.z = c === 1 ? 0.75 : 1; mesh(tube(c === 0 ? 0.52 : 0.38, 0.48, c === 0 ? 0.95 : 0.55, 20), k, 0, c === 0 ? 0.5 : 0.32, 0, g); mesh(tube(0.5, 0.5, 0.16, 20), c === 0 ? C.red : C.cream, 0, 0.17, 0, g); } return g;
}
const soft = document.createElement('canvas'); soft.width = soft.height = 64; { const g = soft.getContext('2d'), r = g.createRadialGradient(32, 32, 6, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(0.55, 'rgba(0,0,0,.6)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }
const softMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(soft), color: '#0a3036', transparent: true, opacity: 0.45, depthWrite: false });
export function shadow(w, d) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), softMat); m.rotation.x = -Math.PI / 2; m.position.y = 0.015; m.renderOrder = 1; m.layers.set(2); return m; }

// The line you drove, as light: a ribbon that can be drawn up to any point.
export function ribbon(path, width = 0.17) {
  const n = Math.floor(path.length / 3), pos = new Float32Array(n * 6), col = new Float32Array(n * 6), idx = [], a = new THREE.Color(), stops = [C.sun, C.red, '#ff7fa0', C.teal].map(c => new THREE.Color(c));
  for (let i = 0; i < n; i++) { const p = Math.max(0, i - 2) * 3, q = Math.min(n - 1, i + 2) * 3; let dx = path[q] - path[p], dz = path[q + 1] - path[p + 1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; pos.set([path[i * 3] - dz * width, 0.04, path[i * 3 + 1] + dx * width, path[i * 3] + dz * width, 0.04, path[i * 3 + 1] - dx * width], i * 6); const t = i / n * 2.999, k = Math.floor(t); a.lerpColors(stops[k], stops[k + 1], t - k); a.toArray(col, i * 6); a.toArray(col, i * 6 + 3); if (i) { const j = i * 2; idx.push(j - 2, j - 1, j, j, j - 1, j + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, depthWrite: false, opacity: width > 0.3 ? 0.22 : 1 })); m.frustumCulled = false; m.renderOrder = 2; m.n = n; m.layers.set(2); if (width < 0.3) { m.glow = ribbon(path, 0.55); m.add(m.glow); } return m;
}
