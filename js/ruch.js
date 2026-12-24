// Autobusy, tramwaje i pociągi według prawdziwego rozkładu oraz samoloty. Same obliczenia, bez grafiki.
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
/** Autobusy: 12 m i przegubowe 18 m. MZK: Solaris Urbino i Mercedes Conecto, Mobilis: Conecto. */
const BUS = (typ, long) => ({ typ, long, cars: long ? [20.4, 13.8] : [24], gap: long ? 1.6 : 0, w: 5.1, h: 6.1 });
export const AUTOBUSY = { solaris: BUS('solaris', false), solaris18: BUS('solaris', true), conecto: BUS('conecto', false), conecto18: BUS('conecto', true) };
const hash = n => { const u = Math.abs(Math.sin(n * 0.7131 + 1.7) * 43758.5453); return u - Math.floor(u); };
let data = null, air = null;
const get = f => fetch(new URL(`../miasto/${f}.json`, import.meta.url), { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(`${f}: ${r.status}`); return r.json(); });

export async function loadRuch(read = get) {
  if (data) return;
  const [d, a, l] = await Promise.all([read('ruch'), read('lotnisko'), read('linie')]);
  const paths = d.paths.map(flat => { const n = flat.length / 3, s = new Float64Array(n); for (let i = 1; i < n; i++) s[i] = s[i - 1] + Math.hypot(flat[i * 3] - flat[i * 3 - 3], flat[i * 3 + 1] - flat[i * 3 - 2]); return { p: flat, s, len: s[n - 1] }; });
  const runs = d.trains.map(([line, color, head, path, at, times, days]) => ({ kind: line === 'IC' ? 'ic' : 'ezt', line, color, head, path: paths[path], at, times, days }));
  data = { runs, over: d.over, ...fleet(l) }; air = a; air.plans = flights(a);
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
/** Największe i, dla którego list[i] <= v. */
const below = (list, v) => { let a = 0, b = list.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (list[m] <= v) a = m; else b = m; } return a; };
/** Droga po t sekundach kursu: postój przed odjazdem, potem rozpęd i hamowanie. */
export function travelled({ at, times, kind }, t) {
  const i = Math.min(below(times, t), times.length - 2), T = Math.max(1, times[i + 1] - times[i]), stop = i + 2 < times.length ? Math.min(T * 0.35, kind === 'tram' || kind === 'bus' ? 16 : 40) : 0, u = Math.max(0, Math.min(1, (t - times[i]) / (T - stop)));
  const r = 0.22, v = 1 / (1 - r), k = u < r ? v * u * u / (2 * r) : u > 1 - r ? 1 - v * (1 - u) ** 2 / (2 * r) : v * (u - r / 2);
  return at[i] + (at[i + 1] - at[i]) * k;
}

