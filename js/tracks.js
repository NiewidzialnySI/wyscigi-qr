// Trasy wyścigów po prawdziwych ulicach Bydgoszczy i geometria toru. Bez DOM i three.js.
import { TRASY } from './trasy-dane.js';
import { height } from './miasto.js';

export const SPACING = 2;
// at = ułamek okrążenia od startu; lat = przesunięcie w poprzek (+ prawo)
const DEFS = [
  { id: 'stare-miasto', name: 'Stare Miasto', note: 'Bernardyńska, Rondo Jagiellonów i Most Bernardyński', sky: 'rano', hop: 0.36 },
  { id: 'srodmiescie', name: 'Śródmieście', note: 'Mickiewicza, Świętojańska i Sienkiewicza', sky: 'dzien', hop: 0.4 },
  { id: 'jagiellonska', name: 'Jagiellońska', note: 'Ogińskiego, Rondo Wielkopolskie i Rondo Jagiellonów', sky: 'zachod', hop: 0.4 },
  { id: 'dworzec', name: 'Bocianowo', note: 'Hetmańska, Sienkiewicza i Warszawska wieczorem', sky: 'wieczor', hop: 0.4 },
  { id: 'fordon', name: 'Fordon', note: 'Korfantego, Rydygiera i Twardzickiego', sky: 'dzien', hop: 0.4 },
  { id: 'kapusciska', name: 'Kapuściska', note: 'Wojska Polskiego, Szpitalna i Łomżyńska', sky: 'zachod', hop: 0.4 },
];

const mod = (i, n) => ((i % n) + n) % n;
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const wrap = d => Math.atan2(Math.sin(d), Math.cos(d));
function catmull(a, b, c, d, t) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
}

function build(def) {
  const P = TRASY[def.id], n = P.length, raw = [];
  for (let i = 0; i < n; i++) for (let s = 0; s < 20; s++) raw.push([0, 1].map(k => catmull(...[-1, 0, 1, 2].map(j => P[mod(i + j, n)][k]), s / 20)));
  const cum = [0];
  for (let i = 1; i <= raw.length; i++) { const p = raw[i - 1], q = raw[i % raw.length]; cum.push(cum[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1])); }
  const total = cum[raw.length], N = Math.round(total / SPACING), pts = [];
  for (let k = 0, j = 0; k < N; k++) {
    const want = (k * total) / N; while (cum[j + 1] < want) j++;
    const f = (want - cum[j]) / (cum[j + 1] - cum[j]), p = raw[j], q = raw[(j + 1) % raw.length];
    pts.push({ x: p[0] + (q[0] - p[0]) * f, z: p[1] + (q[1] - p[1]) * f, get y() { return height(this.x, this.z); } });
  }
  pts.forEach((p, i) => { const q = pts[mod(i + 1, N)], o = pts[mod(i - 1, N)]; p.a = Math.atan2(q.z - o.z, q.x - o.x); p.c = Math.cos(p.a); p.s = Math.sin(p.a); });
  pts.forEach((p, i) => { p.curv = wrap(pts[mod(i + 4, N)].a - pts[mod(i - 4, N)].a) / (8 * SPACING); });
  // Moce i turbo tylko na prostych, żeby nie wyrzucały z zakrętu
  const calm = at => { let s = Math.round(at * N), best = s, low = 1e9; for (let d = -25; d <= 25; d++) { let c = 0; for (let k = 0; k < 40; k += 4) c += Math.abs(pts[mod(s + d + k, N)].curv); if (c < low) { low = c; best = s + d; } } return best; };
  const half = 8;
  return {
    ...def, pts, N, half, width: half * 2, length: total, gaps: [],
    ramps: [{ s0: calm(def.hop), len: 9, h: 1, lat: 5, half: 2.8 }], // mała skocznia z boku: skacze, kto chce
    boosts: [0.12, 0.6].map(at => ({ s: calm(at), lat: -4 })),
    items: [0.2, 0.36, 0.52, 0.7, 0.86].flatMap(at => { const s = calm(at); return [-5, -1.7, 1.7, 5].map(lat => ({ s, lat })); }),
  };
}

export const rampHeight = (r, d) => r.h * Math.pow(d / r.len, 1.35);

/** Wysokość skoczni nad ulicą w punkcie trasy (s w próbkach). */
export function groundAt(track, s, lat) {
  s = mod(s, track.N);
  for (const r of track.ramps) {
    const d = (s - r.s0) * SPACING;
    if (d >= 0 && d <= r.len && Math.abs(lat - r.lat) <= r.half) return rampHeight(r, d);
  }
  return 0;
}

export function pointAt(track, s, lat = 0) {
  const N = track.N; s = mod(s, N);
  const i = Math.floor(s), f = s - i, p = track.pts[i % N], q = track.pts[(i + 1) % N];
  const x = p.x + (q.x - p.x) * f, z = p.z + (q.z - p.z) * f, a = p.a + wrap(q.a - p.a) * f;
  const X = x - Math.sin(a) * lat, Z = z + Math.cos(a) * lat;
  return { x: X, z: Z, y: height(X, Z), a };
}

/** Rzut na trasę; szuka tylko blisko poprzedniej pozycji, więc skróty nie działają. */
export function project(track, x, z, near) {
  const N = track.N, base = Math.round(near);
  let best = Infinity, k = 0;
  for (let j = -6; j <= 6; j++) { const p = track.pts[mod(base + j, N)], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < best) { best = d; k = j; } }
  const p = track.pts[mod(base + k, N)], dx = x - p.x, dz = z - p.z;
  return { s: base + k + clamp((dx * p.c + dz * p.s) / SPACING, -0.6, 0.6), lat: -dx * p.s + dz * p.c, p };
}

export const TRACKS = DEFS.map(build);
export const FREE = { id: 'swobodna', name: 'Jazda swobodna', note: 'Cała Bydgoszcz, bez okrążeń i band', sky: 'dzien', free: true, pts: [], N: 1, half: 0, width: 0, length: 0, gaps: [], ramps: [], boosts: [], items: [] };
