// Nadwozia zwykłych aut: gładka bryła dolna i kabina owinięte wokół auta, a szczeliny, lampy, atrapa, klamki i szyby są na wspólnym obrazku. Przód w stronę +x, 1 jednostka = 0,5 m.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WZORY, czesci, malarz } from './wzory.js';

/* belt: górna krawędź dolnej bryły od tyłu do przodu, cab: [podstawa tył, dach tył, dach przód, podstawa przód], top: wysokość dachu,
   szer: poszerzenie błotników, garb: wypukłość maski i klapy, nos/ogon: profil zderzaków, rogi: zaokrąglenie narożników [tył, przód], koniec: gdzie kończą się boczne szyby [dół, góra],
   roof: zarys kabiny dla wersji z daleka, w: połowa szerokości, posts: słupki między szybami, blind: od którego miejsca bok ma szyby. */
export const NADWOZIA = Object.fromEntries(Object.entries(WZORY).map(([k, w]) => [k, w.spec]));
/* Auta z ruchu ulicznego mają wspólny obrazek, każde auto tylko dla gracza własny, rysowany dopiero przy pierwszym użyciu. */
const MIEJSKIE = ['sedan', 'hatchback', 'kombi', 'suv', 'van'], arkusz = kind => (MIEJSKIE.includes(kind) ? MIEJSKIE : [kind]), wys = kind => arkusz(kind).length * ROW;
const TW = 2048, ROW = 432, LOW = 224, CAB = 144, TOP = 64, YM = 2.6, E = 0.14; // podział obrazka
const lin = (p, v) => { if (v <= p[0][0]) return p[0][1]; for (let i = 1; i < p.length; i++) if (v <= p[i][0]) { const [a, b] = p[i - 1], [c, d] = p[i]; return b + (d - b) * (v - a) / (c - a || 1); } return p.at(-1)[1]; };
/** Gładka krzywa przez punkty. */
const soft = (p, x) => { if (x <= p[0][0]) return p[0][1]; const n = p.length; if (x >= p[n - 1][0]) return p[n - 1][1]; let i = 1; while (x > p[i][0]) i++; const m = k => { const a = p[Math.max(0, k - 1)], b = p[Math.min(n - 1, k + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); }, [a, b] = p[i - 1], [c, d] = p[i], h = c - a, u = (x - a) / h; return b * (1 + 2 * u) * (1 - u) ** 2 + h * m(i - 1) * u * (1 - u) ** 2 + d * u * u * (3 - 2 * u) + h * m(i) * u * u * (u - 1); };
const NOSE = [[0, 0.26], [0.1, 0.06], [0.24, 0], [0.42, 0.02], [0.52, 0.07], [0.8, 0.13], [0.92, 0.24], [1, 0.42]], TAIL = [[0, 0.3], [0.12, 0.06], [0.3, 0], [0.45, 0.02], [0.52, 0.09], [0.85, 0.13], [0.94, 0.2], [1, 0.34]];
const BOK = [[0, 0.94], [0.12, 0.985], [0.4, 1], [0.62, 1], [0.68, 0.988], [0.9, 0.965], [0.955, 0.94], [1, 0.885]];
const WYP = [[0, 0.7], [0.3, 1], [0.7, 1], [1, 0.8]]; // poszerzenie błotnika na wysokości
const KAB = [[0, 1], [0.5, 0.94], [0.84, 0.875], [0.92, 0.845], [0.97, 0.8], [1, 0.72]];

/** Kształt auta: dół(q, v) i kabina(q, t); q biegnie od środka tyłu (0) po boku do środka przodu (1). */
function form(S) {
  const H = S.len / 2, up = S.up ?? 0, floor = 0.44 + up, R = S.r + 0.1, [dR, dF] = S.rogi ?? [0.72, 1.15], nos = S.nos ?? NOSE, ogon = S.ogon ?? TAIL, garb = x => S.garb ? soft(S.garb, x) : 0.09, szer = x => S.szer ? soft(S.szer, x) : 0;
  const arch = x => { let y = floor; for (const w of S.wheels) { const d = Math.abs(x - w); if (d < R) y = Math.max(y, S.r + Math.sqrt(R * R - d * d)); } return y; };
  const loop = (q, x0, x1, a, b, w, pw) => { // punkt na obwodzie: prosta burta i dwa zaokrąglone narożniki
    if (q >= E && q <= 1 - E) return [x0 + a + (x1 - b - x0 - a) * (q - E) / (1 - 2 * E), w]; const f = q > 0.5, t = (f ? q - 1 + E : E - q) / E * Math.PI / 2, d = f ? b : a, c = Math.sin(t) ** (2 / pw), s = Math.max(0, Math.cos(t)) ** (2 / pw); return [f ? x1 - d + d * c : x0 + d - d * c, w * s]; };
  const belt = x => soft(S.belt, Math.max(-H + 0.12, Math.min(H - 0.3, x)));
  const low = (q, v) => { const [bx] = loop(q, -H, H, dR, dF, S.w, 2.7), b = belt(bx), a = Math.min(arch(bx), b - 0.08), y = a + (b - a) * v, k = (y - floor) / (b - floor); const [x, z] = loop(q, -H + lin(ogon, k), H - lin(nos, k), dR, dF, S.w * lin(S.bok ?? BOK, k), S.kant ?? 2.7); return [x, y, z * (1 + szer(x) / S.w * lin(WYP, k))]; };
  const [c0, r0, r1, c1] = S.cab, wb = S.w * (S.wb ?? 0.875), cab = (q, t) => { const f = t * (0.84 + 0.16 * t), hood = t < 0.02 ? 0.04 : 0, [x, z] = loop(q, c0 + (r0 - c0) * f, c1 + (r1 - c1) * f, 0.55, 0.85, wb * lin(S.kab ?? KAB, t), S.kant ?? 2.4), base = belt(x) - 0.02 - hood, m = (r0 + r1) / 2, ry = S.top - 0.13 * Math.min(0.8, Math.abs(x - m) / (r1 - r0)) ** 2 * 1.6; return [x, base + (ry - base) * (t < 0.92 ? t * 1.02 : 0.9384 + (t - 0.92) * 0.77), z]; };
  const xa = -H + dR, xb = H - dF; return { H, floor, R, arch, belt, low, cab, garb, dF, dR, xa, xb, q: x => { const kat = (d, m) => E * Math.asin(Math.min(1, Math.max(0, d / m)) ** ((S.kant ?? 2.7) / 2)) / (Math.PI / 2); return x > xb ? 1 - E + kat(x - xb, dF) : x < xa ? E - kat(xa - x, dR) : E + (1 - 2 * E) * (x - xa) / (xb - xa); } };
}

/** Bryła bez kół oraz części kół. */
export function bodyParts(kind, lo = false) {
  const S = NADWOZIA[kind], F = form(S), row = arkusz(kind).indexOf(kind) * ROW, TH = wys(kind), V = [], U = [], I = [], uvY = (from, h, k) => 1 - (row + from + (1 - k) * (h - 6) + 3) / TH;
  const grid = (rows, uv) => { const n = V.length / 3, m = rows[0].length; rows.forEach((r, i) => r.forEach((p, j) => { V.push(...p); U.push(...uv(i, j, p)); })); return { n, m, k: rows.length }; };
  const quads = ({ n, m, k }, flip) => { for (let i = 0; i + 1 < k; i++) for (let j = 0; j + 1 < m; j++) { const a = n + i * m + j, e = a + m; flip ? I.push(a, a + 1, e, e, a + 1, e + 1) : I.push(a, e, a + 1, e, e + 1, a + 1); } };
  const arcs = lo ? [0, 0.35, 0.62, 0.82] : [0, 0.12, 0.25, 0.38, 0.5, 0.62, 0.73, 0.84, 0.93], q0 = arcs.map(a => a * E);
  const mids = [...Array.from({ length: lo ? 7 : 16 }, (_, i) => F.xa + (F.xb - F.xa) * i / (lo ? 6 : 15)), ...S.wheels.flatMap(w => Array.from({ length: lo ? 7 : 15 }, (_, i) => w + Math.cos(i / (lo ? 6 : 14) * Math.PI) * F.R * 0.9999))];
  const Q = [...q0, ...mids.map(F.q), ...q0.map(q => 1 - q)].sort((a, b) => a - b).filter((q, i, l) => !i || q - l[i - 1] > 0.0015), LV = lo ? [0, 0.12, 0.4, 0.64, 0.9, 0.96, 1] : [0, 0.05, 0.12, 0.24, 0.4, 0.52, 0.62, 0.68, 0.8, 0.9, 0.93, 0.955, 0.98, 1], mirror = r => r.map(([x, y, z]) => [x, y, -z]);
  const lows = Q.map(q => LV.map(v => F.low(q, v))), uvL = (i, j, p) => [Q[i], uvY(0, LOW, Math.min(1, p[1] / YM))]; quads(grid(lows, uvL)); quads(grid(lows.map(mirror), uvL), true);
  const across = (edge, dome, uv) => { const K = lo ? [1, 0.5, 0, -0.5, -1] : [1, 0.86, 0.6, 0.3, 0, -0.3, -0.6, -0.86, -1]; quads(grid(edge.map(([x, y, z]) => K.map(k => [x, y + (typeof dome === 'function' ? dome(x) : dome) * Math.min(1, z / S.w * 1.15) ** 2 * (1 - k * k), z * k])), uv)); };
  across(Q.map(q => F.low(q, 1)), F.garb, (i, j, p) => [(p[0] + F.H) / S.len, uvY(LOW + CAB, TOP, Math.min(1, Math.abs(p[2]) / S.w))]);
  const CQ = [...q0, ...Array.from({ length: lo ? 7 : 18 }, (_, i) => E + (1 - 2 * E) * i / (lo ? 6 : 17)), ...q0.map(q => 1 - q).reverse()], CV = lo ? [0, 0.45, 0.84, 0.94, 1] : [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.84, 0.9, 0.94, 0.97, 1], cabs = CQ.map(q => CV.map(t => F.cab(q, t))), uvC = (i, j) => [CQ[i], uvY(LOW, CAB, CV[j])];
  quads(grid(cabs, uvC)); quads(grid(cabs.map(mirror), uvC), true); across(CQ.map(q => F.cab(q, 1)), 0.1, () => [0.5, uvY(LOW, CAB, 0.97)]);
  // Wspólne normalne na szwach
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
  { const N = g.attributes.normal, m = new Map(), key = i => `${Math.round(V[i * 3] * 400)},${Math.round(V[i * 3 + 1] * 400)},${Math.round(V[i * 3 + 2] * 400)}`; for (let i = 0; i < N.count; i++) { const k = key(i), o = m.get(k) ?? m.set(k, [0, 0, 0]).get(k); o[0] += N.getX(i); o[1] += N.getY(i); o[2] += N.getZ(i); } for (let i = 0; i < N.count; i++) { const o = m.get(key(i)), l = Math.hypot(...o) || 1; N.setXYZ(i, o[0] / l, o[1] / l, o[2] / l); } }
  const geo = { shell: g.toNonIndexed() }, bare = q => { const o = q.index ? q.toNonIndexed() : q; return o; };
  // Nadkola, spód, lusterka, tablice, relingi
  const well = []; for (const w of S.wheels) for (const s of [1, -1]) { const c = new THREE.CylinderGeometry(F.R, F.R, S.w * 0.5, lo ? 8 : 16, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).translate(w, S.r, s * S.w * 0.69), b = new THREE.CircleGeometry(F.R, lo ? 8 : 16, 0, Math.PI).translate(w, S.r, s * S.w * 0.45); well.push(bare(c), bare(b)); }
  geo.dark = mergeGeometries([...well, bare(new THREE.BoxGeometry(S.len * 0.8, 0.26, S.w * 1.2).translate(0, F.floor + 0.1, 0)), ...[1, -1].map(s => bare(new THREE.BoxGeometry(S.wheels[1] - S.wheels[0] - F.R * 2, 0.24, 0.3).translate((S.wheels[0] + S.wheels[1]) / 2, F.floor + 0.08, s * S.w * 0.84))), ...[1, -1].map(s => bare(new THREE.BoxGeometry(0.16, 0.07, 0.34).translate(S.cab[3] - 0.95, F.belt(S.cab[3] - 0.95) + 0.12, s * S.w * 0.94))), ...(S.rails ? [1, -1].map(s => { const a = F.cab(0.3, 1); return bare(new THREE.BoxGeometry((S.cab[2] - S.cab[1]) * 0.86, 0.07, 0.08).translate((S.cab[1] + S.cab[2]) / 2, S.top + 0.02, s * a[2] * 1.04)); }) : [])]);
  geo.mirror = mergeGeometries([1, -1].map(s => bare(new THREE.SphereGeometry(0.25, lo ? 7 : 14, lo ? 5 : 10).scale(0.55, 0.62, 0.98).translate(S.cab[3] - 0.9, F.belt(S.cab[3] - 0.9) + 0.24, s * (S.w * 0.94 + 0.24)))));
  geo.lens = mergeGeometries([1, -1].map(s => bare(new THREE.CircleGeometry(0.19, 10).scale(1, 0.72, 1).rotateY(-Math.PI / 2).translate(S.cab[3] - 1.025, F.belt(S.cab[3] - 0.9) + 0.24, s * (S.w * 0.94 + 0.25)))));
  geo.mig = mergeGeometries([1, -1].map(s => bare(new THREE.BoxGeometry(0.05, 0.045, 0.3).translate(S.cab[3] - 0.765, F.belt(S.cab[3] - 0.9) + 0.2, s * (S.w * 0.94 + 0.3))))); // migacz w lusterku
  const py = [F.floor + 0.42, S.clad || S.blind ? F.floor + 0.62 : F.floor + 0.6], pl = (w, z, y, e, d) => bare(new THREE.PlaneGeometry(w, 0.23).rotateY(e * Math.PI / 2).translate(F.low(e > 0 ? 1 : 0, 0.4)[0] + e * d, y, z)); geo.plate = mergeGeometries([pl(1.04, 0, py[0], 1, 0.05), pl(1.04, 0, py[1], -1, 0.05)]); geo.euro = mergeGeometries([pl(0.09, 0.475, py[0], 1, 0.056), pl(0.09, -0.475, py[1], -1, 0.056)]);
  // Koło: opona z zaokrąglonym barkiem, felga z rantem i ramionami, tarcza i zacisk
  const n = lo ? 14 : 36, r = S.r, tw = S.opona ?? 0.46, lathe = p => bare(new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), n).rotateX(Math.PI / 2));
  geo.tyre = lathe(lo ? [[r * 0.7, -tw / 2], [r * 0.95, -tw / 2], [r, -tw / 2 + 0.07], [r, tw / 2 - 0.07], [r * 0.95, tw / 2], [r * 0.7, tw / 2]] : [[r * 0.7, -tw / 2 + 0.02], [r * 0.8, -tw / 2 - 0.01], [r * 0.9, -tw / 2], [r * 0.965, -tw / 2 + 0.035], [r, -tw / 2 + 0.09], [r, -0.09], [r * 0.985, -0.08], [r * 0.985, -0.06], [r, -0.05], [r, 0.05], [r * 0.985, 0.06], [r * 0.985, 0.08], [r, 0.09], [r, tw / 2 - 0.09], [r * 0.965, tw / 2 - 0.035], [r * 0.9, tw / 2], [r * 0.8, tw / 2 + 0.01], [r * 0.7, tw / 2 - 0.02]]);
  const arms = [], fg = WZORY[kind].felga, N5 = fg.ramion ?? 5, twin = fg.rozwidlenie !== 0, roz = fg.rozwidlenie ?? 0.16, wkl = fg.wklesla ?? 0; for (const s of [1, -1]) { for (let i = 0; i < N5; i++) for (const e of twin ? [-1, 1] : [0]) { const [w0, w1] = fg.szer ?? (twin ? [0.05, 0.035] : [0.1, 0.16]), sh = new THREE.Shape([[r * 0.1, -r * w0], [r * 0.69, -r * w1], [r * 0.69, r * w1], [r * 0.1, r * w0]].map(q => new THREE.Vector2(...q))), a = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: !lo, bevelSize: 0.012, bevelThickness: 0.015, bevelSegments: 1 }).applyMatrix4(new THREE.Matrix4().makeShear(0, s * wkl / r, 0, 0, 0, 0)).rotateZ(i * Math.PI * 2 / N5 + e * roz).translate(0, 0, s > 0 ? tw / 2 - 0.1 - wkl : -tw / 2 + 0.05 + wkl); arms.push(bare(a)); } arms.push(bare(new THREE.CylinderGeometry(r * 0.13, r * 0.17, 0.07, lo ? 8 : 16).rotateX(s * Math.PI / 2).translate(0, 0, s * (tw / 2 - 0.035 - wkl * 0.8)))); }
  geo.hub = mergeGeometries([lathe([[r * 0.72, -tw / 2 + 0.01], [r * 0.69, -tw / 2 + 0.005], [r * 0.64, -tw / 2 + 0.07], [r * 0.62, -0.05], [r * 0.62, 0.05], [r * 0.64, tw / 2 - 0.07], [r * 0.69, tw / 2 - 0.005], [r * 0.72, tw / 2 - 0.01]]), ...arms]);
  if (fg.kostki && !lo) geo.tyre = mergeGeometries([geo.tyre, ...Array.from({ length: 40 }, (_, i) => bare(new THREE.BoxGeometry(0.07, r * 0.09, tw * 0.44).rotateY(i % 2 ? 0.25 : -0.25).translate(0, r, (i % 2 ? 1 : -1) * tw * 0.27).rotateZ(i * Math.PI / 20)))]); geo.felga = fg.kolor; geo.disc = bare(new THREE.CylinderGeometry(r * 0.5, r * 0.5, tw * 0.26, lo ? 10 : 24).rotateX(Math.PI / 2)); if (!lo) geo.zacisk = bare(new THREE.CylinderGeometry(r * 0.56, r * 0.56, tw * 0.34, 6, 1, false, 2.3, 1.1).rotateX(Math.PI / 2)); geo.wheels = S.wheels.flatMap(x => [1, -1].map(s => [x, S.r, s * (S.w - 0.25)])); geo.spec = S;
  { const grupy = new Map(), C = czesci({ na: naBlasze(F), F, S, lo, fl: F.floor }); WZORY[kind].dodatki(C); for (const [q, k] of C.lista) { const o = bare(q); grupy.set(k, [...grupy.get(k) ?? [], o]); } geo.dodatki = [...grupy].map(([k, l]) => [mergeGeometries(l), k]); }
  return geo;
}
/** Punkt i kierunek (na zewnątrz) na dolnej bryle: q wzdłuż obwodu, y wysokość. */
const naBlasze = F => (q, y) => {
  const v = (q, y) => { let a = 0, b = 1; for (let i = 0; i < 24; i++) { const v = (a + b) / 2; if (F.low(q, v)[1] < y) a = v; else b = v; } return F.low(q, (a + b) / 2); }, p = v(q, y), e = 0.003, a = v(Math.max(0, q - e), y), b = v(Math.min(1, q + e), y), c = v(q, y - 0.03), d = v(q, y + 0.03);
  const n = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new THREE.Vector3(d[0] - c[0], d[1] - c[1], d[2] - c[2])).normalize(); if (n.x * p[0] * 0.2 + n.z * p[2] < 0) n.negate(); return { p, n: n.toArray() };
};
const cache = new Map();
export const nadwozie = (kind, lo = false) => { const k = kind + lo; if (!cache.has(k)) cache.set(k, bodyParts(kind, lo)); return cache.get(k); };
/** Kolor i połysk w wierzchołkach; look[1]: 0 stały kolor, 1 kolor lakieru, 2 kolor z obrazka. */
const LOOK = { shell: ['#ffffff', 0.3, 2], paint: ['#ffffff', 0.32, 1], mirror: ['#ffffff', 0.3, 1], lens: ['#8fa3b3', 0.04, 0], glass: ['#0b0f13', 0.05, 0], dark: ['#0f1012', 0.85, 0], plate: ['#ecece6', 0.5, 0], euro: ['#1746a8', 0.5, 0], tyre: ['#151517', 0.92, 0], hub: ['#b4b8bd', 0.27, 0], disc: ['#55585c', 0.45, 0], mig: ['#c9791c', 0.2, 3], czarny: ['#0b0c0e', 0.62, 0], chrom: ['#c9ced3', 0.16, 0], lampa: ['#eef4f8', 0.08, 4], stop: ['#e02a22', 0.12, 5], stop0: ['#b3171a', 0.55, 0] }; // 4 i 5: lampa przednia i tylna jako osobna bryła
const dress = (g, k) => { const [c, rough, tint] = LOOK[k], C = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3), b = new Float32Array(n * 2); for (let i = 0; i < n; i++) { a.set([C.r, C.g, C.b], i * 3); b.set([rough, tint], i * 2); } const q = g.clone(); q.setAttribute('base', new THREE.BufferAttribute(a, 3)); q.setAttribute('look', new THREE.BufferAttribute(b, 2)); return q; };
const solid = new Map();
/** Nadwozie w jednej bryle; wheels: razem z kołami. */
export function wholeCar(kind, lo = true, wheels = true) {
  const id = kind + lo + wheels; if (solid.has(id)) return solid.get(id); const P = nadwozie(kind, lo), list = ['shell', 'dark', 'mirror', 'lens', 'plate', 'euro', 'mig'].map(k => dress(P[k], k)); if (P.dodatki) list.push(...P.dodatki.map(([q, k]) => dress(q, k)));
  if (wheels) for (const [x, y, z] of P.wheels) for (const k of ['tyre', 'hub', 'disc']) list.push(dress(P[k].clone().translate(x, y, z), k));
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
const szklo = new WeakMap();
/** Same trójkąty kabiny z szybami: okna rysuje się drugi raz jako przezroczyste, więc reszta nadwozia nie jest tam potrzebna. */
export function samaKabina(geo, kind) {
  const TH = wys(kind);
  if (szklo.has(geo)) return szklo.get(geo); const uv = geo.attributes.uv, look = geo.attributes.look, keep = []; for (let i = 0; i < uv.count; i += 3) { const py = ((1 - (uv.getY(i) + uv.getY(i + 1) + uv.getY(i + 2)) / 3) * TH) % ROW; if (look.getY(i) === 2 && py > LOW && py < LOW + CAB) keep.push(i, i + 1, i + 2); }
  const g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(geo.attributes)) { const n = a.itemSize, q = new Float32Array(keep.length * n); keep.forEach((v, i) => { for (let j = 0; j < n; j++) q[i * n + j] = a.array[v * n + j]; }); g.setAttribute(k, new THREE.BufferAttribute(q, n)); } szklo.set(geo, g); return g;
}
export const isShared = g => [...solid.values()].includes(g);

