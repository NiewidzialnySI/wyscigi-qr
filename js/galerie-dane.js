import { skoraZakladu } from './unilever-dane.js';
import { MUZEA, PRZESLA, SCIANY_MUZEOW, pasyRothera } from './muzea-dane.js';
// Które budynki dostają własną elewację: środek z OpenStreetMap, wygląd i (gdy pomiar jest zawyżony) prawdziwa wysokość w jednostkach gry.
const LISTA = [[2347, -534, 'focus'], [1368, 1422, 'arkady', 28], [8945, -654, 'pomorska'], [-2081, -411, 'rondo'], [20667, -7938, 'fordon'], [15373, -3257, 'auchan'], [752, -1544, 'rywal'], [392, -832, 'jedynak'], [1760, 3240, 'comfy', 16], [1750, 3010, 'comfy', 16], [8510, -480, 'batory'], [-7075, -2225, 'miedzyn'], [832, -1570, 'bss'],
  [-1412, -717, 'mcdonalds'], [954, 3624, 'mcdonalds', 9], [16726, -3208, 'mcdonalds', 9], [1200, 3986, 'kfc'], [19944, -4426, 'kfc', 10], [7388, 570, 'optimum'], [7434, 576, 'optdol'], [7447, 511, 'optimum']];
/** Oznacza budynek galerii albo baru i poprawia jego wysokość. */
export function skoraBudynku(b) {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < b.r.length; i += 2) { x0 = Math.min(x0, b.r[i]); x1 = Math.max(x1, b.r[i]); z0 = Math.min(z0, b.r[i + 1]); z1 = Math.max(z1, b.r[i + 1]); }
  if (b.orto) { b.skora = skoraZakladu(b); return; } // Unilever
  const m = (x1 - x0) * (z1 - z0) > 600 && MUZEA.find(([x, z]) => x > x0 && x < x1 && z > z0 && z < z1); if (m) { b.skora = m[2]; if (m[2] === 'mwieza') delete b.parts; return; } // wieża ciśnień ma własną bryłę
  if ((x1 - x0) * (z1 - z0) < 1200) return; const s = LISTA.find(([x, z]) => x > x0 && x < x1 && z > z0 && z < z1); if (s) { b.skora = s[2]; if (s[2] === 'pomorska') { delete b.parts; b.h = 23; } if (s[2] === 'comfy' || s[2] === 'batory') delete b.parts;  /* pomiar z lotu jest sprzed rozbudowy galerii, obrys z mapy już po niej */ if (s[3] && !b.parts) b.h = s[3]; }
}
/** Ściany wejść, które wystają poza obrys z mapy (miedziany cylinder w Zielonych Arkadach). */
export const SLUP = { x: 1608, z: 2975, r: 5, a: 1.7, h: 50 }; // słup z szyldami Comfy Parku
export const WIEZE_BATORY = [0.1, 0.3, 0.5, 0.7, 0.9]; // wieże z listew przed frontem Batorego, od południa
export const SLUP_BATORY = { x: 8632, z: -343 };
const kwadrat = (x, z, r) => [[x - r, z - r, x + r, z - r], [x + r, z - r, x + r, z + r], [x + r, z + r, x - r, z + r], [x - r, z + r, x - r, z - r]];
export const DODATKI = { ...SCIANY_MUZEOW, batory: [...WIEZE_BATORY.map(u => [8570.2 + 1.6 * u + 6.5, -355.2 - 256.8 * u]), [SLUP_BATORY.x, SLUP_BATORY.z]].flatMap(p => kwadrat(...p, 4)), comfy: [[-1, -1, 1, 1], [-1, 1, 1, -1]].map(q => q.map((v, i) => (i % 2 ? SLUP.z : SLUP.x) + v)), arkady: Array.from({ length: 8 }, (_, i) => [i, i + 1].flatMap(k => [1378 + Math.cos(k / 8 * Math.PI) * 16.5, 1522.5 + Math.sin(k / 8 * Math.PI) * 16.5])) };
/**
 * Pasy jednej ściany galerii od lewej do prawej (patrząc z zewnątrz): [skóra, początek 0-1, koniec 0-1, kolor gładkiej ściany].
 * Większość galerii ma wszędzie jedną skórę. `lx, lz` to lewy koniec ściany.
 */
const PASY = {
  mrother: pasyRothera, mwieza: () => [],
  comfy: (i, n) => (n > 10 && i >= 11 ? [['comfytyl', 0, 1]] : null),
  miedzyn: i => ({ 2: [['miedzc', 0, 0.18], ['miedzz', 0.18, 1]], 4: [['miedzc', 0, 0.35], ['miedzyn', 0.35, 1]], 6: [['miedzyn', 0, 0.6], ['miedzc', 0.6, 1]], 7: [['miedzz', 0, 1]], 8: [['miedzz', 0, 0.82], ['miedzc', 0.82, 1]] })[i],
  bss: i => ({ 0: [['gladki', 0, 1, '#9fcdbd']], 2: [['gladki', 0, 1, '#e9e8e2']] })[i]
};
export function pasySciany(b, lx, lz) {
  const f = PASY[b.skora]; if (f) for (let i = 0, n = b.r.length / 2; i < n; i++) if (Math.abs(b.r[i * 2] - lx) + Math.abs(b.r[i * 2 + 1] - lz) < 0.1) return f(i, n) ?? [[b.skora, 0, 1]];
  return [[b.skora, 0, 1]];
}
/** Kryte galerie: sklepy mają wejścia w środku, więc na zewnątrz nie ma ich drzwi ani szyldów. Batory i Comfy Park rysują własne. Muzea też mają swoje napisy. */
const KRYTE = /^(focus|arkady|pomorska|rondo|fordon|auchan|comfy|batory)$/;
export const wGalerii = (t, x, z) => t.builds.some(b => { if (!(b.blok?.galeria || KRYTE.test(b.skora ?? '') || PRZESLA[b.skora]) || x < b.box[0] - 4 || x > b.box[1] + 4 || z < b.box[2] - 4 || z > b.box[3] + 4) return false; let w = false; const r = b.r; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const dx = r[i] - r[j], dz = r[i + 1] - r[j + 1], u = Math.max(0, Math.min(1, ((x - r[j]) * dx + (z - r[j + 1]) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(r[j] + dx * u - x, r[j + 1] + dz * u - z) < 4) return true; if (r[i + 1] > z !== r[j + 1] > z && x < (r[j] - r[i]) * (z - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) w = !w; } return w; });