/* ---------- brygady: jeden pojazd przez cały dzień, kurs za kursem ---------- */
function fleet(l) {
  const legs = l.legs.map(([q, lamps]) => { const n = q.length / 3, p = new Float32Array(q.length), s = new Float64Array(n); let x = 0, z = 0, y = 0; for (let i = 0; i < n; i++) { x += q[i * 3]; z += q[i * 3 + 1]; y += q[i * 3 + 2]; p[i * 3] = x / 5; p[i * 3 + 1] = z / 5; p[i * 3 + 2] = y / 5; if (i) s[i] = s[i - 1] + Math.hypot(p[i * 3] - p[i * 3 - 3], p[i * 3 + 1] - p[i * 3 - 2]); } return { p, s, len: s[n - 1], lamps: lamps.map(([d, g]) => [d / 5, g]) }; });
  const often = new Map(); for (const [, , f] of l.days[0]) for (let i = 1; i < f.length; i += 3) { const n = l.patterns[f[i]][0]; often.set(n, (often.get(n) ?? 0) + 1); }
  const busy = new Set([...often].filter(([n]) => /^\d\d$/.test(n) && +n > 50).sort((a, b) => b[1] - a[1]).slice(0, 14).map(q => q[0]));
  return { legs, patterns: l.patterns, days: l.days, colors: l.colors, busy, chains: [] };
}
/** Tabor na dzień; rozkład nie mówi, jaki wóz wyjeżdża, więc przydział jest umowny, ale stały dla brygady. */
function wagon(bus, line, seed) {
  const u = hash(seed); if (!bus) return TABOR.find(q => u <= q[0])[1];
  const long = u < (data.busy.has(line) ? 0.75 : 0.12), v = hash(seed + 91); return AUTOBUSY[(v < 0.52 ? 'solaris' : 'conecto') + (long ? '18' : '')];
}
function chains(day) {
  if (data.chains[day]) return data.chains[day]; const out = [], { legs, patterns } = data;
  data.days[day].forEach(([bus, brig, f], n) => {
    let c = null; const seed = n + day * 997, K = wagon(bus, patterns[f[1]][0], seed);
    const go = (id, t) => { c.legs.push(legs[id]); c.from.push(c.len); c.len += legs[id].len; node(Math.max(t, c.times.at(-1) + legs[id].len / 23)); }, node = t => { c.at.push(c.len); c.times.push(Math.max(t, c.times.at(-1) ?? t)); };
    for (let i = 0; i < f.length; i += 3) {
      const [t0, pat, link] = [f[i], f[i + 1], f[i + 2]], [line, head, ls, times] = patterns[pat];
      if (!c) { c = { id: `${day}|${n}|${i}`, kind: bus ? 'bus' : 'tram', brig, seed, K, legs: [], from: [], at: [], times: [], names: [], len: 0 }; out.push(c); node(t0 - 150); }
      c.names.push([Math.min(t0, c.times.at(-1) + 40), line, head]); node(t0); ls.forEach((id, k) => go(id, t0 + times[k + 1]));
      const next = f[i + 3]; if (next === undefined || link === -1) { node(c.times.at(-1) + 60); c = null; continue; }
      if (link >= 0) { // nawrót: chwila na wysiadanie, przerwa w połowie pętli, podjazd na pierwszy przystanek
        const L = legs[link], end = c.times.at(-1), drive = Math.max(8, L.len / 15), spare = next - end - drive; c.legs.push(L); c.from.push(c.len); const at = c.len;
        if (spare > 75) { node(end + 20); c.len = at + L.len / 2; node(end + 20 + drive / 2); node(next - 40 - drive / 2); c.len = at + L.len; node(next - 40); } else { c.len = at + L.len; node(Math.min(next, end + drive + Math.max(0, spare / 2))); }
      }
    }
  });
  return data.chains[day] = out;
}
/** Sygnalizatory na najbliższych r jednostkach trasy. */
function lampAhead(c, d, r) { for (let i = c.leg; i < c.legs.length && c.from[i] < d + r; i++) for (const [s, g] of c.legs[i].lamps) { const e = c.from[i] + s - d; if (e > 0 && e < r) return [e, g]; } return null; }
/** Wszystkie autobusy i tramwaje w mieście w tej chwili, do mapy. */
export function lineMap(t, day) {
  if (!data) return []; const o = [];
  for (const c of chains(day)) { if (t < c.times[0] || t > c.times.at(-1)) continue; const q = live.get(c.id), name = nameAt(c, t), [x, z] = q ? [q.cars[0].x, q.cars[0].z] : where(c, travelled(c, t)); o.push({ x, z, bus: c.kind === 'bus', line: name[1], head: name[2], color: '#' + (data.colors[name[1]] ?? '0044bb') }); }
  return o;
}
const nameAt = (c, t) => { let i = c.names.length - 1; while (i && c.names[i][0] > t) i--; return c.names[i]; };
/** Położenie bez kopiowania list: szuka odcinka dwudzielnie. */
function where(c, d) { let a = 0, b = c.from.length; while (b - a > 1) { const m = (a + b) >> 1; if (c.from[m] <= d) a = m; else b = m; } return on(c.legs[a], d - c.from[a]); }

