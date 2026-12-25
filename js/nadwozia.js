// Nadwozia zwykłych aut: gładka bryła dolna i kabina owinięte wokół auta, a szczeliny, lampy, atrapa, klamki i szyby są na wspólnym obrazku. Przód w stronę +x, 1 jednostka = 0,5 m.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WZORY } from './wzory.js';

/* belt: górna krawędź dolnej bryły od tyłu do przodu, cab: [podstawa tył, dach tył, dach przód, podstawa przód], top: wysokość dachu,
   szer: poszerzenie błotników, garb: wypukłość maski i klapy, nos/ogon: profil zderzaków, rogi: zaokrąglenie narożników [tył, przód], koniec: gdzie kończą się boczne szyby [dół, góra],
   roof: zarys kabiny dla wersji z daleka, w: połowa szerokości, posts: słupki między szybami, blind: od którego miejsca bok ma szyby. */
export const NADWOZIA = {
  sedan: { len: 9.2, w: 1.82, r: 0.66, wheels: [-2.75, 2.75], top: 2.86, cab: [-3.55, -1.75, 0.35, 2.3], belt: [[-4.6, 1.86], [-4.2, 2], [-3, 2.05], [0, 1.96], [1.9, 1.88], [3.3, 1.7], [4.2, 1.5], [4.6, 1.38]], roof: [[-3.35, 2.05], [-2, 2.78], [-0.9, 2.94], [0.3, 2.9], [2.05, 1.9]], posts: [-0.35], doors: [1.75, -0.35, -2.15] },
  hatchback: { len: 8.2, w: 1.78, r: 0.64, wheels: [-2.55, 2.5], top: 2.94, cab: [-4, -3.2, 0.2, 2.15], belt: [[-4.1, 1.95], [-3.5, 2.06], [-2, 2.06], [0, 1.98], [1.8, 1.9], [3, 1.72], [3.8, 1.52], [4.1, 1.4]], roof: [[-4, 2.05], [-3.3, 2.85], [-1.8, 3.02], [0, 2.96], [1.95, 1.92]], posts: [-0.45, -2.35], doors: [1.6, -0.45, -2] },
  kombi: { len: 9.3, w: 1.82, r: 0.66, wheels: [-2.75, 2.8], top: 2.9, cab: [-4.5, -3.75, 0.4, 2.35], belt: [[-4.65, 1.9], [-4, 2.02], [-2, 2.03], [0, 1.96], [1.95, 1.88], [3.35, 1.7], [4.25, 1.5], [4.65, 1.38]], roof: [[-4.5, 2.02], [-3.9, 2.8], [-1.6, 2.98], [0.3, 2.92], [2.1, 1.9]], posts: [-0.35, -2.3], doors: [1.8, -0.35, -2.15], rails: true },
  suv: { len: 9, w: 1.92, r: 0.76, wheels: [-2.7, 2.7], up: 0.2, top: 3.3, cab: [-4.35, -3.6, 0.3, 2.1], belt: [[-4.5, 2.12], [-4, 2.28], [-2, 2.32], [0, 2.25], [1.8, 2.18], [3.2, 2.05], [4.1, 1.88], [4.5, 1.74]], roof: [[-4.35, 2.3], [-3.75, 3.2], [-1.6, 3.42], [0.4, 3.34], [2.05, 2.2]], posts: [-0.35, -2.4], doors: [1.6, -0.35, -2.05], rails: true, clad: true },
  van: { len: 10.4, w: 1.98, r: 0.7, wheels: [-3.1, 3.3], up: 0.08, top: 4, cab: [-5.12, -4.95, 2.15, 4], belt: [[-5.2, 2.25], [-4.6, 2.34], [0, 2.34], [3, 2.24], [4, 2.05], [4.9, 1.76], [5.2, 1.6]], roof: [[-5.12, 2.4], [-4.95, 4], [-3, 4.12], [1.5, 4.05], [2.3, 3.8], [3.75, 2.15]], posts: [], doors: [3.05, 1, -2], blind: 1 },
  sport: WZORY.sport.spec,
  muscle: { len: 9.7, w: 1.95, r: 0.74, wheels: [-2.95, 3.05], top: 2.68, cab: [-4, -1.9, 0, 1.85], belt: [[-4.85, 1.84], [-4.5, 2.02], [-3, 2.1], [-1, 1.94], [1, 1.9], [2.6, 1.86], [3.8, 1.76], [4.5, 1.6], [4.85, 1.42]], roof: [[-3.8, 2.08], [-2.2, 2.62], [-1, 2.74], [0, 2.68], [1.65, 1.9]], posts: [-1.3], doors: [1.4, -1.3, -2.4] },
  pickup: { len: 10.6, w: 2, r: 0.84, up: 0.34, wheels: [-3.1, 3.25], top: 3.6, cab: [-1.75, -1.25, 1.1, 2.95], belt: [[-5.3, 2.3], [-5, 2.46], [-2, 2.46], [1, 2.44], [2.8, 2.36], [4.2, 2.2], [5, 1.98], [5.3, 1.8]], roof: [[-1.7, 2.46], [-1.3, 3.5], [0, 3.72], [1.1, 3.64], [2.75, 2.4]], posts: [0.15], doors: [2.4, 0.15, -1.3], clad: true },
};
const KINDS = Object.keys(NADWOZIA), TW = 2048, TH = 3456, ROW = 432, LOW = 224, CAB = 144, TOP = 64, YM = 2.6, E = 0.14; // podział obrazka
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
  const low = (q, v) => { const [bx] = loop(q, -H, H, dR, dF, S.w, 2.7), b = belt(bx), a = Math.min(arch(bx), b - 0.08), y = a + (b - a) * v, k = (y - floor) / (b - floor); const [x, z] = loop(q, -H + lin(ogon, k), H - lin(nos, k), dR, dF, S.w * lin(BOK, k), 2.7); return [x, y, z * (1 + szer(x) / S.w * lin(WYP, k))]; };
  const [c0, r0, r1, c1] = S.cab, wb = S.w * 0.875, cab = (q, t) => { const f = t * (0.84 + 0.16 * t), hood = t < 0.02 ? 0.04 : 0, [x, z] = loop(q, c0 + (r0 - c0) * f, c1 + (r1 - c1) * f, 0.55, 0.85, wb * lin(KAB, t), 2.4), base = belt(x) - 0.02 - hood, m = (r0 + r1) / 2, ry = S.top - 0.13 * Math.min(0.8, Math.abs(x - m) / (r1 - r0)) ** 2 * 1.6; return [x, base + (ry - base) * (t < 0.92 ? t * 1.02 : 0.9384 + (t - 0.92) * 0.77), z]; };
  const xa = -H + dR, xb = H - dF; return { H, floor, R, arch, belt, low, cab, garb, dF, dR, xa, xb, q: x => { const kat = (d, m) => E * Math.asin(Math.min(1, Math.max(0, d / m)) ** 1.35) / (Math.PI / 2); return x > xb ? 1 - E + kat(x - xb, dF) : x < xa ? E - kat(xa - x, dR) : E + (1 - 2 * E) * (x - xa) / (xb - xa); } };
}

