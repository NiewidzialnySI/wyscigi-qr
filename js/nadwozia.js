// Nadwozia zwykłych aut budowane z przekrojów: gładka blacha, szyby, słupki, lampy i koła z felgami. Przód w stronę +x, 1 jednostka = 0,5 m.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* Profil boczny: [x, wysokość] od tyłu do przodu. belt: linia okien, roof: dach (tam, gdzie wyższy od belt, jest kabina).
   w: połowa szerokości, wheels: osie, r: promień koła, posts: słupki między szybami. */
export const NADWOZIA = {
  sedan: { len: 9.2, w: 1.8, r: 0.64, wheels: [-2.75, 2.7], belt: [[-4.6, 1.55], [-4.45, 1.95], [-3, 2.08], [0, 1.98], [1.7, 1.9], [3.6, 1.62], [4.42, 1.44], [4.6, 1.26]], roof: [[-3.35, 2.05], [-2, 2.78], [-0.9, 2.94], [0.3, 2.9], [2.05, 1.9]], posts: [-1.75, 0.15] },
  hatchback: { len: 8.2, w: 1.76, r: 0.62, wheels: [-2.6, 2.5], belt: [[-4.1, 1.5], [-4.02, 1.98], [-3, 2.12], [0, 2], [1.6, 1.92], [3.3, 1.62], [3.95, 1.44], [4.1, 1.26]], roof: [[-4, 2.05], [-3.3, 2.85], [-1.8, 3.02], [0, 2.96], [1.95, 1.92]], posts: [-2.3, -0.1] },
  kombi: { len: 9.3, w: 1.8, r: 0.65, wheels: [-2.75, 2.75], belt: [[-4.65, 1.45], [-4.55, 1.95], [-3, 2.06], [0, 1.98], [1.75, 1.9], [3.65, 1.62], [4.47, 1.44], [4.65, 1.26]], roof: [[-4.5, 2.02], [-3.9, 2.8], [-1.6, 2.98], [0.3, 2.92], [2.1, 1.9]], posts: [-3.1, -1.5, 0.15] },
  suv: { len: 9, w: 1.9, r: 0.74, wheels: [-2.7, 2.7], up: 0.22, belt: [[-4.5, 1.7], [-4.4, 2.2], [-3, 2.35], [0, 2.28], [1.8, 2.2], [3.6, 1.95], [4.34, 1.78], [4.5, 1.58]], roof: [[-4.35, 2.3], [-3.75, 3.2], [-1.6, 3.42], [0.4, 3.34], [2.05, 2.2]], posts: [-3, -1.4, 0.2] },
  van: { len: 10.4, w: 1.98, r: 0.68, wheels: [-3.1, 3.3], up: 0.1, belt: [[-5.2, 1.6], [-5.15, 2.3], [-3, 2.4], [2, 2.35], [3.3, 2.2], [4.5, 1.85], [5.05, 1.62], [5.2, 1.42]], roof: [[-5.12, 2.4], [-4.95, 4], [-3, 4.12], [1.5, 4.05], [2.3, 3.8], [3.75, 2.15]], posts: [0.9], blind: 0.9 },
};
const at = (p, x) => { if (x <= p[0][0]) return p[0][1]; for (let i = 1; i < p.length; i++) if (x <= p[i][0]) { const [a, b] = p[i - 1], [c, d] = p[i], u = (x - a) / (c - a || 1), s = u * u * (3 - 2 * u); return b + (d - b) * (u * 0.55 + s * 0.45); } return p.at(-1)[1]; };

