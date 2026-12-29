// Dane całej Bydgoszczy w kaflach 500 m: wczytywanie, kolizje, woda, nazwy ulic. Bez DOM i three.js.
import { BRZEG, dnoPod, filar, murWody, ulozBrzegi } from './woda.js';
import { poprawRynek } from './rynek-dane.js';
import { kafelRonda, naJezdni } from './rondo-dane.js';
import { mebleKafla, naSciezce } from './meble-dane.js';
import { podworkaKafla } from './podworka-dane.js';
import { DODATKI, skoraBudynku } from './galerie-dane.js';
import { bezBasenow, poprawParki } from './parki-dane.js';
import { AUTA } from './unilever-dane.js';
import { tunel, ulozTunele } from './tunele.js';
import { KAFLE, ULICE } from './miasto-dane.js';

export const K = 2, TILE = 1000; // 1 m = 2 jednostki
const LA = 53.1222, LO = 18.0003, CELL = 40;
export const place = (la, lo) => [(lo - LO) * 111320 * Math.cos(LA * Math.PI / 180) * K, -(la - LA) * 110950 * K];

export const MIEJSCA = [
  ['Stary Rynek', 53.12195, 18.00065], ['Dworzec Główny', 53.13455, 17.99235], ['Plac Wolności', 53.12705, 18.00445], ['Łuczniczka', 53.1175, 18.0297],
  ['Wyżyny', 53.1059, 18.0499], ['Osowa Góra', 53.1443, 17.9188], ['Myślęcinek', 53.1664, 18.0255], ['Fordon', 53.1456, 18.1221],
];

