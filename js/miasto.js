// Dane całej Bydgoszczy w kaflach 500 m: wczytywanie, kolizje, woda, nazwy ulic. Bez DOM i three.js.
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
const box = r => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]); b = Math.max(b, r[i]); c = Math.min(c, r[i + 1]); d = Math.max(d, r[i + 1]); } return [a, b, c, d]; };
const inPolys = (list, x, z) => list.some(p => { const b = p.box ??= box(p[0]); return x >= b[0] && x <= b[1] && z >= b[2] && z <= b[3] && inPoly(p, x, z); });
const random = s => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Zamienia zapis kafla (decymetry względem rogu) na jednostki świata i dokłada drzewa, latarnie i auta. */
function decode(key, d) {
  const [tx, tz] = key.split('_').map(Number), ox = tx * TILE, oz = tz * TILE, q = K / 10;
  const f = r => { const o = new Float64Array(r.length); for (let i = 0; i < r.length; i += 2) { o[i] = r[i] * q + ox; o[i + 1] = r[i + 1] * q + oz; } return o; };
  const P = k => (d[k] ?? []).map(p => p.map(f)), L = k => (d[k] ?? []).map(f);
  const t = { key, tx, tz, ox, oz, land: P('l'), water: P('w'), green: P('g'), wood: P('f'), asphalt: P('a'), cobble: P('c'), paths: P('p'), walk: P('s'), deck: P('m'), quay: L('q'), rail: L('e'), dash: L('d'), tram: L('t'), train: L('r'),
    zebra: (d.z ?? []).map(([x, z, a, w]) => [x * q + ox, z * q + oz, a, w * q]), names: (d.n ?? []).map(([n, w, l]) => ({ name: ULICE[n], w: w * q, l: f(l) })),
    builds: (d.b ?? []).map(([h, kind, roof, r, tint, parts]) => ({ tint: tint < 0 ? undefined : tint, parts: parts?.map(p => { const o = []; for (let i = 0; i < p.length; i += 3) o.push([p[i] * q + ox, p[i + 1] * q + oz, p[i + 2] * q]); return o; }), h: h * q, kind, roof: roof ? f(roof) : null, r: f(r) })), trees: [], lamps: [], parked: [] };
  for (const b of t.builds) if (isRatusz(b.r)) { b.ratusz = true; b.r = Float64Array.from(RATUSZ.wall); }
  const R = random(tx * 7349 + tz * 91193 + 5), o = f(d.o ?? []);
  for (let i = 0; i < o.length; i += 2) t.trees.push([o[i], o[i + 1], 0.7 + R() * 0.5]);
  for (const p of t.wood) { // las: siatka z rozrzutem
    const b = box(p[0]);
    const pine = Math.sin(b[0] * 0.013) + Math.cos(b[2] * 0.017) > -0.4 ? 0.65 : 0.2; // w okolicy Bydgoszczy przeważa sosna
    for (let x = b[0] + 3; x < b[1]; x += 11) for (let z = b[2] + 3; z < b[3]; z += 11) { const a = x + (R() - 0.5) * 8, c = z + (R() - 0.5) * 8, s = 0.75 + R() * 0.55, k = R() < pine ? 2 : 1; if (inPoly(p, a, c)) t.trees.push([a, c, s, k]); }
  }
  for (const s of t.names) for (let i = 0, run = 0; i + 3 < s.l.length; i += 2) {
    const ax = s.l[i], az = s.l[i + 1], dx = s.l[i + 2] - ax, dz = s.l[i + 3] - az, len = Math.hypot(dx, dz), a = Math.atan2(dz, dx), nx = -dz / len, nz = dx / len;
    if (s.w < 9 || len < 1) continue;
    for (; run < len; run += 12) {
      const n = Math.round((ax + dx * run / len + az) / 12), x = ax + dx * run / len, z = az + dz * run / len, open = (e, u) => { const X = x + nx * e, Z = z + nz * e; return !inPolys(t.asphalt, X, Z) && !inPolys(t.cobble, X, Z) && !inPolys(t.water, X, Z) ? u.push([X, Z, a, R()]) : 0; };
      if (n % 5 === 0) open(s.w / 2 + 1.6, t.lamps);
      else if (s.w < 15 && run > 24 && run < len - 24 && R() < 0.42) open(-s.w / 2 - 0.9, t.parked);
    }
    run -= len;
  }
  const mine = (x, z) => x >= ox && x < ox + TILE && z >= oz && z < oz + TILE;
  t.spans = things.spans.filter(s => mine(s.ax, s.az)); t.steps = things.steps.filter(s => mine(s.l[0], s.l[1])); t.ramps = things.ramps.filter(r => mine(r.x, r.z));
  for (const s of t.spans) if (s.name) t.names.push({ name: s.name, w: s.w, l: [s.ax, s.az, s.bx, s.bz] });
  if (t.ramps.length) t.parked = t.parked.filter(p => t.ramps.every(r => Math.hypot(p[0] - r.x - Math.cos(r.a) * 20, p[1] - r.z - Math.sin(r.a) * 20) > 46));
  // Siatka przeszkód: ściany jako odcinki, pnie i auta jako koła
  const grid = t.grid = new Map(), put = (x, z, v) => { const k = Math.floor(x / CELL) * 65536 + Math.floor(z / CELL); grid.has(k) ? grid.get(k).push(v) : grid.set(k, [v]); };
  t.trees.forEach(p => put(p[0], p[1], [p[0], p[1], 0.7])); t.lamps.forEach(p => put(p[0], p[1], Object.assign([p[0], p[1], 0.35], { kind: 'lamp', p }))); // `kind`: to da się rozbić
  t.parked.forEach(p => { const all = []; for (const e of [-2.7, 0, 2.7]) { const x = p[0] + Math.cos(p[2]) * e, z = p[1] + Math.sin(p[2]) * e; const o = Object.assign([x, z, 1.8], { kind: 'parked', p, all }); all.push(o); put(x, z, o); } });
  extra(key).forEach(p => put(p[0], p[1], p));
  const wall = (ax, az, bx, bz) => { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / CELL * 2), seen = new Set(), v = [ax, az, bx, bz]; for (let i = 0; i <= n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n, k = `${Math.floor(x / CELL)}:${Math.floor(z / CELL)}`; if (!seen.has(k)) { seen.add(k); put(x, z, v); } } };
  for (const b of t.builds) { b.box = box(b.r); for (let i = 0, j = b.r.length - 2; i < b.r.length; j = i, i += 2) wall(b.r[j], b.r[j + 1], b.r[i], b.r[i + 1]); }
  for (const l of t.rail) for (let i = 0; i + 3 < l.length; i += 2) wall(l[i], l[i + 1], l[i + 2], l[i + 3]);
  return t;
}

