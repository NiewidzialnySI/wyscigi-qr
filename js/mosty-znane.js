// Konstrukcje znanych mostów: każda funkcja oddaje części { x, z, f(B) }, a część rysuje kafel, w którym leży jej środek. Wymiary w metrach razy 2 (jednostki gry).
import { bridge, height, lustro } from './miasto.js';
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/** Dwie kratownice z jazdą dołem: os(t) daje [x, y, z] osi pomostu, bok to odległość dźwigara od osi z każdej strony, wys(t) wysokość pasa górnego. */
export function kratownica(B, os, [bl, bp], n, wys, k, { gr = 1, skrzat = true } = {}) {
  const a = os(0), b = os(1), L = Math.hypot(b[0] - a[0], b[2] - a[2]), nx = -(b[2] - a[2]) / L, nz = (b[0] - a[0]) / L, D = (e, i) => { const p = os(i / n), o = e < 0 ? -bl : bp; return [p[0] + nx * o, p[1] - 0.6, p[2] + nz * o]; }, G = (e, i) => { const p = D(e, i); return [p[0], p[1] + wys(i / n), p[2]]; };
  for (const e of [-1, 1]) for (let i = 0; i < n; i++) {
    B.belka(D(e, i), D(e, i + 1), 1.1 * gr, 1.7 * gr, k); if (i > 0 && i < n - 1) B.belka(G(e, i), G(e, i + 1), 1.1 * gr, 1.3 * gr, k);
    if (i === 0) { B.belka(D(e, 0), G(e, 1), 1.1 * gr, 1.3 * gr, k); continue; } if (i === n - 1) B.belka(G(e, i), D(e, n), 1.1 * gr, 1.3 * gr, k);
    B.belka(D(e, i), G(e, i), 0.55 * gr, 0.55 * gr, k); if (i < n - 1) i < n / 2 ? B.belka(G(e, i), D(e, i + 1), 0.6 * gr, 0.6 * gr, k) : B.belka(D(e, i), G(e, i + 1), 0.6 * gr, 0.6 * gr, k);
  }
  for (let i = 0; i <= n; i++) B.belka(D(-1, i), D(1, i), 0.6, 1.4 * gr, k); // poprzecznice pod jezdnią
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
      const A = P(a + 1), C = P(b - 1); kratownica(B, t => mix(A, C, t), [10.2, 17.2], nurt ? 12 : 8, nurt ? t => 14 + 17 * (1 - (2 * t - 1) ** 2) : () => 16, FK, { gr: 1.1 });
      for (const s of i ? [a] : [0]) { const [x, y, z] = P(s), d = Math.min(height(x, z), lustro(x, z)), X = x - dz * 3.5, Z = z + dx * 3.5; if (!i) continue; B.blok(X, Z, dx, dz, nurt ? 4.4 : 3, 17, d - 3, d + 3, '#4b4b4d'); B.blok(X, Z, dx, dz, nurt ? 3.2 : 2.2, 15, d + 3, y - 3.2, '#8a5f4c'); B.blok(X, Z, dx, dz, nurt ? 3.7 : 2.7, 15.6, y - 3.4, y - 1.6, '#aaa69c'); }
    } });
  } return out;
}
/* Most im. Żeglugi Bydgoskiej (ul. Sporna): stalowa kratownica typu W, 54 m */
function zeglugi() { return [{ x: 11624, z: -143, f(B) { const A = [11615.5, 0, -196], C = [11633.5, 0, -91]; A[1] = height(A[0], A[2]); C[1] = height(C[0], C[2]); kratownica(B, t => mix(A, C, t), [16, 16], 10, () => 13, '#3f6f9a', { skrzat: false, gr: 0.9 }); } }]; }

/* Most Uniwersytecki: pylon 68,7 m z dwóch przenikających się części (Λ i Ω) z owalnych rur i osiem par want */
function uniwersytecki() {
  const os = z => { const p = [[230, 2349], [300, 2325], [396, 2307], [440, 2294], [600, 2256]]; for (let i = 1; i < p.length; i++) if (z <= p[i][0] || i === p.length - 1) { const t = (z - p[i - 1][0]) / (p[i][0] - p[i - 1][0]); return p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t; } };
  return [{ x: os(396), z: 396, f(B) {
    const Z = 396, X = os(Z), t = [os(Z + 20) - os(Z - 20), 40], l = Math.hypot(...t), dx = t[0] / l, dz = t[1] / l, y = height(X, Z), g = y - 6, P = (s, h, u = 0) => [X - dz * s + dx * u, h, Z + dx * s + dz * u], K = '#e07a1f';
    B.rura(Array.from({ length: 25 }, (_, i) => { const q = i / 24 * 2 - 1, a = Math.abs(q); return P(Math.sign(q) * 31 * a ** 1.35, g + 137 * (1 - a ** 1.9)); }), 2.4, K, 12, [dx, 0, dz]);
    B.rura(Array.from({ length: 25 }, (_, i) => { const f = i / 24 * Math.PI * 1.36 - Math.PI * 0.18; return P(Math.cos(f) * 24, g + 62 + Math.sin(f) * 38); }), 1.8, K, 12, [dx, 0, dz]);
    for (const e of [-1, 1]) for (const k of [-1, 1]) for (let i = 0; i < 4; i++) { const zz = Z + k * (52 + i * 38), xx = os(zz); B.belka(P(e * 3, y + 122 - i * 8), [xx - dz * e * 25, height(xx, zz) + 0.5, zz + dx * e * 25], 0.45, 0.45, '#eef0ee'); }
  } }];
}
export const ZNANE = [fordonski, zeglugi, uniwersytecki];