/** Bryła bez kół oraz części kół. */
export function bodyParts(kind, lo = false) {
  const S = NADWOZIA[kind], F = form(S), row = KINDS.indexOf(kind) * ROW, V = [], U = [], I = [], uvY = (from, h, k) => 1 - (row + from + (1 - k) * (h - 6) + 3) / TH;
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
  geo.dark = mergeGeometries([...well, bare(new THREE.BoxGeometry(S.len * (WZORY[kind] ? 0.8 : 0.93), 0.26, S.w * 1.2).translate(0, F.floor + 0.1, 0)), ...[1, -1].map(s => bare(new THREE.BoxGeometry(S.wheels[1] - S.wheels[0] - F.R * 2, 0.24, 0.3).translate((S.wheels[0] + S.wheels[1]) / 2, F.floor + 0.08, s * S.w * 0.84))), ...[1, -1].map(s => bare(new THREE.BoxGeometry(0.16, 0.07, 0.34).translate(S.cab[3] - 0.95, F.belt(S.cab[3] - 0.95) + 0.12, s * S.w * 0.94))), ...(S.rails ? [1, -1].map(s => { const a = F.cab(0.3, 1); return bare(new THREE.BoxGeometry((S.cab[2] - S.cab[1]) * 0.86, 0.07, 0.08).translate((S.cab[1] + S.cab[2]) / 2, S.top + 0.02, s * a[2] * 1.04)); }) : [])]);
  geo.mirror = mergeGeometries([1, -1].map(s => bare(new THREE.SphereGeometry(0.25, lo ? 7 : 14, lo ? 5 : 10).scale(0.55, 0.62, 0.98).translate(S.cab[3] - 0.9, F.belt(S.cab[3] - 0.9) + 0.24, s * (S.w * 0.94 + 0.24)))));
  geo.lens = mergeGeometries([1, -1].map(s => bare(new THREE.CircleGeometry(0.19, 10).scale(1, 0.72, 1).rotateY(-Math.PI / 2).translate(S.cab[3] - 1.025, F.belt(S.cab[3] - 0.9) + 0.24, s * (S.w * 0.94 + 0.25)))));
  geo.mig = mergeGeometries([1, -1].map(s => bare(new THREE.BoxGeometry(0.05, 0.045, 0.3).translate(S.cab[3] - 0.765, F.belt(S.cab[3] - 0.9) + 0.2, s * (S.w * 0.94 + 0.3))))); // migacz w lusterku
  const py = [F.floor + 0.42, S.clad || S.blind ? F.floor + 0.62 : F.floor + 0.6], pl = (w, z, y, e, d) => bare(new THREE.PlaneGeometry(w, 0.23).rotateY(e * Math.PI / 2).translate(F.low(e > 0 ? 1 : 0, 0.4)[0] + e * d, y, z)); geo.plate = mergeGeometries([pl(1.04, 0, py[0], 1, 0.05), pl(1.04, 0, py[1], -1, 0.05)]); geo.euro = mergeGeometries([pl(0.09, 0.475, py[0], 1, 0.056), pl(0.09, -0.475, py[1], -1, 0.056)]);
  // Koło: opona z zaokrąglonym barkiem, felga z rantem i ramionami, tarcza i zacisk
  const n = lo ? 14 : 36, r = S.r, tw = 0.46, lathe = p => bare(new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), n).rotateX(Math.PI / 2));
  geo.tyre = lathe(lo ? [[r * 0.7, -tw / 2], [r * 0.95, -tw / 2], [r, -tw / 2 + 0.07], [r, tw / 2 - 0.07], [r * 0.95, tw / 2], [r * 0.7, tw / 2]] : [[r * 0.7, -tw / 2 + 0.02], [r * 0.8, -tw / 2 - 0.01], [r * 0.9, -tw / 2], [r * 0.965, -tw / 2 + 0.035], [r, -tw / 2 + 0.09], [r, -0.09], [r * 0.985, -0.08], [r * 0.985, -0.06], [r, -0.05], [r, 0.05], [r * 0.985, 0.06], [r * 0.985, 0.08], [r, 0.09], [r, tw / 2 - 0.09], [r * 0.965, tw / 2 - 0.035], [r * 0.9, tw / 2], [r * 0.8, tw / 2 + 0.01], [r * 0.7, tw / 2 - 0.02]]);
  const arms = [], fg = WZORY[kind]?.felga, N5 = fg?.ramion ?? (kind === 'van' ? 6 : 5), twin = kind !== 'suv' && kind !== 'van', roz = fg?.rozwidlenie ?? 0.16, wkl = fg?.wklesla ?? 0; for (const s of [1, -1]) { for (let i = 0; i < N5; i++) for (const e of twin ? [-1, 1] : [0]) { const w0 = twin ? 0.05 : 0.1, w1 = twin ? 0.035 : 0.16, sh = new THREE.Shape([[r * 0.1, -r * w0], [r * 0.69, -r * w1], [r * 0.69, r * w1], [r * 0.1, r * w0]].map(q => new THREE.Vector2(...q))), a = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: !lo, bevelSize: 0.012, bevelThickness: 0.015, bevelSegments: 1 }).applyMatrix4(new THREE.Matrix4().makeShear(0, s * wkl / r, 0, 0, 0, 0)).rotateZ(i * Math.PI * 2 / N5 + e * roz).translate(0, 0, s > 0 ? tw / 2 - 0.1 - wkl : -tw / 2 + 0.05 + wkl); arms.push(bare(a)); } arms.push(bare(new THREE.CylinderGeometry(r * 0.13, r * 0.17, 0.07, lo ? 8 : 16).rotateX(s * Math.PI / 2).translate(0, 0, s * (tw / 2 - 0.035 - wkl * 0.8)))); }
  geo.hub = mergeGeometries([lathe([[r * 0.72, -tw / 2 + 0.01], [r * 0.69, -tw / 2 + 0.005], [r * 0.64, -tw / 2 + 0.07], [r * 0.62, -0.05], [r * 0.62, 0.05], [r * 0.64, tw / 2 - 0.07], [r * 0.69, tw / 2 - 0.005], [r * 0.72, tw / 2 - 0.01]]), ...arms]);
  geo.disc = bare(new THREE.CylinderGeometry(r * 0.5, r * 0.5, tw * (fg ? 0.26 : 0.42), lo ? 10 : 24).rotateX(Math.PI / 2)); if (!lo) geo.zacisk = bare(new THREE.CylinderGeometry(r * 0.56, r * 0.56, tw * (fg ? 0.34 : 0.46), 6, 1, false, 2.3, 1.1).rotateX(Math.PI / 2)); geo.wheels = S.wheels.flatMap(x => [1, -1].map(s => [x, S.r, s * (S.w - 0.25)])); geo.spec = S;
  if (WZORY[kind]) { const grupy = new Map(); for (const [q, k] of WZORY[kind].dodatki({ na: naBlasze(F), F, S, lo, fl: F.floor })) { const o = bare(q); grupy.set(k, [...grupy.get(k) ?? [], o]); } geo.dodatki = [...grupy].map(([k, l]) => [mergeGeometries(l), k]); }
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
const LOOK = { shell: ['#ffffff', 0.3, 2], paint: ['#ffffff', 0.32, 1], mirror: ['#ffffff', 0.3, 1], lens: ['#8fa3b3', 0.04, 0], glass: ['#0b0f13', 0.05, 0], dark: ['#0f1012', 0.85, 0], plate: ['#ecece6', 0.5, 0], euro: ['#1746a8', 0.5, 0], tyre: ['#151517', 0.92, 0], hub: ['#b4b8bd', 0.27, 0], disc: ['#55585c', 0.45, 0], mig: ['#c9791c', 0.2, 3], czarny: ['#0b0c0e', 0.62, 0], chrom: ['#c9ced3', 0.16, 0], lampa: ['#eef4f8', 0.08, 4], stop: ['#e02a22', 0.12, 5] }; // 4 i 5: lampa przednia i tylna jako osobna bryła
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
export function samaKabina(geo) {
  if (szklo.has(geo)) return szklo.get(geo); const uv = geo.attributes.uv, look = geo.attributes.look, keep = []; for (let i = 0; i < uv.count; i += 3) { const py = ((1 - (uv.getY(i) + uv.getY(i + 1) + uv.getY(i + 2)) / 3) * TH) % ROW; if (look.getY(i) === 2 && py > LOW && py < LOW + CAB) keep.push(i, i + 1, i + 2); }
  const g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(geo.attributes)) { const n = a.itemSize, q = new Float32Array(keep.length * n); keep.forEach((v, i) => { for (let j = 0; j < n; j++) q[i * n + j] = a.array[v * n + j]; }); g.setAttribute(k, new THREE.BufferAttribute(q, n)); } szklo.set(geo, g); return g;
}
export const isShared = g => [...solid.values()].includes(g);

