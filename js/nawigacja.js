// Nawigacja po Bydgoszczy: trasa po prawdziwych ulicach, wskazówki i autopilot, który sam ją przejeżdża. Bez DOM i three.js.
import { bridge, height, inWater, street, touch } from './miasto.js';
import { czerwone, drogi, lane, lanes } from './ulica.js';
import { strike } from './ruch.js';

const wrap = d => Math.atan2(Math.sin(d), Math.cos(d)), C = 200, key = (i, j) => i * 65536 + j;

/** Zaznacza ulice, z których da się dojechać wszędzie i wrócić; ślepe jednokierunkowe wyjazdy z parkingów odpadają. */
function spojne(net) {
  if (net.spojne) return; net.spojne = true; const inn = net.out.map(() => []); for (const e of net.edges) { inn[e.b].push(e.a); if (!e.one) inn[e.a].push(e.b); }
  const idz = (hub, f) => { const s = new Uint8Array(net.out.length), l = [hub]; s[hub] = 1; while (l.length) for (const n of f(l.pop())) if (!s[n]) { s[n] = 1; l.push(n); } return s; };
  let naj = 0; for (let i = 0; i < 12 && naj < net.edges.length / 2; i++) { // próbuje z różnych miejsc, aż trafi w główną sieć
    const hub = net.edges[Math.floor((i + 0.5) / 12 * net.edges.length)].a, tam = idz(hub, n => net.out[n].map(([e, d]) => (d > 0 ? e.b : e.a))), nazad = idz(hub, n => inn[n]), ok = net.edges.map(e => !!(tam[e.a] && nazad[e.a] && tam[e.b] && nazad[e.b])), n = ok.filter(Boolean).length; if (n > naj) { naj = n; net.edges.forEach((e, k) => { e.ok = ok[k]; }); }
  }
}
/** Najbliższy odcinek ulicy: krawędź, odległość od jej początku i od punktu. */
export function najblizej(x, z) {
  const net = drogi(); if (!net) return null; spojne(net); let best = null; const cx = Math.floor(x / C), cz = Math.floor(z / C);
  for (let r = 0; r < 40; r++) {
    for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
      for (const e of net.grid.get(key(cx + i, cz + j)) ?? []) { if (!e.ok) continue; let run = 0; for (let k = 1; k < e.p.length; k++) { const [ax, az] = e.p[k - 1], dx = e.p[k][0] - ax, dz = e.p[k][1] - az, l = Math.hypot(dx, dz) || 1e-6, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l / l)), d = Math.hypot(ax + dx * u - x, az + dz * u - z); if (!best || d < best.d) best = { e, s: run + u * l, d, x: ax + dx * u, z: az + dz * u, a: Math.atan2(dz, dx) }; run += l; } } }
    if (best && best.d < r * C) break;
  }
  return best;
}
/** Kopiec dla A*. */
const kopiec = () => { const h = []; return { get n() { return h.length; }, push(v) { let i = h.length; h.push(v); while (i) { const p = (i - 1) >> 1; if (h[p][0] <= h[i][0]) break; [h[p], h[i]] = [h[i], h[p]]; i = p; } }, pop() { const t = h[0], e = h.pop(); if (h.length) { h[0] = e; let i = 0; for (;;) { let m = i; for (const k of [2 * i + 1, 2 * i + 2]) if (k < h.length && h[k][0] < h[m][0]) m = k; if (m === i) break; [h[m], h[i]] = [h[i], h[m]]; i = m; } } return t; } }; };
const konce = (e, d) => { const p = d > 0 ? e.p : [...e.p].reverse(), n = p.length; return { in: Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]), out: Math.atan2(p[n - 1][1] - p[n - 2][1], p[n - 1][0] - p[n - 2][0]) }; };

