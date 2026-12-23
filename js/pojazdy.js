// Wygląd znaków drogowych, sygnalizacji, tramwajów, pociągów i lotniska.
import * as THREE from 'three';
import { TILE, exists, height } from './miasto.js';
import { FONT, box, canvasTex, merge } from './models.js';
import { SKLAD, airport, clock, planes, railsOver, resetRuch, rolling, setBodies } from './ruch.js';

/* ---------- znaki ---------- */
const N = 8, C = 128, BLUE = '#0b5cad', RED = '#cf1b22', YEL = '#f7c600';
const poly = (g, pts, fill) => { g.fillStyle = fill; g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); g.closePath(); g.fill(); };
const disc = (g, r, fill) => { g.fillStyle = fill; g.beginPath(); g.arc(64, 64, r, 0, 7); g.fill(); };
const tri = (g, up) => { const f = (m, c) => poly(g, up ? [[64, 6 + m * 1.7], [124 - m * 1.5, 116 - m], [4 + m * 1.5, 116 - m]] : [[64, 122 - m * 1.7], [124 - m * 1.5, 12 + m], [4 + m * 1.5, 12 + m]], c); f(0, RED); f(10, YEL); };
const text = (g, s, y, px, c, w = 110) => { g.fillStyle = c; g.font = `700 ${px}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, 64, y, w); };
const plate = (g, c = BLUE) => { g.fillStyle = '#fff'; g.fillRect(6, 6, 116, 116); g.fillStyle = c; g.fillRect(10, 10, 108, 108); };
const walker = (g, c, x = 64, y = 60, k = 1) => { g.save(); g.translate(x, y); g.scale(k, k); g.strokeStyle = g.fillStyle = c; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.arc(2, -24, 6.5, 0, 7); g.fill(); g.beginPath(); for (const l of [[0, -13, -2, 8], [-2, 8, -14, 26], [-2, 8, 11, 25], [0, -10, -13, 3], [0, -10, 13, 0]]) { g.moveTo(l[0], l[1]); g.lineTo(l[2], l[3]); } g.stroke(); g.restore(); };
const wagon = (g, c, tram) => { g.fillStyle = c; g.fillRect(42, 42, 44, 50); if (tram) { g.fillRect(62, 28, 4, 16); g.fillRect(50, 26, 28, 4); } g.fillStyle = tram ? BLUE : YEL; g.fillRect(48, 50, 32, 18); g.fillStyle = c; g.fillRect(36, 96, 56, 5); };
const DRAW = {
  'A-7': g => tri(g, false), 'B-20': g => { const o = r => Array.from({ length: 8 }, (_, i) => [64 + Math.cos((i + 0.5) * Math.PI / 4) * r, 64 + Math.sin((i + 0.5) * Math.PI / 4) * r]); poly(g, o(62), '#fff'); poly(g, o(57), RED); text(g, 'STOP', 67, 44, '#fff', 96); },
  'B-2': g => { disc(g, 60, RED); g.fillStyle = '#fff'; g.fillRect(20, 52, 88, 24); }, 'C-12': g => { disc(g, 60, '#fff'); disc(g, 56, BLUE); g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = 9; for (let i = 0; i < 3; i++) { const a = i * 2.094; g.beginPath(); g.arc(64, 64, 31, a, a + 1.35); g.stroke(); const e = a + 1.45, x = 64 + Math.cos(e) * 31, y = 64 + Math.sin(e) * 31; poly(g, [[x - Math.sin(e) * 15, y + Math.cos(e) * 15], [x + Math.cos(e) * 13, y + Math.sin(e) * 13], [x - Math.cos(e) * 13, y - Math.sin(e) * 13]], '#fff'); } },
  'D-3': g => { plate(g); g.fillStyle = '#fff'; g.fillRect(56, 46, 16, 62); poly(g, [[64, 18], [92, 54], [36, 54]], '#fff'); },
  'D-6': g => { plate(g); poly(g, [[64, 20], [112, 106], [16, 106]], '#fff'); walker(g, '#111', 64, 76, 0.85); g.fillStyle = '#111'; for (let i = 0; i < 4; i++) g.fillRect(36 + i * 16, 99, 9, 4); },
  'D-15': g => { plate(g); g.fillStyle = '#fff'; g.fillRect(24, 34, 80, 48); g.fillStyle = BLUE; for (let i = 0; i < 4; i++) g.fillRect(29 + i * 18, 40, 14, 17); disc.call; g.fillStyle = '#fff'; for (const x of [42, 86]) { g.beginPath(); g.arc(x, 85, 9, 0, 7); g.fill(); } }, 'D-17': g => { plate(g); wagon(g, '#fff', true); },
  'D-40': g => { plate(g); poly(g, [[58, 62], [84, 36], [110, 62]], '#fff'); g.fillStyle = '#fff'; g.fillRect(64, 60, 40, 32); walker(g, '#fff', 36, 74, 0.9); }, 'A-9': g => { tri(g, true); g.fillStyle = '#111'; for (const x of [38, 54, 70, 86]) g.fillRect(x, 62, 6, 40); g.fillRect(32, 72, 64, 5); g.fillRect(32, 88, 64, 5); },
  'A-10': g => { tri(g, true); g.fillStyle = '#111'; g.fillRect(40, 72, 48, 24); g.fillRect(70, 58, 18, 18); g.fillRect(46, 60, 8, 14); for (const x of [48, 64, 80]) { g.beginPath(); g.arc(x, 99, 6, 0, 7); g.fill(); } }, 'A-21': g => { tri(g, true); g.save(); g.translate(16, 28); g.scale(0.75, 0.75); wagon(g, '#111', true); g.restore(); },
  'G-3': g => { for (const [w, c] of [[24, RED], [14, '#fff']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(8, 34); g.lineTo(120, 94); g.moveTo(120, 34); g.lineTo(8, 94); g.stroke(); } },
  'B-43': g => { g.fillStyle = '#111'; g.fillRect(8, 2, 112, 124); g.fillStyle = '#fff'; g.fillRect(11, 5, 106, 118); g.save(); g.translate(16, 4); g.scale(0.75, 0.75); disc(g, 60, RED); disc(g, 46, '#fff'); text(g, '30', 68, 56, '#111'); g.restore(); text(g, 'STREFA', 109, 25, '#111'); },
  'A-6d': g => { tri(g, true); g.fillStyle = '#111'; g.fillRect(58, 48, 11, 54); g.fillRect(66, 72, 22, 6); }, 'D-51': g => { plate(g); g.fillStyle = '#fff'; g.fillRect(34, 48, 60, 36); disc(g, 12, BLUE); }, 'D-8': g => { plate(g); text(g, 'KONIEC', 64, 28, '#fff'); }, 'D-7': g => { plate(g); g.fillStyle = '#fff'; g.fillRect(40, 24, 10, 80); g.fillRect(78, 24, 10, 80); },
  'A-14': g => { tri(g, true); walker(g, '#111', 64, 78, 0.8); }, 'A-12a': g => { tri(g, true); g.fillStyle = '#111'; poly(g, [[46, 102], [54, 50], [58, 50], [54, 102]], '#111'); poly(g, [[82, 102], [74, 50], [70, 50], [74, 102]], '#111'); },
};
const draw = (g, code) => {
  const v = /^B-33\[(\d+)\]/.exec(code), town = /^(E-1[78]a):(.+)/.exec(code);
  if (v) { disc(g, 62, RED); disc(g, 47, '#fff'); text(g, v[1], 69, v[1].length > 2 ? 46 : 62, '#111', 80); return true; }
  if (town) { g.fillStyle = '#fff'; g.fillRect(0, 40, 128, 48); g.fillStyle = '#12713a'; g.fillRect(2, 42, 124, 44); text(g, town[2], 65, 26, '#fff', 116); if (town[1] === 'E-18a') { g.strokeStyle = RED; g.lineWidth = 6; g.beginPath(); g.moveTo(4, 86); g.lineTo(124, 42); g.stroke(); } return true; }
  if (DRAW[code]) { DRAW[code](g); return true; } return false;
};

let store = null;
/** Wczytuje znaki raz i dzieli je na kafle miasta. */
export async function loadZnaki(read = () => fetch(new URL('../miasto/znaki.json', import.meta.url), { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(`Znaki: ${r.status}`); return r.json(); })) {
  if (store) return; const d = await read(), t = new Map(), at = (x, z) => { const k = `${Math.floor(x / 1000)}_${Math.floor(z / 1000)}`; if (!t.has(k)) t.set(k, { signs: [], lights: [] }); return t.get(k); };
  for (const s of d.signs) at(s[0], s[1]).signs.push(s); for (const s of d.lights) at(s[0], s[1]).lights.push(s); store = t;
}
export function signKit(std) {
  const cells = new Map(), c = document.createElement('canvas'); c.width = c.height = N * C; const g = c.getContext('2d'), back = document.createElement('canvas'); back.width = back.height = C; const b = back.getContext('2d');
  // Co drugie pole to szary tył tego samego kształtu
  const cell = code => {
    if (cells.has(code)) return cells.get(code); const i = cells.size; if (i * 2 + 1 >= N * N) return null;
    const put = (n, f) => { g.save(); g.beginPath(); g.rect((n % N) * C, Math.floor(n / N) * C, C, C); g.clip(); g.translate((n % N) * C, Math.floor(n / N) * C); f(g); g.restore(); };
    let ok; put(i * 2, q => { ok = draw(q, code); }); if (!ok) { cells.set(code, null); return null; }
    b.globalCompositeOperation = 'source-over'; b.clearRect(0, 0, C, C); draw(b, code); b.globalCompositeOperation = 'source-in'; b.fillStyle = '#8d9296'; b.fillRect(0, 0, C, C); put(i * 2 + 1, q => q.drawImage(back, 0, 0));
    tex.needsUpdate = true; cells.set(code, i * 2); return i * 2;
  };
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const lamp = c2 => new THREE.MeshStandardMaterial({ color: '#141414', emissive: c2, emissiveIntensity: 0, roughness: 0.4 });
  return {
    cell, face: std({ map: tex, alphaTest: 0.5, roughness: 0.5, emissiveMap: tex, emissive: '#fff', emissiveIntensity: 0.12 }), pole: std({ color: '#8f959a', metalness: 0.5, roughness: 0.45 }), black: std({ color: '#17191c', roughness: 0.5 }),
    post: new THREE.CylinderGeometry(0.07, 0.07, 1, 6).translate(0, 0.5, 0), mast: merge([new THREE.CylinderGeometry(0.12, 0.15, 5, 7).translate(0, 2.5, 0)]), head: merge([box(0.45, 2, 0.75, 0, 5.9, 0), ...[6.55, 5.9, 5.25].map(y => box(0.35, 0.06, 0.66, -0.35, y + 0.24, 0))]),
    bulb: [6.55, 5.9, 5.25].map(y => new THREE.CircleGeometry(0.22, 12).rotateY(-Math.PI / 2).translate(-0.235, y, 0)), lamps: [0, 1].map(() => [lamp('#ff2416'), lamp('#ffb000'), lamp('#1dff6a')]),
  };
}
export const signShared = k => [k.post, k.mast, k.head, ...k.bulb];
export const signBin = k => [k.face, k.pole, k.black, ...k.lamps.flat()];
/** Zmiana świateł: gdy jedna oś ma zielone, druga stoi. */
export function blink(k, t) {
  k.lamps.forEach((l, i) => { const u = (t + i * 12) % 24, on = [u >= 11, (u >= 9 && u < 11) || u >= 23, u < 9]; l.forEach((m, j) => { m.emissiveIntensity = on[j] ? 3.2 : 0.04; }); });
}
export function* signTile(key, root, cx, cz, k, { many, mat4, clear, props }) {
  const d = store?.get(key); if (!d) return;
  const v = [], uv = [], nr = [], idx = [], posts = [], own = [];
  if (props) for (const p of [...d.signs, ...d.lights]) props.forget(p); // kafel wczytany ponownie
  for (const sign of d.signs) {
    const [x, z, a, codes] = sign, from = v.length / 3;
    if (!clear(x, z)) continue; const y0 = height(x, z), list = codes.map(c => [c, k.cell(c)]).filter(c => c[1] !== null), town = list.some(c => c[0].startsWith('E-1')); if (!list.length) continue;
    const S = town ? 3.4 : 1.65, top = 4.5 + (list.length - 1) * 1.7 + S; posts.push(mat4(x, y0 - 0.5, z, 0, [1, top - 0.3, 1]));
    list.forEach(([, n], i) => {
      const y = y0 + 4.5 + (list.length - 1 - i) * 1.7 + S / 2, c = Math.cos(a), s = Math.sin(a);
      for (const f of [0, 1]) { // przód patrzy na nadjeżdżających
        const o = f ? 0.1 : -0.1, m = v.length / 3, u0 = ((n + f) % N) / N, v0 = 1 - Math.floor((n + f) / N) / N, e = f ? -1 : 1;
        for (const [p, q] of [[-1, 1], [-1, -1], [1, -1], [1, 1]]) { v.push(x + c * o - s * p * e * S / 2 - cx, y + q * S / 2, z + s * o + c * p * e * S / 2 - cz); uv.push(u0 + (p > 0 ? 1 : 0) / N, v0 - (q > 0 ? 0 : 1) / N); nr.push(c * (f ? 1 : -1), 0, s * (f ? 1 : -1)); }
        idx.push(m, m + 1, m + 2, m, m + 2, m + 3);
      }
    });
    own.push([sign, from, v.length / 3 - from]);
  }
  const g = new THREE.Group(); g.position.set(-cx, 0, -cz); root.add(g);
  if (idx.length) {
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(nr, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setIndex(idx);
    const m = new THREE.Mesh(q, k.face); m.castShadow = true; root.add(m); props?.inst(many(k.post, k.pole, posts, { parent: g }), own.map(o => o[0])); if (props) for (const [p, from, n] of own) props.slice(p, q, from, n, k.face, cx, cz);
  }
  yield;
  for (const e of [0, 1]) { const own = d.lights.filter(p => (Math.cos(2 * p[2]) > 0 ? 0 : 1) === e && clear(p[0], p[1])), put = m => props?.inst(m, own), L = own.map(p => mat4(p[0], height(p[0], p[1]), p[1], -p[2])); put(many(k.mast, k.pole, L, { parent: g })); put(many(k.head, k.black, L, { parent: g })); k.bulb.forEach((b, i) => put(many(b, k.lamps[e][i], L, { parent: g, cast: false }))); }
}
export const signCircles = key => { const d = store?.get(key); return d ? [...d.signs.map(p => Object.assign([p[0], p[1], 0.18], { kind: 'sign', p })), ...d.lights.map(p => Object.assign([p[0], p[1], 0.18], { kind: 'light', p }))] : []; };

/* ---------- pojazdy szynowe ---------- */
const LIVERY = { // [bok, dach, dół, pas, drzwi]
  tram: ['#f2b319', '#cf2030', '#17181b', '#17181b', '#d99c10'], PR: ['#e9eaec', '#8d9298', '#2a2d33', '#c8202b', '#c8202b'], AR: ['#e8e4d6', '#8f979a', '#23333a', '#0d9aa5', '#0d9aa5'], IC: ['#dfe3e8', '#767d86', '#2c3038', '#1d3f77', '#1d3f77'],
};
function skin(kind, cab) {
  const [side, roof, low, band, door] = LIVERY[kind], tram = kind === 'tram';
  return canvasTex(1024, 256, (g, w, h) => {
    const y = v => h * (1 - v), bar = (c, a, b, x0 = 0, x1 = 1) => { g.fillStyle = c; g.fillRect(x0 * w, y(b), (x1 - x0) * w, y(a) - y(b)); };
    bar(side, 0, 1); bar(low, 0, tram ? 0.14 : 0.2); bar(band, tram ? 0.44 : 0.24, tram ? 0.8 : 0.32); if (!tram) bar('#1c2229', 0.5, 0.78); bar(roof, 0.88, 1);
    const n = tram ? 6 : 13; for (let i = 0; i < n; i++) { const x = (i + 0.08) / n, e = (i + 0.92) / n; bar('#2f3d49', tram ? 0.47 : 0.53, tram ? 0.77 : 0.75, x, e); g.fillStyle = 'rgba(190,215,235,.22)'; g.beginPath(); g.moveTo(x * w, y(0.55)); g.lineTo((x + 0.35 / n) * w, y(0.77)); g.lineTo((x + 0.6 / n) * w, y(0.77)); g.lineTo((x + 0.2 / n) * w, y(0.5)); g.fill(); }
    for (const x of tram ? [0.5] : [0.2, 0.8]) { bar(door, 0.14, 0.8, x - (tram ? 0.1 : 0.035), x + (tram ? 0.1 : 0.035)); bar('#26323c', 0.3, 0.76, x - (tram ? 0.085 : 0.028), x - 0.004); bar('#26323c', 0.3, 0.76, x + 0.004, x + (tram ? 0.085 : 0.028)); }
    g.fillStyle = 'rgba(0,0,0,.35)'; for (const x of [0, 0.998]) g.fillRect(x * w, 0, 2, h);
    if (cab) { const k = tram ? 0.17 : 0.07; bar('#0e1318', 0.4, 0.82, 1 - k, 1); bar(tram ? side : band, 0.2, 0.4, 1 - k * 0.7, 1); bar('#fff6da', 0.27, 0.33, 1 - k * 0.42, 1 - k * 0.2); bar('#d02020', 0.23, 0.26, 1 - k * 0.42, 1 - k * 0.2); }
  });
}
/** Nadwozie jako rząd przekrojów; dziób zwęża się i pochyla. nose: 0 środek, 1 przód. */
function body(len, w, h, nose, sharp) {
  const P = [[-0.46, 0], [-0.5, 0.12], [-0.5, 0.72], [-0.46, 0.88], [-0.3, 0.98], [0, 1], [0.3, 0.98], [0.46, 0.88], [0.5, 0.72], [0.5, 0.12], [0.46, 0]], xs = nose ? [-0.5, 0.5 - sharp / len, 0.5 - sharp * 0.55 / len, 0.5 - sharp * 0.2 / len, 0.5] : [-0.5, 0.5], v = [], uv = [], idx = [], M = P.length;
  xs.forEach((x, i) => { const t = nose ? Math.max(0, (i - 1) / 3) : 0; for (const [a, b] of P) { const up = Math.max(0, b - 0.38) / 0.62, back = t * up * sharp * 0.62; v.push(x * len - back, 0.55 + b * (h - 0.55) * (1 - 0.06 * t * t), a * w * (1 - 0.24 * t * t)); uv.push(x + 0.5, Math.min(0.995, b)); } });
  for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < M; j++) { const a = i * M + j, b = a + M; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  for (const [r, f] of [[0, 0], [(xs.length - 1) * M, 1]]) { const n = v.length / 3; for (let j = 0; j < M; j++) { v.push(v[(r + j) * 3], v[(r + j) * 3 + 1], v[(r + j) * 3 + 2]); uv.push(f && nose ? 0.997 : 0.01, uv[(r + j) * 2 + 1]); } for (let j = 1; j + 1 < M; j++) f ? idx.push(n, n + j, n + j + 1) : idx.push(n, n + j + 1, n + j); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/* ---------- samoloty ---------- */
function liner() {
  const L = 66, prof = [[0, -33], [0.7, -32.6], [1.9, -31], [3, -28.4], [3.75, -25], [3.9, -20], [3.9, 14], [3.3, 21], [2, 28], [0.8, 32.5], [0, 33]], hull = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 26).rotateZ(Math.PI / 2).translate(0, 7.2, 0);
  const p = hull.attributes.position, uv = hull.attributes.uv; for (let i = 0; i < p.count; i++) { uv.setXY(i, 0.5 + p.getX(i) / L, (p.getY(i) - 3.3) / 7.8); if (p.getX(i) < -14) p.setY(i, p.getY(i) + (-14 - p.getX(i)) * 0.11); } hull.computeVertexNormals();
  const slab = (pts, t, up) => { const s = new THREE.Shape(pts.map(q => new THREE.Vector2(...q))), g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.1, bevelSegments: 1 }); return up ? g.translate(0, 0, -t / 2) : g.rotateX(Math.PI / 2); };
  const wing = e => slab([[5.5, 3 * e], [-2.5, 34 * e], [-5.2, 34 * e], [-7, 12 * e], [-7.5, 3 * e]], 0.6).translate(0, 5.6, 0), tail = e => slab([[-25, e], [-30.5, 12.5 * e], [-33, 12.5 * e], [-32, e]], 0.35).translate(0, 9.3, 0);
  const tilt = (g, e, k) => { const q = g.attributes.position; for (let i = 0; i < q.count; i++) q.setY(i, q.getY(i) + Math.abs(q.getZ(i)) * k); g.computeVertexNormals(); return g; };
  const engine = z => new THREE.LatheGeometry([[1.2, -4], [1.9, -3], [2.1, 1.5], [1.85, 3.2], [1.6, 3], [0.2, 1.6]].map(q => new THREE.Vector2(...q)), 18).rotateZ(-Math.PI / 2).translate(4.5, 3.7, z);
  const wheel = (x, z, r) => new THREE.CylinderGeometry(r, r, 0.8, 14).rotateX(Math.PI / 2).translate(x, r, z), leg = (x, z) => box(0.35, 4, 0.35, x, 2.6, z);
  return { hull, wings: merge([...[1, -1].flatMap(e => [tilt(wing(e), e, 0.09), tilt(tail(e), e, 0.1)]), leg(22, 0), leg(-2.5, 5), leg(-2.5, -5)]), fin: slab([[-22, 11], [-29.5, 24], [-33.5, 24], [-32.2, 11]], 0.5, true), engines: merge([engine(10.5), engine(-10.5)]), gear: merge([wheel(22, 0.6, 0.75), wheel(22, -0.6, 0.75), ...[5, -5].flatMap(z => [wheel(-2.5, z + 0.7, 1.05), wheel(-2.5, z - 0.7, 1.05)])]) };
}
function small() {
  const hull = new THREE.LatheGeometry([[0, 8], [0.7, 7.7], [1.15, 5.5], [1.3, 1], [0.8, -4], [0.3, -8], [0, -8.2]].reverse().map(q => new THREE.Vector2(...q)), 14).rotateZ(-Math.PI / 2).translate(0, 2.6, 0);
  return { white: merge([hull, box(3, 0.25, 21.5, 1.6, 4.3, 0), box(1.7, 0.15, 6.6, -7.3, 3, 0), box(1.9, 3, 0.16, -7.4, 4.3, 0)]), dark: merge([box(2.6, 1, 2, 1.9, 3.6, 0), ...[[4.8, 0], [0.3, 2], [0.3, -2]].map(([x, z]) => new THREE.CylinderGeometry(0.55, 0.55, 0.4, 10).rotateX(Math.PI / 2).translate(x, 0.55, z)), box(0.12, 3.6, 0.25, 8.1, 2.6, 0), box(0.2, 1.8, 0.2, 4.8, 1.4, 0), box(0.2, 1.8, 0.2, 0.3, 1.4, 2), box(0.2, 1.8, 0.2, 0.3, 1.4, -2)]) };
}

/** Ruch na szynach i lotnisko dla jazdy swobodnej. */
export function makeRuch(scene, std, { many, mat4, grass }) {
  const live = new Map(), geo = new Map(), mats = new Map(), dark = std({ color: '#1b1c1f', roughness: 0.8 }), group = new THREE.Group(); scene.add(group); resetRuch();
  const memo = (m, k, f) => { if (!m.has(k)) m.set(k, f()); return m.get(k); };
  const mesh = (g, m, parent, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o; };
  const build = q => {
    const { kind, line } = q.r, K = SKLAD[kind], L = kind === 'tram' ? 'tram' : LIVERY[line] ? line : 'PR', root = new THREE.Group(), n = K.cars.length;
    const parts = K.cars.map((len, i) => {
      const o = new THREE.Group(), front = i === 0, back = i === n - 1 && kind !== 'ic', cab = front || back; o.rotation.order = 'YZX';
      const b = mesh(memo(geo, `${kind}${len}${cab}`, () => body(len, K.w, K.h, cab ? 1 : 0, kind === 'tram' ? 2.6 : 4)), memo(mats, `${L}${cab}`, () => std({ map: skin(L, cab), roughness: 0.35, metalness: 0.1 })), o); if (back && !front) b.rotation.y = Math.PI;
      const m = len / 2, low = memo(geo, `d${kind}${len}`, () => merge([...(kind === 'tram' ? [0] : [-m * 0.65, m * 0.65]).flatMap(x => [box(kind === 'tram' ? 5 : 7, 0.9, K.w * 0.7, x, 0.5, 0), ...[-1, 1].flatMap(e => [-1.6, 1.6].map(d => new THREE.CylinderGeometry(0.62, 0.62, 0.3, 12).rotateX(Math.PI / 2).translate(x + d, 0.6, e * 1.5)))]), box(len * 0.5, 0.5, K.w * 0.5, 0, K.h + 0.2, 0)])); mesh(low, dark, o);
      if (i < n - 1) mesh(memo(geo, `g${kind}`, () => box(1.2, K.h * 0.78, K.w * 0.8, 0, K.h * 0.5, 0)), dark, o, false).position.x = -m - K.gap / 2;
      if ((kind === 'tram' && i === 2) || (kind !== 'tram' && (kind === 'ic' ? i === 0 : i === 1))) mesh(memo(geo, `p${kind}`, () => { const y = K.h + 0.4, r = (a, c, d) => { const g = new THREE.CylinderGeometry(0.07, 0.07, Math.hypot(c[0] - a[0], c[1] - a[1]), 5), t = Math.atan2(c[1] - a[1], c[0] - a[0]); return g.rotateZ(t - Math.PI / 2).translate((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, d); }; return merge([...[-0.7, 0.7].flatMap(d => [r([-1.6, y], [0.9, y + 1.8], d), r([0.9, y + 1.8], [-0.6, y + 3.4], d)]), box(0.35, 0.1, 3, -0.6, y + 3.4, 0)]); }), dark, o);
      if (cab && kind === 'tram') { // numer linii nad szybą i na boku
        const s = mesh(memo(geo, 'nr', () => new THREE.PlaneGeometry(2.6, 0.75).rotateY(Math.PI / 2)), memo(mats, `nr${line}|${q.r.head}`, () => new THREE.MeshBasicMaterial({ toneMapped: false, map: canvasTex(256, 74, g => { g.fillStyle = '#0a0a0a'; g.fillRect(0, 0, 256, 74); g.fillStyle = '#ffb21a'; g.font = `700 54px ${FONT}`; g.textBaseline = 'middle'; g.fillText(line, 8, 40); g.font = `700 34px ${FONT}`; g.fillText(q.r.head.toUpperCase(), 76, 40, 174); }) })), o, false), e = front ? 1 : -1; s.position.set(e * (m - 1.05), K.h * 0.84, 0); s.rotation.y = front ? 0 : Math.PI;
      }
      root.add(o); return o;
    });
    group.add(root); return { root, parts };
  };

  /* lotnisko: nawierzchnie, oznaczenia, światła i stojące samoloty */
  const A = airport(), field = new THREE.Group(), jets = []; let ready = false;
  const [RA, RB] = A.runway, mid = [(RA[0] + RB[0]) / 2, (RA[1] + RB[1]) / 2], ra = Math.atan2(RB[1] - RA[1], RB[0] - RA[0]), RL = Math.hypot(RB[0] - RA[0], RB[1] - RA[1]);
  const J = () => memo(geo, 'liner', liner), paint = i => memo(mats, `jet${i}`, () => std({ roughness: 0.3, metalness: 0.15, map: canvasTex(1024, 256, (g, w, h) => {
    const c = ['#1b3f8b', '#c2185b'][i % 2]; g.fillStyle = '#f4f5f6'; g.fillRect(0, 0, w, h); g.fillStyle = '#b9bec4'; g.fillRect(0, h * 0.78, w, h); g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.lineTo(w * 0.2, 0); g.lineTo(w * 0.1, h); g.lineTo(0, h); g.fill(); g.fillStyle = '#1b2530'; for (let k = 0; k < 46; k++) g.fillRect(w * (0.2 + k * 0.0145), h * 0.36, 7, 13); g.fillRect(w * 0.945, h * 0.26, 30, 22);
    g.strokeStyle = '#9aa0a6'; g.lineWidth = 2; for (const x of [0.17, 0.89]) g.strokeRect(w * x, h * 0.3, 18, 54); }) }));
  const jet = i => { const G = J(), o = new THREE.Group(); o.rotation.order = 'YZX'; mesh(G.hull, paint(i), o); mesh(G.wings, memo(mats, 'skrzydlo', () => std({ color: '#c9ced3', roughness: 0.4, metalness: 0.3 })), o); mesh(G.fin, memo(mats, `fin${i % 2}`, () => std({ color: ['#1b3f8b', '#c2185b'][i % 2], roughness: 0.4 })), o); mesh(G.engines, memo(mats, 'silnik', () => std({ color: '#e4e7ea', roughness: 0.3, metalness: 0.4, side: THREE.DoubleSide })), o); mesh(G.gear, dark, o); return o; };
  const lay = () => {
    ready = true; field.position.set(mid[0], 0, mid[1]); group.add(field); const [mx, mz] = mid;
    { const v = [], uv = [], idx = [], [x0, x1, z0, z1] = A.box, q = 400; // trawa tam, gdzie miasto nie ma kafli
      for (let i = Math.floor((x0 - q) / TILE); i * TILE < x1 + q; i++) for (let j = Math.floor((z0 - q) / TILE); j * TILE < z1 + q; j++) { if (exists(i, j)) continue; const n = v.length / 3, N2 = TILE / 20; for (let a = 0; a <= N2; a++) for (let b = 0; b <= N2; b++) { const x = i * TILE + a * 20, z = j * TILE + b * 20; v.push(x - mx, height(x, z), z - mz); uv.push(x / 13, z / 13); } for (let a = 0; a < N2; a++) for (let b = 0; b < N2; b++) { const k = n + a * (N2 + 1) + b; idx.push(k, k + 1, k + N2 + 1, k + 1, k + N2 + 2, k + N2 + 1); } }
      if (idx.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); mesh(g, grass, field, false); } }
    [['#4a4c50', 0], ['#7d7f80', 1]].forEach(([color, kind]) => {
      const v = [], uv = [], idx = [];
      for (const c of A.cells) { if (c[0] !== kind) continue; let p = []; for (let i = 1; i < c.length; i += 2) p.push([c[i], c[i + 1]]); let s = 0; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; }); if (s > 0) p.reverse(); const n = v.length / 3; for (const [x, z] of p) { v.push(x - mx, height(x, z) + 0.07, z - mz); uv.push(x / 22, z / 22); } for (let i = 1; i + 1 < p.length; i++) idx.push(n, n + i, n + i + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); mesh(g, std({ color, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -12, polygonOffsetUnits: -40 }), field, false);
    });
    const v = [], idx = [], c = Math.cos(ra), s = Math.sin(ra), rect = (u0, u1, w0, w1) => { for (let u = u0; u < u1; u += 10) { const e = Math.min(u1, u + 10), n = v.length / 3; for (const [a, b] of [[u, w0], [e, w0], [e, w1], [u, w1]]) { const x = RA[0] + c * a - s * b, z = RA[1] + s * a + c * b; v.push(x - mx, height(x, z) + 0.14, z - mz); } idx.push(n, n + 2, n + 1, n, n + 3, n + 2); } };
    for (let u = 200; u < RL - 200; u += 100) rect(u, u + 60, -0.9, 0.9); for (const e of [-57, 55.5]) rect(6, RL - 6, e, e + 1.5); for (const u of [12, RL - 72]) for (let k = -6; k < 6; k++) rect(u, u + 60, k * 8.4 + 2.4, k * 8.4 + 6); for (const u of [600, RL - 700]) for (const e of [-24, 15]) rect(u, u + 100, e, e + 9);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx); g.computeVertexNormals(); mesh(g, std({ color: '#e9e9e4', roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -14, polygonOffsetUnits: -60 }), field, false);
    const li = []; for (let u = 0; u <= RL; u += 120) for (const e of [-62, 62]) { const x = RA[0] + c * u - s * e, z = RA[1] + s * u + c * e; li.push(mat4(x - mx, height(x, z) + 0.3, z - mz)); } many(box(0.5, 0.6, 0.5), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.2, 1.6) }), li, { parent: field, cast: false });
    // Jeden samolot stoi przy terminalu, małe na dalszych stanowiskach
    A.parked = []; const used = new Set((A.plans ?? []).map(p => p.ref)), T = A.terminals[0], near = A.stands.map(q => ({ q, d: Math.hypot(q[0] - T[0], q[1] - T[1]) })).sort((a, b) => a.d - b.d), S = small(), sm = [], big = near.find(n => !used.has(n.q[3]) && n.d < 700 && near.every(o => !used.has(o.q[3]) || Math.hypot(o.q[0] - n.q[0], o.q[1] - n.q[1]) > 85));
    const stop = (q, len, w, h) => A.parked.push({ x: q[0] - Math.cos(q[2]) * len * 0.42, y: height(q[0], q[1]), z: q[1] - Math.sin(q[2]) * len * 0.42, a: q[2], v: 0, len, w, h });
    if (big) { const o = jet(1), q = big.q; stop(q, 66, 8, 11); const b = A.parked[0]; o.position.set(b.x - mx, b.y + 0.1, b.z - mz); o.rotation.y = -q[2]; field.add(o); }
    for (const { q, d } of near) if (d > 420 && sm.length < 26 && A.parked.every(b => Math.hypot(b.x - q[0], b.z - q[1]) > 32)) { stop(q, 16, 5, 6); const b = A.parked.at(-1); sm.push(mat4(b.x - mx, b.y + 0.1, b.z - mz, -q[2])); }
    many(S.white, std({ color: '#eef0f1', roughness: 0.35 }), sm, { parent: field }); many(S.dark, dark, sm, { parent: field });
  };
  /* tory na mostach */
  { const v = [], idx = []; for (const [tram, p] of railsOver()) for (let i = 0; i + 5 < p.length; i += 3) { const [ax, az, ay, bx, bz, by] = p.slice(i, i + 6), L = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / L, nz = (bx - ax) / L, h = tram ? 0.12 : 0.3; for (const e of [-1.45, 1.45]) { const n = v.length / 3; for (const [x, y, z, o] of [[ax, ay, az, -0.1], [bx, by, bz, -0.1], [bx, by, bz, 0.1], [ax, ay, az, 0.1]]) v.push(x + nx * (e + o), y + h, z + nz * (e + o)); idx.push(n, n + 2, n + 1, n, n + 3, n + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = mesh(g, std({ color: '#a9adb2', metalness: 0.7, roughness: 0.35 }), group, false); m.frustumCulled = false; }

  return {
    update(pts) {
      const now = clock(), rail = rolling(now.t, now.day, pts), ids = new Set();
      for (const q of rail) { ids.add(q.id); let m = live.get(q.id); if (!m) live.set(q.id, m = build(q)); q.cars.forEach((c, i) => { const o = m.parts[i]; o.position.set(c.x, c.y, c.z); o.rotation.set(0, -c.a, c.p); }); }
      for (const [id, m] of live) if (!ids.has(id)) { group.remove(m.root); live.delete(id); }
      const close = pts.some(p => Math.hypot(p[0] - mid[0], p[1] - mid[1]) < RL / 2 + 2300); if (close && !ready) lay(); field.visible = close;
      const fly = close ? planes(now.t, pts) : []; jets.forEach(j => { j.visible = false; });
      for (const f of fly) { const j = jets[f.id] ??= group.add(jet(f.id)).children.at(-1); j.visible = true; j.position.set(f.x, f.y, f.z); j.rotation.set(0, -f.a, f.p); }
      setBodies(rail, fly); return { rail, fly };
    },
    info: () => ({ sklady: live.size, lotnisko: ready }),
    dispose() { setBodies([], []); if (A.parked) A.parked = []; for (const g of geo.values()) for (const x of g.isBufferGeometry ? [g] : Object.values(g)) x.dispose(); for (const m of mats.values()) { m.map?.dispose(); m.dispose(); } dark.dispose(); },
  };
}
