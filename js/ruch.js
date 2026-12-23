// Tramwaje i pociągi według prawdziwego rozkładu oraz samoloty. Same obliczenia, bez grafiki.
import { height, setField } from './miasto.js';

const NEAR = 1150, wrap = d => Math.atan2(Math.sin(d), Math.cos(d));
/** Długości członów w jednostkach gry (1 m = 2), odstęp, szerokość i wysokość. */
export const SKLAD = {
  tram: { typ: 'swing', cars: [14.2, 11.6, 6.6, 11.6, 14.2], gap: 0.6, w: 4.7, h: 6.7 },
  ezt: { cars: [39, 36, 39], gap: 0.8, w: 5.7, h: 8.2 },
  ic: { cars: [38, 48, 48, 48, 48], gap: 1.2, w: 5.7, h: 8.2 },
};
/** Tabor bydgoski. Rozkład nie podaje typu wagonu, więc przydział do kursów jest umowny, w proporcjach zbliżonych do floty. */
export const TABOR = [
  [0.62, SKLAD.tram], [0.68, { typ: 'swing3', cars: [14.2, 12.4, 14.2], gap: 0.6, w: 4.7, h: 6.7 }], [0.74, { typ: 'tramicus', cars: [14.2, 11.6, 6.6, 11.6, 14.2], gap: 0.6, w: 4.7, h: 6.7 }], [1, { typ: 'konstal', cars: [26.8, 26.8], gap: 1.7, w: 4.8, h: 6.3 }],
];
const sklad = (r, t0) => { if (r.kind !== 'tram') return SKLAD[r.kind]; const u = Math.abs(Math.sin(t0 * 0.7131 + r.path.len) * 43758.5453) % 1; return TABOR.find(q => u <= q[0])[1]; };
let data = null, air = null;
const get = f => fetch(new URL(`../miasto/${f}.json`, import.meta.url), { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(`${f}: ${r.status}`); return r.json(); });

export async function loadRuch(read = get) {
  if (data) return;
  const [d, a] = await Promise.all([read('ruch'), read('lotnisko')]);
  const paths = d.paths.map(flat => { const n = flat.length / 3, s = new Float64Array(n); for (let i = 1; i < n; i++) s[i] = s[i - 1] + Math.hypot(flat[i * 3] - flat[i * 3 - 3], flat[i * 3 + 1] - flat[i * 3 - 2]); return { p: flat, s, len: s[n - 1] }; });
  const runs = (list, tram) => list.map(([line, color, head, path, at, times, days]) => ({ kind: tram ? 'tram' : line === 'IC' ? 'ic' : 'ezt', line, color, head, path: paths[path], at, times, days }));
  data = { runs: [...runs(d.trams, true), ...runs(d.trains, false)], over: d.over }; air = a; air.plans = flights(a);
  const [A, B] = a.runway, m = 420; air.box = [Math.min(A[0], B[0]) - m, Math.max(A[0], B[0]) + m, Math.min(A[1], B[1]) - m, Math.max(A[1], B[1]) + m]; setField(air.box);
}
export const airport = () => air;
export const railsOver = () => data?.over ?? [];

/** Punkt na śladzie w odległości s od początku. */
function on({ p, s, len }, d) {
  d = Math.max(0, Math.min(len, d)); let a = 0, b = s.length - 1;
  while (b - a > 1) { const m = (a + b) >> 1; if (s[m] <= d) a = m; else b = m; }
  const u = (d - s[a]) / (s[b] - s[a] || 1), i = a * 3, j = b * 3;
  return [p[i] + (p[j] - p[i]) * u, p[i + 1] + (p[j + 1] - p[i + 1]) * u, p[i + 2] + (p[j + 2] - p[i + 2]) * u];
}
/** Droga po t sekundach kursu: postój przed odjazdem, potem rozpęd i hamowanie. */
export function travelled({ at, times, kind }, t) {
  let i = 0; while (i < times.length - 2 && t >= times[i + 1]) i++;
  const T = Math.max(1, times[i + 1] - times[i]), stop = i + 2 < times.length ? Math.min(T * 0.35, kind === 'tram' ? 16 : 40) : 0, u = Math.max(0, Math.min(1, (t - times[i]) / (T - stop)));
  const r = 0.22, v = 1 / (1 - r), k = u < r ? v * u * u / (2 * r) : u > 1 - r ? 1 - v * (1 - u) ** 2 / (2 * r) : v * (u - r / 2);
  return at[i] + (at[i + 1] - at[i]) * k;
}

