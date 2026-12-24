// Uliczki od Starego Rynku do pomnika Kazimierza Wielkiego: elewacje, mury miejskie, plac, zabytkowy tramwaj. Obrysy z OpenStreetMap i GUGiK, wygląd według zdjęć z Wikimedia Commons (tylko jako wzór). 1 m = 2.
import { MUR_BRAMY } from './parking-pb.js';
/** Ściany z własną elewacją, zapis jak w FRONTY w rynek-dane.js. */
export const FRONTY_BLANKI = [
  // Octownia (Trybunalska 2): biały mur w czarną kratownicę i trzy szczyty
  ['oct', -264.8, 371.2, -246.6, 324.2, 15.6, '#e6e2d6'], ['octbok', -288, 363.2, -264.8, 371.2, 15.6, '#e6e2d6'],
  // Parking Pod Blankami: ceglana bryła z małymi szczelinami i skrzydło z czerwonych pionowych płyt
  ['parkC', -10.2, 384, -161.2, 338.4, 25, '#8f4029'], ['parkC', -170.8, 335.6, -213, 322.8, 25, '#8f4029'], ['parkE', -161.2, 338.4, -169.2, 370.75, 25, '#8f4029'], ['parkW', -178.8, 367.8, -170.8, 335.6, 25, '#8f4029'], ['parkZ', -213, 322.8, -222.4, 354.4, 25, '#8f4029'], ['parkC', -222.4, 354.4, -178.8, 367.8, 25, '#8f4029'], ['parkC', -169.2, 370.75, -165.8, 371.8, 25, '#8f4029'], ['parkP', -165.8, 371.8, -169.6, 385.8, 25, '#9a4a38'], ['parkP', -169.6, 385.8, -100.4, 403.8, 25, '#9a4a38'], ['parkP', -100.4, 403.8, -97.2, 392.4, 25, '#9a4a38'], ['parkC', -97.2, 392.4, -29, 412.6, 25, '#8f4029'], ['parkB', -18.6, 412.8, -12.4, 393.2, 25, '#8f4029'],
  // Nowe kamienice przy Pod Blankami, naprzeciw murów
  ['b1', -57.4, 350.6, -41.2, 355.24, 24, '#e2a04c'], ['b2', -41.2, 355.24, -28.8, 358.8, 24, '#a9b56a'], ['b3', -28.8, 358.8, -20, 362.04, 21.6, '#a8685a'], ['b4', -20, 362.04, -8, 366.46, 24, '#ddcf9c'], ['b5', -8, 366.46, 5.4, 371.4, 24, '#e9e9e4'],
  // Róg Długiej i Jana Kazimierza: biblioteka (41), pomarańczowy dom za tramwajem (43), sąd (52)
  ['d41', -3.4, 273.2, 36.4, 284.8, 17.6, '#e6cc8c'], ['d41', 36.4, 284.8, 50, 232.4, 17.6, '#e6cc8c'], ['d43', 54.2, 288.2, 92.6, 299.6, 17.6, '#d98a5c'], ['d43', 67.8, 234.4, 54.2, 288.2, 17.6, '#d98a5c'], ['d52', 85, 323.6, 55.2, 314.4, 29.8, '#d9d7d2'], ['d52r', 55.2, 314.4, 48.6, 317.6, 29.8, '#d9d7d2'], ['d52', 48.6, 317.6, 29, 377.8, 29.8, '#d9d7d2'],
];
export const KROL = [-215.2, 384.6], TRAMWAJ33 = [75, 301.2, 0.273];
/** Bruk wokół pomnika i przejście w stronę Wałów Jagiellońskich. */
export const PLAC_KROLA = [-240, 400, -235, 388, -231, 376, -222, 370, -208, 369, -196, 373, -186, 372, -178, 385, -178, 402, -183, 418, -192, 432, -236, 432, -246, 420];
/** Przejście pod parkingiem: od wylotu Przesmyku na plac przy pomniku (OpenStreetMap: tunnel=building_passage). Dzieli bryłę parkingu na część zachodnią i wschodnią. */
export const PRZEJSCIE = [-160.6, 336, -169.4, 371.6, -172, 380, -183, 378, -179.4, 368.8, -171.4, 333.4];
const PARKING = [[-161.2, 338.4, -10.2, 384, -6, 394.8, -12.4, 393.2, -18.6, 412.8, -28, 409.8, -29, 412.6, -97.2, 392.4, -100.4, 403.8, -169.6, 385.8, -165.8, 371.8, -169.2, 370.75], [-213, 322.8, -170.8, 335.6, -178.8, 367.8, -222.4, 354.4]];
/** Mury miejskie: [punkty, grubość, wysokość], wysokość schodzi stopniami jak na zdjęciach. */
export const MURY = [
  [[-92.8, 410.2, -86, 411.4, -81.4, 412.8, -65.8, 414.4, -47, 417, -34.5, 418.6, -16.8, 419.1], 1.9, 3.6],
  [[-320, 336.4, -315.2, 339.4, -301.5, 351, -287.9, 362.6], 1.6, 4.2],
  [[-378.2, 300, -371.4, 304.6], 1.7, 5], [[-364.4, 306, -350.4, 314.8], 1.7, 5],
];
/** Przypory murów i baszta: [x, z, bok u, bok v, wysokość, obrót]. */
export const PRZYPORY = [[-85.6, 413.4, 3, 4, 6.4, 0.1], [-70.6, 413.6, 2.8, 2.4, 5.2, 0.1], [-61.5, 417, 3.4, 2.6, 5.4, 0.1], [-32.4, 420.4, 4, 2.4, 5, 0.1]];
export const BASZTA = [-367.4, 307.2, 3.9, 12.8], MUREK = [-224.9, 363.9, -218.2, 362.1, -207.8, 361.5, -194.9, 364.3, -180.8, 368.4];
/** Uliczki, przy których stoją latarnie w kształcie dawnych gazowych. */
const STARE = new Set(['Długa', 'Stefana Batorego', 'Batorego', 'Jana Kazimierza', 'Zaułek', 'Pod Blankami', 'Przesmyk', 'Jezuicka', 'Niedźwiedzia', 'Teofila Magdzińskiego', 'Magdzińskiego', 'Trybunalska', 'Farna', 'Kręta', 'Podwale']);
const blisko = (l, x, z, r) => { for (let i = 0; i + 3 < l.length; i += 2) { const dx = l[i + 2] - l[i], dz = l[i + 3] - l[i + 1], u = Math.max(0, Math.min(1, ((x - l[i]) * dx + (z - l[i + 1]) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(l[i] + dx * u - x, l[i + 1] + dz * u - z) < r) return true; } return false; };
const DLUGA = [-133, 251.6, 40, 299.6, 92.8, 314], DL = Math.atan2(48, 173), wDlugiej = (u, o) => [-133 + Math.cos(DL) * u - Math.sin(DL) * o, 251.6 + Math.sin(DL) * u + Math.cos(DL) * o, DL];
/** Ogródek restauracji po północnej stronie Długiej. */
export const OGRODKI_DLUGA = [92, 101, 110].map(u => wDlugiej(u, -9.2));
/** Tabliczki Bydgoskiej Alei Autografów w chodniku. */
export const AUTOGRAFY = Array.from({ length: 34 }, (_, i) => wDlugiej(12 + i * 4.6, 8.4));
const ruina = b => b.kind === 8 && [[-378, 299.6], [-320.2, 336.8]].some(([x, z]) => Math.hypot(b.r[0] - x, b.r[1] - z) < 1.5) || Math.hypot(b.r[0] + 92.8, b.r[1] - 409.2) < 1.5;

/** Poprawia dane kafla: ruiny murów przestają być budynkami, Octownia dostaje trzy szczyty, a latarnie dawny kształt. Zwraca dodatkowe przeszkody [ax, az, bx, bz, wysokość]. */
export function poprawBlanki(t) {
  const L = t.names.filter(s => STARE.has(s.name) && s.l.some((v, i) => i % 2 === 0 && v > -470 && v < 320 && s.l[i + 1] > -200 && s.l[i + 1] < 460)).map(s => s.l);
  if (L.length) for (const p of t.lamps) if (!p.retro && L.some(l => blisko(l, p[0], p[1], 11))) p.retro = p.stara = true;
  const out = [], moje = (x, z) => Math.floor(x / 1000) === t.tx && Math.floor(z / 1000) === t.tz;
  if (t.key === '0_0' || t.key === '-1_0') for (let u = 10, i = 0; u < 172; u += 27, i++) { const p = wDlugiej(u, i % 2 ? 9.8 : -9.8); if (moje(p[0], p[1]) && !t.lamps.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 14) && !OGRODKI_DLUGA.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 5)) t.lamps.push(Object.assign([p[0], p[1], p[2] + (i % 2 ? Math.PI : 0), 0], { retro: true, stara: true })); }
  const sc = (x, z, a, l, w, h) => { const c = Math.cos(a) * l / 2, s = Math.sin(a) * l / 2, e = -Math.sin(a) * w / 2, f = Math.cos(a) * w / 2, P = [[x - c - e, z - s - f], [x + c - e, z + s - f], [x + c + e, z + s + f], [x - c + e, z - s + f]]; P.forEach((p, i) => out.push([...p, ...P[(i + 1) % 4], h])); };
  if (t.key === '0_0') sc(TRAMWAJ33[0], TRAMWAJ33[1], TRAMWAJ33[2], 20.8, 4.3, 7);
  if (t.key !== '-1_0') return out; for (const m of MUR_BRAMY) out.push([...m, 25]);
  t.builds = t.builds.filter(b => !ruina(b)).flatMap(b => b.r.length === 24 && Math.hypot(b.r[0] + 213, b.r[1] - 322.8) < 1 ? PARKING.map((r, i) => ({ ...b, r: Float64Array.from(r), brama: i === 0 })) : [b]); t.trees = t.trees.filter(p => Math.hypot(p[0] - KROL[0], p[1] - KROL[1]) > 11);
  sc(KROL[0], KROL[1], Math.PI / 2, 8.2, 4.4, 14); for (const [p, , h] of [...MURY, [MUREK, 0.6, 3]]) for (let i = 0; i + 3 < p.length; i += 2) out.push([p[i], p[i + 1], p[i + 2], p[i + 3], h]); for (const [x, z, l, w, h, a] of PRZYPORY) sc(x, z, a, l, w, h); sc(BASZTA[0], BASZTA[1], 0.6, 6, 6, 13);
  const o = t.builds.find(b => Math.hypot(b.r[0] + 264.8, b.r[1] - 371.2) < 1); if (o) { // trzy szczyty od strony pomnika
    const A = [-264.8, 371.2], B = [-246.6, 324.2], C = [-271.4, 314.4], D = [-288, 363.2], P = (u, v, y) => [A[0] + (B[0] - A[0]) * u + ((D[0] - A[0]) * (1 - u) + (C[0] - B[0]) * u) * v, A[1] + (B[1] - A[1]) * u + ((D[1] - A[1]) * (1 - u) + (C[1] - B[1]) * u) * v, y], E = 15.6, K = 29.2, S = 27.4, V = [0, 1, 2, 3].map(i => P(i / 3, 0, E)), G = [0, 1, 2].map(i => P((i + 0.5) / 3, 0, S)), R = [0, 1, 2].map(i => P((i + 0.5) / 3, 0.5 * (S - E) / (K - E), S)), k = u => P(u, 0.5, K);
    o.parts = [...[0, 1, 2].flatMap(i => [[V[i], G[i], R[i]], [G[i], V[i + 1], R[i]]]), [V[1], R[0], k(1 / 6), k(0.5), R[1]], [V[2], R[1], k(0.5), k(5 / 6), R[2]], [V[0], R[0], k(1 / 6), k(0)], [V[3], k(1), k(5 / 6), R[2]], [k(0), k(1 / 6), k(0.5), k(5 / 6), k(1), P(1, 1, E), P(0, 1, E)]]; o.h = K; }
  return out;
}
