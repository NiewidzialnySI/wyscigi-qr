import { skoraZakladu } from './unilever-dane.js';
// Które budynki dostają własną elewację: środek z OpenStreetMap, wygląd i (gdy pomiar jest zawyżony) prawdziwa wysokość w jednostkach gry.
const LISTA = [[2347, -534, 'focus'], [1368, 1422, 'arkady', 28], [8945, -654, 'pomorska'], [-2081, -411, 'rondo'], [20667, -7938, 'fordon'], [15373, -3257, 'auchan'], [752, -1544, 'rywal'], [392, -832, 'jedynak'],
  [-1412, -717, 'mcdonalds'], [954, 3624, 'mcdonalds', 9], [16726, -3208, 'mcdonalds', 9], [1200, 3986, 'kfc'], [19944, -4426, 'kfc', 10], [7388, 570, 'optimum'], [7434, 576, 'optdol'], [7447, 511, 'optimum']];
/** Oznacza budynek galerii albo baru i poprawia jego wysokość. */
export function skoraBudynku(b) {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < b.r.length; i += 2) { x0 = Math.min(x0, b.r[i]); x1 = Math.max(x1, b.r[i]); z0 = Math.min(z0, b.r[i + 1]); z1 = Math.max(z1, b.r[i + 1]); }
  if (b.orto) { b.skora = skoraZakladu(b); return; } // Unilever
  if ((x1 - x0) * (z1 - z0) < 1200) return; const s = LISTA.find(([x, z]) => x > x0 && x < x1 && z > z0 && z < z1); if (s) { b.skora = s[2]; if (s[2] === 'pomorska') { delete b.parts; b.h = 23; } /* pomiar z lotu jest sprzed rozbudowy galerii, obrys z mapy już po niej */ if (s[3] && !b.parts) b.h = s[3]; }
}
/** Ściany wejść, które wystają poza obrys z mapy (miedziany cylinder w Zielonych Arkadach). */
export const DODATKI = { arkady: Array.from({ length: 8 }, (_, i) => [i, i + 1].flatMap(k => [1378 + Math.cos(k / 8 * Math.PI) * 16.5, 1522.5 + Math.sin(k / 8 * Math.PI) * 16.5])) };