/** Zwraca siatki { paint, glass, dark, head, tail, tyre, hub, plate } jednego nadwozia. */
export function bodyParts(kind, lo = false) {
  const S = NADWOZIA[kind], H = S.len / 2, up = S.up ?? 0, floor = 0.42 + up, N = lo ? 34 : 60, out = {}, bk = k => (out[k] ??= { v: [], i: [] });
  const strip = (k, rows) => { const q = bk(k), n = q.v.length / 3, m = rows[0].length; rows.forEach(r => r.forEach(p => q.v.push(...p))); for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < m; j++) { const a = n + i * m + j; q.i.push(a, a + m, a + 1, a + 1, a + m, a + m + 1); } };
  const xs = [...new Set([...Array.from({ length: N + 1 }, (_, i) => -H + S.len * i / N), ...S.wheels.flatMap(w => Array.from({ length: 9 }, (_, k) => w + Math.cos(k / 8 * Math.PI) * (S.r + 0.14)))].map(x => +x.toFixed(3)))].sort((a, b) => a - b);
  // Szerokość maleje ku zderzakom, a w połowie wysokości bok lekko się wybrzusza
  const wide = x => S.w * (1 - 0.17 * Math.abs(x / H) ** 5) * (Math.abs(x) > H - 0.35 ? 1 - 0.16 * ((Math.abs(x) - H + 0.35) / 0.35) ** 2 : 1);
  const arch = x => { let y = floor; for (const w of S.wheels) { const d = Math.abs(x - w), R = S.r + 0.14; if (d < R) y = Math.max(y, S.r + Math.sqrt(R * R - d * d)); } return y; };
  const nose = x => { const e = Math.max(0, Math.abs(x) - H + 0.55) / 0.55; return e * e * 0.2; };
  for (const s of [1, -1]) {
    const side = xs.map(x => { const w = wide(x), b = at(S.belt, x), a = Math.min(arch(x) + nose(x), b - 0.05), c = b - a; return [[x, a, s * w * 0.95], [x, a + c * 0.1, s * w * 0.985], [x, a + c * 0.38, s * w], [x, a + c * 0.52, s * w * 1.004], [x, a + c * 0.58, s * w * 0.988], [x, a + c * 0.84, s * w * 0.965], [x, b - 0.03, s * w * 0.93], [x, b + 0.02, s * w * 0.88]]; });
    strip('paint', s > 0 ? side : side.map(r => [...r].reverse()));
    strip('dark', (s > 0 ? xs : [...xs].reverse()).filter(x => arch(x) < floor + 0.02).length ? [xs.map(x => [x, arch(x) + nose(x) + 0.02, s * wide(x) * 0.965]), xs.map(x => [x, Math.min(arch(x), floor) - 0.12 + nose(x), s * wide(x) * 0.93])].map(r => (s > 0 ? r : [...r].reverse())) : [[[0, 0, 0], [0, 0, 0]], [[0, 0, 0], [0, 0, 0]]]);
  }
  const top = xs.map(x => { const w = wide(x) * 0.88, b = at(S.belt, x) + 0.02; return [1, 0.8, 0.4, 0, -0.4, -0.8, -1].map(k => [x, b + 0.07 * (1 - k * k) , k * w]); }); strip('paint', top);
  for (const e of [-1, 1]) { // przód i tył
    const x = e * H, b = at(S.belt, x), a = floor + 0.2, w = wide(x), rows = [0, 0.3, 0.65, 1].map(u => [1, 0.5, 0, -0.5, -1].map(k => [x + e * (0.1 * (1 - k * k) + 0.06 * Math.sin(u * 3.14)), a + (b + 0.02 - a) * u, k * w * (0.95 - 0.07 * u)])); strip('paint', e > 0 ? rows : rows.map(r => [...r].reverse()));
    const F = (y, z, d) => { const k = Math.min(1, Math.abs(z) / (w * 0.92)), u = Math.max(0, Math.min(1, (y - a) / (b - a))); return [x + e * (0.1 * (1 - k * k) + 0.06 * Math.sin(u * 3.14) + d), y, z]; };
    const g = (y0, y1, z1, k, d) => strip(k, (e > 0 ? [y0, y1] : [y1, y0]).map(y => [1, 0.5, 0, -0.5, -1].map(j => F(y, j * z1, d))));
    if (e > 0) { g(a - 0.1, a + 0.24, w * 0.78, 'dark', 0.04); g(b - 0.27, b - 0.07, w * 0.46, 'dark', 0.03); g(a + 0.08, a + 0.24, 0.5, 'plate', 0.07); }
    else { g(a - 0.12, a + 0.14, w * 0.82, 'dark', 0.04); g(a + 0.42, a + 0.62, 0.5, 'plate', 0.04); }
    for (const s of [1, -1]) { // lampy zachodzą z czoła na bok
      const h = e > 0 ? 0.27 : 0.46, top = b - 0.05, deep = e > 0 ? 0.85 : 0.5, L = [0.5, 0.7, 0.9].map(k => [k, null]).concat([0.1, 0.45, 1].map(k => [null, x - e * k * deep]));
      const r = L.map(([k, X], i) => { const lift = i * 0.018 * (e > 0 ? 1 : 0), P = y => (k !== null ? F(y, s * k * w, 0.035) : [X, y, s * (wide(X) * 1.0 + 0.02)]); return [P(top - h + lift * 1.6), P(top + lift * 0.6)]; });
      strip(e > 0 ? 'head' : 'tail', s * e > 0 ? r : r.map(q => [...q].reverse()));
    }
  }
  // Kabina: dach w kolorze, boki to szyby ze słupkami, przednia i tylna szyba
  const R = S.roof, x0 = R[0][0], x1 = R.at(-1)[0], K = lo ? 18 : 32, rx = [...new Set([...Array.from({ length: K + 1 }, (_, i) => x0 + (x1 - x0) * i / K), ...R.map(p => p[0])].map(v => +v.toFixed(3)))].sort((a, b) => a - b), peak = Math.max(...R.map(p => p[1]));
  const cab = x => { const b = at(S.belt, x) + 0.01, y = Math.max(b, at(R, x)), u = Math.min(1, (y - b) / (peak - at(S.belt, 0))); return { b, y, wb: wide(x) * 0.885, wt: wide(x) * (0.885 - 0.15 * u) }; };
  const back = R[1][0], front = R.at(-2)[0], rf = rx.filter(x => x >= back - 0.01 && x <= front + 0.01), curve = (x, dy = 0) => { const c = cab(x); return [1, 0.9, 0.6, 0, -0.6, -0.9, -1].map(k => [x, c.y + dy + 0.12 * (1 - k * k) - (Math.abs(k) === 1 ? 0.1 : 0), k * c.wt]); };
  strip('paint', rf.map(x => curve(x)));
  strip('glass', rx.filter(x => x >= front - 0.01).map(x => curve(x, 0.002))); if (S.blind) strip('paint', rx.filter(x => x <= back + 0.01).map(x => curve(x))); else strip('glass', rx.filter(x => x <= back + 0.01).map(x => curve(x, 0.002)));
  for (const s of [1, -1]) {
    const blind = S.blind ?? -99, seg = (list, k, o, lowPad = 0, topPad = 0) => { if (list.length < 2) return; const r = list.map(x => { const c = cab(x), h = c.y - 0.1 - c.b; return [0, 0.5, 1].map(u => { const t = Math.min(1, (lowPad + u * Math.max(0, h - lowPad - topPad)) / Math.max(h, 0.01)); return [x, c.b + h * t, s * (c.wb + (c.wt - c.wb) * t + o)]; }); }); strip(k, s > 0 ? r : r.map(q => [...q].reverse())); };
    seg(rx, 'paint', 0); const g0 = rx.filter(x => x > Math.max(blind, x0 + 0.42) && x < x1 - 0.42); seg(g0, 'glass', 0.02, 0.05, 0.1);
    for (const p of S.posts) if (p > blind) seg([p - 0.09, p + 0.09], 'dark', 0.035, 0.03, 0.06);
    for (const [px, ph] of [[front + 0.35, 0.5]]) { const c = cab(px), g = new THREE.SphereGeometry(0.24, 8, 6).scale(0.5, 0.62, 0.95).translate(px + 0.35, c.b + 0.2, s * (c.wb + 0.26)); void ph; const q = bk('paint'), n = q.v.length / 3; q.v.push(...g.attributes.position.array); q.i.push(...[...g.index.array].map(i => i + n)); }
    for (const p of S.posts.slice(-2)) strip('dark', [[p + 0.25, 0], [p + 0.62, 0]].map(([x]) => { const w = wide(x) * 0.975, y = at(S.belt, x) - 0.3; return s > 0 ? [[x, y, w + 0.02], [x, y + 0.08, w + 0.02]] : [[x, y + 0.08, -w - 0.02], [x, y, -w - 0.02]]; }));
  }
  const geo = {}; for (const [k, q] of Object.entries(out)) { let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q.v, 3)); g.setIndex(q.i); g.computeVertexNormals(); g = g.toNonIndexed(); geo[k] = g; }
  // Spód, żeby pod autem nie było dziury
  { const b = new THREE.BoxGeometry(S.len * 0.9, 0.35, S.w * 1.7).translate(0, floor + 0.12, 0).toNonIndexed(); b.deleteAttribute('uv'); geo.dark = mergeGeometries([geo.dark, b]); }
  const n = lo ? 14 : 28, r = S.r, tw = 0.44, lathe = p => { const g = new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), n).rotateX(Math.PI / 2).toNonIndexed(); g.deleteAttribute('uv'); return g; };
  geo.tyre = lathe([[r * 0.66, -tw / 2], [r * 0.94, -tw / 2], [r, -tw / 2 + 0.07], [r, tw / 2 - 0.07], [r * 0.94, tw / 2], [r * 0.66, tw / 2]]);
  const spokes = []; for (const s of [1, -1]) { for (let i = 0; i < 5; i++) { const b = new THREE.BoxGeometry(r * 0.6, 0.05, r * 0.2).translate(r * 0.33, 0, 0).rotateY(i * 1.2566).rotateX(Math.PI / 2).translate(0, 0, s * (tw / 2 - 0.05)).toNonIndexed(); b.deleteAttribute('uv'); spokes.push(b); } spokes.push(new THREE.CylinderGeometry(r * 0.15, r * 0.15, 0.08, 8).rotateX(Math.PI / 2).translate(0, 0, s * (tw / 2 - 0.03)).toNonIndexed()); spokes.at(-1).deleteAttribute('uv'); }
  geo.hub = mergeGeometries([lathe([[r * 0.68, -tw / 2 + 0.02], [r * 0.62, -tw / 2 + 0.08], [r * 0.62, tw / 2 - 0.08], [r * 0.68, tw / 2 - 0.02]]), ...spokes]);
  const disc = new THREE.CylinderGeometry(r * 0.6, r * 0.6, tw * 0.5, 12).rotateX(Math.PI / 2).toNonIndexed(); disc.deleteAttribute('uv'); geo.disc = disc;
  geo.wheels = S.wheels.flatMap(x => [1, -1].map(s => [x, S.r, s * (S.w - 0.2)])); geo.spec = S; return geo;
}
const cache = new Map();
export const nadwozie = (kind, lo = false) => { const k = kind + lo; if (!cache.has(k)) cache.set(k, bodyParts(kind, lo)); return cache.get(k); };
/** Nadwozie w jednej bryle z kolorem w wierzchołkach; lakier (biały) barwi dopiero kolor instancji. */
const LOOK = { paint: ['#ffffff', 0.32, 1], glass: ['#0b0f13', 0.05, 0], dark: ['#16171a', 0.7, 0], head: ['#dfe7ec', 0.08, 0], tail: ['#7d0b0d', 0.18, 0], plate: ['#e9e9e4', 0.6, 0], tyre: ['#141416', 0.92, 0], hub: ['#a9adb3', 0.28, 0], disc: ['#1d1e20', 0.7, 0] };
const solid = new Map();
export function wholeCar(kind, lo = true) {
  const id = kind + lo; if (solid.has(id)) return solid.get(id); const P = nadwozie(kind, lo), list = [];
  const put = (g, k) => { const [c, rough, tint] = LOOK[k], C = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3), b = new Float32Array(n * 2); for (let i = 0; i < n; i++) { a.set([C.r, C.g, C.b], i * 3); b.set([rough, tint], i * 2); } const q = g.clone(); q.setAttribute('base', new THREE.BufferAttribute(a, 3)); q.setAttribute('look', new THREE.BufferAttribute(b, 2)); list.push(q); };
  for (const k of ['paint', 'glass', 'dark', 'head', 'tail', 'plate']) put(P[k], k); for (const [x, y, z] of P.wheels) for (const k of ['tyre', 'hub', 'disc']) put(P[k].clone().translate(x, y, z), k);
  const g = mergeGeometries(list); g.userData.spec = P.spec; solid.set(id, g); return g;
}
/** To samo auto z daleka: bryła z oknami i kołami, ok. 100 trójkątów zamiast 5000. */
export function farCar(kind) {
  const id = kind + ':dal'; if (solid.has(id)) return solid.get(id); const S = NADWOZIA[kind], list = [], y0 = 0.45 + (S.up ?? 0);
  const put = (g, k) => { const [c, rough, tint] = LOOK[k], C = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3), b = new Float32Array(n * 2); for (let i = 0; i < n; i++) { a.set([C.r, C.g, C.b], i * 3); b.set([rough, tint], i * 2); } g.deleteAttribute('uv'); g.setAttribute('base', new THREE.BufferAttribute(a, 3)); g.setAttribute('look', new THREE.BufferAttribute(b, 2)); list.push(g); };
  const slab = (pts, w0, w1, k) => { const v = [], P = (p, s, w) => [p[0], p[1], s * w], tri = (...q) => q.forEach(p => v.push(...p)); for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = [pts[i], pts[i + 1]], A = P(a, 1, w1), B = P(b, 1, w1), C = P(b, -1, w1), D = P(a, -1, w1); tri(A, B, C, A, C, D); for (const s of [1, -1]) { const t0 = P(a, s, w1), t1 = P(b, s, w1), d0 = [a[0], y0, s * w0], d1 = [b[0], y0, s * w0]; if (s > 0) tri(t0, d0, d1, t0, d1, t1); else tri(t0, d1, d0, t0, t1, d1); } } for (const [p, s] of [[pts[0], -1], [pts.at(-1), 1]]) { const a = P(p, 1, w1), b = P(p, -1, w1), c = [p[0], y0, w0], d = [p[0], y0, -w0]; if (s > 0) tri(a, c, d, a, d, b); else tri(a, d, c, a, b, d); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(v.length / 3 * 2), 2)); g.computeVertexNormals(); put(g, k); };
  slab([S.belt[0], S.belt[2], S.belt.at(-3), S.belt.at(-1)], S.w, S.w, 'paint'); const R = S.roof, top = R.reduce((a, p) => p[1] > a[1] ? p : a); slab([R[0], R[1], R.at(-2), R.at(-1)], S.w * 0.94, S.w * 0.8, 'glass');
  put(new THREE.PlaneGeometry(R.at(-2)[0] - R[1][0], S.w * 1.6).rotateX(-Math.PI / 2).translate((R.at(-2)[0] + R[1][0]) / 2, top[1] + 0.03, 0).toNonIndexed(), 'paint');
  for (const x of S.wheels) for (const s of [1, -1]) put(new THREE.CircleGeometry(S.r, 7).rotateY(s > 0 ? 0 : Math.PI).translate(x, S.r, s * (S.w + 0.03)).toNonIndexed(), 'tyre');
  const g = mergeGeometries(list); solid.set(id, g); return g;
}
export const isShared = g => [...solid.values()].includes(g);
/** Jeden materiał na wszystkie części: kolor, połysk i to, czy barwi go lakier, siedzą w wierzchołkach. */
export function carMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ color: '#fff', roughness: 0.3, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.5, side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    s.vertexShader = 'attribute vec3 base; attribute vec2 look; varying vec3 vBase; varying vec2 vLook; varying vec3 vPaint;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vBase = base; vLook = look; vPaint = vec3(1.);\n #ifdef USE_INSTANCING_COLOR\n vPaint = instanceColor;\n #endif');
    s.fragmentShader = 'varying vec3 vBase; varying vec2 vLook; varying vec3 vPaint;\n' + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = vBase * mix(vec3(1.), vPaint, vLook.y);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vLook.x;').replace('#include <clearcoat_normal_fragment_begin>', '#include <clearcoat_normal_fragment_begin>').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.clearcoat *= step(vLook.x, .4);');
  };
  m.customProgramCacheKey = () => 'auto'; return m;
}
