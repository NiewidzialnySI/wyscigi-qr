// Tramwaje takie, jakie jeżdżą po Bydgoszczy: Pesa Swing (5 i 3 człony), Pesa Tramicus i składy Konstal 805Na.
// Bryły i malowanie odtworzone od zera na podstawie zdjęć z Wikimedia Commons. Przód w stronę +x, prawa burta to +z, 1 jednostka = 0,5 m.
import * as THREE from 'three';
import { FONT, box, canvasTex, merge } from './models.js';

const lerp = (p, v) => { if (v <= p[0][0]) return p[0][1]; for (let i = 1; i < p.length; i++) if (v <= p[i][0]) { const [a, b] = p[i - 1], [c, d] = p[i], u = (v - a) / (c - a); return b + (d - b) * u; } return p.at(-1)[1]; };
export const Y0 = 0.42, FRONT = 0.2; // spód pudła; część obrazka przypadająca na czoło
/* nose: cofnięcie czoła na danej wysokości, side: zwężenie burty ku górze, tip: szerokość czoła, deep: głębokość zaokrąglenia */
const KSZTALT = {
  swing: { nose: [[0, 0.3], [0.06, 0.06], [0.18, 0], [0.22, 0.12], [0.32, 0.24], [0.6, 0.72], [0.8, 1.35], [0.92, 2.2], [1, 3.4]], side: [[0, 0.95], [0.1, 1], [0.72, 0.985], [0.86, 0.93], [0.95, 0.8], [1, 0.56]], deep: 2.5, pow: 2.6 },
  tramicus: { nose: [[0, 0.5], [0.08, 0.12], [0.2, 0], [0.3, 0.1], [0.36, 0.3], [0.6, 1], [0.82, 1.8], [0.93, 2.5], [1, 3.6]], side: [[0, 0.95], [0.1, 1], [0.72, 0.985], [0.86, 0.93], [0.95, 0.8], [1, 0.56]], deep: 2.7, pow: 2.3 },
  konstal: { nose: [[0, 0.22], [0.12, 0.04], [0.36, 0], [0.42, 0.06], [0.6, 0.3], [0.84, 0.66], [0.94, 0.95], [1, 1.7]], side: [[0, 0.96], [0.12, 1], [0.44, 1], [0.8, 0.95], [0.9, 0.87], [0.97, 0.68], [1, 0.45]], deep: 1.5, pow: 3.4 },
};
const LEV = [0, 0.05, 0.1, 0.18, 0.22, 0.3, 0.36, 0.44, 0.54, 0.64, 0.74, 0.82, 0.88, 0.93, 0.97, 1];

