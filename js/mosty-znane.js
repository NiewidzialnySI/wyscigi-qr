// Konstrukcje znanych mostów: każda funkcja oddaje części { x, z, f(B) }, a część rysuje kafel, w którym leży jej środek. Wymiary w metrach razy 2 (jednostki gry).
import { bridge, dodajFilar, height, lustro } from './miasto.js';
import { GLEB } from './woda.js';
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/** Dwie kratownice z jazdą dołem: os(t) daje [x, y, z] osi pomostu, bok to odległość dźwigara od osi z każdej strony, wys(t) wysokość pasa górnego. */
export function kratownica(B, os, [bl, bp], n, wys, k, { gr = 1, skrzat = true } = {}) {
  const a = os(0), b = os(1), L = Math.hypot(b[0] - a[0], b[2] - a[2]), nx = -(b[2] - a[2]) / L, nz = (b[0] - a[0]) / L, D = (e, i) => { const p = os(i / n), o = e < 0 ? -bl : bp; return [p[0] + nx * o, p[1] - 0.6, p[2] + nz * o]; }, G = (e, i) => { const p = D(e, i); return [p[0], p[1] + wys(i / n), p[2]]; };
  for (const e of [-1, 1]) for (let i = 0; i < n; i++) {
    B.belka(D(e, i), D(e, i + 1), 1.1 * gr, 1.7 * gr, k); if (i > 0 && i < n - 1) B.belka(G(e, i), G(e, i + 1), 1.1 * gr, 1.3 * gr, k);
    if (i === 0) { B.belka(D(e, 0), G(e, 1), 1.1 * gr, 1.3 * gr, k); continue; } if (i === n - 1) B.belka(G(e, i), D(e, n), 1.1 * gr, 1.3 * gr, k);
    B.belka(D(e, i), G(e, i), 0.55 * gr, 0.55 * gr, k); if (i < n - 1) i < n / 2 ? B.belka(G(e, i), D(e, i + 1), 0.6 * gr, 0.6 * gr, k) : B.belka(D(e, i), G(e, i + 1), 0.6 * gr, 0.6 * gr, k);
  }
  for (let i = 0; i <= n; i++) { const a = D(-1, i), b = D(1, i); a[1] -= 0.7; b[1] -= 0.7; B.belka(a, b, 0.6, 1.2 * gr, k); } // poprzecznice pod jezdnią
  if (skrzat) for (let i = 1; i < n; i++) { B.belka(G(-1, i), G(1, i), 0.6 * gr, 0.9 * gr, k); if (i < n - 1) { B.belka(G(-1, i), G(1, i + 1), 0.35, 0.35, k); B.belka(G(1, i), G(-1, i + 1), 0.35, 0.35, k); } }
}