/** Zegar rozkładu: prawdziwa godzina w Bydgoszczy; w środku nocy, gdy nic nie jeździ, godziny z dnia. */
const FORMAT = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Warsaw', hourCycle: 'h23', weekday: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' }); let minuta = null; // czas letni i dzień tygodnia sprawdzamy raz na minutę, bo to drogie
export function clock(now = new Date()) {
  const ms = now.getTime(), nr = Math.floor(ms / 60000); if (minuta?.nr !== nr) minuta = { nr, ...Object.fromEntries(FORMAT.formatToParts(new Date(nr * 60000)).map(p => [p.type, p.value])) }; const f = minuta;
  let t = +f.hour * 3600 + +f.minute * 60 + (ms - nr * 60000) / 1000; const night = t < 5 * 3600 || t > 22.75 * 3600;
  if (night) t = (t + 12 * 3600) % 86400;
  return { t, day: f.weekday === 'Sat' ? 1 : f.weekday === 'Sun' ? 2 : 0, night };
}

const live = new Map(); let nextScan = 0, serial = 0, lastT = null;
export function resetRuch() { live.clear(); nextScan = 0; lastT = null; }
const box = (K, road) => K.cars.map(len => ({ len, w: K.w, h: K.h, x: 0, y: 0, z: 0, a: 0, p: 0, v: 0, road, kind: { len } }));
const long = K => K.cars.reduce((a, b) => a + b + K.gap, -K.gap);
/** Człony opierają się na trasie w dwóch miejscach; f to położenie czoła. */
function lay(q, f, len, at, lift, turn = 9) {
  const { K } = q, whole = long(K); f = Math.min(len, f); if (f < whole) f = Math.min(whole, len);
  for (const c of q.cars) { const e = c.len * 0.3, A = at(f - c.len / 2 + e), B = at(f - c.len / 2 - e), dx = A[0] - B[0], dz = A[1] - B[1]; c.x = (A[0] + B[0]) / 2; c.z = (A[1] + B[1]) / 2; c.y = (A[2] + B[2]) / 2 + lift; { const h = Math.atan2(dz, dx); c.a = wrap(c.a + Math.max(-turn, Math.min(turn, wrap(h - c.a)))); } c.p = Math.atan2(A[2] - B[2], Math.hypot(dx, dz)); c.v = q.v; c.vx = q.v * Math.cos(c.a); c.vz = q.v * Math.sin(c.a); f -= c.len + K.gap; }
}
/** Punkt trasy z odsunięciem w lewo, gdy autobus omija stojący wóz. */
const aside = (q, d) => { const P = where(q.c, d); if (!q.shift) return P; const A = where(q.c, d - 3), B = where(q.c, d + 3), h = Math.atan2(B[1] - A[1], B[0] - A[0]); return [P[0] + Math.sin(h) * q.shift, P[1] - Math.cos(h) * q.shift, P[2]]; };
const place = (q, run = 1e3) => lay(q, q.d + q.lead, q.c.len, d => aside(q, d), q.bus ? 0.05 : 0.12, run * 0.16 + 0.004); // przy zawracaniu w miejscu wóz obraca się stopniowo
/** Ustawia wóz dokładnie według rozkładu. */
function sync(q, t) { const { c } = q; q.d = travelled(c, t); q.v = Math.max(0, travelled(c, t + 0.1) - q.d) / 0.1; q.k = 0; while (q.k < c.at.length - 1 && c.at[q.k] <= q.d + 0.7) q.k++; q.stay = 0; q.leave = 3.2; q.doors = q.sig = q.turn = 0; q.wait = q.bold = q.shift = 0; place(q); }
const safe = (d, a, v = 0) => Math.sqrt(v * v + 2 * a * Math.max(0, d));
/** Jazda za rozkładem: przystanki, zakręty, światła i to, co stoi z przodu; spóźniony wóz nadrabia. */
function drive(q, t, dt, now, others) {
  const { c } = q, top = 27, plan = travelled(c, t), front = q.d + q.lead, head = q.cars[0]; let want = Math.min(top, Math.max(0, (travelled(c, t + 0.5) - plan) * 2 + (plan - q.d) * 0.4)), who = 0;
  while (q.k < c.at.length - 1 && c.at[q.k] < q.d - 1) { q.k++; q.stay = 0; }
  // Przystanek: stań, otwórz drzwi, poczekaj, zamknij, lewy kierunkowskaz i dopiero wtedy ruszaj
  const gap = c.at[q.k] - q.d, halt = gap < 0.8 && q.v < 1; let open = false; q.rusza = false;
  if (halt) {
    q.stay += dt; const go = q.stay > 7 && plan > c.at[q.k] + 0.4 && q.k < c.at.length - 1; want = 0;
    if (!go) { q.leave = 3.2; open = q.v < 0.05 && q.stay > 0.7 && q.stay < 40; } else { q.leave -= dt; if (q.leave < 2.2) { q.sig = 2.6; q.rusza = q.bus; } if (q.leave <= 0 && q.doors <= 0) { do q.k++; while (q.k < c.at.length - 1 && c.at[q.k] < q.d + 0.8); q.stay = 0; } }
  } else want = Math.min(want, Math.max(gap > 0.3 ? 0.9 : 0, safe(gap - 0.3, 3.2)));
  q.sig = Math.max(0, (q.sig ?? 0) - dt); if (q.sig > 0 && q.v > 0.2 && q.v < 9) q.rusza = q.bus; q.doors = Math.max(0, Math.min(1, (q.doors ?? 0) + (open ? dt : -dt) / 1.3)); let turn = q.sig > 0 ? -1 : gap < 42 && gap > 0.8 && q.v > 2 ? 1 : 0;
  c.leg = 0; { let a = 0, b = c.from.length; while (b - a > 1) { const m = (a + b) >> 1; if (c.from[m] <= q.d) a = m; else b = m; } c.leg = a; }
  let A = where(c, front - 5), B = where(c, front + 3), h = Math.atan2(B[1] - A[1], B[0] - A[0]); for (const j of [11, 20, 32]) { const C = where(c, front + j), g = Math.atan2(C[1] - B[1], C[0] - B[0]), w = Math.abs(wrap(g - h)); if (w > 0.45 && !turn && Math.hypot(C[0] - B[0], C[1] - B[1]) > 2) turn = Math.sign(wrap(g - h)); if (w > 0.12 && Math.hypot(C[0] - B[0], C[1] - B[1]) > 2) want = Math.min(want, safe(j - 12, 4, Math.max(5.5, Math.sqrt(7 * (j === 11 ? 8 : j === 20 ? 9 : 12) / w)))); B = C; h = g; }
  q.hint = turn ? 0.8 : Math.max(0, (q.hint ?? 0) - dt); if (turn) q.turn = turn; else if (!q.hint) q.turn = q.bold > 0 && q.bus ? -1 : 0;
  if (q.bus) { const s = lampAhead(c, front, 70); if (s && (now + s[1] * 12) % 24 >= 9 && s[0] > q.v * q.v / 16 - 2) want = Math.min(want, safe(s[0] - 4, 5)); }
  const cs = Math.cos(head.a), sn = Math.sin(head.a), way = [4, 10, 17, 25, 34, 44, 55].map(j => [j, where(c, front + j)]);
  for (const o of others) {
    if (o.own === q) continue; const dx = o.x - head.x, dz = o.z - head.z; if (Math.abs(dx) + Math.abs(dz) > 95) continue; const f = dx * cs + dz * sn, l = -dx * sn + dz * cs; if (q.bold > 0 && Math.abs(f) < (head.len + o.len) / 2 + 12 && Math.abs(l) < 9 && !o.player) q.bold = Math.max(q.bold, 0.6); if (f < 3 || f > 75 || Math.abs(o.y - head.y) > 4) continue;
    const same = Math.cos(o.a - head.a), loose = o.player || o.wreck; if (!q.bus && !loose && o.road !== false) continue; if (!loose && q.bold > 0) continue; // tramwaj ma pierwszeństwo przed autami
    if (q.bus && (loose || same > 0.3) && q.shift < 1) { // co stoi na mojej trasie, także za zakrętem
      const oc = Math.cos(o.a), os = Math.sin(o.a), hit = way.find(([, P]) => { const x = P[0] - o.x, z = P[1] - o.z; return Math.abs(x * oc + z * os) < o.len / 2 + 1.5 && Math.abs(z * oc - x * os) < 3.2; }); if (hit) { const v = safe(hit[0] - 9, 6, Math.max(0, o.v * same) * 0.9); if (v < want) { want = v; who = 1; } }
    }
    if (Math.abs(l) > (loose ? 3.8 : same > 0.6 ? 2.9 : same < -0.6 ? 0.8 : 4) || (!loose && Math.abs(same) <= 0.6 && f > 26)) continue;
    const free = f - head.len / 2 - (o.player ? 2.4 : o.len / 2) - 3, v = safe(free, 7, Math.max(0, o.v * same) * 0.9); if (v < want) { want = v; who = 1; }
  }
  if (who && q.v < 0.6) { q.wait += dt; if (q.wait > 8 && gap < 60 && plan > c.at[q.k] + 0.4 && q.k < c.at.length - 1) { q.k++; q.stay = 0; } if (q.wait > (q.bus ? 20 : 60)) { q.bold = 3; q.wait = 0; } } // stojąc w kolejce, wóz obsługuje przystanek i omija ten, który ma przerwę
  else q.wait = 0; q.bold -= dt; if (q.bus) q.shift += Math.max(-2.4 * dt, Math.min(3.4 * dt, (q.bold > 0 ? 5.8 : 0) - q.shift));
  q.brake = want < q.v - 0.4 || q.v < 0.2; q.v = Math.max(0, q.v + Math.max(-(want < q.v - 5 ? 13 : 7) * dt, Math.min(2.8 * dt, want - q.v))); q.d = Math.min(c.len, q.d + q.v * dt); q.late = plan - q.d;
}
/** Pojazdy w pobliżu podanych punktów: człony z położeniem, kierunkiem i prędkością. now: zegar świateł, others: auta i gracze. */
export function rolling(t, day, pts, now = t, others = []) {
  if (!data) return [];
  const near = (x, z, r) => pts.some(p => Math.hypot(x - p[0], z - p[1]) < r), jump = lastT === null || t < lastT || t - lastT > 3, dt = jump ? 0 : t - lastT; lastT = t;
  if (jump) nextScan = 0;
  if (t >= nextScan || t < nextScan - 5) {
    nextScan = t + 1.5; const seen = new Set();
    for (const r of data.runs) for (const t0 of r.days[day]) {
      if (t < t0 - 20 || t > t0 + r.times.at(-1) + 20) continue; const [x, z] = on(r.path, travelled(r, t - t0)); if (!near(x, z, NEAR + 200)) continue;
      const k = `${r.line}|${r.head}|${t0}|${r.at.length}|${r.path.len | 0}`; seen.add(k); if (!live.has(k)) { const K = SKLAD[r.kind]; live.set(k, { id: ++serial, r, t0, K, cars: box(K, false) }); }
    }
    for (const c of chains(day)) {
      if (t < c.times[0] || t > c.times.at(-1)) continue; const old = live.get(c.id), [x, z] = old ? [old.cars[0].x, old.cars[0].z] : where(c, travelled(c, t)); if (!near(x, z, NEAR + (old ? 260 : 150))) continue; seen.add(c.id); if (old) continue;
      const q = { id: ++serial, c, K: c.K, bus: c.kind === 'bus', lead: c.kind === 'bus' ? 2 : long(c.K) / 2, r: { kind: c.kind, line: '', head: '' }, brig: c.brig, t0: c.seed * 60, cars: box(c.K, c.kind === 'bus') }; for (const o of q.cars) o.own = q;
      sync(q, t); for (let i = 0; i < 4 && [...live.values()].some(o => o.c && o.cars.some(a => q.cars.some(b => Math.hypot(a.x - b.x, a.z - b.z) < (a.len + b.len) / 2 && Math.cos(a.a - b.a) > 0.6 && Math.abs(-(a.x - b.x) * Math.sin(b.a) + (a.z - b.z) * Math.cos(b.a)) < 3))); i++) { q.d = Math.max(0, q.d - long(c.K) - 4); q.v = 0; q.k = 0; while (q.k < c.at.length - 1 && c.at[q.k] <= q.d + 0.7) q.k++; place(q); } // zajęte miejsce: ustaw się w kolejce
      live.set(c.id, q);
    }
    for (const k of live.keys()) if (!seen.has(k)) live.delete(k);
  }
  const out = [...live.values()], lines = out.filter(q => q.c);
  if (jump) lines.forEach(q => sync(q, t)); else {
    const n = Math.min(40, Math.ceil(dt / 0.1)), all = [...others, ...lines.flatMap(q => q.cars)];
    for (let i = 1; i <= n; i++) for (const q of lines) { drive(q, t - dt + dt * i / n, dt / n, now - dt + dt * i / n, all); place(q, q.v * dt / n); }
  }
  for (const q of lines) { const [, line, head] = nameAt(q.c, t); q.r.line = line; q.r.head = head; if (Math.abs(q.late) > 3600 && !near(q.cars[0].x, q.cars[0].z, 260)) sync(q, t); }
  for (const q of out) if (!q.c) { const { r, K } = q, s = travelled(r, t - q.t0); q.v = (travelled(r, t - q.t0 + 0.1) - travelled(r, t - q.t0 - 0.1)) / 0.2; lay(q, s + long(K) / 2, r.path.len, d => on(r.path, d), 0.12); }
  return out;
}
/** Człony autobusów, które widzą auta miejskie. */
export const buses = () => bodies.filter(b => b.road);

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
export function strike(x, y, z, r, rails = false) {
  let best = null;
  for (const b of bodies) {
    if (rails && b.road) continue; // autobus jedzie jak auto, a nie jak tramwaj
    const dx = x - b.x, dz = z - b.z; if (Math.abs(dx) + Math.abs(dz) > b.len + 12 || y > b.y + b.h || y < b.y - 2.5) continue;
    const c = Math.cos(b.a), s = Math.sin(b.a), u = dx * c + dz * s, v = -dx * s + dz * c, ex = b.len / 2, ez = b.w / 2, qu = Math.max(-ex, Math.min(ex, u)), qv = Math.max(-ez, Math.min(ez, v));
    let nu = u - qu, nv = v - qv, d = Math.hypot(nu, nv), deep = r - d;
    if (d < 1e-6) { const a = ex - Math.abs(u), e = ez - Math.abs(v); if (a < e) { nu = Math.sign(u) || 1; nv = 0; deep = a + r; } else { nu = 0; nv = Math.sign(v) || 1; deep = e + r; } } else { nu /= d; nv /= d; }
    if (deep > 0 && (!best || deep > best.deep)) best = { deep, nx: nu * c - nv * s, nz: nu * s + nv * c, vx: b.v * c, vz: b.v * s };
  }
  return best;
}