/** Gdzie na nadwoziu są lampy (prawa strona, układ nadwozia): te same miejsca, w których rysuje je obrazek. */
export function lampyNadwozia(kind) {
  const S = NADWOZIA[kind], F = form(S), big = S.clad || S.blind, top = F.belt(F.H), rt = F.belt(-F.H), p1 = top - 0.13, p0 = top - (big ? 0.6 : 0.46), t1 = rt - (S.blind ? 0.2 : 0.16), t0 = t1 - (big ? 0.56 : 0.42);
  const na = (q, y) => { let a = 0, b = 1; for (let i = 0; i < 24; i++) { const v = (a + b) / 2; if (F.low(q, v)[1] < y) a = v; else b = v; } return F.low(q, (a + b) / 2); }, przod = (s, y) => na(1 - E + E * s, y), tyl = (s, y) => na(E * (1 - s), y);
  { const l = WZORY[kind]?.lampy; if (l) { const w = naBlasze(F); return Object.fromEntries(Object.entries(l).map(([k, v]) => [k, Array.isArray(v) ? w(...v).p : v])); } }
  return { przod: przod(0.24, (p0 + p1) / 2 + 0.04), migP: przod(0.02, top - 0.03), tyl: S.blind ? tyl(0.05, (t1 + t0) / 2 + 0.07) : tyl(0.45, (t0 + t1) / 2), migT: S.blind ? tyl(0.03, t0 - 0.05) : tyl(-0.12, (t0 + t1) / 2), cof: S.blind ? tyl(0.03, t0 - 0.22) : tyl(0.28, (t0 + t1) / 2) };
}

