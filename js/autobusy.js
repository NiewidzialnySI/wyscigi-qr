// Autobusy w barwach bydgoskich: Solaris Urbino i Mercedes Conecto, 12 m i przegubowe 18 m.
// Bryły i malowanie zrobione od zera na podstawie zdjęć z Wikimedia Commons. Przód w stronę +x, prawa burta to +z, 1 jednostka = 0,5 m.
import * as THREE from 'three';
import { FONT, box, canvasTex, merge } from './models.js';
import { FRONT, Y0, bar, crest, disc, makeBlinkers, makeDoors, patch, shell, skinAt } from './tramwaje.js';

const KSZTALT = {
  solaris: { nose: [[0, 0.3], [0.08, 0.05], [0.2, 0], [0.3, 0.06], [0.36, 0.16], [0.6, 0.4], [0.84, 0.66], [0.95, 0.95], [1, 1.5]], side: [[0, 0.96], [0.08, 1], [0.84, 0.99], [0.93, 0.955], [0.975, 0.88], [1, 0.76]], deep: 1.25, pow: 3.6 },
  conecto: { nose: [[0, 0.25], [0.08, 0.04], [0.2, 0], [0.34, 0.08], [0.6, 0.22], [0.86, 0.42], [0.95, 0.65], [1, 1.2]], side: [[0, 0.97], [0.08, 1], [0.86, 0.995], [0.94, 0.965], [0.98, 0.9], [1, 0.8]], deep: 1.05, pow: 4.2 },
};
const BLUE = '#2140ab', RED = '#b3263a', WHITE = '#eceef0', GLASS = '#11161b';
/** Części wozu: długość, drzwi i koła liczone 0–1 od otwartego końca do czoła (albo tyłu wozu). */
const CZESCI = {
  solo: [{ len: 12, x: 6, doors: [0.12, 0.865], axle: 0.56 }, { len: 12, x: -6, doors: [0.73], axle: 0.44 }],
  long: [{ len: 20.4, x: 0, doors: [0.14 + 0.35, 0.92], axle: 0.745, second: 0.2 }, { len: 13.8, x: 0, doors: [0.2, 0.76], axle: 0.5 }],
};
const DOOR = 1.3; // połowa szerokości drzwi

