// Ruch uliczny: auta jeżdżą prawą stroną po prawdziwych ulicach, stają na światłach i dają się rozbić. Bez DOM i three.js.
import { bridge, dno, height, outside, touch } from './miasto.js';
import { buses, strike } from './ruch.js';

/** Rodzaje aut: plik modelu, częstość, masa, długość i szerokość bryły w jednostkach gry. */
export const RODZAJE = [
  { body: 'sedan', n: 5, m: 1.5, len: 9.2, w: 3.6 }, { body: 'kombi', n: 5, m: 1.6, len: 9.3, w: 3.6 }, { body: 'hatchback', n: 7, m: 1.3, len: 8.2, w: 3.5 }, { body: 'suv', n: 5, m: 1.9, len: 9, w: 3.8 }, { body: 'van', n: 2.5, m: 2.6, len: 10.4, w: 4 },
  { body: 'sedan', n: 1, m: 1.5, len: 9.2, w: 3.6, taxi: true }, { body: 'kombi', n: 0.5, m: 1.6, len: 9.3, w: 3.6, police: true }, { body: 'hatchback', n: 1, m: 1.3, len: 8.2, w: 3.5, firma: 'Uber' }, { body: 'sedan', n: 0.8, m: 1.5, len: 9.2, w: 3.6, firma: 'Uber' }, { skuter: true, rower: true, n: 2, m: 0.2, len: 3.6, w: 1.3, max: 12.5, firma: 'Glovo' }, { skuter: true, n: 1.4, max: 25, m: 0.35, len: 3.8, w: 1.4, firma: 'Glovo' }, { file: 'garbage-truck', n: 0.4, m: 4.5, len: 10.5, w: 4.4 },
];
/** Rodzaj auta stojącego przy krawężniku; ta sama reguła rysuje je i pozwala rozbić. */
export const parkedKind = p => RODZAJE[[0, 1, 2, 2, 3, 1, 2, 4][Math.floor(p[3] * 4231) % 8]];
export const LAKIERY = ['#e4e4e0', '#15171a', '#8f1a1c', '#20406c', '#5d646b', '#aeb3b8', '#2f3b33', '#7a7468'];
const NEAR = 240, FAR = 620, GONE = 760, C = 200, RED = u => u >= 9; // żółte też zatrzymuje
const wrap = d => Math.atan2(Math.sin(d), Math.cos(d)), key = (x, z) => Math.floor(x / C) * 65536 + Math.floor(z / C);
let net = null;

export async function loadDrogi(read = () => fetch(new URL('../miasto/drogi.json', import.meta.url), { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(`Drogi: ${r.status}`); return r.json(); })) {
  if (net) return; const d = await read(), out = Array.from({ length: d.n }, () => []), grid = new Map();
  const edges = d.e.map(([a, b, w, one, kmh, br, q, lights, rank = 2, law = 50, marks = [0, 0], naw = 0], id) => {
    const p = []; let x = 0, z = 0, len = 0; for (let i = 0; i < q.length; i += 2) { x += q[i]; z += q[i + 1]; p.push([x / 5, z / 5]); if (i) len += Math.hypot(q[i] / 5, q[i + 1] / 5); }
    const e = { id, a, b, w, one, v: kmh / 1.8, br, p, len, lights, rank, law, marks, naw }; out[a].push([e, 1]); if (!one) out[b].push([e, -1]);
    const seen = new Set(); for (const c of p) { const k = key(...c); if (!seen.has(k)) { seen.add(k); grid.has(k) ? grid.get(k).push(e) : grid.set(k, [e]); } } return e;
  });
  net = { edges, out, grid }; slepe();
}
/** Kierunek odcinka przy wjeździe (z początku) i przy wyjeździe (z końca), z ostatnich kilku metrów. */
const kierunek = (e, d, koniec) => { const p = e.p, n = p.length, od = (d > 0) === koniec, a = od ? p[n - 1] : p[0]; let q = a; for (let i = 1; i < n; i++) { q = od ? p[n - 1 - i] : p[i]; if (Math.hypot(q[0] - a[0], q[1] - a[1]) > 6) break; } return koniec ? Math.atan2(a[1] - q[1], a[0] - q[0]) : Math.atan2(q[1] - a[1], q[0] - a[0]); };
/** Zaznacza kierunki, z których nie da się wyjechać bez zawracania: ruch uliczny w nie nie wjeżdża. */
function slepe() {
  const { edges, out } = net, ile = new Int32Array(edges.length * 2), wej = out.map(() => []), nr = (e, d) => e.id * 2 + (d > 0 ? 0 : 1), lista = []; for (const e of edges) { e.slep = [false, !!e.one]; e.kat = [[kierunek(e, 1, false), kierunek(e, 1, true)], [kierunek(e, -1, false), kierunek(e, -1, true)]]; wej[e.b].push([e, 1]); if (!e.one) wej[e.a].push([e, -1]); }
  const da = (e, d, q, k) => q !== e && Math.abs(wrap(q.kat[k > 0 ? 0 : 1][0] - e.kat[d > 0 ? 0 : 1][1])) < 2.7;
  wej.forEach((w, n) => { for (const [e, d] of w) { ile[nr(e, d)] = out[n].filter(([q, k]) => da(e, d, q, k)).length; if (!ile[nr(e, d)]) lista.push([e, d]); } });
  while (lista.length) { const [q, k] = lista.pop(); q.slep[k > 0 ? 0 : 1] = true; for (const [e, d] of wej[k > 0 ? q.a : q.b]) if (da(e, d, q, k) && --ile[nr(e, d)] === 0) lista.push([e, d]); }
}
export const drogi = () => net;

