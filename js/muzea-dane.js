// Które budynki są muzeami i jak liczyć na ich ścianach przęsła okien. Bez DOM i three.js.
/** [x, z w środku obrysu, skóra]. */
export const MUZEA = [[360, -530, 'mgdanska'], [-400, -147, 'mpieniadz'], [-425, -10, 'mczerwony'], [-690, 12, 'mwyczol'], [-3381, -1569, 'mkanal'], [2745, -4350, 'mwojsko'], [-720, -140, 'mrother'], [-1281, 549, 'mwieza']];
/** Skóra: [szerokość przęsła w jednostkach, ile przęseł mieści obrazek]. */
export const PRZESLA = { mgdanska: [5.7, 2], mpieniadz: [6, 2], mczerwony: [6.2, 2], mwyczol: [6, 2], mkanal: [6, 2], mwojsko: [8, 4], mrother: [5, 4], mrotherc: [9, 2] };
/** Początek i koniec obrazka na ścianie długości `len`: zawsze całe okna, a wąskie ściany gładkie (pół przęsła między oknami). */
export function przesla(skora, len) {
  const p = PRZESLA[skora]; if (!p) return null; const n = Math.round(len / p[0]);
  return n ? [0, n / p[1]] : [0, 0.12 / p[1]];
}
/** Młyny Rothera: dwa spichrze w pruski mur i ceglany młyn w narożniku (54 na 59,5 jednostki). */
export const MLYN = { a: 54, b: 59.5, h: 37 };
export const pasyRothera = i => ({ 0: [['mrotherc', 0, 0.3], ['mrother', 0.3, 1]], 3: [['mrotherc', 0, 1]], 4: [['mrotherc', 0, 1]], 7: [['mrother', 0, 0.677], ['mrotherc', 0.677, 1]] })[i];
/** Ceglany komin młynów; zastępuje zwykły komin w biało-czerwone pasy z danych mapy. */
export const KOMIN = { x: -646.3, z: -152.1, h: 56, r: 2.6 };
/** Prostokąt przy ścianie: punkt na ścianie, kierunek na zewnątrz, pół szerokości i odległości początku i końca od ściany. */
const prostokat = (x, z, nx, nz, p, a, b) => { const k = [[a, -p], [b, -p], [b, p], [a, p]].map(([o, s]) => [x + nx * o - nz * s, z + nz * o + nx * s]); return k.map((q, i) => [...q, ...k[(i + 1) % 4]]); };
/** Dodatkowe ściany do zderzeń: schody i słupki Centrum Pieniądza, portal przy Gdańskiej 4. */
export const SCIANY_MUZEOW = { mgdanska: prostokat(356.9, -541.6, -0.918, -0.395, 3, 0, 2), mpieniadz: [prostokat(-394.1, -144.4, 0.955, 0.295, 3.7, 0, 8.6), ...Array.from({ length: 7 }, (_, i) => { const u = (0.4 + i * 4.78) / 29.5; return prostokat(-412.6 - 7.2 * u, -164 + 28.6 * u, -0.97, -0.244, 0.3, 5, 5.6); })].flat() };
