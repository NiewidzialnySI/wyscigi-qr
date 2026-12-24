// Zakład Unilever: które ściany czym obłożyć i co leży na placu. Odczytane ze zdjęcia lotniczego GUGiK, zdjęć z Wikimedia Commons i OpenStreetMap. Bez DOM i three.js.

/** [środek x, środek z, skóra]: średnia narożników obrysu z kafla. */
const SKORY = [[-4948, -2176, 'ulbiuro'], [-5118, -2390, 'ulwieza'], [-5105, -2422, 'ulcegla'], [-5121, -2363, 'ulcegla'], [-4790, -2582, 'ulwysoki'],
  [-5032, -2423, 'ulprod'], [-4885, -2456, 'ulprod'], [-5082, -2445, 'ulprod'], [-4834, -2519, 'ulprod'], [-4824, -2381, 'ulprod'], [-4731, -2459, 'ulprod'], [-4743, -2398, 'ulprod'], [-4807, -2445, 'ulprod'], [-4808, -2454, 'ulprod'],
  [-5092, -2329, 'ulblacha'], [-5076, -2378, 'ulblacha'], [-4991, -2269, 'ulblacha'], [-5097, -2268, 'ulblacha'], [-5139, -2238, 'ulblacha'], [-5091, -2215, 'ulblacha'], [-5036, -2190, 'ulblacha'], [-5163, -2277, 'ulblacha'], [-5151, -2278, 'ulblacha'], [-5139, -2311, 'ulblacha'], [-5139, -2278, 'ulblacha'], [-4989, -2168, 'ulblacha'], [-5162, -2397, 'ulblacha'], [-5199, -2429, 'ulblacha'],
  [-5061, -2180, 'ulrampa'], [-4938, -2338, 'ulmaly'], [-4919, -2264, 'ulmaly'], [-4894, -2108, 'ulmaly'], [-4845, -2066, 'ulmaly'], [-4978, -2094, 'ulmaly'], [-4775, -2049, 'ulmaly'], [-4787, -2250, 'ulklinkier'], [-4633, -2483, 'ulszara']];
/** Elewacja budynku zakładu o obrysie `r`, wysokości `h` i rodzaju `kind`. */
export function skoraZakladu(b) {
  let x = 0, z = 0; const n = b.r.length / 2; for (let i = 0; i < b.r.length; i += 2) { x += b.r[i] / n; z += b.r[i + 1] / n; }
  let naj = null, d = 5; for (const s of SKORY) { const e = Math.hypot(s[0] - x, s[1] - z); if (e < d) { d = e; naj = s[2]; } }
  return naj ?? (b.kind === 8 && b.h < 9 ? 'ulnaczepa' : 'ulszara');
}

// Punkty ze zdjęcia: `m` to mapa całego zakładu (1600 px), `w` to wycinek przy bramie
let px = null;
export const ustaw = m => { px = m; };
const swiat = (u, v) => { const [[a, c], [b, d], [e, f]] = px, D = a * d - b * c, p = u - e, q = v - f; return [(d * p - b * q) / D, (a * q - c * p) / D]; };
const m = l => l.map(([u, v]) => swiat(u / 0.8, v / 0.8)), w = l => l.map(([u, v]) => swiat(860 + u / 2, 880 + v / 2));
const pas = (l, s) => l.slice(1).map((b, i) => { const a = l[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]), x = -(b[1] - a[1]) / d * s / 2, z = (b[0] - a[0]) / d * s / 2; return [[a[0] + x, a[1] + z], [b[0] + x, b[1] + z], [b[0] - x, b[1] - z], [a[0] - x, a[1] - z]]; }).concat(l.map(p => Array.from({ length: 12 }, (_, i) => [p[0] + Math.cos(i * 0.5236) * s / 2, p[1] + Math.sin(i * 0.5236) * s / 2])));