/** Punkt pudła. u: 0–0,5 prawa burta od tyłu, środek czoła w 0,5, dalej lewa burta; v: wysokość 0–1. */
export function skinAt(S, len, w, h, cab) {
  return (u, v, off = 0) => {
    const n = lerp(S.side, v) * w / 2, s = u < 0.5 ? 1 : -1, q = Math.min(u, 1 - u) * 2, y = Y0 + v * (h - Y0);
    if (!cab) return [-len / 2 + len * q, y, s * (n + off)];
    const flat = 1 - FRONT, x0 = len / 2 - S.deep, back = lerp(S.nose, v);
    if (q <= flat) return [-len / 2 + (x0 + len / 2 - back * 0.5) * (q / flat), y, s * (n + off)];
    const t = (q - flat) / FRONT * Math.PI / 2, c = Math.sin(t) ** (2 / S.pow), d = Math.cos(t) ** (2 / S.pow); return [x0 - back * 0.5 + (S.deep - back * 0.5) * c + off * Math.sin(t), y, s * (n * d + off * Math.cos(t))];
  };
}
const geometry = (v, uv, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };
export function shell(P, cab) {
  const v = [], uv = [], idx = [], f = FRONT / 2, us = cab ? [0, 0.1, 0.2, 0.3, 0.5 - f, ...Array.from({ length: 17 }, (_, i) => 0.5 - f + f * 2 * (i + 1) / 18), 0.5 + f, 0.7, 0.8, 0.9, 1] : null, M = LEV.length;
  const sheet = list => { const n = v.length / 3; for (const u of list) for (const b of LEV) { v.push(...P(Math.min(0.99999, u), b)); uv.push(u, b); } for (let i = 0; i + 1 < list.length; i++) for (let j = 0; j + 1 < M; j++) { const a = n + i * M + j, e = a + M; idx.push(a, e, a + 1, e, e + 1, a + 1); } };
  if (cab) sheet(us); else { sheet([0, 0.25, 0.499999]); sheet([0.5, 0.75, 1]); }
  const half = cab ? us.filter(u => u <= 0.5) : [0, 0.25, 0.499999], n = v.length / 3; // dach
  half.forEach(u => { const a = P(u, 1), b = P(1 - u - 1e-6, 1); v.push(...a, a[0], a[1] + 0.06, 0, ...b); uv.push(0.1, 0.999, 0.1, 0.999, 0.1, 0.999); });
  for (let i = 0; i + 1 < half.length; i++) for (const k of [0, 1]) { const a = n + i * 3 + k, e = a + 3; idx.push(a, e, a + 1, e, e + 1, a + 1); }
  for (const e of cab ? [0] : [0, 0.499999]) { const m = v.length / 3; for (const b of LEV) { v.push(...P(e, b), ...P(1 - e - 1e-6, b)); uv.push(0.002, 0.31, 0.002, 0.31); } for (let j = 0; j + 1 < M; j++) { const a = m + j * 2; e ? idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) : idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
  return geometry(v, uv, idx);
}
/** Płat przylegający do pudła: wyświetlacz, lampy, numer. */
export function patch(P, u0, u1, v0, v1, off = 0.035, nu = 8, nv = 2) {
  const v = [], uv = [], idx = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { v.push(...P(u0 + (u1 - u0) * i / nu, v0 + (v1 - v0) * j / nv, off)); uv.push(i / nu, j / nv); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, e = a + nv + 1; idx.push(a, e, a + 1, e, e + 1, a + 1); } return geometry(v, uv, idx);
}

/** Okrągły płat na pudle: reflektor. */
export function disc(P, u, v, ru, rv, off = 0.045) {
  const p = [...P(u, v, off)], uv = [0.5, 0.5], idx = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI * 2; p.push(...P(u + Math.cos(a) * ru, v + Math.sin(a) * rv, off)); uv.push(0.5, 0.5); if (i) idx.push(0, i, i + 1); } return geometry(p, uv, idx);
}