/* Most Fordoński: jezdnia i tor między dwiema kratownicami. Od Fordonu 5 przęseł po 100 m z łukowym pasem górnym, dalej 8 zalewowych po 62 m z pasem prostym. */
const FA = [23684, -3603], FB = [22619, -5302], FK = '#6f7a78';
function fordonski() {
  const L = Math.hypot(FB[0] - FA[0], FB[1] - FA[1]), dx = (FB[0] - FA[0]) / L, dz = (FB[1] - FA[1]) / L, skala = L / 996, out = []; let u = 0;
  const P = s => { const x = FA[0] + dx * s, z = FA[1] + dz * s, y = bridge(x, z, 1e9)?.y ?? 14; return [x, y, z]; };
  for (let i = 0; i < 13; i++) {
    const nurt = i >= 8, l = (nurt ? 100 : 62) * skala, a = u, b = u + l; u = b; const S = P((a + b) / 2);
    out.push({ x: S[0], z: S[2], f(B) {
      const A = P(a + 1), C = P(b - 1); kratownica(B, t => mix(A, C, t), [17.2, 10.2], nurt ? 12 : 8, nurt ? t => 14 + 17 * (1 - (2 * t - 1) ** 2) : () => 16, FK, { gr: 1.1 });
      for (const s of i ? [a] : [0]) { const [x, y, z] = P(s), d = Math.min(height(x, z), lustro(x, z)), X = x + dz * 3.5, Z = z - dx * 3.5; if (!i) continue; B.blok(X, Z, dx, dz, nurt ? 4.4 : 3, 17, d - GLEB - 1, d + 3, '#4b4b4d'); dodajFilar({ x: X, z: Z, dx, dz, a: nurt ? 4.4 : 3, b: 17 }); B.blok(X, Z, dx, dz, nurt ? 3.2 : 2.2, 15, d + 3, y - 3.2, '#8a5f4c'); B.blok(X, Z, dx, dz, nurt ? 3.7 : 2.7, 15.6, y - 3.4, y - 1.6, '#aaa69c'); }
    } });
  } return out;
}
/* Most portowy (kolejowy, Brdyujście): dwa tory, każdy w swojej kratownicy, po dwa przęsła na okrągłym filarze */
function portowy() {
  const T = [[[13709, 631], [13604, 835]], [[13701, 627], [13595, 830]]], P = (t, u) => { const x = t[0][0] + (t[1][0] - t[0][0]) * u, z = t[0][1] + (t[1][1] - t[0][1]) * u; return [x, 0, z]; };
  return [{ x: 13648, z: 738, f(B) { for (const [nr, t] of T.entries()) { const Y = u => { const p = P(t, u); return [p[0], bridge(p[0], p[2], 1e9)?.y ?? 20, p[2]]; }; for (const [a, b] of [[0.25, 0.553], [0.557, 0.86]]) { const A = Y(a), C = Y(b); kratownica(B, q => mix(A, C, q), nr ? [3.6, 4.6] : [4.6, 3.6], 7, () => 11, '#a98a5c', { gr: 0.62, skrzat: false }); } const s = Y(0.555); B.rura([[s[0], lustro(s[0], s[2]) - 3, s[2]], [s[0], s[1] - 2, s[2]]], 4, '#c3bfb4', 16); B.blok(s[0], s[2], 0.46, 0.89, 4.2, 5, s[1] - 2.4, s[1] - 1.5, '#aaa69c'); } } }];
}
/** Kratownica typu W (same ukośne pręty) z ramami u góry. */
function typW(B, A, C, b, n, h, k) {
  const L = Math.hypot(C[0] - A[0], C[2] - A[2]), nx = -(C[2] - A[2]) / L, nz = (C[0] - A[0]) / L, P = (e, t, y) => { const p = mix(A, C, t); return [p[0] + nx * e * b, p[1] + y, p[2] + nz * e * b]; }, g = i => (i + 0.5) / n;
  for (const e of [-1, 1]) { B.belka(P(e, 0, 0.5), P(e, 1, 0.5), 1, 1.4, k); B.belka(P(e, g(0), h), P(e, g(n - 1), h), 1, 1.3, k); for (let i = 0; i < n; i++) { const s = i === 0 || i === n - 1 ? 1 : 0.7; B.belka(P(e, i / n, 0.5), P(e, g(i), h), i ? 0.7 : s, i ? 0.8 : 1.2, k); B.belka(P(e, g(i), h), P(e, (i + 1) / n, 0.5), i < n - 1 ? 0.7 : s, i < n - 1 ? 0.8 : 1.2, k); } }
  for (let i = 0; i < n; i++) B.belka(P(-1, g(i), h), P(1, g(i), h), 0.8, 1.1, k);
}
/* Most im. Żeglugi Bydgoskiej (ul. Sporna): czerwona kratownica 54 m nad samą jezdnią, chodnik i droga rowerowa na zewnątrz */
function zeglugi() { return [{ x: 11624, z: -143, f(B) { const A = [11615.5, 0, -196], C = [11633.5, 0, -91]; A[1] = height(A[0], A[2]); C[1] = height(C[0], C[2]); typW(B, A, C, 9.6, 9, 11.5, '#d63a2e'); } }]; }