/* ---------- wysokość terenu: siatka co 10 m, każde oczko to dwa trójkąty ---------- */
export const GRID = 20;
let ter = null, tx0 = 0, tz0 = 0, tw = 0, th = 0;
export async function loadTerrain(read = () => fetch(new URL('../miasto/teren.bin', import.meta.url), { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(`Teren: ${r.status}`); return r.arrayBuffer(); })) {
  if (ter) return; const d = new Int16Array(await new Response(new Blob([await read()]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); [tx0, tz0, tw, th] = d; ter = d.subarray(4);
  for (let j = 0; j < th; j++) for (let i = 1, o = j * tw; i < tw; i++) ter[o + i] += ter[o + i - 1]; // w pliku są różnice
}
/* ---------- mosty nad ziemią, schody i skocznie ---------- */
let extra = () => [];
/** Dodatkowe przeszkody (np. słupki znaków) dla kafla. */
export const setExtra = f => { extra = f; };
const things = { spans: [], steps: [], ramps: [] }, spanGrid = new Map(), rampGrid = new Map();
const cellKey = (x, z) => Math.floor(x / 80) * 65536 + Math.floor(z / 80), store = (m, k, v) => { const l = m.get(k); if (!l) m.set(k, [v]); else if (!l.includes(v)) l.push(v); };
export const RAMP = { len: 15, h: 2.1, half: 3.1 };
export async function loadThings(read = () => fetch(new URL('../miasto/obiekty.json', import.meta.url), { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(`Obiekty: ${r.status}`); return r.json(); })) {
  if (things.spans.length) return; const d = await read();
  for (const [name, w, p] of d.bridges) for (let i = 0; i + 5 < p.length; i += 3) {
    const [ax, az, ay, bx, bz, by] = p.slice(i, i + 6), s = { name, w, ax, az, ay, bx, bz, by, i: i / 3, first: !i, last: i + 9 > p.length }; things.spans.push(s);
    for (let x = Math.min(ax, bx) - w; x <= Math.max(ax, bx) + w + 40; x += 40) for (let z = Math.min(az, bz) - w; z <= Math.max(az, bz) + w + 40; z += 40) store(spanGrid, cellKey(x, z), s);
  }
  things.steps = d.steps.map(([l, w]) => ({ l, w }));
  things.ramps = d.ramps.map(([x, z, a]) => ({ x, z, a })); for (const r of things.ramps) for (const e of [-20, 0, 20]) for (const f of [-20, 0, 20]) store(rampGrid, cellKey(r.x + e, r.z + f), r);
}
/** Jezdnia mostu pod autem na wysokości y (przejazd dołem jej nie łapie). */
export function bridge(x, z, y) {
  let best = null;
  for (const s of spanGrid.get(cellKey(x, z)) ?? []) {
    const dx = s.bx - s.ax, dz = s.bz - s.az, L = Math.hypot(dx, dz) || 1, u = ((x - s.ax) * dx + (z - s.az) * dz) / L; if (u < -0.6 || u > L + 0.6) continue;
    const lat = ((z - s.az) * dx - (x - s.ax) * dz) / L, h = s.ay + (s.by - s.ay) * Math.max(0, Math.min(1, u / L));
    if (Math.abs(lat) <= s.w / 2 && y > h - 1.6 && (!best || h > best.y)) best = { y: h, lat, half: s.w / 2, nx: -dz / L, nz: dx / L, name: s.name };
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

const tiles = new Map();
export const exists = (tx, tz) => KAFLE.has(`${tx}_${tz}`);
export const tileAt = (x, z) => { const t = tiles.get(keyOf(x, z)); return t && !t.then ? t : null; };
/** Wczytuje kafel; `read` podmienia się w testach. */
export function loadTile(tx, tz, read = k => fetch(new URL(`../miasto/${k}.json`, import.meta.url), { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(`Kafel ${k}: ${r.status}`); return r.json(); })) {
  const k = `${tx}_${tz}`;
  if (!exists(tx, tz)) return Promise.resolve(null);
  if (!tiles.has(k)) tiles.set(k, read(k).then(d => { const t = decode(k, d); tiles.set(k, t); return t; }, e => { tiles.delete(k); throw e; }));
  return Promise.resolve(tiles.get(k));
}
export const forget = key => { if (!tiles.get(key)?.then) tiles.delete(key); };

/** Najgłębsze zetknięcie koła z przeszkodą: kierunek wypchnięcia i głębokość. */
export function touch(x, z, r) {
  let best = null;
  const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
  // Budynek należy do jednego kafla, ale może wystawać na sąsiedni, więc przy granicy pytamy też sąsiadów
  const near = new Set(); for (const e of [-160, 0, 160]) for (const f of [-160, 0, 160]) { const t = tileAt(x + e, z + f); if (t) near.add(t); }
  for (const t of near) for (let i = cx - 1; i <= cx + 1; i++) for (let j = cz - 1; j <= cz + 1; j++) {
    for (const o of t.grid.get(i * 65536 + j) ?? []) {
      if (o.gone) continue;
      let px = o[0], pz = o[1], rr = r;
      if (o.length === 4) { const dx = o[2] - px, dz = o[3] - pz, u = Math.max(0, Math.min(1, ((x - px) * dx + (z - pz) * dz) / (dx * dx + dz * dz || 1))); px += dx * u; pz += dz * u; } else rr += o[2];
      const dx = x - px, dz = z - pz, d = Math.hypot(dx, dz), deep = rr - d;
      if (deep > 0 && (!best || deep > best.deep)) best = { deep, nx: d ? dx / d : 1, nz: d ? dz / d : 0, o };
    }
  }
  return best;
}
export const inBuilding = (x, z) => { for (const [a, b] of [[0, 0], [60, 0], [-60, 0], [0, 60], [0, -60]]) { const t = tileAt(x + a, z + b); if (t?.builds.some(q => x > q.box[0] && x < q.box[1] && z > q.box[2] && z < q.box[3] && inRing(q.r, x, z))) return true; } return false; };
export const inWater = (x, z) => { const t = tileAt(x, z); return !!t && inPolys(t.water, x, z) && !inPolys(t.deck, x, z); };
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