/** Trasa z miejsca do miejsca. a: kierunek auta, żeby nie zaczynać od zawracania. Zwraca null, gdy nie ma przejazdu. */
export function wyznacz(from, to, a = null) {
  const net = drogi(), A = najblizej(from.x, from.z), B = najblizej(to.x, to.z); if (!A || !B) return null;
  const V = 60 / 1.8, best = new Map(), open = kopiec(), at = (e, d) => { const p = d > 0 ? e.p.at(-1) : e.p[0]; return p; }, h = (e, d) => { const p = at(e, d); return Math.hypot(p[0] - B.x, p[1] - B.z) / (V * 1.35); };
  const id = (e, d) => e.id * 2 + (d > 0 ? 1 : 0), czas = e => e.len / Math.min(V * 1.35, Math.max(8, (e.law ?? 50) / 1.8)) + (e.rank < 1 ? 3 : 0) + (e.lights.length ? 5 : 0);
  const put = (g, e, d, was) => { const k = id(e, d), o = best.get(k); if (o && o.g <= g) return; best.set(k, { g, e, d, was }); open.push([g + h(e, d), k, g]); };
  for (const d of A.e.one ? [1] : [1, -1]) { const left = d > 0 ? A.e.len - A.s : A.s, zle = a !== null && Math.cos(A.a + (d > 0 ? 0 : Math.PI) - a) < -0.2 ? 14 : 0; if (A.e === B.e && (d > 0 ? B.s >= A.s : B.s <= A.s)) return zloz([[A.e, d]], A, B); put(left / V + zle, A.e, d, null); }
  let end = null; const done = new Set();
  while (open.n) {
    const [, k, g] = open.pop(); if (done.has(k)) continue; done.add(k); const q = best.get(k); if (q.g < g - 1e-9) continue; if (q.e === B.e && q.was !== null) { end = q; break; }
    const out = net.out[q.d > 0 ? q.e.b : q.e.a], kat = konce(q.e, q.d).out;
    for (const [e, d] of out) { const back = e === q.e; if (back && out.length > 1) continue; const t = Math.abs(wrap(konce(e, d).in - kat)); put(q.g + (e === B.e ? (d > 0 ? B.s : e.len - B.s) / V : czas(e)) + (back ? 25 : t > 2.6 ? 20 : t > 0.6 ? 4 : 0), e, d, k); }
  }
  if (!end) return null; const L = []; for (let q = end; q; q = q.was === null ? null : best.get(q.was)) L.unshift([q.e, q.d]); return zloz(L, A, B);
}