/* Most Uniwersytecki: pylon 68,7 m z dwóch zielonych łuków (Λ i Ω) pochylonych do siebie i skrzyżowanych nad jezdnią, osiem par want */
function uniwersytecki() {
  const O = [[230, 2349], [300, 2325], [372, 2312], [440, 2294], [600, 2256]], os = z => { for (let i = 1; i < O.length; i++) if (z <= O[i][0] || i === O.length - 1) { const t = (z - O[i - 1][0]) / (O[i][0] - O[i - 1][0]); return O[i - 1][1] + (O[i][1] - O[i - 1][1]) * t; } };
  return [{ x: os(372), z: 372, f(B) {
    const Z = 372, X = os(Z), t = [os(Z + 60) - os(Z - 60), 120], l = Math.hypot(...t), dx = t[0] / l, dz = t[1] / l, g = lustro(X, Z - 40) + 2, P = (s, h, u = 0) => [X - dz * s + dx * u, h, Z + dx * s + dz * u], ZIEL = '#12857c', H = 137;
    // s: pół rozstawu nóg na wysokości h (0–1), u: pochylenie łuku wzdłuż mostu
    const luk = (dol, gora, k) => { const c = 1 - gora / H * 1.25, pol = h => h < c ? dol + (gora - dol) * h / c : gora * Math.sqrt(Math.max(0, 1 - ((h - c) / (1 - c)) ** 2)), T = []; for (let i = 0; i <= 8; i++) T.push([-pol(c * i / 8), c * i / 8]); for (let i = 1; i < 14; i++) { const a = Math.PI * i / 14; T.push([-gora * Math.cos(a), c + (1 - c) * Math.sin(a)]); } for (let i = 8; i >= 0; i--) T.push([pol(c * i / 8), c * i / 8]); return T.map(([s, h]) => P(s, g + H * h, k * (23 - 30 * h))); };
    const A = luk(34, 27, 1), C = luk(29, 30, -1); for (const p of [A, C]) B.rura(p, [3, 3.6], ZIEL, 12, [dx, 0, dz]);
    for (const s of [-7, 0, 7]) B.belka(P(s, g + H * 0.985, -7), P(s, g + H * 0.985, 7), 1.6, 1.6, '#ee8a2e'); // pomarańczowe łączniki na szczycie
    for (const p of [A, C]) for (const q of [p[0], p.at(-1)]) B.blok(q[0], q[2], dx, dz, 5, 4, Math.min(height(q[0], q[2]), lustro(q[0], q[2])) - GLEB - 1, Math.max(g, height(q[0], q[2])) + 1.2, '#b7b2a6');
    for (const e of [-1, 1]) for (const k of [-1, 1]) for (let i = 0; i < 4; i++) { const zz = Z + k * (44 + i * 30), xx = os(zz), h = 0.9 - (3 - i) * 0.045, p = P(e * 27 * Math.sqrt(1 - ((h - 0.75) / 0.25) ** 2), g + H * h, -k * (23 - 30 * h)); B.belka(p, [xx - dz * e * 25.5, height(xx, zz) + 0.2, zz + dx * e * 25.5], 0.5, 0.5, '#f0cdb4'); }
  } }];
}
/* Most Królowej Jadwigi: kamienne głowice na czterech rogach, na nich białe secesyjne latarnie z zielonym daszkiem */
function jadwigi() {
  const A = [-899, -1800], C = [-938, -1712], L = Math.hypot(C[0] - A[0], C[1] - A[1]), dx = (C[0] - A[0]) / L, dz = (C[1] - A[1]) / L;
  return [{ x: -920, z: -1752, f(B) { for (const u of [15, 84]) for (const e of [-1, 1]) { const m = bridge(A[0] + dx * u, A[1] + dz * u, 1e9); if (!m) continue; const o = e * (m.half + 1.6), x = A[0] + dx * u - dz * o, z = A[1] + dz * u + dx * o, y = m.y; B.blok(x, z, dx, dz, 2.6, 1.8, Math.min(height(x, z), lustro(x, z)) - 1, y + 2.5, '#b9ae9a'); B.blok(x, z, dx, dz, 2.9, 2.1, y + 2.5, y + 3, '#cbc2b0');
    B.rura([[x, y + 3, z], [x, y + 5, z], [x, y + 13, z]], t => 0.75 - t * 0.4, '#e9e6da', 10); B.rura([[x, y + 13, z], [x, y + 13.5, z], [x, y + 14.3, z]], t => 2.6 - t * 2.4, '#3f6b5c', 12); for (const k of [-1, 1]) B.blok(x + dx * k * 2, z + dz * k * 2, dx, dz, 0.45, 0.45, y + 11.2, y + 12.6, '#f6efd2'); } } }];
}
/* Kładka przy Łuczniczce: niebieski pochylony pylon i odciągi przy północnym brzegu */
function luczniczka() { return [{ x: 3050, z: 262, f(B) { const os = z => 3042 + (z - 246) * 0.255, y = z => height(os(z), z), S = [os(262), y(262) + 21, 258]; B.blok(os(262), 262, 0.25, 0.97, 1.2, 4, lustro(os(262), 262) - GLEB - 1, y(262) - 1, '#b7b2a6'); for (const e of [-1, 1]) { B.belka([os(264) + e * 4.6, y(264) - 1.5, 264], [S[0] + e, S[1], S[2]], 1.1, 1.1, '#2f5fa0'); for (const z of [248, 290, 312]) B.belka([S[0] + e, S[1] - 0.5, S[2]], [os(z) + e * 3.6, y(z) + 0.3, z], 0.3, 0.3, '#dfe3e6'); } } }]; }
export const ZNANE = [fordonski, zeglugi, uniwersytecki, luczniczka, portowy, jadwigi];