/* ---------- malowanie ---------- */
const BLUE = '#1c4fae', RED = '#c3202e', WHITE = '#f1f2f2', INK = '#0f1318', CREAM = '#ead9ae';
export function crest(g, x, y, s) { // herb miasta: czerwony mur z trzema wieżami
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x - s, y - s); g.lineTo(x + s, y - s); g.lineTo(x + s, y + s * 0.4); g.quadraticCurveTo(x + s, y + s * 1.3, x, y + s * 1.5); g.quadraticCurveTo(x - s, y + s * 1.3, x - s, y + s * 0.4); g.fill();
  g.fillStyle = '#c8202c'; g.fillRect(x - s * 0.75, y, s * 1.5, s * 0.8); for (const [d, t] of [[-0.55, -0.5], [0, -0.8], [0.55, -0.5]]) g.fillRect(x + (d - 0.17) * s, y + t * s, s * 0.34, s * (0.9 - t)); g.fillStyle = '#1c2a44'; g.fillRect(x - s * 0.18, y + s * 0.3, s * 0.36, s * 0.5);
}
/** cab: 1 przód, -1 tył, 0 środek. doors: położenia drzwi (0–1 od tyłu członu) na prawej burcie pojazdu. */
function paint(type, { cab, doors, bogie, no, flip }) {
  const W = cab ? 2048 : 1024, H = 512, f = cab ? FRONT / 2 : 0;
  return canvasTex(W, H, g => {
    const y = v => H * (1 - v), R = (c, a, b, u0 = 0, u1 = 1) => { g.fillStyle = c; g.fillRect(u0 * W, y(b), (u1 - u0) * W, y(a) - y(b)); };
    const glass = (u0, u1, a, b, r = 8) => { const X = u0 * W, Y = y(b), w = (u1 - u0) * W, h = y(a) - Y, q = g.createLinearGradient(0, Y, 0, Y + h); q.addColorStop(0, '#39464f'); q.addColorStop(0.45, '#1a2127'); q.addColorStop(1, '#0c1014'); g.fillStyle = q; g.beginPath(); g.roundRect(X, Y, w, h, r); g.fill(); g.save(); g.clip(); g.fillStyle = 'rgba(205,225,240,.10)'; g.beginPath(); g.moveTo(X + w * 0.1, Y + h); g.lineTo(X + w * 0.45, Y); g.lineTo(X + w * 0.75, Y); g.lineTo(X + w * 0.4, Y + h); g.fill(); g.restore(); };
    const U = (side, t) => { const q = t * (0.5 - f); return side ? 1 - q : q; }, span = (side, a, b) => [U(side, a), U(side, b)].sort((p, q) => p - q); // side 0: +z, 1: −z; t od tyłu członu
    const right = flip ? 1 : 0, low = type === 'konstal';
    if (low) { R(CREAM, 0, 1); R('#8f9296', 0.93, 1); R('#1f3f86', 0, 0.17); R('#b9222b', 0.17, 0.44); R('#7c1820', 0.435, 0.45); }
    else if (type === 'swing') { R(WHITE, 0, 1); R(BLUE, 0, 0.19); R(RED, 0.19, 0.225); R(INK, 0.3, 0.76); }
    else { R(BLUE, 0, 1); R(WHITE, 0.86, 1); R(WHITE, 0.79, 0.815); R(WHITE, 0.235, 0.32); R(RED, 0.13, 0.235); R(WHITE, 0.105, 0.13); }
    for (const side of [0, 1]) {
      const D = side === right ? doors.map(d => (flip ? 1 - d : d)) : [], half = low ? 0.075 : cab ? 0.095 : 0.125, free = []; let a = 0.03; const last = cab ? low ? 0.9 : 0.8 : 0.97;
      for (const d of [...D].sort((p, q) => p - q)) { if (d - half - 0.012 > a + 0.03) free.push([a, d - half - 0.012]); a = d + half + 0.012; } if (last > a + 0.05) free.push([a, last]);
      for (const [p, q] of free) { const n = Math.max(1, Math.round((q - p) / (low ? 0.12 : cab ? 0.2 : 0.28))); for (let i = 0; i < n; i++) { const s = span(side, p + (q - p) * i / n + 0.006, p + (q - p) * (i + 1) / n - 0.006); if (low) { const e = [s[0] - 0.0015, s[1] + 0.0015]; g.fillStyle = '#30333a'; g.beginPath(); g.roundRect(e[0] * W, y(0.8), (e[1] - e[0]) * W, y(0.49) - y(0.8), 12); g.fill(); } glass(...s, low ? 0.5 : 0.33, low ? 0.79 : 0.74); if (i % 2 === 0) R('rgba(190,205,215,.28)', 0.67, 0.675, ...s); } }
      for (const d of D) { // dwuskrzydłowe drzwi
        const s = span(side, d - half, d + half), m = (s[0] + s[1]) / 2, frame = low ? '#b9222b' : type === 'swing' ? '#0b0d10' : '#f1f2f2', p = 2.5 / W, top = low ? 0.82 : 0.77;
        R('#0a0b0d', 0.03, top, s[0] - p, s[1] + p); for (const [l, r] of [[s[0], m - p / 2], [m + p / 2, s[1]]]) { R(frame, 0.045, top - 0.01, l, r); const e = (r - l) * (low ? 0.16 : 0.1); if (low) { R(CREAM, 0.44, top - 0.01, l, r); glass(l + e, r - e, 0.16, 0.42, 5); glass(l + e, r - e, 0.47, top - 0.03, 5); } else { glass(l + e, r - e, 0.08, top - 0.03, 6); R('#d9b021', 0.3, 0.48, l + e * 1.6, l + e * 2.1); } }
        R('#e2b41f', 0.036, 0.045, ...s);
      }
      if (bogie !== null && !low) for (const b of bogie) { // osłona wózka
        const c = U(side, flip ? 1 - b : b) * W, r = W * (cab ? 0.062 : 0.15), Y = y(0); g.fillStyle = type === 'swing' ? '#2560c4' : '#2a63c6'; g.beginPath(); g.moveTo(c - r, Y); g.quadraticCurveTo(c - r * 0.86, y(0.2), c - r * 0.5, y(0.215)); g.lineTo(c + r * 0.5, y(0.215)); g.quadraticCurveTo(c + r * 0.86, y(0.2), c + r, Y); g.fill(); g.strokeStyle = 'rgba(6,16,48,.65)'; g.lineWidth = 3; g.stroke(); g.lineWidth = 2; for (const k of [0.05, 0.085, 0.12]) { g.beginPath(); g.moveTo(c - r * 0.6, y(k)); g.lineTo(c + r * 0.6, y(k)); g.stroke(); }
      }
      if (cab) { // herb, numer i okno kabiny
        const X = U(side, low ? 0.94 : 0.66) * W; if (!low) crest(g, X, y(0.135), 11); g.fillStyle = low ? '#fff' : '#eef1f5'; g.font = `700 ${low ? 34 : 24}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(no, U(side, low ? 0.45 : 0.76) * W, y(low ? 0.3 : 0.12));
        if (!low) { const s = span(side, 0.84, 1), k = side ? -1 : 1, x0 = U(side, 0.83) * W, x1 = U(side, 1) * W; g.fillStyle = WHITE; g.beginPath(); g.moveTo(x0, y(0.3)); g.lineTo(x0 + k * 14, y(0.86)); g.lineTo(x1, y(0.86)); g.lineTo(x1, y(0.3)); g.fill(); void s; g.fillStyle = '#141a20'; g.beginPath(); g.moveTo(x0 + k * 26, y(0.36)); g.lineTo(x0 + k * 32, y(0.77)); g.lineTo(x1 - k * 18, y(0.77)); g.lineTo(x1 - k * 4, y(0.36)); g.fill(); }
      }
    }
    if (cab) {
      const c = 0.5, e = FRONT / 2, front = cab > 0, F = (col, a, b, u) => R(col, a, b, c - u, c + u), txt = (t, v, px, col, u = 0) => { g.fillStyle = col; g.font = `700 ${px}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, (c + u) * W, y(v)); };
      const pane = (a, b, u0, u1) => { const q = g.createLinearGradient(0, y(b), 0, y(a)); q.addColorStop(0, '#46535c'); q.addColorStop(0.35, '#222a31'); q.addColorStop(1, '#0d1115'); g.fillStyle = q; g.beginPath(); g.moveTo((c - u0) * W, y(a)); g.lineTo((c - u1) * W, y(b) + 14); g.quadraticCurveTo((c - u1) * W, y(b), (c - u1) * W + 16, y(b)); g.lineTo((c + u1) * W - 16, y(b)); g.quadraticCurveTo((c + u1) * W, y(b), (c + u1) * W, y(b) + 14); g.lineTo((c + u0) * W, y(a)); g.fill(); g.fillStyle = 'rgba(210,228,240,.09)'; g.beginPath(); g.moveTo((c - u0 * 0.7) * W, y(a)); g.lineTo((c - u0 * 0.1) * W, y(b)); g.lineTo((c + u0 * 0.4) * W, y(b)); g.lineTo((c - u0 * 0.2) * W, y(a)); g.fill(); };
      if (type === 'swing') {
        F(WHITE, 0.2, 0.9, e); F(BLUE, 0, 0.135, e); F('#14171b', 0.135, 0.205, e * 1.02); F('#23282e', 0.165, 0.172, e); g.fillStyle = '#15191e'; g.beginPath(); g.roundRect((c - e * 0.86) * W, y(0.9), e * 1.72 * W, y(0.225) - y(0.9), 34); g.fill(); pane(front ? 0.31 : 0.4, 0.8, e * 0.76, e * 0.74); F('#0e1114', 0.9, 0.95, e * 0.7);
        if (front) { g.strokeStyle = '#07090b'; g.lineWidth = 6; g.beginPath(); g.moveTo((c - e * 0.1) * W, y(0.3)); g.lineTo((c + e * 0.34) * W, y(0.47)); g.stroke(); } txt(no, 0.07, 40, '#fff', e * 0.12); F('#0c0e11', 0.03, 0.1, 0); R('#0c0e11', 0.03, 0.1, c + e * 0.55, c + e * 0.78);
      } else if (type === 'tramicus') {
        F(WHITE, 0.24, 0.94, e); F(BLUE, 0, 0.16, e); F('#17191d', 0.16, 0.215, e * 1.04); R(BLUE, 0.84, 0.87, c - e, c + e); g.fillStyle = '#12161a'; g.beginPath(); g.roundRect((c - e * 0.84) * W, y(0.84), e * 1.68 * W, y(0.35) - y(0.84), 26); g.fill(); pane(0.37, 0.81, e * 0.78, e * 0.7); crest(g, (c - e * 0.14) * W, y(0.29), 9); txt(no, 0.285, 27, '#20242a', e * 0.14);
        for (const k of [-1, 1]) { g.fillStyle = BLUE; g.beginPath(); g.moveTo((c + k * e * 0.3) * W, y(0.25)); g.lineTo((c + k * e * 0.36) * W, y(0.315)); g.lineTo((c + k * e * 0.86) * W, y(0.335)); g.lineTo((c + k * e * 0.84) * W, y(0.25)); g.fill(); }
      } else {
        F('#1f3f86', 0, 0.17, e); F('#b9222b', 0.17, 0.44, e); F(CREAM, 0.45, 0.93, e); F('#24272b', 0.1, 0.16, e); pane(0.48, front ? 0.8 : 0.78, e * 0.8, e * 0.74); F('#b9222b', 0.47, 0.81, 0); R('#2b2f34', 0.48, 0.8, c - 0.0012, c + 0.0012); txt(no, 0.36, 34, '#fff'); F('#16181b', 0.82, 0.915, e * 0.62);
        if (front) { g.strokeStyle = '#101214'; g.lineWidth = 4; for (const k of [-0.5, 0.2]) { g.beginPath(); g.moveTo((c + k * e) * W, y(0.48)); g.lineTo((c + (k + 0.3) * e) * W, y(0.6)); g.stroke(); } }
      }
    }
    g.fillStyle = 'rgba(30,28,24,.10)'; for (let i = 0; i < 260; i++) g.fillRect(Math.random() * W, y(Math.random() ** 3 * 0.2), 2 + Math.random() * 26, 2); // kurz przy szynach
    const q = g.createLinearGradient(0, y(0.12), 0, H); q.addColorStop(0, 'rgba(20,18,15,0)'); q.addColorStop(1, 'rgba(20,18,15,.35)'); g.fillStyle = q; g.fillRect(0, y(0.12), W, H);
  });
}