function paint(typ, part, { front, no, h }) {
  return canvasTex(2048, 512, (g, W, H) => {
    const sol = typ === 'solaris', side = 0.5 - FRONT / 2, y = v => H * (1 - v), U = (s, t) => (s ? 1 - t * side : t * side), R = (c, a, b, u0 = 0, u1 = 1) => { g.fillStyle = c; g.fillRect(Math.min(u0, u1) * W, y(b), Math.abs(u1 - u0) * W, y(a) - y(b)); };
    const px = W * side / part.len, glass = (x, a, w, b, r = 7) => { const q = g.createLinearGradient(0, y(b), 0, y(a)); q.addColorStop(0, '#4a5a66'); q.addColorStop(0.4, '#222c34'); q.addColorStop(1, '#0d1217'); g.fillStyle = q; g.beginPath(); g.roundRect(x, y(b), w, y(a) - y(b), r); g.fill(); g.save(); g.clip(); g.fillStyle = 'rgba(210,228,240,.10)'; g.beginPath(); g.moveTo(x + w * 0.05, y(a)); g.lineTo(x + w * 0.4, y(b)); g.lineTo(x + w * 0.7, y(b)); g.lineTo(x + w * 0.35, y(a)); g.fill(); g.restore(); };
    // pasy: niebieski dół, czerwony, biały, szyby, góra
    R(BLUE, 0, 1); R(RED, 0.235, 0.315); R(WHITE, 0.315, 0.375); R(GLASS, 0.375, 0.8); R(sol ? BLUE : '#20262c', 0.8, 0.94); R(WHITE, 0.94, 1);
    for (const s of [0, 1]) {
      const right = front ? s === 0 : s === 1, D = right ? part.doors : [], hd = DOOR / part.len, free = []; let a = 0.012; const last = front ? 0.985 : 0.93;
      for (const d of [...D].sort((p, q) => p - q)) { if (d - hd - 0.01 > a + 0.03) free.push([a, d - hd - 0.01]); a = d + hd + 0.01; } if (last > a + 0.03) free.push([a, last]);
      for (const [p, q] of free) { const n = Math.max(1, Math.round((q - p) * part.len / 3)); for (let i = 0; i < n; i++) { const e = [U(s, p + (q - p) * i / n + 0.004), U(s, p + (q - p) * (i + 1) / n - 0.004)].sort((k, m) => k - m); glass(e[0] * W, 0.39, (e[1] - e[0]) * W, 0.785); if (i % 2 === 0) R('rgba(190,205,215,.3)', 0.66, 0.666, ...e); } }
      for (const ax of [part.axle, part.second].filter(v => v !== undefined)) { const X = U(s, ax) * W, r = 1.22 * px; g.fillStyle = '#0a0b0d'; g.beginPath(); g.ellipse(X, y(0.09), r, H * 0.225, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(8,14,40,.7)'; g.lineWidth = 3; g.stroke(); }
      for (const d of D) { const X0 = U(s, d) * W - DOOR * px, w = DOOR * 2 * px; g.fillStyle = '#07080a'; g.fillRect(X0 - 2, y(0.82), w + 4, y(0.03) - y(0.82)); for (const k of [0, 1]) { const x = X0 + k * w / 2 + 2; g.fillStyle = '#15191d'; g.fillRect(x, y(0.81), w / 2 - 4, y(0.04) - y(0.81)); glass(x + 4, 0.08, w / 2 - 12, 0.78, 4); g.fillStyle = '#e0b421'; g.fillRect(k ? x + 7 : x + w / 2 - 13, y(0.52), 3, y(0.28) - y(0.52)); } }
      // numer taborowy, herb, klapki i łączenia blach
      const near = front ? 0.62 : 0.3; g.fillStyle = '#ffd23a'; g.font = `700 25px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(no, U(s, near) * W, y(0.185)); crest(g, U(s, near - 0.05) * W, y(0.2), 9);
      g.strokeStyle = 'rgba(8,14,40,.35)'; g.lineWidth = 2; for (let t = 0.09; t < 0.97; t += 0.115) { const X = U(s, t) * W; if (D.some(d => Math.abs(t - d) < hd + 0.01)) continue; g.beginPath(); g.moveTo(X, y(0.375)); g.lineTo(X, y(0.03)); g.stroke(); }
    }
    const c = 0.5, e = FRONT / 2, F = (col, a, b, k = 1) => R(col, a, b, c - e * k, c + e * k), txt = (t, u, v, s, col) => { g.fillStyle = col; g.font = `700 ${s}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, (c + u * e) * W, y(v)); };
    const pane = (k, a, b, r) => { g.fillStyle = '#0a0d10'; g.beginPath(); g.roundRect((c - e * k) * W, y(b), e * 2 * k * W, y(a) - y(b), r); g.fill(); const q = g.createLinearGradient(0, y(b), 0, y(a)); q.addColorStop(0, '#53626d'); q.addColorStop(0.5, '#27323a'); q.addColorStop(1, '#10161b'); g.fillStyle = q; g.beginPath(); g.roundRect((c - e * k) * W + 8, y(b) + 8, e * 2 * k * W - 16, y(a) - y(b) - 16, r); g.fill(); g.fillStyle = 'rgba(215,230,240,.10)'; g.beginPath(); g.moveTo((c - e * 0.6) * W, y(a) - 8); g.lineTo((c - e * 0.1) * W, y(b) + 8); g.lineTo((c + e * 0.3) * W, y(b) + 8); g.lineTo((c - e * 0.2) * W, y(a) - 8); g.fill(); };
    if (front) {
      F(sol ? BLUE : WHITE, 0.34, 1); F(BLUE, 0.13, 0.36); F(WHITE, 0, 0.145); F('#15181c', 0.02, 0.05, 0.75); F(WHITE, 0.95, 1); pane(sol ? 0.99 : 0.93, 0.345, 0.93, 26); F('#080a0c', 0.8, 0.925, sol ? 0.95 : 0.88);
      g.strokeStyle = '#050607'; g.lineWidth = 6; for (const k of [-0.62, 0.08]) { g.beginPath(); g.moveTo((c + k * e) * W, y(0.355)); g.lineTo((c + (k + 0.5) * e) * W, y(0.42)); g.stroke(); }
      for (const k of [-1, 1]) { g.fillStyle = '#2b3138'; g.beginPath(); g.ellipse((c + k * e * 0.74) * W, y(0.165), e * 0.2 * W, H * 0.036, 0, 0, 7); g.fill(); }
      txt(no, 0.55, 0.275, 34, '#ffd23a'); crest(g, (c - e * 0.32) * W, y(0.28), 11); for (const k of [-0.72, -0.6, -0.48]) { g.fillStyle = '#5f86e0'; g.beginPath(); g.arc((c + k * e) * W, y(0.27), 9, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); }
      g.strokeStyle = '#d5d9dd'; g.lineWidth = 4; g.beginPath(); if (sol) g.ellipse(c * W, y(0.225), 20, 8, 0, 0, 7); else { g.arc(c * W, y(0.225), 13, 0, 7); for (const a of [-1.57, 0.52, 2.62]) { g.moveTo(c * W, y(0.225)); g.lineTo(c * W + Math.cos(a) * 13, y(0.225) + Math.sin(a) * 13); } } g.stroke();
      g.fillStyle = '#f7f7f4'; g.fillRect((c - e * 0.2) * W, y(0.115), e * 0.4 * W, y(0.06) - y(0.115)); txt(`CB ${no}K`, 0, 0.087, 21, '#111');
    } else {
      F(WHITE, 0, 1); F(BLUE, 0.1, 0.21); F(RED, 0.21, 0.27); pane(0.8, 0.5, 0.86, 18); F('#c9cdd1', 0.3, 0.46, 0.7); g.fillStyle = '#6d747b'; for (let i = 0; i < 6; i++) g.fillRect((c - e * 0.62) * W, y(0.445 - i * 0.024), e * 1.24 * W, 4); txt(no, 0.55, 0.155, 28, '#ffd23a'); g.fillStyle = '#f7f7f4'; g.fillRect((c - e * 0.2) * W, y(0.075), e * 0.4 * W, 24); txt(`CB ${no}K`, 0, 0.05, 20, '#111');
    }
    const q = g.createLinearGradient(0, y(0.14), 0, H); q.addColorStop(0, 'rgba(30,26,20,0)'); q.addColorStop(1, 'rgba(30,26,20,.4)'); g.fillStyle = q; g.fillRect(0, y(0.14), W, H); void h;
  });
}
const wheel = (x, w) => [-1, 1].map(e => new THREE.CylinderGeometry(0.98, 0.98, 0.6, 20).rotateX(Math.PI / 2).translate(x, 0.98, e * (w / 2 - 0.27)));
const hub = (x, w) => [-1, 1].flatMap(e => [new THREE.CylinderGeometry(0.58, 0.58, 0.06, 16).rotateX(Math.PI / 2).translate(x, 0.98, e * (w / 2 + 0.045)), new THREE.CylinderGeometry(0.24, 0.3, 0.12, 10).rotateX(Math.PI / 2).translate(x, 0.98, e * (w / 2 + 0.08))]);

/** Buduje autobus: korzeń, człony od przodu i funkcja zmieniająca napis na wyświetlaczach. */
export function makeBus(q, { std, memo, geo, mats, dark, mesh }) {
  const kit = { std, memo, geo, mats, mesh }, doors = [], { K } = q, sol = K.typ === 'solaris', S = KSZTALT[K.typ], root = new THREE.Group(), layout = CZESCI[K.long ? 'long' : 'solo'], no = String((sol ? 640 : 800) + Math.round(q.t0 / 60) % 97), glow = (k, c, i) => memo(mats, k, () => std({ color: c, emissive: c, emissiveIntensity: i, roughness: 0.3 })), leds = [], stops = [];
  const parts = K.cars.map(() => { const o = new THREE.Group(); o.rotation.order = 'YZX'; root.add(o); return o; }), chrome = memo(mats, 'bfelga', () => std({ color: '#b9bec3', roughness: 0.35, metalness: 0.7 })), white = memo(mats, 'tdach', () => std({ color: '#dfe2e4', roughness: 0.5 }));
  layout.forEach((part, i) => {
    const front = i === 0, id = `${K.typ}${part.len}`, P = skinAt(S, part.len, K.w, K.h, true), o = new THREE.Group(); o.position.x = part.x; if (!front) o.rotation.y = Math.PI; parts[K.long ? i : 0].add(o); { const f = makeDoors(parts[K.long ? i : 0], `${K.typ}${part.len}${i}`, part.doors.map(t => part.x + (front ? 1 : -1) * (t - 0.5) * part.len), DOOR, K.w, K.h, kit); if (f) doors.push(f); }
    mesh(memo(geo, `b${id}`, () => shell(P, true)), memo(mats, `b${id}${front ? 'p' : 't'}${no}`, () => std({ map: paint(K.typ, part, { front, no, h: K.h }), roughness: 0.22, metalness: 0.08, envMapIntensity: 1.3 })), o);
    const xs = [part.axle, part.second].filter(v => v !== undefined).map(t => (t - 0.5) * part.len);
    mesh(memo(geo, `bk${id}${i}`, () => merge([...xs.flatMap(x => wheel(x, K.w)), box(part.len * 0.9, 0.5, K.w * 0.7, 0, 0.7, 0)])), dark, o); mesh(memo(geo, `bf${id}${i}`, () => merge(xs.flatMap(x => hub(x, K.w)))), chrome, o, false);
    const lamp = front ? [[0.071, 0.165], [0.081, 0.168]] : [[0.082, 0.2], [0.082, 0.255]];
    const L = mesh(memo(geo, `bl${id}${front}`, () => merge([1, -1].flatMap(k => lamp.map(([u, v]) => disc(P, 0.5 + k * u, v, front ? 0.0042 : 0.005, front ? 0.024 : 0.026))))), front ? glow('tprzod', '#fff1cf', 1.7) : glow('ttyl', '#d5141c', 1.3), o, false); if (!front) stops.push(L);
    leds.push([mesh(memo(geo, `bw${id}${front}`, () => (front ? patch(P, 0.5 - 0.08, 0.5 + 0.08, 0.815, 0.91, 0.04, 10, 2) : patch(P, 0.5 - 0.028, 0.5 + 0.028, 0.75, 0.84, 0.04, 6, 2))), dark, o, false), front ? 'p' : 't']);
    if (front) { // boczny wyświetlacz nad drzwiami i lusterka
      leds.push([mesh(memo(geo, `bs${id}`, () => patch(P, 0.4 * 0.68, 0.4 * 0.8, 0.7, 0.78, 0.04, 4, 1)), dark, o, false), 'p']);
      mesh(memo(geo, `bm${id}`, () => { const Q = P(0.5 - FRONT / 2, 0.8), w = K.w / 2; return merge([1, -1].flatMap(s => [bar([Q[0] - 0.1, K.h * 0.88, s * (w - 0.2)], [Q[0] + 0.75, K.h * 0.85, s * (w + 0.3)], 0.06), box(0.24, 1.15, 0.52, Q[0] + 0.78, K.h * 0.74, s * (w + 0.36))])); }), dark, o);
    }
    mesh(memo(geo, `bd${id}${i}`, () => merge([box(3.6, 0.5, 2.9, part.len * (front ? 0.18 : 0.05), K.h + 0.15, 0), box(2.2, 0.32, 2.2, -part.len * 0.24, K.h + 0.08, 0)])), white, o);
  });
  if (K.long) mesh(memo(geo, 'bmiech', () => merge(Array.from({ length: 8 }, (_, k) => { const e = k % 2 * 0.12; return box(0.2, K.h - Y0 - 0.5 - e, K.w * 0.95 - e * 2, (k - 3.5) * 0.24, (K.h + Y0) / 2, 0); }))), dark, parts[0]).position.x = -K.cars[0] / 2 - K.gap / 2;
  const sign = (line, head, small) => memo(mats, `bn${line}|${small ? '' : head}`, () => new THREE.MeshBasicMaterial({ toneMapped: false, map: canvasTex(small ? 128 : 512, small ? 80 : 72, (g, w, h) => {
    g.fillStyle = '#07080a'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffa820'; g.textBaseline = 'middle'; g.font = `700 ${h * 0.86}px ${FONT}`; if (small) { g.textAlign = 'center'; g.fillText(line, w / 2, h / 2 + 4, w - 8); return; } g.fillText(line, 10, h / 2 + 4, 110); g.font = `700 ${h * 0.62}px ${FONT}`; g.textAlign = 'center'; g.fillText(head.toUpperCase(), 316, h / 2 + 3, 376);
  }) })), hot = glow('bstop', '#ff2a22', 3.2), calm = glow('ttyl', '#d5141c', 1.3);
  const last = parts.length - 1, flash = makeBlinkers([[parts[0], (K.long ? K.cars[0] / 2 : 12) - 0.32, 1.95, K.w / 2 - 0.1], [parts[last], (K.long ? -K.cars[last] / 2 : -12) + 0.3, 1.95, K.w / 2 - 0.1]], `b${K.typ}${K.long}`, kit);
  return { root, parts, flash, doors(k) { for (const f of doors) f(k); }, label(line, head) { for (const [m, k] of leds) m.material = sign(line, head, k === 't'); }, brake(on) { for (const m of stops) m.material = on ? hot : calm; } };
}