/** Zegar rozkładu: prawdziwa godzina w Bydgoszczy; w środku nocy, gdy nic nie jeździ, godziny z dnia. */
export function clock(now = new Date()) {
  const f = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Warsaw', hourCycle: 'h23', weekday: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(now).map(p => [p.type, p.value]));
  let t = +f.hour * 3600 + +f.minute * 60 + +f.second + now.getMilliseconds() / 1000; const night = t < 5 * 3600 || t > 22.75 * 3600;
  if (night) t = (t + 12 * 3600) % 86400;
  return { t, day: f.weekday === 'Sat' ? 1 : f.weekday === 'Sun' ? 2 : 0, night };
}

const live = new Map(); let nextScan = 0, serial = 0;
export function resetRuch() { live.clear(); nextScan = 0; }
/** Pojazdy szynowe w pobliżu podanych punktów: człony z położeniem, kierunkiem i prędkością. */
export function rolling(t, day, pts) {
  if (!data) return [];
  if (t >= nextScan || t < nextScan - 5) {
    nextScan = t + 1.5; const seen = new Set();
    for (const r of data.runs) {
      const last = r.times.at(-1);
      for (const t0 of r.days[day]) {
        if (t < t0 - 20 || t > t0 + last + 20) continue;
        const [x, z] = on(r.path, travelled(r, t - t0)); if (!pts.some(p => Math.hypot(x - p[0], z - p[1]) < NEAR + 200)) continue;
        const k = `${r.kind}${r.line}|${r.head}|${t0}|${r.at.length}|${r.path.len | 0}`; seen.add(k); const K = live.has(k) ? null : sklad(r, t0); if (K) live.set(k, { id: ++serial, r, t0, K, cars: K.cars.map(len => ({ len, w: K.w, h: K.h, x: 0, y: 0, z: 0, a: 0, p: 0, v: 0 })) });
      }
    }
    for (const k of live.keys()) if (!seen.has(k)) live.delete(k);
  }
  const out = [];
  for (const q of live.values()) {
    const { r, K } = q, whole = K.cars.reduce((a, b) => a + b + K.gap, -K.gap), s = travelled(r, t - q.t0), v = (travelled(r, t - q.t0 + 0.1) - travelled(r, t - q.t0 - 0.1)) / 0.2;
    let f = Math.min(r.path.len, s + whole / 2); if (f < whole) f = Math.min(whole, r.path.len);
    q.v = v;
    for (const c of q.cars) { // każdy człon opiera się na torze w dwóch miejscach
      const e = c.len * 0.3, A = on(r.path, f - c.len / 2 + e), B = on(r.path, f - c.len / 2 - e), dx = A[0] - B[0], dz = A[1] - B[1];
      c.x = (A[0] + B[0]) / 2; c.z = (A[1] + B[1]) / 2; c.y = (A[2] + B[2]) / 2 + 0.12; c.a = Math.atan2(dz, dx); c.p = Math.atan2(A[2] - B[2], Math.hypot(dx, dz)); c.v = v; f -= c.len + K.gap;
    }
    out.push(q);
  }
  return out;
}