/* ---------- osprzęt ---------- */
export const bar = (a, b, r = 0.07) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), 6); return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); };
const panto = h => merge([box(2.4, 0.18, 1.5, 0, h + 0.3, 0), ...[-0.45, 0.45].map(z => bar([1, h + 0.4, z], [-1.5, h + 2.3, z * 0.5], 0.08)), bar([-1.5, h + 2.3, 0], [0.9, h + 4.2, 0], 0.07), bar([-1.5, h + 2.2, 0.35], [0.8, h + 4.1, 0.6], 0.035), bar([-1.5, h + 2.2, -0.35], [0.8, h + 4.1, -0.6], 0.035), ...[0.65, 1.15].flatMap(x => [bar([x, h + 4.3, -1.2], [x, h + 4.3, 1.2], 0.05), bar([x, h + 4.3, 1.2], [x, h + 4, 1.75], 0.045), bar([x, h + 4.3, -1.2], [x, h + 4, -1.75], 0.045)])]);
const pod = (l, w, h, x, y) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(-w / 2 + 0.12, h * 0.75); s.quadraticCurveTo(-w / 2 + 0.2, h, -w / 2 + 0.55, h); s.lineTo(w / 2 - 0.55, h); s.quadraticCurveTo(w / 2 - 0.2, h, w / 2 - 0.12, h * 0.75); s.lineTo(w / 2, 0); return new THREE.ExtrudeGeometry(s, { depth: l, bevelEnabled: false, curveSegments: 4 }).rotateY(Math.PI / 2).translate(x - l / 2, y, 0); };
const wheels = (xs, w) => merge(xs.flatMap(x => [box(4.4, 0.5, w * 0.62, x, 0.62, 0), ...[-1, 1].flatMap(e => [-1.75, 1.75].map(d => new THREE.CylinderGeometry(0.6, 0.6, 0.26, 16).rotateX(Math.PI / 2).translate(x + d, 0.6, e * 1.45)))]));

