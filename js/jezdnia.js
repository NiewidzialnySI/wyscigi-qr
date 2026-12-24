// Oznakowanie poziome liczone z sieci ulic: pasy, linie krawędziowe, linie zatrzymania i strzałki. Bez DOM i three.js.
import { drogi } from './ulica.js';
import { linieRonda, obwod, wWezle } from './rondo-dane.js';
const T = 1000, wrap = d => Math.atan2(Math.sin(d), Math.cos(d));
let index = null;
const lanesOf = e => Math.max(1, Math.round((e.one ? e.w : e.w / 2) / 6.8));
function build() {
  index = new Map(); for (const e of drogi().edges) {
    if (e.br || e.w < 11.5 || e.naw) continue; const seen = new Set();
    for (let i = 1; i < e.p.length; i++) { const [a, b] = [e.p[i - 1], e.p[i]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 150); for (let k = 0; k <= n; k++) seen.add(`${Math.floor((a[0] + (b[0] - a[0]) * k / n) / T)}_${Math.floor((a[1] + (b[1] - a[1]) * k / n) / T)}`); }
    for (const k of seen) index.has(k) ? index.get(k).push(e) : index.set(k, [e]);
  }
}
/** Punkt na osi odcinka w odległości s, przesunięty o `off` w prawo od kierunku zapisu. */
function at(e, s, off) {
  for (let i = 1; i < e.p.length; i++) { const a = e.p[i - 1], b = e.p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (s <= l || i === e.p.length - 1) { const c = (b[0] - a[0]) / (l || 1), n = (b[1] - a[1]) / (l || 1); return [a[0] + c * s - n * off, a[1] + n * s + c * off, c, n]; } s -= l; }
}
/** Wycofanie od węzła, żeby linie nie wchodziły na skrzyżowanie. */
function gap(e, node) { const o = drogi().edges, l = near.get(node) ?? []; if (l.length < 3) return 0; return Math.max(0, ...l.filter(q => o[q] !== e).map(q => o[q].w)) / 2 + 3; }
let near = new Map();
const ARROW = { prosto: [[[-3, -0.16], [1.6, -0.16], [1.6, 0.16], [-3, 0.16]], [[1.6, -0.62], [3.6, 0], [1.6, 0.62]]], skret: [[[-3, -0.16], [0.6, -0.16], [0.6, 0.16], [-3, 0.16]], [[0.6, -0.16], [1.1, 0.7], [0.75, 0.95], [0.2, 0.05]], [[0.3, 1.1], [1.75, 0.45], [1.75, 2]]] };
/** Wypukłe wielokąty do namalowania na jezdni w danym kaflu. */
export function linie(tx, tz) {
  if (!drogi()) return null; if (!index) { for (const e of drogi().edges) for (const n of [e.a, e.b]) near.has(n) ? near.get(n).push(e.id) : near.set(n, [e.id]); build(); }
  const out = [], put = q => { const x = q.reduce((s, p) => s + p[0], 0) / q.length, z = q.reduce((s, p) => s + p[1], 0) / q.length; if (Math.floor(x / T) === tx && Math.floor(z / T) === tz && (wlasne || !wWezle(x, z))) out.push(q); }; let wlasne = false; // węzeł ma własne linie
 
  const strip = (e, off, w, s0, s1, dash = 0, hole = 0) => {
    const cuts = [0]; for (let i = 1; i < e.p.length; i++) cuts.push(cuts[i - 1] + Math.hypot(e.p[i][0] - e.p[i - 1][0], e.p[i][1] - e.p[i - 1][1]));
    const piece = (a, b) => { const l = [a, ...cuts.filter(c => c > a + 0.1 && c < b - 0.1), b]; for (let i = 1; i < l.length; i++) for (let u = l[i - 1]; u < l[i] - 0.01; u += 60) { const v = Math.min(l[i], u + 60), m = 0.02, A = at(e, u + m, off - w / 2), B = at(e, v - m, off - w / 2), C = at(e, v - m, off + w / 2), D = at(e, u + m, off + w / 2); put([A, B, C, D].map(p => [p[0], p[1]])); } };
    if (!dash) { if (s1 > s0 + 0.5) piece(s0, s1); return; } for (let s = s0; s < s1 - dash * 0.4; s += dash + hole) piece(s, Math.min(s1, s + dash));
  };
  for (const e of index.get(`${tx}_${tz}`) ?? []) {
    if (obwod(e)) continue; const n = lanesOf(e), H = e.w / 2, g0 = gap(e, e.a), g1 = gap(e, e.b), a = g0, b = e.len - g1; if (b - a < 6) continue; const big = e.w > 13.5 || (e.one && e.w >= 14);
    const stop = d => e.lights.filter(l => l[1] === d).map(l => (d > 0 ? l[0] : e.len - l[0])).sort((p, q) => (d > 0 ? q - p : p - q))[0]; // światła dla tego kierunku, miejsce liczone od początku odcinka
    const ends = [1, ...(e.one ? [] : [-1])].map(d => [d, stop(d)]).filter(v => v[1] !== undefined);
    const solid = d => { const v = ends.find(q => q[0] === d); return !v ? [a, b, null] : d > 0 ? [a, Math.max(a, v[1] - 34), v[1] - 3] : [Math.min(b, v[1] + 34), b, v[1] + 3]; };
    const split = (off, d) => { const [p, q, s] = solid(d); strip(e, off, 0.24, p, q, 8, 12); if (s !== null) d > 0 ? strip(e, off, 0.24, q, Math.min(b, s)) : strip(e, off, 0.24, Math.max(a, s), p); };
    if (e.one) for (let i = 1; i < n; i++) split(i * e.w / n - H, 1);
    else {
      if (n > 1) for (const o of [-0.28, 0.28]) strip(e, o, 0.24, a, b); else if (big) ends.length ? split(0, ends[0][0]) : strip(e, 0, 0.24, a, b, 8, 12);
      for (let i = 1; i < n; i++) { split(i * H / n, 1); split(-i * H / n, -1); }
    }
    if (big && e.v > 24) for (const s of [-1, 1]) strip(e, s * (H - 0.55), 0.24, a, b);
    for (const [d, s] of ends) {
      const from = e.one ? -H + 0.4 : 0.25, to = H - 0.4, pos = s - d * 2.2, A = at(e, pos - 0.45, d > 0 ? from : -to), B = at(e, pos + 0.45, d > 0 ? from : -to), C = at(e, pos + 0.45, d > 0 ? to : -from), D = at(e, pos - 0.45, d > 0 ? to : -from); put([A, B, C, D].map(p => [p[0], p[1]]));
      // Strzałki: które kierunki naprawdę wychodzą ze skrzyżowania
      const node = d > 0 ? e.b : e.a, P = at(e, d > 0 ? e.len : 0, 0), h = Math.atan2(P[3] * d, P[2] * d), can = new Set(); for (const [q, k] of drogi().out[node]) { if (q === e) continue; const u = k > 0 ? [q.p[0], q.p[1]] : [q.p.at(-1), q.p.at(-2)], t = wrap(Math.atan2(u[1][1] - u[0][1], u[1][0] - u[0][0]) - h); if (Math.abs(t) < 2.6) can.add(t > 0.6 ? 'P' : t < -0.6 ? 'L' : 'S'); }
      if (!can.size || !big) continue;
      for (let i = 0; i < n; i++) {
        const set = n === 1 ? [...can] : i === 0 ? (can.has('L') ? (n === 2 && can.has('S') ? ['L', 'S'] : ['L']) : ['S']) : i === n - 1 ? (can.has('P') ? (can.has('S') ? ['P', 'S'] : ['P']) : ['S']) : ['S'];
        const off = e.one ? (i + 0.5) * e.w / n - H : (i + 0.5) * H / n;
        for (const back of [15, 33]) { const c = s - d * back; if (c < a + 4 || c > b - 4) continue; const O = at(e, c, d * off), ux = O[2] * d, uz = O[3] * d; for (const k of set) for (const poly of k === 'S' ? ARROW.prosto : ARROW.skret) { const m = k === 'L' ? -1 : 1; put(poly.map(([u, v]) => [O[0] + ux * u - uz * v * m, O[1] + uz * u + ux * v * m])); } }
      }
    }
  }
  wlasne = true; for (const q of linieRonda()) put(q);
  return out;
}