/** Gdzie na nadwoziu są lampy (prawa strona, układ nadwozia): te same miejsca, w których rysuje je obrazek. */
export function lampyNadwozia(kind) {
  const w = naBlasze(form(NADWOZIA[kind])); return Object.fromEntries(Object.entries(WZORY[kind].lampy).map(([k, v]) => [k, Array.isArray(v) ? w(...v).p : v]));
}

/* ---------- obrazek nadwozi ---------- */
const arty = new Map();
/** Dwa obrazki wspólne dla wszystkich aut: kolor oraz maska (czerwony: ile lakieru, zielony: chropowatość, niebieski: lampa przednia 0,5 lub tylna 1). */
function atlas(kind) {
  const KINDS = arkusz(kind), TH = wys(kind), klucz = KINDS.join(); if (arty.has(klucz)) return arty.get(klucz); const c = document.createElement('canvas'), k = document.createElement('canvas'); c.width = TW; c.height = TH; k.width = TW / 2; k.height = TH / 2; const g = c.getContext('2d'), m = k.getContext('2d'); m.scale(0.5, 0.5);
  g.fillStyle = '#fff'; g.fillRect(0, 0, TW, TH); m.fillStyle = 'rgb(255,76,0)'; m.fillRect(0, 0, TW, TH);
  /** Ta sama figura na obu obrazkach. mat: [lakier, chropowatość, lampa] */
  const fill = (path, color, mat) => { g.fillStyle = color; g.beginPath(); path(g); g.fill(); if (mat) { m.fillStyle = `rgb(${mat.map(v => Math.round(v * 255)).join(',')})`; m.beginPath(); path(m); m.fill(); } };
  const PAINT = [1, 0.3, 0], PLAST = [0, 0.75, 0], GLASS = [0, 0.05, 0], CHROM = [0, 0.16, 0], HEAD = [0, 0.08, 0.5], TAILL = [0, 0.12, 1], MIG = [0, 1, 0]; // MIG: chropowatość 1 oznacza kierunkowskaz
  KINDS.forEach((kind, row) => {
    const S = NADWOZIA[kind], F = form(S), Y0 = row * ROW, wide = TW, X = x => F.q(x) * wide, Y = y => Y0 + 3 + (1 - Math.min(1, y / YM)) * (LOW - 6), front = s => (1 - E + E * s) * wide, rear = s => E * (1 - s) * wide, up = S.up ?? 0, fl = F.floor;
    const box = (x0, y0, x1, y1, r = 0) => q => { const a = Math.min(x0, x1), b = Math.min(y0, y1); q.roundRect(a, b, Math.abs(x1 - x0), Math.abs(y1 - y0), r); }, poly = p => q => p.forEach((v, i) => q[i ? 'lineTo' : 'moveTo'](...v));
    const clip = (y, h, f) => { for (const q of [g, m]) { q.save(); q.beginPath(); q.rect(0, y, TW, h); q.clip(); } f(); g.restore(); m.restore(); };
    const seam = (pts, w = 3.2) => { for (const [dx, dy, col, lw] of [[1.8, 1.4, 'rgba(255,255,255,.28)', w * 0.6], [0, 0, 'rgba(0,0,0,.9)', w]]) { g.strokeStyle = col; g.lineWidth = lw; g.lineJoin = 'round'; g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0] + dx, p[1] + dy)); g.stroke(); } };
    clip(Y0, LOW, () => {
      // Cień ku dołowi i przetłoczenia
      const sh = g.createLinearGradient(0, Y(2.3 + up), 0, Y(fl)); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(0.55, 'rgba(0,0,0,.05)'); sh.addColorStop(1, 'rgba(0,0,0,.42)'); g.fillStyle = sh; g.fillRect(0, Y0, TW, LOW);
      const crease = (y0, y1, d) => { for (let i = 0; i < 16; i++) { g.strokeStyle = i < 8 ? `rgba(255,255,255,${0.05 * i * d / 8})` : `rgba(0,0,0,${0.16 * (16 - i) * d / 8})`; g.lineWidth = 1.2; g.beginPath(); g.moveTo(X(F.xa), Y(y0) + i - 8); g.lineTo(X(F.xb), Y(y1) + i - 8); g.stroke(); } }; crease(F.belt(-3) - 0.36, F.belt(1.5) - 0.34, 1); crease(fl + 0.36, fl + 0.3, 0.8);
      fill(box(0, Y(fl + 0.17), TW, Y0 + LOW), '#1b1c1f', PLAST);
      for (const w of S.wheels) { const R = F.R + (S.clad ? 0.17 : 0.035), ell = r => q => { for (let i = 0; i < 48; i++) { const a = i / 24 * Math.PI; q[i ? 'lineTo' : 'moveTo'](X(w + Math.cos(a) * r), Y(S.r + Math.sin(a) * r)); } q.closePath(); }; for (let i = 5; i > 0; i--) fill(ell(R + i * 0.022), `rgba(0,0,0,.05)`); fill(ell(R), S.clad ? '#202124' : '#0c0d0e', PLAST); }
      if (S.clad) fill(box(0, Y(fl + 0.32), TW, Y0 + LOW), '#202124', PLAST);
      // Drzwi, klapka paliwa, błotnik i zderzaki
      const [d0, d1, d2] = S.doors, bot = fl + (S.clad ? 0.36 : 0.23), R = F.R + 0.1, aw = S.wheels[0], hy = x => F.belt(x) - 0.27; seam([[X(d0), Y(F.belt(d0))], [X(d0 + 0.05), Y(1.2 + up)], [X(d0 - 0.06), Y(bot)], [X(d1), Y(bot)], [X(d1), Y(F.belt(d1))]]);
      if (S.jedneDrzwi) { /* tylko przednie drzwi */ } else if (S.blind) { seam([[X(d1), Y(bot)], [X(d2), Y(bot)], [X(d2), Y(YM)]]); g.fillStyle = 'rgba(0,0,0,.65)'; g.fillRect(X(-4.4), Y(1.72), X(d1) - X(-4.4), 4); }
      else { const e = Math.min(aw + R + 0.05, d2 + 0.6), arc = []; for (let i = 0; i <= 8; i++) { const a = 0.35 + i / 8 * 0.9; arc.push([X(aw + Math.cos(a) * R), Y(S.r + Math.sin(a) * R)]); } seam([[X(d1), Y(bot)], [X(e), Y(bot)], ...arc, [X(d2), Y(F.belt(d2))]]); }
      const fx = F.xb - 0.05, bx = F.xa + 0.15; seam([[X(fx), Y(F.belt(fx) - 0.36)], [X(fx - 0.06), Y(S.r + 0.5)]], 2.6); seam([[X(bx), Y(F.belt(bx) - 0.5)], [X(bx - 0.02), Y(S.r + 0.45)]], 2.6);
      { const x = aw - 0.1, y = F.belt(aw) - 0.42; seam([[X(x), Y(y)], [X(x + 0.3), Y(y)], [X(x + 0.3), Y(y - 0.25)], [X(x), Y(y - 0.25)], [X(x), Y(y)]], 2); }
      for (const d of S.jedneDrzwi ? [] : S.blind ? [d1 + 0.16, d1 - 0.62] : [d1 + 0.16, d2 + 0.34]) { const y = hy(d); fill(box(X(d) - 3, Y(y + 0.055), X(d + 0.46) + 3, Y(y - 0.09), 9), 'rgba(0,0,0,.5)'); fill(box(X(d), Y(y + 0.05), X(d + 0.44), Y(y - 0.035), 7), '#fff', PAINT); g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(X(d) + 6, Y(y + 0.045), X(d + 0.44) - X(d) - 12, 2); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(X(d) + 4, Y(y - 0.02), X(d + 0.44) - X(d) - 8, 2); }
      
      // Przód
      g.save(); m.save(); const wz = WZORY[kind], rys = { kind, g, m, fill, poly, box, front, rear, Y, X, seam, fl, F, S, PAINT, PLAST, CHROM, HEAD, TAILL, MIG };
      wz.przod(malarz(rys)); wz.tyl(malarz(rys));
      g.restore(); m.restore();
    });
    // Kabina: v to wysokość 0–1
    const C0 = Y0 + LOW, CY = t => C0 + 3 + (1 - t) * (CAB - 6), [c0, r0, r1, c1] = S.cab;
    /** Miejsce słupka: x na danej wysokości przeliczone na obwód kabiny. */
    const CX = (x, t) => { const f = t * (0.84 + 0.16 * t), a = c0 + (r0 - c0) * f + 0.55, b = c1 + (r1 - c1) * f - 0.85; return (E + (1 - 2 * E) * (x - a) / (b - a)) * wide; };
    clip(C0, CAB, () => {
      const lo = 0.045, hi = 0.84, A = 1 - E * 0.8, B = E * 0.8, gl = (y0, y1) => { const q = g.createLinearGradient(0, CY(y1), 0, CY(y0)); q.addColorStop(0, '#42535f'); q.addColorStop(0.3, '#1c252c'); q.addColorStop(1, '#0a0d10'); return q; };
      const pane = (pts, seal = 5) => { g.lineJoin = m.lineJoin = 'round'; for (const [q, col] of [[g, '#0a0b0c'], [m, 'rgb(0,120,0)']]) { q.strokeStyle = q.fillStyle = col; q.lineWidth = seal * 2; q.beginPath(); poly(pts)(q); q.closePath(); q.stroke(); q.fill(); } fill(poly(pts), gl(lo, hi), GLASS); g.save(); g.beginPath(); poly(pts)(g); g.clip(); g.fillStyle = 'rgba(200,220,235,.08)'; const xs = pts.map(p => p[0]), a = Math.min(...xs), w = Math.max(...xs) - a; g.beginPath(); g.moveTo(a + w * 0.2, CY(0)); g.lineTo(a + w * 0.42, CY(1)); g.lineTo(a + w * 0.66, CY(1)); g.lineTo(a + w * 0.44, CY(0)); g.fill(); g.restore(); };
      // Boczne szyby
      const x0 = E * 1.02 * wide, x1 = (1 - E * 1.12) * wide, posts = [...S.posts].sort((a, b) => b - a), back = S.blind ?? null, edge = [];
      let right = [[x1 + 6, CY(lo)], [x1 - 30, CY(hi)]]; for (const p of [...posts, null]) { const left = p === null && S.koniec ? [[CX(S.koniec[0], 0.03), CY(lo)], [CX(S.koniec[1], hi), CY(hi)]] : p === null ? (back !== null ? [[CX(back, 0) + 6, CY(lo)], [CX(back, 1) + 6, CY(hi)]] : [[x0 + (kind === 'sedan' ? 40 : 14), CY(lo + 0.02)], [x0 + (kind === 'sedan' ? 75 : 34), CY(hi)]]) : [[CX(p, 0) + 9, CY(lo)], [CX(p, hi) + 9, CY(hi)]]; edge.push([left, right]); if (p !== null) right = [[CX(p, 0) - 9, CY(lo)], [CX(p, hi) - 9, CY(hi)]]; }
      for (const [l, r] of edge) { pane([l[0], l[1], r[1], r[0]]); const mx = (l[0][0] + r[0][0]) / 2; if (r[0][0] - l[0][0] > 150) { g.fillStyle = 'rgba(120,130,138,.16)'; g.beginPath(); g.roundRect(mx - 70, CY(0.42), 62, 80, 14); g.roundRect(mx - 56, CY(0.58), 36, 26, 9); g.fill(); } }
      const L0 = edge.at(-1)[0], R0 = edge[0][1]; if (!S.blind) { for (const q of [g, m]) { q.strokeStyle = q === g ? '#b9bec3' : 'rgb(0,45,0)'; q.lineWidth = 3; q.beginPath(); q.moveTo(L0[0][0] - 6, L0[0][1] + 6); q.lineTo(R0[0][0] + 4, R0[0][1] + 6); q.stroke(); } }
      else seam([[CX(back, 0) - 14, CY(0)], [CX(back, 1) - 14, CY(1)]], 3);
      // Szyba przednia i tylna z czarną obwódką
      pane([[A * wide, CY(0.02)], [(A + 0.004) * wide, CY(hi + 0.03)], [wide + 20, CY(hi + 0.05)], [wide + 20, CY(0.02)]], 3); g.strokeStyle = '#07090a'; g.lineWidth = 7; g.beginPath(); g.moveTo(A * wide, CY(0.05)); g.lineTo(wide, CY(0.05)); g.moveTo(A * wide, CY(hi + 0.02)); g.lineTo(wide, CY(hi + 0.03)); g.stroke(); fill(box(wide - 26, CY(hi + 0.02), wide + 9, CY(hi - 0.13), 4), '#0b0d0f'); g.strokeStyle = '#050607'; g.lineWidth = 3.5; g.beginPath(); g.moveTo((A + 0.02) * wide, CY(0.06)); g.lineTo(wide - 40, CY(0.1)); g.stroke(); g.fillStyle = 'rgba(120,130,138,.13)'; g.beginPath(); g.roundRect((A + 0.045) * wide, CY(0.46), 60, 50, 12); g.fill();
      if (S.blind) { pane([[rear(0.86), CY(0.2)], [rear(0.86), CY(0.78)], [rear(0.28), CY(0.78)], [rear(0.28), CY(0.2)]], 4); seam([[rear(1), CY(0)], [rear(1), CY(0.94)]], 4); } else { const td = S.tylSzyba ?? (kind === 'sedan' ? 0.03 : 0.1), tb = S.jedneDrzwi && S.koniec ? 0.72 : 1; pane([[-20, CY(td)], [-20, CY(hi + 0.03)], [(B - 0.008) * wide * (tb + (1 - tb) * 0.5), CY(hi)], [B * wide * tb, CY(td)]], 4); g.strokeStyle = 'rgba(150,90,50,.35)'; g.lineWidth = 1; for (let t = Math.max(0.2, td + 0.06); t < 0.8; t += 0.09) { g.beginPath(); g.moveTo(0, CY(t)); g.lineTo((B - 0.012) * wide, CY(t)); g.stroke(); } if (kind !== 'sedan') fill(box(0, CY(0.965), rear(0.35), CY(0.885), 5), '#101113', PLAST); fill(box(-6, CY(0.93), 34, CY(0.9), 3), '#e0221c', TAILL); }
    });
    // Maska i klapa z góry
    const T0 = Y0 + LOW + CAB, tx = x => (x + F.H) / S.len * TW, ty = z => T0 + 3 + (1 - z) * (TOP - 6);
    clip(T0, TOP, () => { WZORY[kind].gora(malarz({ g, fill, box, poly, seam, tx, ty, F, S, c1, c0, PLAST })); });
  });
  const tex = (q, srgb) => { const t = new THREE.CanvasTexture(q); t.anisotropy = 8; t.generateMipmaps = true; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }; const art = { kolor: tex(c, true), maska: tex(k, false) }; arty.set(klucz, art); return art;
}