let cache = null;
/** Nawierzchnie placu: asfalt między halami, trawniki i malowane linie. */
export function nawierzchnie() {
  if (cache || !px) return cache;
  const asfalt = [
    ...pas(m([[755, 690], [770, 640], [800, 560], [833, 505], [868, 450], [905, 395], [1000, 350], [1090, 300], [1180, 268], [1240, 278], [1300, 325], [1365, 400]]), 17),
    ...pas(m([[745, 715], [800, 722], [870, 700], [950, 672], [1040, 622], [1130, 562], [1200, 505], [1300, 470], [1385, 445]]), 22),
    ...pas(m([[872, 690], [862, 640], [838, 590], [822, 540]]), 15), ...pas(m([[375, 440], [450, 385], [560, 345], [640, 318], [690, 285]]), 17),
    ...pas(m([[725, 735], [700, 800], [690, 850]]), 15), ...pas(m([[690, 855], [600, 822], [500, 785], [420, 750]]), 15),
    // parking przed biurem i wyjazd do bramy
    w([[300, 185], [330, 185], [400, 235], [435, 295], [505, 360], [595, 420], [650, 436], [740, 418], [800, 380], [850, 325], [885, 350], [835, 432], [765, 468], [700, 485], [610, 490], [530, 435], [470, 405], [420, 392], [365, 430], [330, 515], [235, 472], [262, 385], [250, 330], [300, 250]]),
    // parking pracowników
    [[-4734, -2177], [-4781, -2235], [-4814, -2209], [-4776, -2161], [-4799, -2143], [-4790, -2133]]];
  const trawa = [
    w([[425, 408], [500, 425], [560, 462], [610, 500], [545, 530], [480, 590], [440, 592], [350, 560], [345, 500], [370, 440]]), // skwer przy bramie
    w([[300, 175], [285, 260], [225, 340], [265, 400], [225, 470], [100, 400], [160, 410], [230, 260], [285, 160]]), // przed biurem
    [[-4957, -2323], [-4935, -2314], [-4933, -2318], [-4923, -2340], [-4917, -2347], [-4939, -2357], [-4930, -2359], [-4920, -2355], [-4912, -2346], [-4932, -2313], [-4938, -2310], [-4959, -2319]],
    [[-4936, -2258], [-4941, -2261], [-4940, -2265], [-4922, -2302], [-4893, -2325], [-4859, -2281], [-4857, -2274], [-4859, -2270], [-4889, -2248], [-4898, -2245], [-4907, -2245], [-4914, -2247], [-4910, -2256], [-4904, -2276], [-4923, -2285]],
    [[-5170, -2227], [-5178, -2208], [-5175, -2203], [-5170, -2206], [-5164, -2224]], [[-5189, -2237], [-5196, -2222], [-5189, -2210], [-5184, -2212], [-5176, -2230]],
    m([[1240, 1085], [1290, 1020], [1310, 990], [1400, 945], [1450, 905], [1560, 960], [1430, 1075], [1370, 1115]]), m([[1375, 760], [1400, 745], [1475, 835], [1520, 900], [1450, 900]])]; // panele i pas przy żywopłocie
  const [dx, dz] = swiat(1077, 1129), linie = [];
  // Miejsca postojowe przed biurem: rząd przy budynku i dwa rzędy pośrodku
  const rzad = (a, b, gl) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-u[1], u[0]]; for (let s = 0; s <= L; s += 5) { const x = a[0] + u[0] * s, z = a[1] + u[1] * s, e = 0.11; linie.push([[x - u[0] * e, z - u[1] * e], [x + u[0] * e, z + u[1] * e], [x + u[0] * e + n[0] * gl, z + u[1] * e + n[1] * gl], [x - u[0] * e + n[0] * gl, z - u[1] * e + n[1] * gl]]); } };
  const [p1, p2, p3, p4] = w([[318, 200], [272, 330], [398, 285], [340, 395]]); rzad(p1, p2, -9.4); rzad(p3, p4, 9.4); rzad(p3, p4, -9.4);
  const zebra = (u, v, a, sz) => { const [x, z] = w([[u, v]])[0], c = Math.cos(a), s = Math.sin(a); for (let e = -sz / 2; e < sz / 2; e += 2) linie.push([[-2.4, e], [2.4, e], [2.4, e + 1], [-2.4, e + 1]].map(([p, q]) => [x + c * p - s * q, z + s * p + c * q])); };
  zebra(745, 422, -0.45, 12); zebra(180, 535, 0.3, 11);
  const kw = r => [[dx - r, dz - r], [dx + r, dz - r], [dx + r, dz + r], [dx - r, dz + r]], pole = kw(5), H = [[-1.9, -2.6, -1.1, 2.6], [1.1, -2.6, 1.9, 2.6], [-1.2, -0.4, 1.2, 0.4]].map(([a, b, c, d]) => [[dx + a, dz + b], [dx + c, dz + b], [dx + c, dz + d], [dx + a, dz + d]]);
  const rama = [[-5, -5, 5, -4.3], [-5, 4.3, 5, 5], [-5, -5, -4.3, 5], [4.3, -5, 5, 5]].map(([a, b, c, d]) => [[dx + a, dz + b], [dx + c, dz + b], [dx + c, dz + d], [dx + a, dz + d]]);
  return cache = { asfalt: [...asfalt, pole], trawa, linie: [...linie, ...H], zolte: rama, dron: [dx, dz] };
}
/** Wielokąt przycięty do kwadratu kafla. */
export function przytnij(r, ox, oz, S) {
  for (const [i, s, v] of [[0, 1, ox], [0, -1, ox + S], [1, 1, oz], [1, -1, oz + S]]) { const o = []; r.forEach((p, j) => { const q = r[(j + 1) % r.length], a = (p[i] - v) * s, c = (q[i] - v) * s; if (a >= 0) o.push(p); if (a * c < 0) { const f = a / (a - c); o.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]); } }); r = o; if (r.length < 3) return null; }
  return r;
}
export const wielokat = (r, x, z) => { let on = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [a, b] = r[i], [c, d] = r[j]; if (b > z !== d > z && x < (c - a) * (z - b) / (d - b) + a) on = !on; } return on; };
/** Stojaki pod wiatą i szlaban przy bramie; trafiają do zwykłych obiektów ulicznych, więc da się je potrącić. */
export const MEBLE = { '-5_-3': { bikes: [0, 1, 2].flatMap(i => [-4, 3.4].map(e => [-4818.5 + i * 5.4 + 0.582 * e, -2227.2 - i * 3.9 + 0.814 * e, -2.19, 5])), gate: [[-4771.5, -2111, 0.15, 8.4]] } };
/** Auta stojące na malowanych miejscach przed biurem: [x, z, kierunek, los modelu]. */
export const AUTA = { '-5_-3': [[-4907, -2185.6, -2.82, 0.13], [-4910.2, -2176.2, -2.82, 0.884], [-4911.8, -2171.4, -2.82, 0.261], [-4913.4, -2166.7, -2.82, 0.638], [-4916.6, -2157.2, -2.82, 0.392], [-4892.8, -2165.5, -2.67, 0.884], [-4895, -2161, -2.67, 0.261], [-4897.3, -2156.6, -2.67, 0.638], [-4901.8, -2147.7, -2.67, 0.392], [-4904.1, -2143.2, -2.67, 0.769], [-4906.4, -2138.8, -2.67, 0.146], [-4884.4, -2161.2, -2.67, 0.261], [-4886.7, -2156.8, -2.67, 0.638], [-4891.2, -2147.9, -2.67, 0.392], [-4893.5, -2143.4, -2.67, 0.769], [-4895.7, -2138.9, -2.67, 0.146]] };