const keyOf = (x, z) => `${Math.floor(x / TILE)}_${Math.floor(z / TILE)}`;
const inRing = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const az = r[i + 1], bz = r[j + 1]; if (az > z !== bz > z && x < ((r[j] - r[i]) * (z - az)) / (bz - az) + r[i]) c = !c; } return c; };
/** Ratusz na Starym Rynku: czysty obrys z pomiaru dachu, bo obrys z mapy odstaje od południowego skrzydła. main i annex to narożniki po kolei, wall: całość do zderzeń. */
export const RATUSZ = { main: [[-171.45, -65.91], [-136.18, -54.91], [-143.27, -33.82], [-156.91, -38.18], [-161.91, -24.64], [-148.55, -20.27], [-152.2, -9.83], [-154.43, -10.61], [-159.3, 3.32], [-157.07, 4.1], [-160.73, 14.55], [-174.36, 9.82], [-184.73, 40.91], [-160.55, 48.0], [-170.18, 76.0], [-216.18, 62.36], [-208.18, 36.0]], annex: [[-181.45, 42.0], [-175.73, 29.45], [-154.91, 36.0], [-159.36, 50.18]], wall: [-171.45, -65.91, -136.18, -54.91, -143.27, -33.82, -156.91, -38.18, -161.91, -24.64, -148.55, -20.27, -152.2, -9.83, -154.43, -10.61, -159.3, 3.32, -157.07, 4.1, -160.73, 14.55, -174.36, 9.82, -184.73, 40.91, -181.45, 42.0, -175.73, 29.45, -154.91, 36.0, -159.36, 50.18, -160.55, 48.0, -170.18, 76.0, -216.18, 62.36, -208.18, 36.0] };
const isRatusz = r => r.length === 138 && Math.abs(r[0] + 161.4) < 0.3 && Math.abs(r[1] - 49.8) < 0.3;
export const inPoly = (p, x, z) => inRing(p[0], x, z) && !p.slice(1).some(h => inRing(h, x, z));
/** Budynki zburzone przez graczy; zostają zburzone do przeładowania strony. */
export const zburzone = new Set(); export const idBudynku = b => `${b.r[0].toFixed(1)},${b.r[1].toFixed(1)},${b.r.length}`;
const pole = r => { let s = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) s += r[j] * r[i + 1] - r[i] * r[j + 1]; return Math.abs(s) / 2; };
/** Ile uderzeń zniesie budynek: garaż pada od razu, wieżowiec trzeba długo męczyć. */
export const wytrzymalosc = b => b.moc0 ??= Math.max(18, Math.min(900, Math.cbrt(pole(b.r) * b.h) * 7));
/** Budynek w punkcie albo tuż obok (r) wraz z kaflem. */
export function budynekPrzy(x, z, r = 0) {
  let best = null, far = r + 1e-6; for (const [a, c] of [[0, 0], [160, 0], [-160, 0], [0, 160], [0, -160]]) { const t = tileAt(x + a, z + c); for (const b of t?.builds ?? []) {
    if (x < b.box[0] - r || x > b.box[1] + r || z < b.box[2] - r || z > b.box[3] + r) continue; if (inRing(b.r, x, z)) return { b, t, d: 0 };
    for (let i = 0, j = b.r.length - 2; i < b.r.length; j = i, i += 2) { const ax = b.r[j], az = b.r[j + 1], dx = b.r[i] - ax, dz = b.r[i + 1] - az, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(ax + dx * u - x, az + dz * u - z); if (d < far) { far = d; best = { b, t, d }; } }
  } } return best;
}
/** Wyjmuje budynek z miasta: ściany przestają istnieć, a na jego miejscu zostaje gruz. */
export function wyburz(t, b) { if (b.runal) return false; b.runal = true; zburzone.add(idBudynku(b)); t.builds = t.builds.filter(q => q !== b); for (const w of b.sciany ?? []) w.gone = true; for (const s of DODATKI[b.skora] ?? []) for (const l of t.grid.values()) for (const o of l) if (o.length === 4 && o[0] === s[0] && o[1] === s[1]) o.gone = true; return true; }
export const wObrysie = (r, x, z) => inRing(r, x, z);
const box = r => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]); b = Math.max(b, r[i]); c = Math.min(c, r[i + 1]); d = Math.max(d, r[i + 1]); } return [a, b, c, d]; };
const inPolys = (list, x, z) => list.some(p => { const b = p.box ??= box(p[0]); return x >= b[0] && x <= b[1] && z >= b[2] && z <= b[3] && inPoly(p, x, z); });
const random = s => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Końce mostów, na których dane stawiają poręcz w poprzek jezdni (środki tych odcinków). */
const WJAZDY = [[-15718, -5365.5], [-738.5, -767], [-936, -1726], [-6336, -2188.5], [-6345, -2180.5], [15406.5, 2545], [15417.5, 2557.5], [2335, 233.8]];
const bezZapor = lista => lista.flatMap(l => { const o = [[l[0], l[1]]]; for (let i = 0; i + 3 < l.length; i += 2) { const x = (l[i] + l[i + 2]) / 2, z = (l[i + 1] + l[i + 3]) / 2; if (WJAZDY.some(p => Math.hypot(p[0] - x, p[1] - z) < 1.6)) o.push([l[i + 2], l[i + 3]]); else o.at(-1).push(l[i + 2], l[i + 3]); } return o.filter(q => q.length > 2).map(q => Float64Array.from(q)); });
const odlBoku = (r, x, z) => { let d = 1e9; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const ax = r[j], az = r[j + 1], dx = r[i] - ax, dz = r[i + 1] - az, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(ax + dx * u - x, az + dz * u - z)); } return d; };
/** Tor bez odcinków, które w danych leżą na ziemi albo na wodzie dokładnie pod mostem kolejowym. */
function bezTorowPod(l) {
  const o = [[]]; for (let i = 0; i + 3 < l.length; i += 2) { const dx = l[i + 2] - l[i], dz = l[i + 3] - l[i + 1], L = Math.hypot(dx, dz) || 1, n = Math.max(1, Math.ceil(L / 6)); for (let j = 0; j < n; j++) { const x = l[i] + dx * (j + 0.5) / n, z = l[i + 1] + dz * (j + 0.5) / n, h = height(x, z), pod = (spanGrid.get(cellKey(x, z)) ?? []).some(s => { if (s.name !== 'Most kolejowy') return false; const ex = s.bx - s.ax, ez = s.bz - s.az, E = Math.hypot(ex, ez) || 1, u = ((x - s.ax) * ex + (z - s.az) * ez) / E; return u > -1 && u < E + 1 && Math.abs((z - s.az) * ex - (x - s.ax) * ez) / E < 2.5 && Math.abs(ex * dz - ez * dx) / E / L < 0.25 && s.ay + (s.by - s.ay) * u / E - h > 0.8; }), P = k => [l[i] + dx * k / n, l[i + 1] + dz * k / n]; if (pod) { if (o.at(-1).length) o.push([]); continue; } if (!o.at(-1).length) o.at(-1).push(...P(j)); o.at(-1).push(...P(j + 1)); } }
  return o.filter(q => q.length > 3).map(q => Float64Array.from(q));
}
/** Pomost z danych leżący tuż pod wysokim mostem albo obok niego: to chodnik tego mostu, a nie osobna kładka nad wodą. */
function podPrzeslem(r) { let x = 0, z = 0; for (let i = 0; i < r.length; i += 2) { x += r[i] * 2 / r.length; z += r[i + 1] * 2 / r.length; } const h = height(x, z); return things.spans.some(s => { const dx = s.bx - s.ax, dz = s.bz - s.az, u = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1))); return s.ay + (s.by - s.ay) * u - h > 3 && Math.hypot(s.ax + dx * u - x, s.az + dz * u - z) < s.w / 2 + 14; }); }
/** Zamienia zapis kafla (decymetry względem rogu) na jednostki świata i dokłada drzewa, latarnie i auta. */
function decode(key, d) {
  const [tx, tz] = key.split('_').map(Number), ox = tx * TILE, oz = tz * TILE, q = K / 10;
  const f = r => { const o = new Float64Array(r.length); for (let i = 0; i < r.length; i += 2) { o[i] = r[i] * q + ox; o[i + 1] = r[i + 1] * q + oz; } return o; };
  const P = k => (d[k] ?? []).map(p => p.map(f)), L = k => (d[k] ?? []).map(f);
  const t = { key, tx, tz, ox, oz, land: P('l'), water: P('w'), green: P('g'), wood: P('f'), asphalt: P('a'), cobble: P('c'), kostka: P('k'), paths: P('p'), walk: P('s'), deck: P('m'), quay: L('q'), rail: bezZapor(L('e')), dash: L('d'), tram: L('t'), train: L('r'),
    zebra: (d.z ?? []).map(([x, z, a, w]) => [x * q + ox, z * q + oz, a, w * q]), names: (d.n ?? []).map(([n, w, l]) => ({ name: ULICE[n], w: w * q, l: f(l) })),
    builds: (d.b ?? []).map(([h, kind, roof, r, tint, parts, orto]) => ({ orto: orto === 1 || orto === 3, tint: tint < 0 ? undefined : tint, parts: parts?.map(p => { const o = []; for (let i = 0; i < p.length; i += 3) o.push([p[i] * q + ox, p[i + 1] * q + oz, p[i + 2] * q]); return o; }), h: h * q, kind, roof: roof ? f(roof) : null, r: f(r) })), trees: [], lamps: [], parked: [] };
  if (zburzone.size) t.builds = t.builds.filter(b => !zburzone.has(idBudynku(b))); t.builds.forEach(skoraBudynku);
  for (const b of t.builds) if (isRatusz(b.r)) { b.ratusz = true; b.r = Float64Array.from(RATUSZ.wall); }
  const R = random(tx * 7349 + tz * 91193 + 5), o = f(d.o ?? []);
  // Prawdziwe drzewa z pomiaru laserowego. Na skraju miasta pomiar się kończy, tam zostają drzewa ze zdjęć i z map.
  const real = drzewa?.get(key) ?? [], edge = real.length && (skraj.has(key) ? skraj.get(key) : [-1, 0, 1].some(a => [-1, 0, 1].some(b => !drzewa.get(`${tx + a}_${tz + b}`)?.length))), cells = new Set(real.map(p => Math.floor(p[0] / 14) * 65536 + Math.floor(p[1] / 14)));
  const old = p => { if (!real.length || (edge && ![-1, 0, 1].some(a => [-1, 0, 1].some(b => cells.has((Math.floor(p[0] / 14) + a) * 65536 + Math.floor(p[1] / 14) + b))))) t.trees.push(p); }; t.trees.push(...real);
  for (let i = 0; i < o.length; i += 2) old([o[i], o[i + 1], 0.7 + R() * 0.5]);
  if (!real.length || edge) for (const p of t.wood) { // las: siatka z rozrzutem
    const b = box(p[0]);
    const pine = Math.sin(b[0] * 0.013) + Math.cos(b[2] * 0.017) > -0.4 ? 0.65 : 0.2; // w okolicy Bydgoszczy przeważa sosna
    for (let x = b[0] + 3; x < b[1]; x += 11) for (let z = b[2] + 3; z < b[3]; z += 11) { const a = x + (R() - 0.5) * 8, c = z + (R() - 0.5) * 8, s = 0.75 + R() * 0.55, k = R() < pine ? 2 : 1; if (inPoly(p, a, c)) old([a, c, s, k]); }
  }
  for (const s of t.names) for (let i = 0, run = 0; i + 3 < s.l.length; i += 2) {
    const ax = s.l[i], az = s.l[i + 1], dx = s.l[i + 2] - ax, dz = s.l[i + 3] - az, len = Math.hypot(dx, dz), a = Math.atan2(dz, dx), nx = -dz / len, nz = dx / len;
    if (s.w < 9 || len < 1) continue;
    for (; run < len; run += 12) {
      const n = Math.round((ax + dx * run / len + az) / 12), x = ax + dx * run / len, z = az + dz * run / len, open = (e, u) => { const X = x + nx * e, Z = z + nz * e; return !inPolys(t.asphalt, X, Z) && !inPolys(t.cobble, X, Z) && !inPolys(t.kostka, X, Z) && !inPolys(t.water, X, Z) ? u.push([X, Z, a, R()]) : 0; };
      if (n % 5 === 0) open(s.w / 2 + 1.6, t.lamps);
    }
    run -= len;
  }
  const mine = (x, z) => x >= ox && x < ox + TILE && z >= oz && z < oz + TILE;
  t.spans = things.spans.filter(s => mine(s.ax, s.az)); t.steps = things.steps.filter(s => mine(s.l[0], s.l[1])); t.ramps = things.ramps.filter(r => mine(r.x, r.z));
  t.rail = t.rail.flatMap(l => { const o = [[]]; for (let i = 0; i + 3 < l.length; i += 2) { const x = (l[i] + l[i + 2]) / 2, z = (l[i + 1] + l[i + 3]) / 2, d = bridge(x, z, 1e9), q = o.at(-1); if (d && Math.abs(d.lat) < d.half - 1.5 && Math.abs(d.y - height(x, z)) < 2.5) { o.push([]); continue; } if (!q.length) q.push(l[i], l[i + 1]); q.push(l[i + 2], l[i + 3]); } return o.filter(q => q.length).map(q => Float64Array.from(q)); }); // poręcz nie stoi na środku jezdni przęsła
  for (const k of ['train', 'tram']) if (t.spans.some(s => s.name === 'Most kolejowy')) t[k] = t[k].flatMap(l => bezTorowPod(l)); // tor jest na moście, a nie drugi raz pod nim
  t.duchy = t.deck.filter(p => podPrzeslem(p[0])); if (t.duchy.length) { t.deck = t.deck.filter(p => !t.duchy.includes(p)); const przy = (x, z) => t.duchy.some(([r]) => odlBoku(r, x, z) < 1.5) && !t.deck.some(([r]) => odlBoku(r, x, z) < 1); t.rail = t.rail.flatMap(l => { const o = [[]]; for (let i = 0; i + 3 < l.length; i += 2) { if (przy((l[i] + l[i + 2]) / 2, (l[i + 1] + l[i + 3]) / 2)) { o.push([]); continue; } const q = o.at(-1); if (!q.length) q.push(l[i], l[i + 1]); q.push(l[i + 2], l[i + 3]); } return o.filter(q => q.length).map(q => Float64Array.from(q)); }); }
  for (const s of t.spans) if (s.name) t.names.push({ name: s.name, w: s.w, l: [s.ax, s.az, s.bx, s.bz] });
  if (brzegi?.[key]) t.brzegi = ulozBrzegi(bezBasenow(brzegi[key], ox, oz), ox, oz, (x, z) => height(x, z) - lustro(x, z));
  t.place = (place_?.[key] ?? []).map(p => p.map(r => Float64Array.from(r, (v, i) => v / 5 + (i % 2 ? oz : ox))));
  t.stalls = (parking?.[key] ?? []).filter(p => inPolys(t.place, p[0], p[1])); // tu malujemy linie miejsc
  t.parked = [...(parking?.[`${tx}_${tz}`] ?? []), ...((parking && AUTA[key]) || [])].map(p => [...p]); // zaparkowane tylko tam, gdzie wolno (tools/parkingi.py)
  if (t.ramps.length) t.parked = t.parked.filter(p => t.ramps.every(r => Math.hypot(p[0] - r.x - Math.cos(r.a) * 20, p[1] - r.z - Math.sin(r.a) * 20) > 46));
  const mury = [...poprawRynek(t), ...poprawParki(t, (x, z) => !['water', 'asphalt', 'cobble', 'kostka'].some(k => inPolys(t[k], x, z)) && !t.builds.some(b => inPoly([b.r], x, z)))];
  t.trees = t.trees.filter(p => !['asphalt', 'cobble', 'kostka', 'water'].some(k => inPolys(t[k], p[0], p[1])) && !t.builds.some(b => inPoly([b.r], p[0], p[1])) && !naSciezce(p[0], p[1])); // drzewo nie rośnie na jezdni, w wodzie, w domu ani na ścieżce rowerowej
  t.trees = t.trees.filter(p => !(spanGrid.get(cellKey(p[0], p[1])) ?? []).some(s => { const dx = s.bx - s.ax, dz = s.bz - s.az, u = Math.max(0, Math.min(1, ((p[0] - s.ax) * dx + (p[1] - s.az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(s.ax + dx * u - p[0], s.az + dz * u - p[1]) < s.w / 2 + 4 && height(p[0], p[1]) + 18 * (p[4] ?? p[2]) > s.ay + (s.by - s.ay) * u - 2; })); // drzewa nie przebijają mostów
  // Siatka przeszkód: ściany jako odcinki, pnie i auta jako koła
  const grid = t.grid = new Map(), put = (x, z, v) => { const k = Math.floor(x / CELL) * 65536 + Math.floor(z / CELL); grid.has(k) ? grid.get(k).push(v) : grid.set(k, [v]); };
  if (kafelRonda(tx, tz)) for (const k of ['trees', 'lamps']) t[k] = t[k].filter(p => !naJezdni(p[0], p[1])); // jezdnia ronda jest szersza niż w danych
  t.trees.forEach(p => put(p[0], p[1], Object.assign([p[0], p[1], 0.7], { h: 18 * (p[4] ?? p[2]), kind: 'tree', p }))); t.lamps.forEach(p => put(p[0], p[1], Object.assign([p[0], p[1], 0.35], { kind: 'lamp', p }))); // `kind`: to da się rozbić
  t.parked.forEach(p => { const all = []; for (const e of [-2.7, 0, 2.7]) { const x = p[0] + Math.cos(p[2]) * e, z = p[1] + Math.sin(p[2]) * e; const o = Object.assign([x, z, 1.8], { kind: 'parked', p, all }); all.push(o); put(x, z, o); } });
  extra(key).forEach(p => put(p[0], p[1], p));
  const wall = (ax, az, bx, bz, h = 2.4, dom = null) => { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / CELL * 2), seen = new Set(), v = Object.assign([ax, az, bx, bz], { h, dom }); if (dom) (dom.sciany ??= []).push(v); for (let i = 0; i <= n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n, k = `${Math.floor(x / CELL)}:${Math.floor(z / CELL)}`; if (!seen.has(k)) { seen.add(k); put(x, z, v); } } };
  for (const b of t.builds) for (const s of DODATKI[b.skora] ?? []) wall(...s, 38);
  for (const b of t.builds) { b.box = box(b.r); for (let i = 0, j = b.r.length - 2; i < b.r.length; j = i, i += 2) if (!(b.brama && b.r[j] === -12.4 && b.r[i] === -18.6)) wall(b.r[j], b.r[j + 1], b.r[i], b.r[i + 1], b.h + 1, b); }
  for (const m of mury) wall(...m);
  for (const l of t.rail) for (let i = 0; i + 3 < l.length; i += 2) wall(l[i], l[i + 1], l[i + 2], l[i + 3]);
  return t;
}

/* ---------- wysokość terenu: siatka co 10 m, każde oczko to dwa trójkąty ---------- */
export const GRID = 20;
let ter = null, tx0 = 0, tz0 = 0, tw = 0, th = 0;
export async function loadTerrain(read = () => fetch(new URL('../miasto/teren-lekki.bin', import.meta.url), { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(`Teren: ${r.status}`); return r.arrayBuffer(); })) {
  if (ter) return; const b = await new Response(new Blob([await read()]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), B = new Uint8Array(b, 8), n = B.length / 2, d = new Int16Array(n); [tx0, tz0, tw, th] = new Int16Array(b, 0, 4);
  // W pliku są różnice od płaszczyzny przez trzech sąsiadów: najpierw młodsze bajty, potem starsze (tools/kawalki.mjs)
  for (let j = 0, k = 0; j < th; j++) for (let i = 0, lewo = 0; i < tw; i++, k++) { const u = B[k] | B[n + k] << 8; lewo += u >> 1 ^ -(u & 1); d[k] = lewo + (j ? d[k - tw] : 0); }
  ter = d;
  ulozTunele(place, height);
}
/* ---------- mosty nad ziemią, schody i skocznie ---------- */
let extra = () => [];
/** Dodatkowe przeszkody (np. słupki znaków) dla kafla. */
export const setExtra = f => { extra = f; };
const things = { spans: [], steps: [], ramps: [] }, spanGrid = new Map(), rampGrid = new Map();
const cellKey = (x, z) => Math.floor(x / 80) * 65536 + Math.floor(z / 80), store = (m, k, v) => { const l = m.get(k); if (!l) m.set(k, [v]); else if (!l.includes(v)) l.push(v); };
let drzewa = null; const skraj = new Map(); // skraj: czy na tym kaflu kończy się pomiar drzew
const drzewo = (b, at, tx, tz) => { const h = b.getUint8(at + 4) * 0.4, c = b.getUint8(at + 5), r = Math.max(h * 0.13, Math.min(h * 0.3, (c >> 4) || h * 0.17)); return [tx * TILE + b.getUint16(at, true) / 60, tz * TILE + b.getUint16(at + 2, true) / 60, Math.max(0.45, r / 4.6), (c & 15) + 1, h / 17.5]; };
/** Drzewa z GUGiK (tools/drzewa.py): [x, z, szerokość, rodzaj, wysokość]; rodzaj: 1 liściaste, 2 sosna, 3 świerk, 4 brzoza, 5 dąb, 6 olsza. */
export async function loadDrzewa(read = () => fetch(new URL('../miasto/drzewa.bin', import.meta.url), { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(`Drzewa: ${r.status}`); return r.arrayBuffer(); })) {
  if (drzewa) return; const b = new DataView(await read()), n = b.getUint32(0, true), m = new Map(); let at = 4 + n * 8;
  for (let i = 0; i < n; i++) {
    const tx = b.getInt16(4 + i * 8, true), tz = b.getInt16(6 + i * 8, true), k = b.getUint32(8 + i * 8, true), l = []; m.set(`${tx}_${tz}`, l);
    for (let j = 0; j < k; j++, at += 6) l.push(drzewo(b, at, tx, tz));
  }
  drzewa = m;
}
let parking = null, place_ = null;
export const loadPlace = async (read = () => fetch(new URL('../miasto/place.json', import.meta.url), { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(`Place: ${r.status}`); return r.json(); })) => { place_ ??= await read(); };
export async function loadParkingi(read = () => fetch(new URL('../miasto/parkingi.json', import.meta.url), { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(`Parkingi: ${r.status}`); return r.json(); })) { parking ??= await read(); }
export const RAMP = { len: 15, h: 2.1, half: 3.1 };
export async function loadThings(read = () => fetch(new URL('../miasto/obiekty.json', import.meta.url), { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(`Obiekty: ${r.status}`); return r.json(); })) {
  if (things.spans.length) return; const d = await read();
  for (const [name, w, p, [cl, cp] = [0, 0]] of d.bridges) for (let i = 0; i + 5 < p.length; i += 3) {
    const [ax, az, ay, bx, bz, by] = p.slice(i, i + 6), s = { name, w, cl, cp, ax, az, ay, bx, bz, by, i: i / 3, n: p.length / 3 - 1, first: !i, last: i + 9 > p.length }; things.spans.push(s);
    for (let x = Math.min(ax, bx) - w - 4; x <= Math.max(ax, bx) + w + 40; x += 40) for (let z = Math.min(az, bz) - w - 4; z <= Math.max(az, bz) + w + 40; z += 40) store(spanGrid, cellKey(x, z), s);
  }
  things.steps = d.steps.map(([l, w]) => ({ l, w }));
  for (let i = 0, l = d.woda ?? []; i < l.length; i += 3) woda.set(l[i] * 65536 + l[i + 1], l[i + 2] / 50);
  // Skocznie rozrzucone po mieście zostały usunięte: w prawdziwej Bydgoszczy ich nie ma.
}
/** Jezdnia mostu pod autem na wysokości y (przejazd dołem jej nie łapie). */
export function bridge(x, z, y) {
  let best = null;
  for (const s of spanGrid.get(cellKey(x, z)) ?? []) {
    const dx = s.bx - s.ax, dz = s.bz - s.az, L = Math.hypot(dx, dz) || 1, u = ((x - s.ax) * dx + (z - s.az) * dz) / L; if (u < -0.6 || u > L + 0.6) continue;
    const lat = ((z - s.az) * dx - (x - s.ax) * dz) / L, h = s.ay + (s.by - s.ay) * Math.max(0, Math.min(1, u / L));
    const half = (s.w + s.cl + s.cp) / 2, l = lat - (s.cp - s.cl) / 2; // chodniki należą do mostu
    if (Math.abs(l) <= half && y > h - 1.6 && (!best || h > best.y)) best = { y: h, lat: l, half, nx: -dz / L, nz: dx / L, name: s.name };
  }
  return best;
}
/** Wysokość skoczni miejskiej w punkcie. */
export function ramp(x, z) {
  for (const r of rampGrid.get(cellKey(x, z)) ?? []) { const c = Math.cos(r.a), s = Math.sin(r.a), u = (x - r.x) * c + (z - r.z) * s, v = (z - r.z) * c - (x - r.x) * s; if (u >= 0 && u <= RAMP.len && Math.abs(v) <= RAMP.half) return RAMP.h * (u / RAMP.len) ** 1.35; }
  return 0;
}
/** Wysokość gruntu; dokładnie ta sama powierzchnia, którą rysuje city.js. */
export function height(x, z) {
  if (!ter) return 0;
  const u = Math.max(0, Math.min(tw - 1.001, x / GRID - tx0)), v = Math.max(0, Math.min(th - 1.001, z / GRID - tz0)), i = u | 0, j = v | 0, f = u - i, g = v - j, o = j * tw + i;
  const b = ter[o + 1], c = ter[o + tw];
  if (f + g <= 1) { const a = ter[o]; return (a + (b - a) * f + (c - a) * g) / 50; }
  const e = ter[o + tw + 1]; return (e + (c - e) * (1 - f) + (b - e) * (1 - g)) / 50;
}

const woda = new Map(), POD = BRZEG; // węzły siatki, w których teren jest nasypem mostu, a rzeka płynie niżej (tools/mosty.mjs)
/** Wysokość lustra wody. Pod mostem to poziom rzeki, a nie jezdni. */
export function lustro(x, z) {
  const u = Math.floor(x / GRID), v = Math.floor(z / GRID), w = (i, j) => woda.get(i * 65536 + j) ?? height(i * GRID, j * GRID), f = x / GRID - u, g = z / GRID - v;
  if (![[0, 0], [1, 0], [0, 1], [1, 1]].some(([a, b]) => woda.has((u + a) * 65536 + v + b))) return height(x, z) - POD;
  const b = w(u + 1, v), c = w(u, v + 1); if (f + g <= 1) { const a = w(u, v); return a + (b - a) * f + (c - a) * g - POD; } const e = w(u + 1, v + 1); return e + (c - e) * (1 - f) + (b - e) * (1 - g) - POD;
}

/** Brzegi wody całego miasta; w grze każdy kafel dostaje swoje z dodatkami. */
let brzegi = null;
export const loadBrzegi = async (read = () => fetch(new URL('../miasto/brzegi.json', import.meta.url), { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(`Brzegi: ${r.status}`); return r.json(); })) => { brzegi ??= await read(); };
const kafelWody = (x, z) => { const t = tileAt(x, z); return t?.brzegi && t.water.length && inPolys(t.water, x, z) ? t : null; };
/** Czy na wysokości y jest się już poniżej brzegu: wtedy most nad głową nie jest podłogą. */
export const podBrzegiem = (x, z, y) => y < lustro(x, z) + BRZEG - 1.2;
/** Dno w wodzie albo null na lądzie i na moście. Tuż przy murze nadal jest ląd, żeby szpary w danych nie wciągały aut. */
export function dno(x, z, y = 1e9) {
  const t = kafelWody(x, z); if (!t) return null; const tafla = lustro(x, z), d = Math.min(height(x, z), dnoPod(t.brzegi, x, z, tafla)); if (y < tafla + BRZEG - 1.2) return d;
  return inPolys(t.deck, x, z) || (d < tafla + BRZEG - 1.5 && !inWater(x, z)) ? null : d;
}
/** Poziom wody nad autem na wysokości y albo null, gdy nie jest nad wodą. */
export const tafla = (x, z, y) => dno(x, z, y) === null ? null : lustro(x, z);
const filary = new Map();
/** Filar mostu stojący w wodzie (dokłada go js/mosty.js przy rysowaniu mostu). */
export function dodajFilar(f) { const k = Math.floor(f.x / 100) * 65536 + Math.floor(f.z / 100), l = filary.get(k) ?? []; if (!l.some(q => Math.hypot(q.x - f.x, q.z - f.z) < 0.5)) l.push(f); filary.set(k, l); }
const filaryPrzy = (x, z) => { const l = []; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) { const q = filary.get((Math.floor(x / 100) + a) * 65536 + Math.floor(z / 100) + b); if (q) l.push(...q); } return l; };
/** Mur nabrzeża, przyczółek albo filar, w który uderza koło pod wodą. */
export function scianaWody(x, z, r, y) { const t = tileAt(x, z); if (!t?.brzegi) return null; const h = y - lustro(x, z), a = murWody(t.brzegi, x, z, r, h), b = h < BRZEG - 2 ? filar(filaryPrzy(x, z), x, z, r) : null; return !a || (b && b.deep > a.deep) ? b : a; }

/** Podłoże pod autem na wysokości y: w przejściu podziemnym jego podłoga, w rzece dno, wszędzie indziej grunt. */
export const grunt = (x, z, y) => tunel(x, z, y) ?? dno(x, z, y) ?? height(x, z);

const tiles = new Map();
export const exists = (tx, tz) => KAFLE.has(`${tx}_${tz}`);
export const tileAt = (x, z) => { const t = tiles.get(keyOf(x, z)); return t && !t.then ? t : null; };
/** Wkłada do pamięci drzewa, podwórka, meble, auta i place jednego kafla; null je zapomina. */
function dodaj(key, o) {
  drzewa ??= new Map(); parking ??= {}; place_ ??= {}; podworkaKafla(key, o?.p); mebleKafla(key, o?.m); if (!o) { drzewa.delete(key); skraj.delete(key); delete parking[key]; delete place_[key]; if (brzegi) delete brzegi[key]; return; }
  parking[key] = o.a; place_[key] = o.l; if (o.w) (brzegi ??= {})[key] = o.w; skraj.set(key, !!o.s); const s = atob(o.d ?? ''), b = new DataView(Uint8Array.from(s, c => c.charCodeAt(0)).buffer), [tx, tz] = key.split('_').map(Number), l = []; for (let at = 0; at < b.byteLength; at += 6) l.push(drzewo(b, at, tx, tz)); drzewa.set(key, l);
}
const plik = k => fetch(new URL(`../miasto/${k}.json`, import.meta.url), { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(`Kafel ${k}: ${r.status}`); return r.json(); }), zDodatkami = new Set();
/** Wczytuje kafel razem z jego dodatkami (miasto/dodatki); własne `read` w testach daje sam kafel, a dodatki pochodzą wtedy z loadMeble, loadDrzewa itd. */
export function loadTile(tx, tz, read = k => Promise.all([plik(k), plik('dodatki/' + k)]).then(([d, o]) => { dodaj(k, o); zDodatkami.add(k); return d; })) {
  const k = `${tx}_${tz}`;
  if (!exists(tx, tz)) return Promise.resolve(null);
  if (!tiles.has(k)) tiles.set(k, read(k).then(d => { const t = decode(k, d); tiles.set(k, t); return t; }, e => { tiles.delete(k); throw e; }));
  return Promise.resolve(tiles.get(k));
}
export const forget = key => { if (tiles.get(key)?.then) return; tiles.delete(key); if (zDodatkami.delete(key)) dodaj(key, null); };

/** Wysokość przeszkód nad ziemią: niższe można przeskoczyć albo przelecieć. */
const WZROST = { lamp: 13, sign: 6, light: 7, parked: 2.6, fence: 3, hedge: 2.4, rail: 1.4, bench: 1.6, bin: 1.6, bells: 3, bikes: 1.8, rack: 1.8, charger: 3.4, vend: 3.7, post: 2.6, clock: 8.5, bollard: 1.6, board: 10, column: 7.5, gate: 2.2, stop: 5 };
/** Bryła budynku taka, jaką rysuje city.js: połacie [obrys, x, z, y, spadek x, spadek z] i pionowe ściany pod ich brzegami [ax, az, ya, bx, bz, yb]. Liczona dopiero, gdy ktoś jest nad dachem. */
function bryla(q) {
  if (q.bryla) return q.bryla; let s = 0; for (let i = 0; i < q.r.length; i += 2) s += height(q.r[i], q.r[i + 1]); const base = q.base ??= s / (q.r.length / 2), pol = [], sc = [], edges = new Map();
  const polac = (p, up = base) => { // płaszczyzna przez środek obrysu
    let nx = 0, ny = 0, nz = 0, x = 0, y = 0, z = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[j], b = p[i]; nx += (a[2] - b[2]) * (a[1] + b[1]); ny += (a[1] - b[1]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[2] + b[2]); x += b[0] / p.length; y += b[2] / p.length; z += b[1] / p.length; }
    if (Math.abs(ny) < 0.05 * Math.hypot(nx, ny, nz) || Math.abs(ny) < 0.1) return; const r = p.flatMap(v => [v[0], v[1]]); pol.push({ r, box: box(r), x, z, y: up + y, gx: -nx / ny, gz: -nz / ny });
  };
  const mur = (ax, az, ya, bx, bz, yb) => sc.push([ax, az, ya, bx, bz, yb]), blok = (x, z, a, w, y) => { const c = Math.cos(a) * w / 2, d = Math.sin(a) * w / 2, r = [[x - c + d, z - d - c], [x + c + d, z + d - c], [x + c - d, z + d + c], [x - c - d, z - d + c]]; polac(r.map(v => [...v, y])); r.forEach((v, i) => { const u = r[(i + 1) % 4]; mur(v[0], v[1], base + y, u[0], u[1], base + y); }); };
  if (q.parts) {
    const id = (a, b) => { const p = a.join(), r = b.join(); return p < r ? p + '|' + r : r + '|' + p; }, each = f => { for (const p of q.parts) for (let i = 0; i < p.length; i++) f(p[i], p[(i + 1) % p.length]); };
    q.parts.forEach(p => polac(p)); each((a, b) => { const k = id(a, b); edges.set(k, (edges.get(k) ?? 0) + 1); }); each((a, b) => { if (edges.get(id(a, b)) === 1) mur(a[0], a[1], base + a[2], b[0], b[1], base + b[2]); });
  } else {
    const h = base + q.h; pol.push({ r: q.r, box: q.box, x: 0, z: 0, y: h, gx: 0, gz: 0 }); for (let i = 0, j = q.r.length - 2; i < q.r.length; j = i, i += 2) if (!(q.brama && q.r[j] === -12.4 && q.r[i] === -18.6)) mur(q.r[j], q.r[j + 1], h, q.r[i], q.r[i + 1], h);
    if (q.roof) { // dach dwuspadowy, na kościele jeszcze wieża
      let r = [0, 2, 4, 6].map(i => [q.roof[i], q.roof[i + 1]]); const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]); if (len(r[0], r[1]) < len(r[1], r[2])) r = [r[1], r[2], r[3], r[0]];
      const L = len(r[0], r[1]), D = len(r[1], r[2]), a = Math.atan2(r[1][1] - r[0][1], r[1][0] - r[0][0]), mx = (r[0][0] + r[2][0]) / 2, mz = (r[0][1] + r[2][1]) / 2, up = Math.min(D / 2 * (q.kind === 4 ? 1.5 : q.kind === 5 ? 1.1 : 0.75), q.kind === 4 ? 26 : 13), c = Math.cos(a), d = Math.sin(a), at = (u, v, y) => [mx + c * u - d * v, mz + d * u + c * v, y];
      for (const e of [1, -1]) { polac([at(-L / 2, D / 2 * e, q.h), at(L / 2, D / 2 * e, q.h), at(L / 2, 0, q.h + up), at(-L / 2, 0, q.h + up)]); for (const f of [1, -1]) { const k = at(L / 2 * e, D / 2 * f), g = at(L / 2 * e, 0); mur(k[0], k[1], h, g[0], g[1], h + up); } }
      if (q.kind === 4 && L > 24) { const w = Math.min(D * 0.5, 13), e = Math.abs(Math.round(q.r[0] * 7 + q.r[1] * 13)) % 2 ? 1 : -1, p = at((L / 2 - w * 0.35) * e, 0); blok(p[0], p[1], a, w, q.h + up + w * 1.1); }
    }
  }
  return q.bryla = { pol, sc };
}
const naBryle = (q, x, z) => { let best = null; for (const p of bryla(q).pol) { if (x < p.box[0] || x > p.box[1] || z < p.box[2] || z > p.box[3] || !inRing(p.r, x, z)) continue; const y = p.y + p.gx * (x - p.x) + p.gz * (z - p.z); if (!best || y > best.y) best = { y, gx: p.gx, gz: p.gz, b: q }; } return best; };
/** Dach budynku w punkcie (wysokość bezwzględna) albo null. */
export function roof(x, z) {
  let top = null; const seen = new Set();
  for (const [a, b] of [[0, 0], [150, 0], [-150, 0], [0, 150], [0, -150]]) { const t = tileAt(x + a, z + b); if (!t || seen.has(t)) continue; seen.add(t);
    for (const q of t.builds) if (x > q.box[0] && x < q.box[1] && z > q.box[2] && z < q.box[3] && inRing(q.r, x, z)) top = Math.max(top ?? -1e9, naBryle(q, x, z)?.y ?? q.base + q.h);
  }
  return top;
}
/** Prostokąt domu razem z połaciami: te bywają szersze niż obrys z mapy. */
const zasieg = q => { const b = [...q.box]; for (const p of q.parts ?? []) for (const v of p) { b[0] = Math.min(b[0], v[0]); b[1] = Math.max(b[1], v[0]); b[2] = Math.min(b[2], v[1]); b[3] = Math.max(b[3], v[1]); } return b; };
/** Budynki w pobliżu punktu; lista dla dach() i scianaDachu(), żeby nie szukać ich przy każdym kole. */
export function domyPrzy(x, z, r) {
  const l = [], seen = new Set(); for (const e of [-160, 0, 160]) for (const f of [-160, 0, 160]) { const t = tileAt(x + e, z + f); if (!t || seen.has(t)) continue; seen.add(t); for (const q of t.builds) { const b = q.zasieg ??= zasieg(q); if (x > b[0] - r && x < b[1] + r && z > b[2] - r && z < b[3] + r) l.push(q); } } return l;
}
/** Połać pod punktem: wysokość i spadek { y, gx, gz, b } albo null. `szpara`: wąskie szczeliny między bryłami przykrywa niższy z sąsiednich brzegów. */
export function dach(domy, x, z, szpara = 0) {
  let best = null; for (const q of domy) { const p = naBryle(q, x, z); if (p && (!best || p.y > best.y)) best = p; } if (best || !szpara) return best;
  for (const q of domy) for (const s of bryla(q).sc) { const dx = s[3] - s[0], dz = s[4] - s[1], u = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1))), ex = x - s[0] - dx * u, ez = z - s[1] - dz * u, d = Math.hypot(ex, ez); if (d > szpara || (best && s[2] + (s[5] - s[2]) * u >= best.y) || (d > 1e-6 && !dach(domy, x + ex / d * szpara, z + ez / d * szpara))) continue; const y = s[2] + (s[5] - s[2]) * u; if (!best || y < best.y) best = { y, gx: 0, gz: 0, b: q }; }
  return best;
}
/** Uskok, na który auto jeszcze wjedzie; wyższy brzeg dachu jest ścianą. */
export const USKOK = 1.2;
/** Zetknięcie koła na wysokości y ze ścianą sterczącą ponad auto. Punkt pod dachem jest wypychany na zewnątrz. */
export function scianaDachu(domy, x, z, r, y) {
  let best = null, far = 1e9; const nad = dach(domy, x, z), pod = !!nad && nad.y > y + USKOK + r * Math.hypot(nad.gx, nad.gz) + 1.5;
  for (const q of domy) for (const s of bryla(q).sc) {
    const lim = pod ? 30 : r; if (Math.min(s[0], s[3]) > x + lim || Math.max(s[0], s[3]) < x - lim || Math.min(s[1], s[4]) > z + lim || Math.max(s[1], s[4]) < z - lim) continue;
    const ex = s[3] - s[0], ez = s[4] - s[1], u = Math.max(0, Math.min(1, ((x - s[0]) * ex + (z - s[1]) * ez) / (ex * ex + ez * ez || 1))), px = s[0] + ex * u, pz = s[1] + ez * u, dx = x - px, dz = z - pz, d = Math.hypot(dx, dz), top = s[2] + (s[5] - s[2]) * u; if (d >= lim || d >= far || top <= y + USKOK) continue;
    const k = d > 1e-6 ? 0.15 / d : 0, tu = dach(domy, px + dx * k * (pod ? -1 : 1), pz + dz * k * (pod ? -1 : 1)); // dach tuż po naszej stronie ściany: po równym wjeżdżamy dalej
    if (pod ? tu && tu.y > y + USKOK : tu && top <= Math.max(y, tu.y < y + 1.5 + r * 1.6 ? tu.y : y) + USKOK) continue;
    far = d; best = pod ? { deep: d + r, nx: d ? -dx / d : 1, nz: d ? -dz / d : 0, o: { dom: q } } : { deep: r - d, nx: d ? dx / d : 1, nz: d ? dz / d : 0, o: { dom: q } };
  }
  return best;
}
/** Najgłębsze zetknięcie koła z przeszkodą: kierunek wypchnięcia i głębokość. `up` to wysokość nad ziemią, `bez`: pomija ściany domów (nad dachami liczy je scianaDachu). */
export function touch(x, z, r, up = 0, bez = false) {
  let best = null;
  const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
  // Budynek należy do jednego kafla, ale może wystawać na sąsiedni, więc przy granicy pytamy też sąsiadów
  const near = new Set(); for (const e of [-160, 0, 160]) for (const f of [-160, 0, 160]) { const t = tileAt(x + e, z + f); if (t) near.add(t); }
  for (const t of near) for (let i = cx - 1; i <= cx + 1; i++) for (let j = cz - 1; j <= cz + 1; j++) {
    for (const o of t.grid.get(i * 65536 + j) ?? []) {
      if (o.gone || (bez && o.dom) || (up > 1.2 && up > (o.h ?? WZROST[o.kind] ?? 4.5))) continue;
      let px = o[0], pz = o[1], rr = r;
      if (o.length === 4) { const dx = o[2] - px, dz = o[3] - pz, u = Math.max(0, Math.min(1, ((x - px) * dx + (z - pz) * dz) / (dx * dx + dz * dz || 1))); px += dx * u; pz += dz * u; } else rr += o[2];
      const dx = x - px, dz = z - pz, d = Math.hypot(dx, dz), deep = rr - d;
      if (deep > 0 && (!best || deep > best.deep)) best = { deep, nx: d ? dx / d : 1, nz: d ? dz / d : 0, o };
    }
  }
  return best;
}
export const inBuilding = (x, z) => { for (const [a, b] of [[0, 0], [60, 0], [-60, 0], [0, 60], [0, -60]]) { const t = tileAt(x + a, z + b); if (t?.builds.some(q => x > q.box[0] && x < q.box[1] && z > q.box[2] && z < q.box[3] && inRing(q.r, x, z))) return true; } return false; };
/** Czy na odcinku drogi auta stoi ściana (`h` mają tylko ściany budynków). Zwraca ułamek drogi do ściany albo null. */
export function wallOn(ax, az, bx, bz, up = 0, bez = false) {
  let best = null; const near = new Set(); for (const e of [-160, 0, 160]) for (const f of [-160, 0, 160]) { const t = tileAt(bx + e, bz + f); if (t) near.add(t); } const cx = Math.floor(bx / CELL), cz = Math.floor(bz / CELL), dx = bx - ax, dz = bz - az;
  for (const t of near) for (let i = cx - 1; i <= cx + 1; i++) for (let j = cz - 1; j <= cz + 1; j++) for (const o of t.grid.get(i * 65536 + j) ?? []) {
    if (o.length !== 4 || o.kind || o.gone || (bez && o.dom) || (up > 1.2 && up > (o.h ?? 4.5))) continue; const ex = o[2] - o[0], ez = o[3] - o[1], k = dx * ez - dz * ex; if (Math.abs(k) < 1e-9) continue;
    const u = ((o[0] - ax) * ez - (o[1] - az) * ex) / k, v = ((o[0] - ax) * dz - (o[1] - az) * dx) / k; if (u >= 0 && u <= 1 && v >= 0 && v <= 1 && (best === null || u < best)) best = u;
  }
  return best;
}
/** Najbliższe miejsce poza budynkiem albo null. */
export function wayOut(x, z) { for (let r = 2; r < 60; r += 2) for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (!inBuilding(X, Z) && !touch(X, Z, 1.9) && !inWater(X, Z)) return [X, Z]; } return null; }
/** Woda także metr dookoła: między płytą mostu a brzegiem bywają w danych szczeliny szerokości kilku centymetrów. */
export const inWater = (x, z) => { const t = tileAt(x, z); return !!t && inPolys(t.water, x, z) && [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => inPolys(t.water, x + a, z + b) && !inPolys(t.deck, x + a, z + b)); };
let field = null;
/** Lotnisko sięga poza kafle miasta: w tym prostokącie też wolno jeździć. */
export const setField = b => { field = b; };
export const outside = (x, z) => !KAFLE.has(keyOf(x, z)) && !(field && x > field[0] && x < field[1] && z > field[2] && z < field[3]);

/** Najbliższa ulica z nazwą: punkt na osi, kierunek, odległość. */
export function street(x, z, far = 1e9) {
  const t = tileAt(x, z); let best = null;
  for (const s of t?.names ?? []) for (let i = 0; i + 3 < s.l.length; i += 2) {
    const ax = s.l[i], az = s.l[i + 1], dx = s.l[i + 2] - ax, dz = s.l[i + 3] - az, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(ax + dx * u - x, az + dz * u - z);
    if (d < far) { far = d; best = { name: s.name, w: s.w, x: ax + dx * u, z: az + dz * u, a: Math.atan2(dz, dx), d }; }
  }
  return best;
}