/** Jeden materiał na całe auto. Bez instancji lakier ma kolor `color`; światła reguluje userData.lampy (x: przód, y: tył). */
export function carMaterial(color = '#fff', szyby = '', kind = 'sedan') { // szyby: 'bez' wycina okna, 'same' rysuje tylko okna jako przezroczyste
  const { kolor, maska } = atlas(kind), lampy = { value: new THREE.Vector2(0.3, 0.7) }, migacze = { value: new THREE.Vector2(0, 0) }, m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, metalness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.45, side: THREE.DoubleSide }); m.userData.lampy = lampy.value; m.userData.migacze = migacze.value; if (szyby === 'same') Object.assign(m, { transparent: true, depthWrite: false });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uKolor: { value: kolor }, uTH: { value: wys(kind) }, uMaska: { value: maska }, uLampy: lampy, uMig: migacze });
    s.vertexShader = 'attribute vec3 base; attribute vec2 look; varying vec3 vBase; varying vec2 vLook; varying vec2 vDet; varying vec3 vPaint; varying vec4 vSwiat; varying float vBok;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vBase = base; vLook = look; vDet = uv; vPaint = vec3(1.); vSwiat = vec4(0.); vBok = position.z;\n #ifdef USE_INSTANCING_COLOR\n vec3 kod = floor(instanceColor * .5 + .001); vPaint = instanceColor - kod * 2.; vSwiat = vec4(mod(kod.r, 2.), step(1.5, kod.r), kod.g, kod.b);\n #endif'); // w kolorze instancji jedzie też stan świateł: +2 lewy, +4 prawy migacz, zieleń +2 stop, błękit +2 noc
    s.fragmentShader = 'uniform float uTH; uniform sampler2D uKolor; uniform sampler2D uMaska; uniform vec2 uLampy; uniform vec2 uMig; varying vec3 vBase; varying vec2 vLook; varying vec2 vDet; varying vec3 vPaint; varying vec4 vSwiat; varying float vBok;\n' + s.fragmentShader
      .replace('#include <color_fragment>', 'vec3 kTex = texture2D(uKolor, vDet).rgb, mTex = texture2D(uMaska, vDet).rgb; float kl = floor(vLook.y + .5), bur = float(kl == 3.), tex = float(kl == 2.), lak = mix(float(kl == 1.), mTex.r, tex), mig = max(bur, tex * smoothstep(.86, .96, mTex.g) * (1. - smoothstep(.05, .2, mTex.r))); vec3 lakier = vPaint * diffuse; diffuseColor.rgb = mix(vBase, kTex, tex) * mix(vec3(1.), lakier, lak);' + (szyby ? ` { float py = mod((1. - vDet.y) * uTH, ${ROW}.); bool okno = tex > .5 && mTex.r < .1 && mTex.g < .1 && mTex.b < .05 && py > ${LOW}. && py < ${LOW + CAB}.; if (${szyby === 'bez' ? 'okno' : '!okno'}) discard; ${szyby === 'same' ? 'diffuseColor = vec4(.02, .03, .035, .32);' : ''} }` : ''))
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(vLook.x, mTex.g, tex), .15, mig);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n vec2 lp = uLampy + vec2(vSwiat.w * 3.2, vSwiat.z * 3.6 + vSwiat.w * .8); float ml = vBok < 0. ? max(uMig.x, vSwiat.x) : max(uMig.y, vSwiat.y); totalEmissiveRadiance += mig * ml * vec3(5.2, 1.75, .08); totalEmissiveRadiance += vBase * (float(kl == 4.) * lp.x + float(kl == 5.) * lp.y); totalEmissiveRadiance += tex * kTex * (smoothstep(.7, .95, mTex.b) * lp.y + smoothstep(.3, .5, mTex.b) * (1. - smoothstep(.55, .75, mTex.b)) * lp.x);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.clearcoat *= step(roughnessFactor, .4);')
      .replace('#include <opaque_fragment>', 'if (dot(totalEmissiveRadiance, vec3(1.)) < .01) outgoingLight = min(outgoingLight, vec3(1.3));\n #include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'auto5' + szyby; return m;
}