/** Trasa z miejsca, w którym stoi auto. Z placu, parkingu albo trawnika najpierw wyjeżdża na najbliższą ulicę, do której da się dojechać, omijając budynki, wodę i słupki. */
export function trasaOdAuta(c, cel, G = 2.6) {
  const tuz = najblizej(c.x, c.z), prosta = () => wyznacz(c, cel, c.a); if (!tuz || tuz.d < 13) return prosta();
  const wolne = new Map(), ok = (i, j) => { const k = key(i + 4096, j + 4096); let v = wolne.get(k); if (v === undefined) { const x = c.x + i * G, z = c.z + j * G; v = Math.hypot(i, j) * G < 5 || (!touch(x, z, 2.5) && !inWater(x, z)); wolne.set(k, v); } return v; };
  const ulice = new Set(), net = drogi(); for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const e of net.grid.get(key(Math.floor(c.x / C) + i, Math.floor(c.z / C) + j)) ?? []) if (e.ok) for (let k = 1; k < e.p.length; k++) { const [ax, az] = e.p[k - 1], [bx, bz] = e.p[k], m = Math.ceil(Math.hypot(bx - ax, bz - az) / 1.8) || 1; for (let u = 0; u <= m; u++) ulice.add(key(Math.round((ax + (bx - ax) * u / m - c.x) / G) + 4096, Math.round((az + (bz - az) * u / m - c.z) / G) + 4096)); }
  const open = kopiec(), best = new Map([[key(4096, 4096), [0, null, 0, 0]]]), done = new Set(); open.push([0, 0, 0]); let end = null;
  while (open.n && done.size < 50000) { const [, i, j] = open.pop(), k = key(i + 4096, j + 4096); if (done.has(k)) continue; done.add(k); if (ulice.has(k)) { end = k; break; } const g = best.get(k)[0]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const x = i + a, y = j + b, q = key(x + 4096, y + 4096); if (done.has(q) || Math.abs(x) > 180 || Math.abs(y) > 180 || !ok(x, y) || (a && b && (!ok(i + a, j) || !ok(i, j + b)))) continue; const w = g + Math.hypot(a, b) * G; if (w < (best.get(q)?.[0] ?? 1e9)) { best.set(q, [w, k, x, y]); open.push([w, x, y]); } } }
  if (end === null) return prosta(); const L = []; for (let k = end; k !== null; k = best.get(k)[1]) { const q = best.get(k); L.unshift([q[2], q[3]]); }
  const t = wyznacz({ x: c.x + L.at(-1)[0] * G, z: c.z + L.at(-1)[1] * G }, cel); if (!t) return null; const n0 = t.pts.findIndex(p => p[2] >= 7), P = t.pts[Math.max(0, n0)];
  const wprost = (a, b) => { const m = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2); for (let u = 1; u < m; u++) if (!ok(Math.round(a[0] + (b[0] - a[0]) * u / m), Math.round(a[1] + (b[1] - a[1]) * u / m))) return false; return true; }, S = [L[0]]; for (let a = 0; a < L.length - 1;) { let b = Math.min(L.length - 1, a + 40); while (b > a + 1 && !wprost(L[a], L[b])) b--; S.push(L[b]); a = b; }
  const ruch = S.map(q => [c.x + q[0] * G, c.z + q[1] * G]).concat([[P[0], P[1]]]), gladkie = []; for (let i = 0; i < ruch.length; i++) { const a = ruch[i], b = ruch[i - 1], d = ruch[i + 1]; if (!b || !d) { gladkie.push(a); continue; } const l0 = Math.hypot(a[0] - b[0], a[1] - b[1]), l1 = Math.hypot(d[0] - a[0], d[1] - a[1]), r = Math.min(4, l0 / 2, l1 / 2); gladkie.push([a[0] + (b[0] - a[0]) / (l0 || 1) * r, a[1] + (b[1] - a[1]) / (l0 || 1) * r], [a[0] + (d[0] - a[0]) / (l1 || 1) * r, a[1] + (d[1] - a[1]) / (l1 || 1) * r]); }
  const nowe = []; let s = 0; gladkie.forEach((p, i) => { const l = nowe.at(-1), d = l ? Math.hypot(p[0] - l[0], p[1] - l[1]) : 0; if (i && d < 0.3) return; s += d; nowe.push([p[0], p[1], s, 9]); }); const o = nowe.at(-1)[2] - P[2]; t.pts = [...nowe.slice(0, -1), ...t.pts.slice(Math.max(0, n0)).map((p, i) => [p[0], p[1], p[2] + o, i < 1 ? 9 : p[3]])];
  for (const q of [...t.man, ...t.uwagi]) q.s += o; for (const q of t.stop) q[0] += o; t.dl += o; t.metry = t.dl / 2; t.i = 0; t.s = 0; t.dojazd = nowe.at(-1)[2]; return t;
}
/** Składa tor jazdy prawym pasem z łukami na skrzyżowaniach oraz listę wskazówek. */
function zloz(L, A, B) {
  const pts = [], stop = [], man = [], uwagi = []; const push = (x, z, v) => { const l = pts.at(-1), d = l ? Math.hypot(x - l[0], z - l[1]) : 0; if (!l || d > 0.3) pts.push([x, z, l ? l[2] + d : 0, v]); };
  L.forEach(([e, d], i) => {
    const next = L[i + 1], skret = next ? wrap(konce(...next).in - konce(e, d).out) : 0, n = skret > 0.4 ? lanes(e) - 1 : 0; let q = lane(e, d, n), v = Math.max(12, (e.law ?? 50) / 1.8); // przed skrętem w prawo jedzie prawym pasem, inaczej lewym od osi
    const s0 = i === 0 ? (d > 0 ? A.s : e.len - A.s) : -1, s1 = i === L.length - 1 ? (d > 0 ? B.s : e.len - B.s) : 1e9;
    const obetnij = (lista, a, b) => { const o = []; for (let k = 0; k < lista.length; k++) { const p = lista[k], w = lista[k - 1]; for (const g of [a, b]) if (w && w[2] < g && p[2] > g) { const u = (g - w[2]) / (p[2] - w[2]); o.push([w[0] + (p[0] - w[0]) * u, w[1] + (p[1] - w[1]) * u, g]); } if (p[2] >= a && p[2] <= b) o.push(p); } return o; };
    q = obetnij(q, s0, s1); if (!q.length) q = [[...(i ? [B.x, B.z] : [A.x, A.z]), s0]];
    if (pts.length > 1) { // łuk przez skrzyżowanie
      const T = pts.at(-1), S = pts.at(-2), h = Math.atan2(T[1] - S[1], T[0] - S[0]), P = q[0], g = konce(e, d).in, span = Math.hypot(P[0] - T[0], P[1] - T[1]), m = Math.min(span * 0.55, 16), t = Math.abs(wrap(g - h)), vv = Math.min(v, t > 0.3 ? Math.max(8, Math.sqrt(15 * span / t)) : 99);
      if (span > 1) for (let k = 1; k <= 9; k++) { const u = k / 10, a = (1 - u) ** 3, b = 3 * u * (1 - u) ** 2, f = 3 * u * u * (1 - u), j = u ** 3; push(a * T[0] + b * (T[0] + Math.cos(h) * m) + f * (P[0] - Math.cos(g) * m) + j * P[0], a * T[1] + b * (T[1] + Math.sin(h) * m) + f * (P[1] - Math.sin(g) * m) + j * P[1], vv); }
    }
    const base = (pts.at(-1)?.[2] ?? 0) - q[0][2] + (pts.length ? Math.hypot(q[0][0] - pts.at(-1)[0], q[0][1] - pts.at(-1)[1]) : 0); for (const p of q) push(p[0], p[1], v);
    for (const [s, dir, g] of e.lights) if (dir === d && s > s0 && s < s1) { const S = base + Math.min(q.at(-1)[2], s) - 5; stop.push([S, g]); uwagi.push({ s: S, typ: 'swiatla' }); }
    if (!next) return; const S = pts.at(-1)[2], mark = e.marks[d > 0 ? 1 : 0], cross = drogi().out[d > 0 ? e.b : e.a].length > 2, [f] = next;
    if (e.rank !== 8 && f.rank === 8) { let wyjazdy = 0, j = i + 1; for (; j < L.length && L[j][0].rank === 8; j++) { const w = drogi().out[L[j][1] > 0 ? L[j][0].b : L[j][0].a]; if (w.some(([k]) => k.rank !== 8) || L[j + 1]?.[0].rank !== 8) wyjazdy++; } const o = L[j], kier = o ? wrap(konce(...o).in - konce(e, d).out) : 0; man.push({ s: S, typ: 'rondo', zjazd: Math.max(1, wyjazdy), kat: kier, e: o?.[0] }); }
    else if (e.rank !== 8 && cross && Math.abs(skret) > 0.45) man.push({ s: S, typ: Math.abs(skret) > 2.5 ? 'zawroc' : Math.abs(skret) > 0.95 ? (skret < 0 ? 'lewo' : 'prawo') : skret < 0 ? 'lekko-lewo' : 'lekko-prawo', kat: skret, e: f });
    if (mark && f.rank !== 8) uwagi.push({ s: S - 2, typ: mark === 2 ? 'stop' : 'ustap' }); if (f.rank !== 8 && e.rank !== 8 && (f.law ?? 50) !== (e.law ?? 50)) uwagi.push({ s: S + 8, typ: 'limit', law: f.law ?? 50 });
  });
  // Zakręty bez skrzyżowania też wymagają zwolnienia
  for (let i = 1; i + 1 < pts.length; i++) { const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]], t = Math.abs(wrap(Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]))), r = Math.min(b[2] - a[2], c[2] - b[2], 30) / Math.max(t, 1e-3); if (t > 0.05) b[3] = Math.min(b[3], Math.max(8, Math.sqrt(15 * r))); }
  const dl = pts.at(-1)[2]; let sek = 0; for (let i = 1; i < pts.length; i++) sek += (pts[i][2] - pts[i - 1][2]) / Math.max(8, pts[i][3] * 0.8); man.push({ s: dl, typ: 'cel' });
  return { pts, stop, man, uwagi, dl, metry: dl / 2, minuty: Math.max(1, Math.round((sek + stop.length * 6) / 60)), krawedzie: L, i: 0, s: 0, koniec: false };
}
/** Punkt trasy na podanej drodze od początku. */
export function punkt(t, s) { const P = t.pts; let i = Math.max(0, Math.min(t.i, P.length - 2)); while (i > 0 && P[i][2] > s) i--; while (i + 2 < P.length && P[i + 1][2] < s) i++; const a = P[i], b = P[Math.min(P.length - 1, i + 1)], u = Math.max(0, Math.min(1, (s - a[2]) / (b[2] - a[2] || 1))); return { x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u, a: Math.atan2(b[1] - a[1], b[0] - a[0]), v: b[3] }; }
/** Odnajduje auto na trasie; zwraca odległość od niej. */
export function sledz(t, x, z) {
  const P = t.pts; let d0 = 1e9; for (let i = Math.max(0, t.i - 3); i + 1 < P.length && P[i][2] < t.s + 160; i++) { const [ax, az] = P[i], dx = P[i + 1][0] - ax, dz = P[i + 1][1] - az, l = Math.hypot(dx, dz) || 1e-6, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l / l)), d = Math.hypot(ax + dx * u - x, az + dz * u - z) + Math.max(0, P[i][2] + u * l - t.s - 60) * 0.05; if (d < d0) { d0 = d; t.nowe = [i, P[i][2] + u * l]; } }
  if (t.nowe) [t.i, t.s] = t.nowe; t.zboczyl = d0; if (t.dl - t.s < 9 && d0 < 16) t.koniec = true; return d0;
}
export const nazwa = (e, s = 0.4) => { if (!e) return ''; const p = e.p[Math.floor((e.p.length - 1) * s)], q = e.p[Math.min(e.p.length - 1, Math.floor((e.p.length - 1) * s) + 1)], n = street((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 22); return n?.name ?? ''; };
const SLOWA = { lewo: 'Skręć w lewo', prawo: 'Skręć w prawo', 'lekko-lewo': 'Trzymaj się lewej', 'lekko-prawo': 'Trzymaj się prawej', zawroc: 'Zawróć', cel: 'Cel podróży' };
/** Następny manewr i to, na co teraz uważać. */
export function wskazowka(t) {
  const m = t.man.find(q => q.s > t.s - 4) ?? t.man.at(-1), po = t.man[t.man.indexOf(m) + 1], u = t.uwagi.find(q => q.s > t.s - 2 && q.s - t.s < (q.typ === 'swiatla' ? 220 : 170)), ul = m.typ === 'cel' ? '' : nazwa(m.e);
  return { typ: m.typ, kat: m.kat ?? 0, za: Math.max(0, (m.s - t.s) / 2), tekst: m.typ === 'rondo' ? `Rondo: ${m.zjazd}. zjazd` : SLOWA[m.typ], ulica: ul, potem: po && po.s - m.s < 160 ? po.typ : null, uwaga: u ? { typ: u.typ, za: Math.max(0, (u.s - t.s) / 2), tekst: u.typ === 'swiatla' ? 'Uwaga: światła' : u.typ === 'stop' ? 'Znak STOP: zatrzymaj się' : u.typ === 'ustap' ? 'Ustąp pierwszeństwa' : `Ograniczenie do ${u.law} km/h` } : null, metry: (t.dl - t.s) / 2 };
}

/** Autopilot: jedzie trasą prawym pasem, zwalnia w zakrętach, staje na światłach i przed innymi autami. szybko: około 1,6 raza powyżej ograniczeń. */
export function autopilot(t, c, w, now, dt, szybko = false) {
  const A = t.ap ??= { stoi: 0, stop: null, blok: 0 }, u = Math.max(0, c.speed), cs = Math.cos(c.a), sn = Math.sin(c.a); if (t.koniec) return { steer: 0, gas: false, brake: u > 0.4, use: false };
  const safe = (d, v = 0) => Math.sqrt(v * v + 2 * 15 * Math.max(0, d)), g = Math.min(1, w.warunki?.grip ?? 1), tempo = (szybko ? 1.6 : 1) * (0.55 + 0.45 * g); let want = punkt(t, t.s).v * tempo, czeka = false;
  for (let i = t.i; i < t.pts.length && t.pts[i][2] < t.s + 130; i++) { const p = t.pts[i], v = p[3] * (p[3] < 20 ? Math.sqrt(szybko ? 1.4 : 1) * (0.6 + 0.4 * g) : tempo); want = Math.min(want, safe((p[2] - t.s) * (0.5 + 0.5 * g), v)); }
  want = Math.min(want, safe(t.dl - t.s - 3)); const nos = 5;
  for (const [s, f] of t.stop) { const d = s - t.s - nos; if (d > -4 && d < 90 && czerwone(now, f) && (d > -1 || u < 2)) { want = Math.min(want, safe(d - 1)); czeka = d < 12; } }
  for (const q of t.uwagi) if (q.typ === 'stop' && !q.bylo) { const d = q.s - t.s - nos; if (d < -3) q.bylo = true; else if (d < 80) { want = Math.min(want, Math.max(d < 3 ? 0 : 3, safe(d))); if (d < 5 && u < 1.2) { A.stoi += dt; if (A.stoi > 0.8) { q.bylo = true; A.stoi = 0; } czeka = true; } } }
  // Przeszkody: przewiduje, gdzie za chwilę będą inni, i porównuje to z własną trasą
  let blokuje = false; const inni = [...(w.traffic?.cars ?? []), ...w.cars].filter(o => o !== c && Math.abs(o.y - c.y) < 5 && Math.hypot(o.x - c.x, o.z - c.z) < 80);
  if (A.blok < 6) for (const o of inni) { const L = (o.kind?.len ?? 9) / 2, W = (o.kind?.w ?? 3.6) / 2; for (let k = 0; k < 11; k++) { const d = nos + k * Math.max(3, u * 0.24), tt = u > 3 ? Math.min(2.4, d / u) : k < 3 ? 0.2 : 0.7, p = punkt(t, t.s + d), ox = o.x + (o.vx ?? 0) * tt - p.x, oz = o.z + (o.vz ?? 0) * tt - p.z, a = ox * Math.cos(o.a) + oz * Math.sin(o.a), b = -ox * Math.sin(o.a) + oz * Math.cos(o.a); if (Math.abs(a) > L + 1.6 || Math.abs(b) > W + 2) continue; const razem = (o.vx ?? 0) * Math.cos(p.a) + (o.vz ?? 0) * Math.sin(p.a); want = Math.min(want, safe(d - nos - 2.5, Math.max(0, razem))); blokuje = true; break; } }
  for (const d of [9, 16, 26, 36]) { const p = punkt(t, t.s + d); if (strike(p.x, c.y + 1, p.z, 2.4, true)) { want = Math.min(want, safe(d - 11)); czeka = true; break; } } // tramwaj i autobus
  A.blok = u < 1 && blokuje && !czeka ? A.blok + dt : A.blok >= 6 ? (A.mija = (A.mija ?? 0) + dt) > 3 ? (A.mija = 0) : A.blok : 0; if (A.blok >= 6) want = Math.min(want, 7); A.martwy = u < 0.7 && want > 3 ? (A.martwy ?? 0) + dt : 0;
  c.zator = czeka || t.koniec ? 0 : u < 3 && (blokuje || A.blok || A.martwy) ? (c.zator ?? 0) + dt : u > 6 ? 0 : c.zator ?? 0; // długo stoi za karambolem: ruch uliczny wezwie lawetę
  const look = 7 + u * 0.42, p = punkt(t, t.s + look), dx = p.x - c.x, dz = p.z - c.z, d = wrap(Math.atan2(dz, dx) - c.a), dist = Math.max(4, Math.hypot(dx, dz)), kr = 2 * Math.sin(d) / dist, maks = Math.min(1 / 10.5, 40 / Math.max(1, u * u));
  if (A.martwy > 3 && inni.some(o => { const X = o.x - c.x, Z = o.z - c.z, a = X * cs + Z * sn; return a < 0 && a > -17 && Math.abs(Z * cs - X * sn) < 4.2; })) { A.martwy = 0; return { steer: 0, gas: false, brake: false, use: false }; } // ktoś stoi za nami: nie cofa, czeka dalej
  A.want = want; if (A.martwy > 3 && A.martwy < 4.6) return { steer: -Math.sign(d) * 0.8, gas: false, brake: true, use: false }; // zaparkował na przeszkodzie: cofa
  const ostro = Math.abs(d) > 1.2; if (ostro) want = Math.min(want, 7); return { steer: Math.max(-1, Math.min(1, kr / maks)), gas: u < want - 0.3, brake: u > want + 2.2 || want < 0.4, use: false };
}
export const wysokosc = (x, z, y) => { const g = height(x, z); return Math.max(g, bridge(x, z, Math.max(g, y ?? g) + 2)?.y ?? -1e9); };