/** Odcinek ulicy pod autem: kierunek jazdy, droga od początku, odsunięcie od osi i ile zostało do skrzyżowania. */
export function drogaPod(x, z, a, was = null, y = null) {
  if (!net) return null; let best = null; const seen = new Set();
  const test = (e, bonus) => { if (seen.has(e)) return; seen.add(e); let run = 0; for (let i = 1; i < e.p.length; i++) { const [ax, az] = e.p[i - 1], dx = e.p[i][0] - ax, dz = e.p[i][1] - az, l = Math.hypot(dx, dz) || 1e-6, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (l * l))), d = Math.hypot(ax + dx * u - x, az + dz * u - z), k = (dx * Math.cos(a) + dz * Math.sin(a)) / l;
    if (d < e.w / 2 + 1 && Math.abs(k) > 0.75 && (!best || d - bonus < best.d)) { const dir = k > 0 ? 1 : -1, s = run + u * l; best = { e, dir, d: d - bonus, s: dir > 0 ? s : e.len - s, off: ((x - ax) * -dz + (z - az) * dx) / l * dir }; } run += l; } };
  if (was) { test(was.e, 3); if (best && best.s > 1 && best.s < best.e.len - 1) return finish(best); for (const [e] of [...net.out[was.e.a], ...net.out[was.e.b]]) test(e, 1); if (best) return finish(best); }
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const e of net.grid.get(key(x + i * C, z + j * C)) ?? []) if (!e.br || y === null || bridge(x, z, y + 2)) test(e, 0);
  return best && finish(best);
}
const finish = b => { b.left = b.e.len - b.s; b.node = b.dir > 0 ? b.e.b : b.e.a; b.mark = b.e.marks[b.dir > 0 ? 1 : 0]; b.stop = b.mark === 2; return b; };
export const czerwone = (now, g) => RED((now + g * 12) % 24);
export const lanes = e => Math.max(1, Math.round((e.one ? e.w : e.w / 2) / 6.8));
const pasOff = (e, n) => { const L = lanes(e); n = Math.max(0, Math.min(n, L - 1)); return e.one ? (n + 0.5 - L / 2) * e.w / L : L === 1 ? Math.max(e.w / 4, Math.min(e.w / 2 - 1.4, 2.4)) : (n + 0.5) * e.w / 2 / L; };
/** Środek pasa na całej długości odcinka: oś ulicy odsunięta w prawo od kierunku jazdy, bez pętelek po wewnętrznej. Punkty: x, z, droga po osi, droga po pasie. */
export function lane(e, dir, n) {
  const nr = Math.max(0, Math.min(n, lanes(e) - 1)) + (dir > 0 ? 0 : 8), pasy = e.pasy ??= []; if (pasy[nr]) return pasy[nr];
  const off = pasOff(e, n), p = []; for (const q of dir > 0 ? e.p : [...e.p].reverse()) { const l = p.at(-1), d = l ? Math.hypot(q[0] - l[0], q[1] - l[1]) : 0; if (!l || d > 0.05) p.push([q[0], q[1], l ? l[2] + d : 0]); } if (p.length < 2) p.push([p[0][0] + 0.1, p[0][1], 0.1]);
  const N = []; for (let i = 1; i < p.length; i++) { const l = p[i][2] - p[i - 1][2]; N.push([-(p[i][1] - p[i - 1][1]) / l, (p[i][0] - p[i - 1][0]) / l]); }
  let o = p.map((q, i) => { const a = N[Math.max(0, i - 1)], b = N[Math.min(N.length - 1, i)], k = off / Math.max(0.6, 1 + a[0] * b[0] + a[1] * b[1]); return [q[0] + (a[0] + b[0]) * k, q[1] + (a[1] + b[1]) * k, q[2], b]; });
  for (let zle = true, k = 0; zle && o.length > 2 && k < 40; k++) { zle = false; for (let i = 1; i < o.length; i++) { const a = o[i - 1], b = o[i]; if ((b[0] - a[0]) * a[3][1] - (b[1] - a[1]) * a[3][0] > 0.02) continue; zle = true; if (i === 1) o.splice(1, 1); else if (i === o.length - 1) o.splice(i - 1, 1); else o.splice(i - 1, 2, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, b[3]]); break; } }
  let s = 0; return pasy[nr] = o.map((q, i) => { if (i) s += Math.hypot(q[0] - o[i - 1][0], q[1] - o[i - 1][1]); return [q[0], q[1], q[2], s]; });
}
/** Połączenie dwóch pasów: ile uciąć z końca pierwszego i z początku drugiego (po pasie) oraz punkty łuku pomiędzy. */
function zlacz(a, b) {
  const T = a.at(-1), A = b[0], la = T[3], lb = b.at(-1)[3], ma = Math.min(la - 1, 34), mb = Math.min(lb * 0.5, 34), wzdluz = (l, k) => { let q = l.at(k ? -1 : 0); const z = q; for (let i = 1; i < l.length; i++) { q = k ? l[l.length - 1 - i] : l[i]; if (Math.abs(q[3] - z[3]) > 6) break; } return k ? Math.atan2(z[1] - q[1], z[0] - q[0]) : Math.atan2(q[1] - z[1], q[0] - z[0]); };
  const h = wzdluz(a, true), g = wzdluz(b, false), t = wrap(g - h), ch = Math.cos(h), sh = Math.sin(h), cg = Math.cos(g), sg = Math.sin(g), dx = A[0] - T[0], dz = A[1] - T[1], k = Math.sin(t);
  if (Math.abs(t) > 0.25 && Math.abs(t) < 2.75) { const ta = (dx * sg - dz * cg) / k, tb = (dx * sh - dz * ch) / k; // proste pasów przecinają się: łuk styczny do obu
    if (ta > 1 - ma && tb < mb - 1 && ta < 45 && tb > -45) { const X = T[0] + ch * ta, Z = T[1] + sh * ta, r = Math.min((t > 0 ? 8 : 15) * Math.tan(Math.abs(t) / 2), 20, ma + ta, mb - tb), o = []; for (let i = 0; i <= 6; i++) { const u = i / 6, p = (1 - u) ** 2, q = 2 * u * (1 - u), w = u * u; o.push([p * (X - ch * r) + q * X + w * (X + cg * r), p * (Z - sh * r) + q * Z + w * (Z + sg * r)]); } return { a: Math.max(0, r - ta), b: Math.max(0, tb + r), o, t }; } }
  if (Math.abs(t) >= 2.2) { const ua = Math.min(ma, 6), ub = Math.min(mb, 6), P = [T[0] - ch * ua, T[1] - sh * ua], Q = [A[0] + cg * ub, A[1] + sg * ub], o = [], m = 16; for (let i = 0; i <= 10; i++) { const u = i / 10, p = (1 - u) ** 3, q = 3 * u * (1 - u) ** 2, f = 3 * u * u * (1 - u), j = u ** 3; o.push([p * P[0] + q * (P[0] + ch * m) + f * (Q[0] - cg * m) + j * Q[0], p * P[1] + q * (P[1] + sh * m) + f * (Q[1] - sg * m) + j * Q[1]]); } return { a: ua, b: ub, o, t }; }
  const bok = Math.abs(dz * ch - dx * sh), r = Math.max(1, Math.min(30, 5 * bok - (dx * ch + dz * sh) / 2)); return { a: Math.min(ma, r), b: Math.min(mb, r), o: [], t }; // na wprost: łagodne przejście na sąsiedni tor
}
const KROK = 2, OKNO = 6, WAGI = Array.from({ length: OKNO + 1 }, (_, n) => { const w = Array.from({ length: n + 1 }, (_, i) => Math.exp(-((i * KROK) ** 2) / 40)), s = w[0] + 2 * w.slice(1).reduce((a, b) => a + b, 0); return w.map(v => v / s); }), BOK = 6.5, HAM = 5;
/** Gładki tor: łamana próbkowana co metr i wygładzona, więc krzywizna zmienia się płynnie. path: x, z, droga, dozwolona prędkość, kierunek. */
export const nowyTor = (path = []) => ({ path, sur: [], od: 0, n: 0, kon: null, rest: 0, znaki: [], bok: BOK, ham: HAM });
function dopisz(t, x, z, v) {
  const P = t.path, l = P.at(-1); if (!l) { P.push([x, z, 0, v, 0]); return; } const dx = x - l[0], dz = z - l[1], d = Math.hypot(dx, dz); if (d < 0.02) return; const a = Math.atan2(dz, dx); P.push([x, z, l[2] + d, v, a]); if (P.length < 3) { l[4] = a; return; }
  const k = Math.abs(wrap(a - l[4])) / d; l[3] = Math.min(l[3], Math.max(4, Math.sqrt(t.bok / Math.max(k, 1e-4)))); for (let i = P.length - 1; i > 0; i--) { const m = Math.sqrt(P[i][3] ** 2 + 2 * t.ham * (P[i][2] - P[i - 1][2])); if (P[i - 1][3] > m) P[i - 1][3] = m; else if (i < P.length - 2) break; } // przed zakrętem zwalnia zawczasu
}
function gladz(t, koniec) {
  const S = t.sur; while (t.n < t.od + S.length - (koniec ? 0 : OKNO)) { const j = t.n - t.od, w = Math.min(OKNO, j, S.length - 1 - j), W = WAGI[w]; let x = S[j][0] * W[0], z = S[j][1] * W[0]; for (let i = 1; i <= w; i++) { x += (S[j - i][0] + S[j + i][0]) * W[i]; z += (S[j - i][1] + S[j + i][1]) * W[i]; } dopisz(t, x, z, S[j][2]); t.n++; while (t.znaki.length && t.znaki[0][0] < t.n) t.znaki.shift()[1](t.path.at(-1)[2]); }
  if (koniec) while (t.znaki.length) t.znaki.shift()[1](t.path.at(-1)[2]); if (S.length > 80) { const k = t.n - t.od - OKNO; if (k > 0) { S.splice(0, k); t.od += k; } }
}
/** Dokłada punkt łamanej; znak: funkcja, która dostanie drogę tego miejsca na gładkim torze. */
function punktToru(t, x, z, v, znak = null) {
  if (!t.kon) { t.kon = [x, z]; t.sur.push([x, z, v]); } else { const [X, Z] = t.kon, d = Math.hypot(x - X, z - Z); if (d > 1e-4) { let u = KROK - t.rest; for (; u <= d; u += KROK) t.sur.push([X + (x - X) * u / d, Z + (z - Z) * u / d, v]); t.rest = d - u + KROK; t.kon = [x, z]; } }
  if (znak) t.znaki.push([t.od + t.sur.length - 1, znak]);
}
/** Miejsce na pasie w odległości s: x, z, droga po osi, droga po pasie, prędkość. */
const naPasie = (l, s) => { let i = 1; while (i < l.length - 1 && l[i][3] < s) i++; const p = l[i - 1], q = l[i], u = Math.max(0, Math.min(1, (s - p[3]) / (q[3] - p[3] || 1))); return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u, s, q[4]]; };
/** Dokłada pas (od miejsca od do miejsca po) i łączy go łukiem z tym, co już jest. znaki: [droga po osi, funkcja]; koniec i poczatek: znaki na granicach łuku. Ostatni kawałek czeka w ogonie na dalszy ciąg. */
export function dolacz(t, pas, v, { od = 0, po = 1e9, znaki = [], koniec = null, poczatek = null } = {}) {
  let O = t.ogon, os = 0; po = Math.min(po, pas.at(-1)[3]); const daj = (x, z, v) => { const l = O.at(-1), d = Math.hypot(x - l[0], z - l[1]); if (d > 1e-3) O.push([x, z, l[2] + d, l[3] + d, v]); };
  if (O) { const Z = zlacz(O, pas), b = O.at(-1)[3] - Z.a, K = naPasie(O, b); while (O.length && O.at(-1)[3] >= b) O.pop(); O.push(K); if (koniec) t.znOgon.push([K[2], koniec]); const w = Math.min(v, K[4]); for (const p of Z.o) daj(p[0], p[1], w); od = Math.min(Z.b, po); const P = naPasie(pas, od); daj(P[0], P[1], w); os = O.at(-1)[2] - P[2]; }
  else { const P = naPasie(pas, od); O = t.ogon = [[P[0], P[1], 0, 0, v]]; t.znOgon = []; os = -P[2]; }
  const s0 = O.at(-1)[2]; if (poczatek) t.znOgon.push([s0, poczatek]); for (const [s, f] of znaki) t.znOgon.push([Math.max(s0, s + os), f]); for (const p of pas) if (p[3] > od && p[3] < po) daj(p[0], p[1], v); { const P = naPasie(pas, po); daj(P[0], P[1], v); }
  wypchnij(t, 40);
}
function wypchnij(t, zapas) {
  const O = t.ogon, b = O.at(-1)[3] - zapas; if (O.length < 2 || b < O[0][3] || (zapas && b < O[0][3] + 6)) return; const K = naPasie(O, b), Z = t.znOgon.sort((p, q) => p[0] - q[0]); let k = 0, i = 0;
  const idz = q => { const p = t.kon ? [...t.kon, t.konOs] : [O[0][0], O[0][1], O[0][2]]; while (k < Z.length && Z[k][0] <= q[2] + 1e-6) { const u = q[2] > p[2] ? Math.max(0, Math.min(1, (Z[k][0] - p[2]) / (q[2] - p[2]))) : 1; punktToru(t, p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, q[4], Z[k++][1]); } punktToru(t, q[0], q[1], q[4]); t.konOs = q[2]; };
  while (i < O.length && O[i][3] <= b) idz(O[i++]); if (zapas) idz(K); t.znOgon = Z.slice(k); t.ogon = [K, ...O.slice(i).filter(q => q[3] > b + 1e-3)]; gladz(t, false);
}
/** Koniec trasy: oddaje resztę ogona. */
export function domknij(t) { if (t.ogon) { wypchnij(t, 0); while (t.znOgon.length) punktToru(t, ...t.kon, t.ogon[0][4], t.znOgon.shift()[1]); } gladz(t, true); }
/** Punkt toru na drodze s, bez załamań między próbkami; i: wskazówka, skąd szukać. */
export function naTorze(P, s, i = 1) {
  i = Math.max(1, Math.min(i, P.length - 2)); if (P.length < 3) return { x: P[0][0], z: P[0][1], a: P[0][4], v: P[0][3], i: 1 }; while (i > 1 && (P[i - 1][2] + P[i][2]) / 2 > s) i--; while (i < P.length - 2 && (P[i][2] + P[i + 1][2]) / 2 < s) i++;
  const A = P[i - 1], B = P[i], C = P[i + 1], p = (A[2] + B[2]) / 2, q = (B[2] + C[2]) / 2, u = (s - p) / (q - p); if (u < 0 || u > 1) { const [D, E] = u < 0 ? [A, B] : [B, C], w = (s - D[2]) / (E[2] - D[2]); return { x: D[0] + (E[0] - D[0]) * w, z: D[1] + (E[1] - D[1]) * w, a: E[4], v: D[3], i }; }
  const f = (1 - u) ** 2 / 2, h = u * u / 2, g = 1 - f - h; return { x: A[0] * f + B[0] * g + C[0] * h, z: A[1] * f + B[1] * g + C[1] * h, a: B[4] + wrap(C[4] - B[4]) * u, v: A[3] * f + B[3] * g + C[3] * h, i };
}