/** Pasek naklejony na oba boki nadwozia od x0 do x1, między wysokościami y0 i y1; obrazek biegnie od lewej do prawej, więc napis czyta się z obu stron. Zwraca kawałki: przed drzwiami, na drzwiach i za nimi. */
export function naklejka(kind, x0, x1, y0, y1) {
  const F = form(NADWOZIA[kind]), S = NADWOZIA[kind], na = naBlasze(F), ciecia = [x0, Math.max(x0, S.doors[1]), Math.min(x1, S.doors[0]), x1], out = [];
  for (const e of [1, -1]) for (let k = 0; k < 3; k++) { const a = ciecia[k], b = ciecia[k + 1]; if (b - a < 0.05) continue; const n = Math.max(2, Math.ceil((b - a) / 0.3)), v = [], uv = [], N = [], idx = [];
    for (let i = 0; i <= n; i++) for (let j = 0; j <= 4; j++) { const x = a + (b - a) * i / n, w = na(F.q(x), y0 + (y1 - y0) * j / 4), u = (x - x0) / (x1 - x0); v.push(w.p[0] + w.n[0] * 0.012, w.p[1] + w.n[1] * 0.012, e * (w.p[2] + w.n[2] * 0.012)); N.push(w.n[0], w.n[1], e * w.n[2]); uv.push(e > 0 ? u : 1 - u, j / 4); }
    for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const p = i * 5 + j; e > 0 ? idx.push(p, p + 5, p + 1, p + 1, p + 5, p + 6) : idx.push(p, p + 1, p + 5, p + 1, p + 6, p + 5); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); out.push({ geo: g, e, drzwi: k === 1 }); }
  return out;
}
/** Pasek naklejony dookoła kabiny między wysokościami t0 i t1 (0 dół szyb, 1 środek dachu). */
export function opaska(kind, t0, t1, n = 48) {
  const F = form(NADWOZIA[kind]), v = [], idx = []; for (const e of [1, -1]) { const b = v.length / 3; for (let i = 0; i <= n; i++) for (const t of [t0, (t0 + t1) / 2, t1]) { const p = F.cab(i / n, t), a = F.cab(Math.min(1, i / n + 0.004), t), c = F.cab(Math.max(0, i / n - 0.004), t), N = new THREE.Vector3(a[2] - c[2], 0, c[0] - a[0]).normalize(), z = N.x * (p[0] - F.cab(0.5, t)[0]) + N.z * p[2] < 0 ? -1 : 1; v.push(p[0] + N.x * 0.02 * z, p[1] + 0.012, e * (p[2] + N.z * 0.02 * z)); }
    for (let i = 0; i < n; i++) for (const j of [0, 1]) { const p = b + i * 3 + j; idx.push(p, p + 3, p + 1, p + 1, p + 3, p + 4); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