/** Układ członów: doors i bogie liczone 0–1 od tyłu członu. */
const UKLAD = {
  swing: [{ doors: [0.3], bogie: [0.52] }, { doors: [0.5], bogie: [] }, { doors: [], bogie: [0.5] }, { doors: [0.5], bogie: [] }, { doors: [0.7], bogie: [0.48] }],
  swing3: [{ doors: [0.3], bogie: [0.52] }, { doors: [0.28, 0.74], bogie: [] }, { doors: [0.7], bogie: [0.48] }],
  tramicus: [{ doors: [0.24], bogie: [0.52] }, { doors: [0.26, 0.74], bogie: [] }, { doors: [], bogie: [0.5] }, { doors: [0.26, 0.74], bogie: [] }, { doors: [0.76], bogie: [0.48] }],
};
const NUMERY = { swing: s => 101 + s % 22, swing3: s => 171 + s % 2, tramicus: s => 364 + s % 2, konstal: s => 210 + s % 90 };

/** Ruchome drzwi na prawej burcie: xs to środki drzwi w układzie członu. Zamkniętych nie rysujemy, bo są na malowaniu pudła. */
export function makeDoors(o, key, xs, half, w, h, { memo, geo, mats, std, mesh }) {
  if (!xs.length) return null; const y0 = Y0 + 0.08, H = (h - Y0) * 0.76, g = new THREE.Group(); g.position.z = w / 2; g.visible = false; o.add(g);
  const inside = memo(mats, 'wnetrze', () => std({ roughness: 0.8, emissive: '#fff', emissiveIntensity: 0.18, ...(m => ({ map: m, emissiveMap: m }))(canvasTex(128, 256, c => { c.fillStyle = '#3b4148'; c.fillRect(0, 0, 128, 256); c.fillStyle = '#6a7178'; c.fillRect(0, 0, 128, 70); c.fillStyle = '#20252a'; c.fillRect(8, 40, 112, 74); c.fillStyle = '#27407f'; for (const x of [14, 74]) { c.beginPath(); c.roundRect(x, 118, 40, 74, 8); c.fill(); } c.fillStyle = '#8b8f92'; c.fillRect(0, 222, 128, 34); c.fillStyle = '#e8bd2a'; c.fillRect(0, 218, 128, 5); for (const x of [30, 94]) c.fillRect(x, 0, 5, 222); })) }));
  const pane = memo(mats, 'skrzydlo_drzwi', () => std({ roughness: 0.2, metalness: 0.1, map: canvasTex(64, 256, c => { c.fillStyle = '#14181c'; c.fillRect(0, 0, 64, 256); const q = c.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, '#54646f'); q.addColorStop(1, '#1a2127'); c.fillStyle = q; c.fillRect(7, 9, 50, 236); c.fillStyle = '#e0b421'; c.fillRect(46, 110, 4, 60); }) }));
  mesh(memo(geo, `dw${key}`, () => merge(xs.map(x => box(half * 2, H, 0.04, x, y0 + H / 2, 0.03)))), inside, g, false);
  const leaf = [-1, 1].map(e => mesh(memo(geo, `ds${key}${e}`, () => merge(xs.map(x => box(half * 0.97, H, 0.07, x + e * half / 2, y0 + H / 2, 0.07)))), pane, g));
  return k => { g.visible = k > 0.01; const out = Math.min(1, k * 4), t = Math.max(0, k * 1.25 - 0.25); leaf.forEach((m, i) => { m.position.set((i ? 1 : -1) * half * 0.94 * t, 0, 0.13 * out); }); };
}
/** Kierunkowskazy w rogach pojazdu: jedna siatka na każdą stronę. list: [człon, x, wysokość, połowa szerokości]. */
export function makeBlinkers(list, key, { memo, geo, mats, std, mesh }) {
  const off = memo(mats, 'migacz0', () => std({ color: '#8a4a10', roughness: 0.4 })), on = memo(mats, 'migacz1', () => std({ color: '#ff9a1a', emissive: '#ff8a00', emissiveIntensity: 5, roughness: 0.4 }));
  const m = [-1, 1].map(e => list.map(([o, x, y, z], i) => mesh(memo(geo, `mg${key}${i}${e}`, () => merge([box(0.12, 0.3, 0.3, x, y, e * (z - 0.42)), box(0.34, 0.16, 0.07, x - Math.sign(x) * 1.7, y + 0.2, e * (z + 0.02))])), off, o, false))); let was = 0;
  return (turn, lit) => { const s = lit ? turn : 0; if (s === was) return; was = s; m.forEach((l, i) => l.forEach(q => { q.material = s === 2 || s === (i ? 1 : -1) ? on : off; })); };
}