/* ---------- obrazek nadwozi ---------- */
let art = null;
/** Dwa obrazki wspólne dla wszystkich aut: kolor oraz maska (czerwony: ile lakieru, zielony: chropowatość, niebieski: lampa przednia 0,5 lub tylna 1). */
function atlas() {
  if (art) return art; const c = document.createElement('canvas'), k = document.createElement('canvas'); c.width = TW; c.height = TH; k.width = TW / 2; k.height = TH / 2; const g = c.getContext('2d'), m = k.getContext('2d'); m.scale(0.5, 0.5);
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
      if (S.jedneDrzwi) { /* coupé: tylko przednie drzwi */ } else if (S.blind) { seam([[X(d1), Y(bot)], [X(d2), Y(bot)], [X(d2), Y(YM)]]); g.fillStyle = 'rgba(0,0,0,.65)'; g.fillRect(X(-4.4), Y(1.72), X(d1) - X(-4.4), 4); }
      else { const e = Math.min(aw + R + 0.05, d2 + 0.6), arc = []; for (let i = 0; i <= 8; i++) { const a = 0.35 + i / 8 * 0.9; arc.push([X(aw + Math.cos(a) * R), Y(S.r + Math.sin(a) * R)]); } seam([[X(d1), Y(bot)], [X(e), Y(bot)], ...arc, [X(d2), Y(F.belt(d2))]]); }
      const fx = F.xb - 0.05, bx = F.xa + 0.15; seam([[X(fx), Y(F.belt(fx) - 0.36)], [X(fx - 0.06), Y(S.r + 0.5)]], 2.6); seam([[X(bx), Y(F.belt(bx) - 0.5)], [X(bx - 0.02), Y(S.r + 0.45)]], 2.6);
      { const x = aw - 0.1, y = F.belt(aw) - 0.42; seam([[X(x), Y(y)], [X(x + 0.3), Y(y)], [X(x + 0.3), Y(y - 0.25)], [X(x), Y(y - 0.25)], [X(x), Y(y)]], 2); }
      for (const d of S.jedneDrzwi ? [] : S.blind ? [d1 + 0.16, d1 - 0.62] : [d1 + 0.16, d2 + 0.34]) { const y = hy(d); fill(box(X(d) - 3, Y(y + 0.055), X(d + 0.46) + 3, Y(y - 0.09), 9), 'rgba(0,0,0,.5)'); fill(box(X(d), Y(y + 0.05), X(d + 0.44), Y(y - 0.035), 7), '#fff', PAINT); g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(X(d) + 6, Y(y + 0.045), X(d + 0.44) - X(d) - 12, 2); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(X(d) + 4, Y(y - 0.02), X(d + 0.44) - X(d) - 8, 2); }
      
      // Przód
      const top = F.belt(F.H), T = s => top + (1 - s) * 0.12, big = S.clad || S.blind; g.save(); m.save(); const wz = WZORY[kind], rys = { g, m, fill, poly, box, front, rear, Y, X, seam, fl, F, S, PAINT, PLAST, CHROM, HEAD, TAILL, MIG };
      if (wz) { wz.przod(rys); wz.tyl(rys); } else {
      seam([[front(0.02), Y(T(0.02) - 0.16)], [front(0.5), Y(T(0.5) - 0.07)], [front(1), Y(top - 0.06)]], 2.6);
      const gy0 = top - (big ? 0.6 : 0.46), gy1 = top - 0.13; fill(poly([[front(0.52), Y(gy1)], [front(1.05), Y(gy1)], [front(1.05), Y(gy0)], [front(0.6), Y(gy0)]]), '#c4c8cc', CHROM); fill(poly([[front(0.55), Y(gy1 - 0.03)], [front(1.05), Y(gy1 - 0.03)], [front(1.05), Y(gy0 + 0.035)], [front(0.615), Y(gy0 + 0.035)]]), '#0b0c0d', PLAST);
      if (row % 2) { g.fillStyle = '#4b4f54'; for (let y = gy1 - 0.09; y > gy0 + 0.05; y -= 0.085) g.fillRect(front(0.6), Y(y), front(1) - front(0.6), 2.4); } else { g.strokeStyle = '#3c4045'; g.lineWidth = 1.4; g.beginPath(); for (let x = front(0.62); x < front(1) + 20; x += 9) { g.moveTo(x, Y(gy1 - 0.05)); g.lineTo(x - 18, Y(gy0 + 0.05)); g.moveTo(x - 18, Y(gy1 - 0.05)); g.lineTo(x, Y(gy0 + 0.05)); } g.stroke(); }
      fill(q => q.ellipse(front(1), Y((gy0 + gy1) / 2), 15, 13, 0, 0, 7), '#d7dade', CHROM); fill(q => q.ellipse(front(1), Y((gy0 + gy1) / 2), 10, 8.5, 0, 0, 7), '#23272c', CHROM);
      const L = [[front(-0.32), Y(T(0) - 0.1)], [front(0.5), Y(gy1 + 0.01)], [front(0.55), Y(gy0 + 0.13)], [front(0.36), Y(gy0 + 0.03)], [front(0), Y(T(0) - 0.42)]]; fill(poly(L), '#15181b', HEAD.map((v, i) => i === 2 ? 0 : v)); g.save(); m.save(); for (const q of [g, m]) { q.beginPath(); poly(L)(q); q.clip(); }
      { const q = g.createLinearGradient(0, Y(top), 0, Y(gy0)); q.addColorStop(0, '#8b979f'); q.addColorStop(0.5, '#3a4248'); q.addColorStop(1, '#1b1f23'); g.fillStyle = q; g.fillRect(front(-0.4), Y(top + 0.2), 300, 90); }
      for (const [s, y, r] of [[0.16, (gy0 + gy1) / 2 + 0.05, 15], [0.38, (gy0 + gy1) / 2 + 0.03, 12]]) { fill(q => q.ellipse(front(s), Y(y), r * 1.25, r, 0, 0, 7), '#0a0c0e'); fill(q => q.ellipse(front(s), Y(y), r, r * 0.8, 0, 0, 7), '#dfe9f0', HEAD); fill(q => q.ellipse(front(s) - 3, Y(y) - 3, r * 0.4, r * 0.3, 0, 0, 7), '#ffffff'); }
      g.strokeStyle = '#f7fbff'; m.strokeStyle = 'rgb(0,20,128)'; for (const q of [g, m]) { q.lineWidth = 4; q.beginPath(); q.moveTo(front(-0.24), Y(T(0) - 0.17)); q.lineTo(front(0.02), Y(T(0) - 0.38)); q.lineTo(front(0.35), Y(gy0 + 0.075)); q.lineTo(front(0.52), Y(gy0 + 0.17)); q.stroke(); } for (const q of [g, m]) { q.strokeStyle = q === g ? '#c9a06a' : 'rgb(0,255,0)'; q.lineWidth = q === g ? 9 : 11; q.beginPath(); q.moveTo(front(-0.3), Y(T(0) - 0.13)); q.lineTo(front(-0.05), Y(T(0) - 0.13)); q.lineTo(front(0.42), Y(gy1 - 0.02)); q.stroke(); } g.restore(); m.restore(); // listwa kierunkowskazu nad reflektorem
      g.strokeStyle = 'rgba(0,0,0,.8)'; g.lineWidth = 2; g.beginPath(); poly(L)(g); g.closePath(); g.stroke();
      const iy = fl + 0.2; fill(poly([[front(0.3), Y(iy + 0.34)], [front(1.05), Y(iy + 0.3)], [front(1.05), Y(iy)], [front(0.2), Y(iy)]]), '#0e0f11', PLAST); g.strokeStyle = '#34373b'; g.lineWidth = 1.5; for (let y = iy + 0.05; y < iy + 0.3; y += 0.06) { g.beginPath(); g.moveTo(front(0.28), Y(y)); g.lineTo(front(1), Y(y)); g.stroke(); }
      fill(poly([[front(-0.02), Y(iy + 0.36)], [front(0.22), Y(iy + 0.33)], [front(0.16), Y(iy + 0.04)], [front(0), Y(iy + 0.08)]]), '#141518', PLAST); fill(q => q.ellipse(front(0.1), Y(iy + 0.2), 11, 9, 0, 0, 7), '#cfd8de', [0, 0.1, 0.12]);
      // Tył
      const rt = F.belt(-F.H), ly1 = rt - (S.blind ? 0.2 : 0.16), ly0 = ly1 - (big ? 0.56 : 0.42), slim = kind === 'sedan' || kind === 'suv', RL = S.blind ? [[rear(0.2), Y(ly1 + 0.1)], [rear(-0.12), Y(ly1 + 0.1)], [rear(-0.12), Y(ly0 - 0.5)], [rear(0.2), Y(ly0 - 0.5)]] : [[rear(slim ? 0.62 : 0.5), Y(ly1 - 0.05)], [rear(0), Y(ly1)], [rear(-0.62), Y(ly1 + 0.02)], [rear(-0.4), Y(ly0 + 0.14)], [rear(0), Y(ly0)], [rear(slim ? 0.58 : 0.42), Y(ly0 + 0.06)]];
      fill(poly(RL), '#5c090c', TAILL.map((v, i) => i === 2 ? 0 : v)); g.save(); m.save(); for (const q of [g, m]) { q.beginPath(); poly(RL)(q); q.clip(); }
      { const a = S.blind ? ly0 - 0.5 : ly0, q = g.createLinearGradient(0, Y(ly1), 0, Y(a)); q.addColorStop(0, '#d3161b'); q.addColorStop(0.45, '#8d0c10'); q.addColorStop(1, '#4b0608'); g.fillStyle = q; g.fillRect(0, Y(ly1 + 0.2), rear(-0.7), 220); }
      if (S.blind) { fill(box(rear(0.25), Y(ly0 + 0.05), rear(-0.2), Y(ly0 - 0.14)), '#b0641a', MIG); fill(box(rear(0.25), Y(ly0 - 0.14), rear(-0.2), Y(ly0 - 0.3)), '#cfd3d6', [0, 0.1, 0]); fill(box(rear(0.18), Y(ly1 + 0.05), rear(-0.08), Y(ly0 + 0.1), 4), '#f02a22', TAILL); }
      else { for (const q of [g, m]) { q.strokeStyle = q === g ? '#ff4136' : 'rgb(0,30,255)'; q.lineWidth = 5; q.beginPath(); q.moveTo(rear(-0.5), Y(ly1 - 0.05)); q.lineTo(rear(0), Y(ly1 - 0.08)); q.lineTo(rear(0.56), Y(ly1 - 0.12)); q.moveTo(rear(-0.3), Y(ly0 + 0.13)); q.lineTo(rear(0), Y(ly0 + 0.07)); q.lineTo(rear(0.5), Y(ly0 + 0.11)); q.stroke(); } fill(box(rear(0.42), Y(ly1 - 0.17), rear(0.14), Y(ly0 + 0.16), 3), '#d8dcdf', [0, 0.1, 0]); fill(box(rear(0.11), Y(ly1 - 0.15), rear(-0.36), Y(ly0 + 0.14), 5), '#8f4a16', MIG); if (true) { g.fillStyle = 'rgba(255,190,110,.35)'; for (let i = 0; i < 6; i++) g.fillRect(rear(0.09) + i * 12, Y(ly1 - 0.15), 2, Y(ly0 + 0.14) - Y(ly1 - 0.15)); } }
      g.restore(); m.restore(); g.strokeStyle = 'rgba(0,0,0,.75)'; g.lineWidth = 2; g.beginPath(); poly(RL)(g); g.closePath(); g.stroke();
      const by = fl + 0.78, hs = S.blind ? 0.25 : 0.34; seam([[rear(1.05), Y(by - 0.08)], [rear(hs), Y(by - 0.08)], [rear(hs - 0.03), Y(ly0 + 0.1)], [rear(hs), Y(rt)]], 2.8); if (S.blind) seam([[rear(1), Y(by)], [rear(1), Y(YM)]], 4);
      seam([[X(F.xa + 0.12), Y(by)], [rear(0), Y(by)], [rear(hs), Y(by)]], 2.6); fill(box(rear(1.05), Y(fl + 0.74), rear(0.63), Y(fl + 0.47), 5), 'rgba(0,0,0,.25)'); fill(poly([[rear(1.05), Y(fl + 0.34)], [rear(0.3), Y(fl + 0.32)], [rear(0.12), Y(fl)], [rear(1.05), Y(fl)]]), '#17181a', PLAST); fill(box(rear(0.3), Y(fl + 0.44), rear(0.06), Y(fl + 0.37), 3), '#a3151a', [0, 0.15, 0]);
      fill(q => q.ellipse(rear(1), Y(fl + 0.95), 13, 11, 0, 0, 7), '#d7dade', CHROM); if (slim) fill(box(rear(1.05), Y(fl + 0.83), rear(0.6), Y(fl + 0.8)), '#c4c8cc', CHROM); fill(q => q.ellipse(rear(0.42), Y(fl + 0.12), 14, 7, 0, 0, 7), '#8f9499', CHROM); fill(q => q.ellipse(rear(0.42), Y(fl + 0.12), 10, 4.5, 0, 0, 7), '#08090a', PLAST);
      }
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
      if (S.blind) { pane([[rear(0.86), CY(0.2)], [rear(0.86), CY(0.78)], [rear(0.28), CY(0.78)], [rear(0.28), CY(0.2)]], 4); seam([[rear(1), CY(0)], [rear(1), CY(0.94)]], 4); } else { const td = S.tylSzyba ?? (kind === 'sedan' ? 0.03 : 0.1), tb = S.tylSzyba ? 0.72 : 1; pane([[-20, CY(td)], [-20, CY(hi + 0.03)], [(B - 0.008) * wide * (tb + (1 - tb) * 0.5), CY(hi)], [B * wide * tb, CY(td)]], 4); g.strokeStyle = 'rgba(150,90,50,.35)'; g.lineWidth = 1; for (let t = Math.max(0.2, td + 0.06); t < 0.8; t += 0.09) { g.beginPath(); g.moveTo(0, CY(t)); g.lineTo((B - 0.012) * wide, CY(t)); g.stroke(); } if (kind !== 'sedan') fill(box(0, CY(0.965), rear(0.35), CY(0.885), 5), '#101113', PLAST); fill(box(-6, CY(0.93), 34, CY(0.9), 3), '#e0221c', TAILL); }
    });
    // Maska i klapa z góry
    const T0 = Y0 + LOW + CAB, tx = x => (x + F.H) / S.len * TW, ty = z => T0 + 3 + (1 - z) * (TOP - 6);
    clip(T0, TOP, () => { if (WZORY[kind]) return WZORY[kind].gora({ g, fill, box, poly, seam, tx, ty, F, S, c1, PLAST }); seam([[tx(c1 - 0.1), ty(0.8)], [tx(F.H - 0.75), ty(0.72)], [tx(F.H - 0.45), ty(0.3)], [tx(F.H - 0.4), ty(0)]], 1); fill(box(tx(c1 - 0.6), ty(0.8), tx(c1 + 0.1), ty(-0.3)), '#121315', PLAST); if (kind === 'pickup') { fill(box(tx(-F.H + 0.3), ty(0.82), tx(c0 - 0.1), ty(0)), '#101113', PLAST); g.fillStyle = '#26282c'; for (let x = -F.H + 0.42; x < c0 - 0.15; x += 0.16) g.fillRect(tx(x), ty(0.76), tx(x + 0.05) - tx(x), ty(0) - ty(0.76)); } if (kind === 'sedan' || kind === 'sport' || kind === 'muscle') seam([[tx(c0 + 0.1), ty(0.74)], [tx(-F.H + 0.3), ty(0.7)]], 1); });
  });
  const tex = (q, srgb) => { const t = new THREE.CanvasTexture(q); t.anisotropy = 8; t.generateMipmaps = true; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }; return art = { kolor: tex(c, true), maska: tex(k, false) };
}