/* ---------- samoloty ---------- */
const CYCLE = 480, V0 = 128, TAXI = 17; // sekundy pętli, prędkość przyziemienia (64 m/s) i kołowania
/** Pętle lotów: podejście, dobieg, kołowanie, postój, wypchnięcie, kołowanie i start. */
function flights(a) {
  const best = new Map(), turn = p => { const d = Math.atan2(p[3] - p[1], p[2] - p[0]); let l = 0; for (let i = 2; i < p.length && Math.abs(wrap(Math.atan2(p[i + 1] - p[i - 1], p[i] - p[i - 2]) - d)) < 0.12; i += 2) l += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); return l; };
  for (const [ref, , p] of a.loops) { const l = turn(p); if (l > 2200 && (!best.has(ref) || l > best.get(ref).l)) best.set(ref, { ref, p, l }); } // zjazd z pasa dopiero po długim dobiegu
  return [...best.values()].slice(0, 2).map((b, i) => {
    const flat = []; for (let k = 0; k < b.p.length; k += 2) flat.push(b.p[k], b.p[k + 1], 0);
    const n = flat.length / 3, s = new Float64Array(n); for (let k = 1; k < n; k++) s[k] = s[k - 1] + Math.hypot(flat[k * 3] - flat[k * 3 - 3], flat[k * 3 + 1] - flat[k * 3 - 2]);
    const dir = Math.atan2(flat[4] - flat[1], flat[3] - flat[0]), run = { p: flat, s, len: s[n - 1] };
    let along = 0; for (let k = 1; k < n && Math.abs(wrap(Math.atan2(flat[k * 3 + 1] - flat[k * 3 - 2], flat[k * 3] - flat[k * 3 - 3]) - dir)) < 0.12; k++) along = s[k]; // ile trasy biegnie pasem
    return { ref: b.ref, run, dir, along, shift: i * CYCLE / 2, x: flat[0], z: flat[1] };
  });
}
/** Położenie samolotu w chwili t: {x,y,z,a,p,air,v}. */
export function flightAt(f, t) {
  const { run, dir, along } = f, len = run.len, u = ((t + f.shift) % CYCLE + CYCLE) % CYCLE, APP = 34, touch = Math.min(500, along * 0.2), left = Math.max(1, along - touch);
  const gy = (x, z) => height(x, z) + 0.1, line = d => [f.x + Math.cos(dir) * d, f.z + Math.sin(dir) * d];
  if (u < APP) { const d = touch - (APP - u) * V0, [x, z] = line(d), h = Math.max(0, (touch - d) * 0.052), [gx, gz] = line(0); return { x, z, y: Math.max(gy(x, z), gy(gx, gz)) + h, a: dir, p: 0.05, air: h > 0.5, v: V0 }; }
  const slow = 2 * left / (V0 + TAXI), roll = Math.max(0, len - along) / TAXI, t1 = APP + slow, t2 = t1 + roll;
  const at = (d, back) => { const A = on(run, d + 9), B = on(run, d - 9), x = (A[0] + B[0]) / 2, z = (A[1] + B[1]) / 2; return { x, z, y: gy(x, z), a: Math.atan2(A[1] - B[1], A[0] - B[0]) + (back ? Math.PI : 0), p: 0, air: false }; };
  if (u < t1) { const q = u - APP, d = touch + V0 * q - (V0 - TAXI) / slow * q * q / 2; return { ...at(Math.min(len, d)), v: V0 - (V0 - TAXI) * q / slow }; }
  if (u < t2) return { ...at(along + (u - t1) * TAXI), v: TAXI };
  // Postój, a potem odlot tą samą drogą: obrót na płycie, dojazd do pasa i start w przeciwną stronę
  const rest = CYCLE - t2, T3 = t2 + rest * 0.35, TURN = 14, T4 = T3 + TURN, back = Math.max(TAXI, (len - along) / Math.max(20, rest * 0.65 - TURN - 34)), T5 = T4 + (len - along) / back;
  if (u < T3) return { ...at(len - 9), v: 0 };
  if (u < T4) { const q = at(len - 9), k = (u - T3) / TURN; return { ...q, a: q.a + Math.PI * k * k * (3 - 2 * k), v: 0 }; }
  if (u < T5) return { ...at(len - 9 - (u - T4) * back, true), v: back };
  const q = Math.min(u - T5, 60), Q = 18, go = q < Q ? 4.5 * q * q + 12 * q : 4.5 * Q * Q + 12 * Q + 174 * (q - Q), d = along - go, [x, z] = line(d), off = Math.max(0, go - 1500), h = off * off / (off + 900) * 0.24;
  return { x, z, y: Math.max(gy(x, z), gy(f.x, f.z)) + h, a: dir + Math.PI, p: Math.min(0.2, off * 0.0006), air: h > 0.5, v: 12 + 9 * Math.min(q, Q) };
}
export const planes = (t, pts) => (air?.plans ?? []).map((f, i) => ({ id: i, ...flightAt(f, t) })).filter(q => pts.some(p => Math.hypot(q.x - p[0], q.z - p[1]) < 4200));

/* ---------- zderzenia ---------- */
let bodies = [];
/** Wszystkie duże bryły w tej chwili, dla fizyki. */
export function setBodies(rail, fly) {
  bodies = []; for (const q of rail) for (const c of q.cars) bodies.push(c);
  for (const p of fly) if (!p.air) bodies.push({ x: p.x, y: p.y + 1.8, z: p.z, a: p.a, v: p.v, len: 66, w: 7.4, h: 9 });
  for (const s of air?.parked ?? []) bodies.push(s);
}
/** Zderzenie koła z najbliższą bryłą: wypchnięcie, normalna i prędkość bryły. */
export function strike(x, y, z, r) {
  let best = null;
  for (const b of bodies) {
    const dx = x - b.x, dz = z - b.z; if (Math.abs(dx) + Math.abs(dz) > b.len + 12 || y > b.y + b.h || y < b.y - 2.5) continue;
    const c = Math.cos(b.a), s = Math.sin(b.a), u = dx * c + dz * s, v = -dx * s + dz * c, ex = b.len / 2, ez = b.w / 2, qu = Math.max(-ex, Math.min(ex, u)), qv = Math.max(-ez, Math.min(ez, v));
    let nu = u - qu, nv = v - qv, d = Math.hypot(nu, nv), deep = r - d;
    if (d < 1e-6) { const a = ex - Math.abs(u), e = ez - Math.abs(v); if (a < e) { nu = Math.sign(u) || 1; nv = 0; deep = a + r; } else { nu = 0; nv = Math.sign(v) || 1; deep = e + r; } } else { nu /= d; nv /= d; }
    if (deep > 0 && (!best || deep > best.deep)) best = { deep, nx: nu * c - nv * s, nz: nu * s + nv * c, vx: b.v * c, vz: b.v * s };
  }
  return best;
}