/** Buduje cały tramwaj: korzeń i człony w kolejności od przodu. */
export function makeTram(q, { std, memo, geo, mats, dark, mesh }) {
  const kit = { std, memo, geo, mats, mesh }, doors = [], { K, r } = q, type = K.typ, look = type === 'swing3' ? 'swing' : type, S = KSZTALT[look], root = new THREE.Group(), n = K.cars.length, no = NUMERY[type](Math.round(q.t0 / 60)), leds = [], glow = (k, c, i) => memo(mats, k, () => std({ color: c, emissive: c, emissiveIntensity: i, roughness: 0.3 }));
  const board = (key, w, h, f) => memo(mats, key, () => new THREE.MeshBasicMaterial({ toneMapped: false, map: canvasTex(w, h, f) }));
  const led = () => board(`nr${r.line}|${r.head}`, 512, 96, g => { g.fillStyle = '#07080a'; g.fillRect(0, 0, 512, 96); g.fillStyle = '#ffa31a'; g.textBaseline = 'middle'; g.font = `700 72px ${FONT}`; g.fillText(r.line, 12, 52); g.font = `700 50px ${FONT}`; g.fillText(r.head.toUpperCase(), 104, 52, 396); });
  const white = memo(mats, 'tdach', () => std({ color: '#dfe2e4', roughness: 0.5 })), grey = memo(mats, 'tszary', () => std({ color: '#6d7276', roughness: 0.6, metalness: 0.3 }));
  // Człon z czołem; dla 805Na wagon składa się z dwóch takich połówek
  const end = (o, len, front, spec, flip, x = 0) => {
    const id = `${look}${len}`, P = skinAt(S, len, K.w, K.h, true), g = memo(geo, `t${id}`, () => shell(P, true)), h = new THREE.Group(); h.position.x = x; if (flip) h.rotation.y = Math.PI; o.add(h);
    mesh(g, memo(mats, `t${type}${len}${front ? 'p' : 't'}${spec.key ?? ''}`, () => std({ map: paint(look, { cab: front ? 1 : -1, doors: spec.doors, bogie: spec.bogie, no: spec.no, flip }), roughness: 0.24, metalness: 0.05, envMapIntensity: 1.3 })), h);
    const at = { swing: [[0.044, 0.262], [0.056, 0.264], [0.068, 0.267]], tramicus: [[0.045, 0.285], [0.058, 0.29], [0.071, 0.295]], konstal: [[0.056, 0.29]] }[look], big = look === 'konstal' ? 1.7 : 1;
    mesh(memo(geo, `l${id}`, () => merge([1, -1].flatMap(k => at.map(([u, v]) => disc(P, 0.5 + k * u, v, 0.0052 * big, 0.021 * big))))), front ? glow('tprzod', '#fff1cf', 1.7) : glow('ttyl', '#d5141c', 1.3), h, false);
    if (front || look !== 'konstal') leds.push(mesh(memo(geo, `w${id}`, () => patch(P, 0.5 - 0.054, 0.5 + 0.054, ...(look === 'swing' ? [0.735, 0.815] : look === 'tramicus' ? [0.735, 0.815] : [0.825, 0.91]), 0.05, 10, 2)), led(), h, false));
    if (front) mesh(memo(geo, `m${id}`, () => { const Q = P(0.5 - FRONT / 2, 0.62), z = K.w / 2; return merge([1, -1].flatMap(s => [bar([Q[0] - 0.2, K.h * 0.76, s * (z - 0.15)], [Q[0] + 0.7, K.h * 0.72, s * (z + 0.5)], 0.05), box(0.22, 1, 0.5, Q[0] + 0.7, K.h * 0.62, s * (z + 0.55))])); }), dark, h);
    return h;
  };
  const parts = K.cars.map((len, i) => {
    const o = new THREE.Group(); o.rotation.order = 'YZX'; root.add(o);
    { const L = look === 'konstal', D = L ? [...[0.24, 0.8].map(d => (d - 0.5) * len / 2 + len / 4), ...[0.2, 0.76].map(d => (d - 0.5) * len / 2 - len / 4)] : UKLAD[type][i].doors.map(d => (d - 0.5) * len), f = makeDoors(o, `${type}${i}`, D, L ? 0.075 * len / 2 : (i === 0 || i === n - 1 ? 0.095 : 0.125) * len, K.w, K.h, kit); if (f) doors.push(f); }
    if (look === 'konstal') {
      const L = len / 2, num = String(no + i); end(o, L, true, { doors: [0.24, 0.8], bogie: null, no: num, key: num }, false, L / 2); end(o, L, false, { doors: [0.2, 0.76], bogie: null, no: num, key: num }, true, -L / 2);
      mesh(memo(geo, 'kwoz', () => wheels([-len * 0.27, len * 0.27], K.w)), dark, o); mesh(memo(geo, 'kdach', () => merge([-7, 0, 6.5].map(x => pod(3.4, 2.2, 0.5, x, K.h)))), white, o); mesh(memo(geo, 'kspod', () => merge([box(len * 0.24, 0.6, K.w * 0.8, 0, 0.6, 0), box(1, 0.25, 0.3, len / 2 + 0.3, 0.75, 0), box(1, 0.25, 0.3, -len / 2 - 0.3, 0.75, 0)])), dark, o);
      if (i === 0) mesh(memo(geo, 'kpan', () => panto(K.h).translate(5, 0, 0)), grey, o); return o;
    }
    const U = UKLAD[type][i], cab = i === 0 || i === n - 1, back = i === n - 1;
    if (cab) end(o, len, !back, { doors: U.doors, bogie: U.bogie, no: String(no), key: no }, back);
    else mesh(memo(geo, `t${len}s`, () => shell(skinAt(S, len, K.w, K.h, false), false)), memo(mats, `t${type}${i}`, () => std({ map: paint(look, { cab: 0, doors: U.doors, bogie: U.bogie, no: '' }), roughness: 0.24, metalness: 0.05, envMapIntensity: 1.3 })), o);
    if (U.bogie.length) mesh(memo(geo, `twoz${len}${i}`, () => wheels(U.bogie.map(b => (b - 0.5) * len), K.w)), dark, o);
    const roof = len - (cab ? 6.4 : 1.6); mesh(memo(geo, `tdach${len}${i}`, () => { const x = cab ? (back ? 1 : -1) * 2.2 : 0; return roof > 7 ? merge([pod(roof * 0.46, K.w * 0.6, 0.62, x - roof * 0.26, K.h), pod(roof * 0.4, K.w * 0.6, 0.5, x + roof * 0.26, K.h)]) : pod(roof, K.w * 0.6, 0.6, x, K.h); }), white, o);
    if (i === 1) mesh(memo(geo, 'tpan', () => panto(K.h + 0.5)), grey, o);
    if (i < n - 1) { const m = -len / 2 - K.gap / 2; mesh(memo(geo, 'tmiech', () => merge(Array.from({ length: 6 }, (_, k) => { const e = k % 2 * 0.1, a = K.w / 2 * 0.95 - e, t = K.h - 0.12 - e, s = new THREE.Shape([[-a, Y0 + 0.25], [a, Y0 + 0.25], [a, K.h * 0.76], [a * 0.92, K.h * 0.88], [a * 0.72, t - 0.1], [a * 0.5, t], [-a * 0.5, t], [-a * 0.72, t - 0.1], [-a * 0.92, K.h * 0.88], [-a, K.h * 0.76]].map(p => new THREE.Vector2(...p))); return new THREE.ExtrudeGeometry(s, { depth: 0.13, bevelEnabled: false }).rotateY(Math.PI / 2).translate((k - 2.5) * 0.24 - 0.065, 0, 0); }))), dark, o).position.x = m; }
    return o;
  });
  const flash = makeBlinkers([[parts[0], K.cars[0] / 2 - 0.75, K.h * 0.3, K.w / 2 - 0.1], [parts[n - 1], -K.cars[n - 1] / 2 + 0.75, K.h * 0.3, K.w / 2 - 0.1]], type, kit);
  return { root, parts, flash, doors(k) { for (const f of doors) f(k); }, label() { for (const m of leds) m.material = led(); } };
}