/** Jeden materiał na całe auto. Bez instancji lakier ma kolor `color`; światła reguluje userData.lampy (x: przód, y: tył). */
export function carMaterial(color = '#fff', szyby = '') { // szyby: 'bez' wycina okna, 'same' rysuje tylko okna jako przezroczyste
  const { kolor, maska } = atlas(), lampy = { value: new THREE.Vector2(0.3, 0.7) }, migacze = { value: new THREE.Vector2(0, 0) }, m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, metalness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.45, side: THREE.DoubleSide }); m.userData.lampy = lampy.value; m.userData.migacze = migacze.value; if (szyby === 'same') Object.assign(m, { transparent: true, depthWrite: false });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uKolor: { value: kolor }, uMaska: { value: maska }, uLampy: lampy, uMig: migacze });
    s.vertexShader = 'attribute vec3 base; attribute vec2 look; varying vec3 vBase; varying vec2 vLook; varying vec2 vDet; varying vec3 vPaint; varying vec4 vSwiat; varying float vBok;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vBase = base; vLook = look; vDet = uv; vPaint = vec3(1.); vSwiat = vec4(0.); vBok = position.z;\n #ifdef USE_INSTANCING_COLOR\n vec3 kod = floor(instanceColor * .5 + .001); vPaint = instanceColor - kod * 2.; vSwiat = vec4(mod(kod.r, 2.), step(1.5, kod.r), kod.g, kod.b);\n #endif'); // w kolorze instancji jedzie też stan świateł: +2 lewy, +4 prawy migacz, zieleń +2 stop, błękit +2 noc
    s.fragmentShader = 'uniform sampler2D uKolor; uniform sampler2D uMaska; uniform vec2 uLampy; uniform vec2 uMig; varying vec3 vBase; varying vec2 vLook; varying vec2 vDet; varying vec3 vPaint; varying vec4 vSwiat; varying float vBok;\n' + s.fragmentShader
      .replace('#include <color_fragment>', 'vec3 kTex = texture2D(uKolor, vDet).rgb, mTex = texture2D(uMaska, vDet).rgb; float kl = floor(vLook.y + .5), bur = float(kl == 3.), tex = float(kl == 2.), lak = mix(float(kl == 1.), mTex.r, tex), mig = max(bur, tex * smoothstep(.86, .96, mTex.g) * (1. - smoothstep(.05, .2, mTex.r))); vec3 lakier = vPaint * diffuse; diffuseColor.rgb = mix(vBase, kTex, tex) * mix(vec3(1.), lakier, lak);' + (szyby ? ` { float py = mod((1. - vDet.y) * ${TH}., ${ROW}.); bool okno = tex > .5 && mTex.r < .1 && mTex.g < .1 && mTex.b < .05 && py > ${LOW}. && py < ${LOW + CAB}.; if (${szyby === 'bez' ? 'okno' : '!okno'}) discard; ${szyby === 'same' ? 'diffuseColor = vec4(.02, .03, .035, .32);' : ''} }` : ''))
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(vLook.x, mTex.g, tex), .15, mig);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n vec2 lp = uLampy + vec2(vSwiat.w * 3.2, vSwiat.z * 3.6 + vSwiat.w * .8); float ml = vBok < 0. ? max(uMig.x, vSwiat.x) : max(uMig.y, vSwiat.y); totalEmissiveRadiance += mig * ml * vec3(5.2, 1.75, .08); totalEmissiveRadiance += vBase * (float(kl == 4.) * lp.x + float(kl == 5.) * lp.y); totalEmissiveRadiance += tex * kTex * (smoothstep(.7, .95, mTex.b) * lp.y + smoothstep(.3, .5, mTex.b) * (1. - smoothstep(.55, .75, mTex.b)) * lp.x);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.clearcoat *= step(roughnessFactor, .4);')
      .replace('#include <opaque_fragment>', 'if (dot(totalEmissiveRadiance, vec3(1.)) < .01) outgoingLight = min(outgoingLight, vec3(1.3));\n #include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'auto4' + szyby; return m;
}