export function createTraffic(rng = Math.random, count = 40) {
  const cars = [], events = []; let tempo = 1, id = 0, tick = 0; const total = RODZAJE.reduce((a, r) => a + r.n, 0);
  const pick = () => { let r = rng() * total; for (const k of RODZAJE) if ((r -= k.n) <= 0) return k; return RODZAJE[0]; };
  /** Czy z pasa n wolno skręcić w stronę side: w lewo z lewego, w prawo z prawego. */
  const zPasa = (e, n, side) => { const L = lanes(e); return L === 1 || (side > 0.45 ? (n >= L - 1 ? 1 : e.rank === 8 ? 0.3 : 0) : side < -0.45 ? (n === 0 ? 1 : 0) : 1); };
  /** Dokłada kolejny odcinek trasy i łączy go z poprzednim gładkim łukiem. */
  function extend(c) {
    const [e, dir] = c.on, node = dir > 0 ? e.b : e.a, L = lanes(e), h = e.kat[dir > 0 ? 0 : 1][1]; if (c.kres) return false;
    const all = net.out[node].filter(q => q[0] !== e), zle = all.map(([q, d]) => { const t = wrap(q.kat[d > 0 ? 0 : 1][0] - h); return [t, Math.abs(t) > 2.7 || q.slep[d > 0 ? 0 : 1]]; }); if (!all.length || (zle.every(z => z[1]) && !e.one)) { if (e.one || all.length) { if (!all.length) { c.kres = true; domknij(c.tor); return true; } } else { all.push([e, -dir]); zle.push([Math.PI, true]); } }
    let w = all.map(([q], i) => { const [t, bad] = zle[i]; return bad ? 0 : (Math.abs(t) > 1.95 ? 0.02 : Math.abs(t) < 0.5 ? 3 : 1) * q.w * zPasa(e, c.lane, t); }), sum = w.reduce((a, b) => a + b, 0); if (!sum) { w = zle.map(([t, bad]) => (bad ? 1e-3 : 1) / (0.2 + Math.abs(t))); sum = w.reduce((a, b) => a + b, 0); }
    let r = rng() * sum, i = 0; while (i < w.length - 1 && (r -= w[i]) > 0) i++; while (!w[i]) i--;
    const [n, d] = all[i], side = zle[i][0], M = lanes(n), cross = net.out[node].length > 2, exit = e.rank === 8 && n.rank !== 8;
    let nowy = side > 0.45 ? M - 1 - Math.min(M - 1, L - 1 - c.lane) : side < -0.45 ? Math.min(M - 1, c.lane) : 0; if (Math.abs(side) <= 0.45) { const T = c.tor.ogon.at(-1), nx = -Math.sin(h), nz = Math.cos(h); let best = 1e9; for (let k = 0; k < M; k++) { const A = lane(n, d, k)[0], b = Math.abs((A[0] - T[0]) * nx + (A[1] - T[1]) * nz); if (b < best) { best = b; nowy = k; } } } // na wprost trzyma się swojego toru
    let G = null, S = null; if ((cross && Math.abs(side) > 0.45 && e.rank !== 8 && n.rank !== 8) || exit) S = [1e9, 1e9, exit ? 1 : Math.sign(side)];
    if (cross) {
      const mark = e.marks[dir > 0 ? 1 : 0], lamp = e.lights.some(l => l[1] === dir && e.len - l[0] < 60), szer = Math.max(...net.out[node].map(k => (k[0] === e ? 0 : k[0].w))) / 2 + 3; c.odLamp = lamp ? 0 : (c.odLamp ?? 999) + e.len;
      G = { s: 0, end: 1e9, node, e, out: n, h, side: Math.abs(side) < 0.45 ? 0 : Math.sign(side), stop: mark === 2, mark, lamp: lamp || c.odLamp < 60 }; c.tor.znOgon.push([c.tor.ogon.at(-1)[2] - Math.min(szer, Math.max(e.len * 0.6, 4)), s => { G.s = s - c.kind.len / 2 - 0.6; c.gates.push(G); }]);
    }
    jedz(c, n, d, nowy, { koniec: s => { if (S) { S[0] = s - 58; c.turns.push(S); } }, poczatek: s => { if (S) S[1] = s + 4; if (G) G.end = s + c.kind.len / 2; } }); return true;
  }
  /** Wjazd na odcinek pasem n. */
  function jedz(c, e, d, n, co) { c.on = [e, d]; c.lane = n; dolacz(c.tor, lane(e, d, n), e.v, { ...co, znaki: e.lights.filter(l => l[1] === d).map(([s, , g]) => [s - 3, S => c.stops.push([S, g])]) }); }
  /** Ustawia auto na torze: przednia oś jedzie po torze, tylna idzie za nią, więc bez jazdy auto się nie obraca ani nie przesuwa. */
  function place(c, dt, first) {
    const P = c.path, os = c.kind.len * 0.29, q = naTorze(P, c.d + os, c.i ?? 1); c.i = q.i; if (c.i > 40) { P.splice(0, 30); c.i -= 30; } const fi = q.a + Math.atan(c.sk), n = q.a; if (first) c.a = n; else c.a = wrap(c.a + c.v * Math.sin(wrap(fi - c.a)) / (os * 2) * dt);
    const X = q.x - Math.sin(n) * c.shift, Z = q.z + Math.cos(n) * c.shift, cs = Math.cos(c.a), sn = Math.sin(c.a); c.x = X - cs * os; c.z = Z - sn * os;
    const x2 = X - cs * os * 2, z2 = Z - sn * os * 2, top = (x, z, y) => { const g = height(x, z); return Math.max(g, bridge(x, z, first && c.on[0].br ? 1e9 : Math.max(g, y))?.y ?? -1e9); }, yp = c.yp = top(X, Z, c.yp), yt = c.yt = top(x2, z2, c.yt), g = (yp + yt) / 2;
    if (first || Math.abs(g - c.y) > 4) { c.y = g; c.py = 0; return; } const slope = Math.abs(yp - yt) < os ? (yp - yt) / (os * 2) * c.v : 0; c.py += (slope + (g - c.y) * 7 - c.py) * Math.min(1, dt * 18); c.y += c.py * dt; // zawieszenie: na załamaniu drogi i przy wjeździe na most nie podskakuje
  }
  function spawn(pts, near) {
    const p = pts[Math.floor(rng() * pts.length)], a = rng() * 6.283, r = near + (FAR - near) * Math.sqrt(rng()), list = net.grid.get(key(p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r)); if (!list) return;
    const e = list[Math.floor(rng() * list.length)]; if (e.len < 24 || rng() > e.w / 18) return;
    let dir = e.one || rng() < 0.5 ? 1 : -1; if (e.slep[dir > 0 ? 0 : 1]) dir = -dir; if (e.slep[dir > 0 ? 0 : 1]) return; // nikt nie zaczyna w ślepej uliczce
    const c = { id: ++id, kind: pick(), tint: Math.floor(rng() * 8), lane: 0, path: [], stops: [], turns: [], gates: [], turn: 0, hold: 0, v: 0, acc: 0, y: 0, a: 0, shift: 0, sk: 0, py: 0, yp: -1e9, yt: -1e9, wait: 0, bold: 0, hot: 0, wreck: false, vx: 0, vz: 0, vy: 0, w: 0, tilt: 0 }, n = Math.floor(rng() * lanes(e)), pas = lane(e, dir, n);
    c.tor = nowyTor(c.path); if (c.kind.rower) c.shift = 1.7; jedz(c, e, dir, n, { od: rng() * Math.min(pas.at(-1)[3] * 0.5, 200) }); for (let i = 0; i < 40 && (c.path.at(-1)?.[2] ?? 0) < 60; i++) if (!extend(c)) break; if (c.path.length < 6) return; c.d = c.kind.len / 2; place(c, 0, true);
    if (outside(c.x, c.z) || pts.some(q => Math.hypot(q[0] - c.x, q[1] - c.z) < near) || cars.some(o => Math.hypot(o.x - c.x, o.z - c.z) < 26) || buses().some(o => Math.hypot(o.x - c.x, o.z - c.z) < 30)) return; c.v = Math.min(e.v * 0.6, naTorze(c.path, c.d, 1).v * 0.8, c.kind.max ?? 99); cars.push(c);
  }
  /** Jak szybko wolno jechać, żeby zdążyć zahamować na odcinku d. */
  const safe = (d, v = 0) => Math.sqrt(v * v + 2 * HAM * Math.max(0, d));
  /** Dojeżdżanie do przeszkody (model IDM): przyspieszenie przy odstępie gap, gdy ona jedzie u; s0: odstęp na postoju, T: odstęp w sekundach. */
  const idm = (v, v0, gap, u, s0, T) => { const s = s0 + Math.max(0, v * T + v * (v - u) / 9.5); return RUSZ * (1 - (v / Math.max(v0, 1)) ** 4 - (s / Math.max(gap, 0.4)) ** 2); }, RUSZ = 4.6;
  /** Kto ma pierwszeństwo: 1 – on, 0 – równorzędnie, -1 – ja. Znaki, potem ronda i rangi ulic. */
  const rule = (m, o) => { if (m.lamp || o.lamp) return 0; const a = m.e.rank === 8 ? 9 : m.mark ? -1 : m.e.rank, b = o.e.rank === 8 ? 9 : o.mark ? -1 : o.e.rank; return Math.sign(b - a); };
  /** Czy przed skrzyżowaniem trzeba komuś ustąpić. */
  function giveWay(c, m) {
    const need = c.hold > 12 ? 1 : c.hold > 6 ? 1.7 : 2.7;
    for (const o of [...cars, ...drivers]) {
      if (o === c || o.wreck || !o.gates) continue; const q = o.gates.find(k => k.node === m.node && o.d < k.end); if (!q || q.e === m.e || Math.abs(o.y - c.y) > 5) continue;
      const inside = o.d > q.s + 0.6, eta = inside ? 0 : (q.s - o.d) / Math.max(o.v, 3); if (eta > need || (!inside && o.v < 1.2)) continue;
      const from = wrap(q.h - m.h), facing = Math.abs(from) > 2.4, right = from < -0.6 && from > -2.4, same = q.out && q.out === m.out;
      if (!same && (m.side > 0 || (q.side > 0 && q.out) || (facing && m.side >= 0 && q.side >= 0))) continue; // tory się nie przecinają
      const r = rule(m, q); if (r > 0) return true; if (r < 0) { if (inside && o.v > 0.5) return true; continue; }
      if (m.lamp || q.lamp) { if (facing && m.side < 0 && q.side >= 0) return true; continue; }
      if (inside && o.v > 0.5) return true; if (c.hold > 3 + c.id % 5) continue; // pat: w końcu ktoś rusza
      if (right || (facing && m.side < 0 && q.side >= 0)) return true;
    }
    return false;
  }
  let drivers = [];
  /** Radiowóz na sygnale jadący z tyłu tą samą ulicą: kierowca zjeżdża na prawo i zwalnia. */
  const syrena = (c, p) => { if (!p.sygnal || Math.abs(p.y - c.y) > 6) return false; const dx = c.x - p.x, dz = c.z - p.z, cs = Math.cos(c.a), sn = Math.sin(c.a), z = dx * cs + dz * sn; return z > -8 && z < 130 && Math.abs(dz * cs - dx * sn) < 16 && Math.cos((p.a ?? 0) - c.a) > 0.5; };
  /** Decyzje kierowcy 30 razy na sekundę: światła, pierwszeństwo, inni na torze. Wynik: przyspieszenie, którego chce (c.chce), i na kogo patrzy (c.widzi). */
  function mysl(c, dt, now, players, wide) {
    const P = c.path, polowa = c.kind.len / 2;
    const K = c.nerve * tempo, limit = naTorze(P, c.d + c.v * 0.35, c.i).v, v = c.v; let v0 = Math.min(c.kind.max ?? 99, limit * K), a = 99;
    const stan = (gap, u = 0, s0 = 1.2, T = 0.5) => { let k = idm(v, v0, gap, u, s0, T); if (s0 < 1.5) k = Math.max(k, -0.6 * v * v / Math.max(gap - 0.8, 0.3) - 0.5); if (k < a) { a = k; return true; } return false; };
    while (c.stops.length && c.stops[0][0] < c.d - 1) c.stops.shift(); for (const S of c.stops) { const u = (now + S[1] * 12) % 24, gap = S[0] - c.d - polowa; if (gap > 100) break; if (!RED(u)) S[2] = undefined; else { S[2] ??= u >= 11 ? gap > v * v / 34 : gap > v * v / 15; if (S[2] && gap > -3) stan(gap); } } // na żółtym raz decyduje: staje albo przejeżdża
    // skrzyżowanie: znak stop, pierwszeństwo i kierunkowskaz
    while (c.gates.length && c.gates[0].end < c.d) c.gates.shift(); while (c.turns.length && c.turns[0][1] < c.d) c.turns.shift(); const G = c.gates.find(k => k.s > c.d - 0.6);
    c.turn = c.turns.length && c.turns[0][0] < c.d ? c.turns[0][2] : c.yield ? 1 : 0; let held = false;
    if (G && G.s - c.d < 60) {
      const gap = G.s - c.d; if ((tick + c.id) % 4 < 2 || c.mustWait === undefined) { if (giveWay(c, G)) c.mustWait = 0.6; else c.mustWait ??= 0; } c.mustWait = Math.max(0, c.mustWait - dt); if (G.stop && !G.lamp && !G.done && gap < 3 && v < 0.6) G.done = true;
      if ((c.mustWait || (G.stop && !G.lamp && !G.done)) && gap > v * v / 18 - 1.2) { stan(gap + 1); held = true; } else if (G.mark === 1 && !G.lamp && !G.stop) v0 = Math.min(v0, safe(gap, 8)); // „ustąp”: dojeżdżaj powoli
    } else c.mustWait = undefined;
    if (c.omija > c.d) v0 = Math.min(v0, 8); if (c.yield && players.some(p => syrena(c, p))) v0 = Math.min(v0, 9); c.hold = held && v < 1 ? c.hold + dt : held ? c.hold : 0; a = Math.min(a, v > v0 ? Math.max(-8, (v0 - v) * 2.2) : RUSZ * (1 - (v / Math.max(v0, 1)) ** 4));
    const cs = Math.cos(c.a), sn = Math.sin(c.a), cel = c.omija > c.d ? -6.8 : c.yield ? 4.6 : c.kind.rower ? 1.7 : 0, dalej = Math.min(75, v * v / 9 + v * 1.3 + 22), okoX = c.x + cs * dalej * 0.4, okoZ = c.z + sn * dalej * 0.4, oko2 = (dalej * 0.75 + 12) ** 2, hw = c.kind.w / 2; let who = null;
    const see = (o, player) => {
      const dx = o.x - okoX, dz = o.z - okoZ; if (dx * dx + dz * dz > oko2 || Math.abs(o.y - c.y) > 4) return;
      if (o.own?.rusza) { const f = (o.x - c.x) * cs + (o.z - c.z) * sn, l = -(o.x - c.x) * sn + (o.z - c.z) * cs, gap = f - polowa - o.len / 2 - 1; if (Math.abs(l) < 9 && Math.cos(o.a - c.a) > 0.7 && gap > -1 && gap < 45 && gap > v * v / 16 - 2 && stan(gap)) who = { bus: true, f }; } // autobus rusza z przystanku: ustąp mu
      const loose = player || o.wreck; let n = -1, naj = 1e9; for (let i = c.i; i < P.length && P[i][2] < c.d + dalej + 6; i += 2) { const q = P[i], d = (q[0] - o.x) ** 2 + (q[1] - o.z) ** 2; if (d < naj) { naj = d; n = i; } } if (n < 0 || naj > 200) return;
      const q = P[n], h = q[4], ch = Math.cos(h), sh = Math.sin(h), ax = o.x - q[0], az = o.z - q[1], s = q[2] + ax * ch + az * sh, przed = s - c.d; if (przed <= 0) return;
      const kat = (o.a ?? 0) - h, ck = Math.cos(kat), sk = Math.abs(Math.sin(kat)), L = player ? 2 * (o.skala ?? 1) : o.kind.len / 2, W = player ? 0.95 * (o.skala ?? 1) : (o.kind.w ?? o.w ?? 4) / 2, e = o.wreck && c.omija > c.d ? 9 : przed / 8, bok = -ax * sh + az * ch - cel - (c.shift - cel) * (1 + e) * Math.exp(-e);
      const prog = ck < -0.7 && !loose ? 1.6 : hw + sk * L + Math.abs(ck) * W + (loose ? 0.5 : 0.3); if (Math.abs(bok) > prog || (!loose && c.bold > 0)) return;
      if (!loose && Math.abs(ck) <= 0.7 && o.v > 1.5 && (przed > polowa + 5 + v * 0.7 || Math.abs(bok + Math.sin(kat) * o.v * Math.min(1.5, Math.max(0, (przed - polowa - W - 3) / Math.max(v, 3)))) > prog + 1.2)) return; // przetnie drogę, zanim dojadę
      if (!loose && ck > 0.7 && (o.x - c.x) * cs + (o.z - c.z) * sn < 0) return;
      if (!loose && przed < 5 && Math.abs(ck) <= 0.7 && o.who === c && c.id < o.id) return; const u = Math.max(0, loose ? o.vx * ch + o.vz * sh : o.v * ck), gap = przed - polowa - Math.abs(ck) * L - sk * W; if (gap < 0.5 && ck > 0.9 && o.v > 1 && !loose && a > -6) { a = -6; who = { o, f: przed }; } else if (stan(gap, u, o.wreck ? 13 : 2.4, 1)) who = { player, wreck: o.wreck, o, f: przed };
    };
    if ((tick + c.id) % 6 === 0) { // przewiduje, czy na skrzyżowaniu tory się nie zejdą; ustępuje ten, kto byłby później
      const t = c.prog ??= Array.from({ length: 7 }, () => ({ x: 0, z: 0 })), vv = Math.max(v, 5); for (let k = 0; k < 7; k++) { const q = naTorze(P, c.d + vv * k * 0.4, c.i); t[k].x = q.x; t[k].z = q.z; } const mx = t[3].x, mz = t[3].z, mr = Math.max(Math.hypot(t[0].x - mx, t[0].z - mz), Math.hypot(t[6].x - mx, t[6].z - mz)); t.x = mx; t.z = mz; t.r = mr; if (c.konf && (c.konf.t -= 3 * dt) <= 0) c.konf = null;
      for (const o of cars) { if (o === c || o.wreck || !o.prog || o.v < 1.5 || o.konf?.o === c || Math.abs(o.y - c.y) > 4) continue; const qx = o.prog.x - mx, qz = o.prog.z - mz, qr = o.prog.r + mr + 5; if (qx * qx + qz * qz > qr * qr) continue; const ex = o.x - c.x, ez = o.z - c.z; const r = Math.cos(o.a - c.a); if (r > 0.93) { const f = ex * cs + ez * sn, l = Math.abs(ez * cs - ex * sn); if (f > 0 && f < 26 && l > 2.6 && l < 9) for (let k = 2; k < 6; k++) if ((t[k].x - o.prog[k].x) * -sn + (t[k].z - o.prog[k].z) * cs < 2.4 && (t[k].x - o.prog[k].x) * -sn + (t[k].z - o.prog[k].z) * cs > -2.4) { c.konf = { o, za: true, t: 0.5 }; break; } continue; } if (r < -0.93 && Math.abs(-ex * sn + ez * cs) > 3) continue; // pasy się schodzą: na suwak, za tym, kto jest z przodu
        for (let k = 1, j = 0; k < 7 && !j; k++) for (const m of [k - 1, k, k + 1]) { const q = o.prog[m]; if (!q || (t[k].x - q.x) ** 2 + (t[k].z - q.z) ** 2 > 20) continue; j = 1; const D = vv * k * 0.4, ja = D - polowa - 5 - v * v / 17, on = Math.max(o.v, 5) * m * 0.4 - o.kind.len / 2 - 5 - o.v * o.v / 17, moja = m < k || (m === k && c.id > o.id); if (moja ? ja > 0 || (on < 0 && D - polowa > v * v / 40) : on < 0 && ja > 0) c.konf = { o, s: c.d + D - 5, t: 0.7 }; break; } }
    }
    if (c.konf?.za) { const o = c.konf.o, f = (o.x - c.x) * cs + (o.z - c.z) * sn; if (f > 0 && !o.wreck) a = Math.min(a, Math.max(-5, idm(v, v0, Math.max(1, f - polowa - o.kind.len / 2), o.v, 2.4, 0.8))); } else if (c.konf && c.konf.s > c.d + polowa && !(c.hold > 12)) stan(c.konf.s - c.d - polowa, 0, 1, 0.3);
    if (!c.blisko || (tick + c.id) % 6 === 0) { const B = c.blisko ??= [], r = Math.sqrt(oko2) + 22, x = okoX, z = okoZ; B.length = 0; for (const o of cars) { const dx = o.x - x, dz = o.z - z; if (dx * dx + dz * dz < r * r && o !== c) B.push(o); } } // sąsiadów wystarczy odświeżać co kilka kroków
    for (const o of c.blisko) if (!o.dead) see(o, false); for (const o of wide) see(o, false); for (const p of players) see(p, true); c.who = who?.o;
    if ((tick + c.id) % 6 === 0) { // tramwaj: przepuść przed maską, a jadącemu tym samym torem zjedź na prawo
      c.rail = 0; for (const f of [8, 15, 24, 34]) { if (f > 24 && v < 14) break; const q = naTorze(P, c.d + f, c.i); if (strike(q.x, c.y + 1, q.z, 2, true)) { c.rail = c.d + f; break; } }
      if (strike(c.x - cs * 9, c.y + 1, c.z - sn * 9, 2.4, true) || strike(c.x - cs * 24, c.y + 1, c.z - sn * 24, 2.4, true) || strike(c.x, c.y + 1, c.z, 3.2, true) || players.some(p => syrena(c, p))) c.yield = 2; else if (c.yield) c.yield = Math.max(0, c.yield - dt * 3);
    }
    if (c.rail && !c.yield) stan(c.rail - c.d - polowa - 1);
    c.chce = Math.max(a, -22); c.widzi = who; c.bokiem = cel;
  }
  /** Czy kolejka przed autem stoi z powodu, który sam minie: czerwone, ustępowanie, tramwaj, gracz, wrak, kolejka już rusza albo zakleszczyli się inni. Wtedy to nie zakleszczenie i nikt przez nikogo nie przejeżdża. */
  const czekaSlusznie = c => { let o = c.widzi?.o; for (let k = 0; o && o !== c; k++) { const q = o.widzi; if (k > 40 || o.v > 0.4 || o.wreck || o.stops?.[0]?.[2] || (o.hold > 0 && o.hold < 45) || o.rail > o.d || q?.player || q?.wreck || q?.bus) return true; o = q?.o; } return false; };
  function drive(c, dt, now, players, wide) {
    while (!c.kres && c.path.at(-1)[2] - c.d < 130) extend(c); if (c.kres && c.path.at(-1)[2] - c.d < c.kind.len / 2 + 2) return false;
    if (c.chce === undefined || (tick + c.id) % 2 === 0) mysl(c, dt * 2, now, players, wide); const who = c.widzi, cel = c.bokiem, v = c.v; let a = c.chce; if (v < 0.05 && a < 0.4) a = Math.min(a, 0); c.acc += Math.max(-(a < -9 ? 160 : 26) * dt, Math.min(14 * dt, a - c.acc)); if (v < 0.05 && a <= 0) c.acc = 0; c.v = Math.max(0, v + c.acc * dt); if (c.v < 0.1 && a < 0) c.v = c.acc = 0; c.brake = c.acc < (c.brake ? -0.3 : -1.2) || c.v < 0.3;
    if (c.v < 1 && who) { c.wait += dt; c.zak = who.player || who.wreck || who.bus || czekaSlusznie(c) ? 0 : (c.zak ?? 0) + dt; if (c.zak > 8) { c.bold = 4; c.wait = c.zak = 0; } if (who.player && c.wait > 1.6 && c.hot <= 0) { events.push({ type: 'horn', x: c.x, y: c.y, z: c.z }); c.hot = 5 + rng() * 4; } if (who.wreck && c.wait > 4) c.omija = c.d + who.f + 13; } else if (c.v > 2) c.wait = c.zak = 0;
    const krok = c.v * dt; { const l = c.omija > c.d ? 5.5 : 8, m = c.omija > c.d ? 0.1 : 0.08, z = Math.max(-m, Math.min(m, (cel - c.shift) / (l * l) - 2 * c.sk / l)); c.sk += z * krok; c.shift += c.sk * krok; } // zjeżdża w bok tylko jadąc, płynnym łukiem
    c.bold = Math.max(0, c.bold - dt); c.hot = Math.max(0, c.hot - dt); c.d += krok; if (c.v > 0 || Math.abs(c.py) > 0.01) place(c, dt); c.vx = c.v * Math.cos(c.a); c.vz = c.v * Math.sin(c.a); return true;
  }
  /** Rozbite auto sunie, obraca się i odbija od ścian; latarnie i znaki ścina. */
  function slide(c, dt, smash) {
    const v = Math.hypot(c.vx, c.vz); c.age += dt; if (v < 0.4 && Math.abs(c.w) < 0.1 && !c.air) { c.vx = c.vz = c.w = c.v = 0; return; }
    c.x += c.vx * dt; c.z += c.vz * dt; c.a = wrap(c.a + c.w * dt);
    if (!c.air) { const k = Math.max(0, 1 - 20 * dt / Math.max(v, 0.1)); c.vx *= k; c.vz *= k; c.w -= Math.sign(c.w) * Math.min(Math.abs(c.w), 3.4 * dt); }
    const g = dno(c.x, c.z, c.y) ?? height(c.x, c.z), floor = Math.max(g, bridge(c.x, c.z, Math.max(g, c.y))?.y ?? -1e9); c.vy -= 30 * dt; c.y += c.vy * dt; if (c.y <= floor) { c.y = floor; c.vy = c.vy < -6 ? -c.vy * 0.25 : 0; c.air = c.vy > 0; } else c.air = c.y - floor > 0.3;
    c.tilt += ((c.kind.skuter ? (c.fall ??= c.w < 0 ? -1.42 : 1.42) : c.air ? Math.sign(c.w) * 0.35 : 0) - c.tilt) * Math.min(1, dt * 5);
    for (const e of [c.kind.len / 3, 0, -c.kind.len / 3]) { const q = touch(c.x + Math.cos(c.a) * e, c.z + Math.sin(c.a) * e, 1.8); if (!q) continue; if (q.o.kind && smash(q.o, c)) continue; c.x += q.nx * q.deep; c.z += q.nz * q.deep; const n = c.vx * q.nx + c.vz * q.nz; if (n < 0) { c.vx -= q.nx * n * 1.3; c.vz -= q.nz * n * 1.3; c.w += (q.nx * -Math.sin(c.a) + q.nz * Math.cos(c.a)) * Math.sign(e) * -n * 0.05; } }
    c.v = Math.hypot(c.vx, c.vz);
  }
  /** Mocno rozbite auto najpierw się pali, a potem wybucha. */
  const burn = (c, dt) => { if (c.fuse > 0 && (c.fuse -= dt) <= 0) { c.burnt = true; c.dent = 1; c.vy = 10; c.y += 0.4; c.air = true; c.w = (rng() - 0.5) * 6; events.push({ type: 'boom', x: c.x, y: c.y, z: c.z }); } };
  const wreck = c => { if (!c.wreck) { c.wreck = true; c.turn = 2; c.gates = null; c.age = 0; c.dent = 0; } };
  return {
    cars, events,
    /** Auto z pobocza zamienia się w ruchomą bryłę. */
    loosen(x, z, a, tint, kind = RODZAJE[0]) { const c = { id: ++id, kind, tint, x, z, y: height(x, z), a, v: 0, vx: 0, vz: 0, vy: 0, w: 0, tilt: 0, shift: 0, path: [], stops: [], turn: 2 }; wreck(c); cars.push(c); return c; },
    wreck,
    /** Uderzenie pędem (px, pz) w punkcie (x, z): auto traci panowanie. */
    shove(c, x, z, px, pz) { wreck(c); c.vx += px / c.kind.m; c.vz += pz / c.kind.m; const t = (x - c.x) * pz - (z - c.z) * px; c.w = Math.max(-5, Math.min(5, c.w + t / (c.kind.m * 14))); const p = Math.hypot(px, pz); c.dent = Math.min(1, c.dent + p * 0.012); if (c.kind.skuter && p / c.kind.m > 10) { c.vy = Math.max(c.vy, Math.min(9, 3 + p / c.kind.m * 0.12)); c.air = true; c.y += 0.3; } if (!c.fuse && !c.burnt && !c.kind.skuter && c.dent > 0.85 && p > 40) c.fuse = 2 + rng() * 2.5; if (p > 45) { c.vy = Math.min(9, p * 0.09); c.air = true; c.y += 0.35; } },
    /** Zetknięcie koła gracza z najbliższym autem. */
    contact(x, y, z, r) {
      let best = null;
      for (const c of cars) {
        const dx = x - c.x, dz = z - c.z; if (Math.abs(dx) + Math.abs(dz) > 14 || y > c.y + 3.6 || y < c.y - 2.5) continue; const s = Math.sin(c.a), k = Math.cos(c.a), ex = c.kind.len / 2, ez = c.kind.w / 2, u = dx * k + dz * s, v = -dx * s + dz * k, qu = Math.max(-ex, Math.min(ex, u)), qv = Math.max(-ez, Math.min(ez, v));
        let nu = u - qu, nv = v - qv, d = Math.hypot(nu, nv), deep = r - d; if (d < 1e-6) { const a = ex - Math.abs(u), b = ez - Math.abs(v); if (a < b) { nu = Math.sign(u) || 1; nv = 0; deep = a + r; } else { nu = 0; nv = Math.sign(v) || 1; deep = b + r; } } else { nu /= d; nv /= d; }
        if (deep > 0 && (!best || deep > best.deep)) best = { car: c, deep, nx: nu * k - nv * s, nz: nu * s + nv * k };
      }
      return best;
    },
    /** now: ten sam zegar, według którego świecą sygnalizatory. */
    /** Na śliskim auta z miasta jadą wolniej. */
    pogoda(k) { tempo = k; },
    step(dt, now, players, smash = () => false) {
      if (!net || !players.length) return; tick++; const wide = buses(); const pts = players.map(p => [p.x, p.z]), max = Math.min(64, count + (pts.length - 1) * 12), run = cars.filter(c => !c.wreck).length;
      drivers = players.filter(p => (p.hop ?? 0) < 2 && !p.spec?.fly).map(p => { const D = p.droga = drogaPod(p.x, p.z, p.a ?? 0, p.droga, p.y); return D && { x: p.x, y: p.y, z: p.z, v: Math.max(0, p.speed ?? 0), d: D.s, gates: [{ s: D.e.len - D.e.w / 2 - 4, end: D.e.len + 14, node: D.node, e: D.e, out: null, h: p.a ?? 0, side: p.turn === 2 ? 0 : p.turn ?? 0, mark: D.mark, lamp: D.e.lights.some(l => l[1] === D.dir && D.e.len - l[0] < 60) }] }; }).filter(Boolean);
      if (run < max) { const first = tick < 3; for (let i = 0; i < (first ? 900 : 5) && (!first || cars.length < max); i++) spawn(pts, first ? 70 : NEAR); }
      for (const c of cars) {
        c.nerve ??= 0.82 + rng() * 0.25;
        if (c.wreck) { slide(c, dt, smash); burn(c, dt); } else if (!drive(c, dt, now, players, wide)) c.dead = true;
        const far = Math.min(...pts.map(p => Math.hypot(p[0] - c.x, p[1] - c.z))); if (far > GONE || outside(c.x, c.z) || (c.wreck && c.age > 45 && far > 140) || (c.wreck && c.age > 5 && c.v < 1 && players.some(p => p.zator > 5 && Math.hypot(p.x - c.x, p.z - c.z) < 34)) || (!c.wreck && c.wait > 40 && far > NEAR)) c.dead = true;
        const big = (tick + c.id) % 3 ? null : strike(c.x, c.y + 1, c.z, 1.3, !c.wreck); if (big) { if (far > 130) c.dead = true; else { const vn = (c.vx - big.vx) * big.nx + (c.vz - big.vz) * big.nz; if (c.wreck) { c.x += big.nx * big.deep; c.z += big.nz * big.deep; } if (vn < -2) this.shove(c, c.x - big.nx * 2, c.z - big.nz * 2, -big.nx * vn * 1.3 * c.kind.m, -big.nz * vn * 1.3 * c.kind.m); } }
      }
      if (cars.some(c => c.wreck)) for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) { // rozbite auto wpada na następne
        const a = cars[i], b = cars[j]; if (!a.wreck && !b.wreck) continue; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.01; if (d > 5.4 || Math.abs(a.y - b.y) > 3) continue; const nx = dx / d, nz = dz / d, n = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz, h = (5.4 - d) / 2;
        for (const [c, q] of [[a, -1], [b, 1]]) if (c.wreck) { c.x += nx * h * q; c.z += nz * h * q; } if (n < -5) { const J = -n * 1.2 / (1 / a.kind.m + 1 / b.kind.m); this.shove(a, a.x + nx * 2 - nz, a.z + nz * 2 + nx, -nx * J, -nz * J); this.shove(b, b.x - nx * 2 - nz, b.z - nz * 2 + nx, nx * J, nz * J); events.push({ type: 'crash', x: (a.x + b.x) / 2, y: a.y, z: (a.z + b.z) / 2, power: -n }); }
      }
      for (let i = cars.length; i--;) if (cars[i].dead) cars.splice(i, 1);
    },
  };
}
