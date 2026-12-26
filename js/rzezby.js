// Rzeźby parkowe lepione w kodzie: zaokrąglone kości i elipsoidy zlewają się w jedną gładką bryłę (jak glina), a z niej powstaje siatka.
// Układ: x w prawo patrząc na rzeźbę od frontu, y w górę, z w stronę patrzącego. Jednostki gry (2 na metr).
import * as THREE from 'three';

/** Kość od `a` do `b` o promieniach r0 i r1; `k`: jak mocno zlewa się z resztą, `s`: chropowatość (skała, grzywa). */
export const kosc = (a, b, r0, r1 = r0, k = 0.16, s = 0) => ({ a, b, r0, r1, k, s });
/** Elipsoida w punkcie `c`, promienie `r`, obrót `o` (x, y, z). */
export const jajo = (c, r, o = [0, 0, 0], k = 0.2, s = 0) => ({ c, r, o, k, s });

const szum = (x, y, z) => Math.sin(x * 2.1 + Math.sin(y * 1.7 + z) * 1.3) * 0.5 + Math.sin(y * 3.3 + Math.sin(z * 2.9 + x * 1.1) * 1.4) * 0.3 + Math.sin(z * 5.1 + x * 4.3 + y * 1.9) * 0.2;

/** Lepi listę kości i elipsoid w jedną siatkę; `oczko` to rozmiar siatki. Generator, żeby długa praca dzieliła się na klatki. */
export function* ulep(lista, oczko, dno = -1e9) { // `dno`: poniżej tej wysokości nic nie widać, więc nie powstaje
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], zas = lista.map(p => {
    const z = p.k + p.s + oczko * 2, q = p.c ? [0, 1, 2].map(i => { const m = Math.max(...p.r) + z; return [p.c[i] - m, p.c[i] + m]; }) : [0, 1, 2].map(i => [Math.min(p.a[i] - p.r0, p.b[i] - p.r1) - z, Math.max(p.a[i] + p.r0, p.b[i] + p.r1) + z]);
    q.forEach(([a, b], i) => { lo[i] = Math.min(lo[i], a); hi[i] = Math.max(hi[i], b); }); return q;
  });
  lo[1] = Math.max(lo[1], dno); const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / oczko) + 2), sx = 1, sy = n[0], sz = n[0] * n[1], pole = new Float32Array(n[0] * n[1] * n[2]).fill(1e3), M = new THREE.Matrix3(), M4 = new THREE.Matrix4(), E = new THREE.Euler(); let praca = 0;
  for (const [nr, p] of lista.entries()) {
    const [X, Y, Z] = zas[nr].map(([a, b], i) => [Math.max(0, Math.floor((a - lo[i]) / oczko)), Math.min(n[i] - 1, Math.ceil((b - lo[i]) / oczko))]); let e, bx, by, bz, bb;
    if (p.c) e = M.setFromMatrix4(M4.makeRotationFromEuler(E.set(...p.o))).elements; else { bx = p.b[0] - p.a[0]; by = p.b[1] - p.a[1]; bz = p.b[2] - p.a[2]; bb = bx * bx + by * by + bz * bz || 1e-9; }
    for (let k = Z[0]; k <= Z[1]; k++) for (let j = Y[0]; j <= Y[1]; j++) for (let i = X[0]; i <= X[1]; i++) {
      const x = lo[0] + i * oczko, y = lo[1] + j * oczko, z = lo[2] + k * oczko; let d;
      if (p.c) { const u = x - p.c[0], v = y - p.c[1], w = z - p.c[2], a = (u * e[0] + v * e[1] + w * e[2]) / p.r[0], b = (u * e[3] + v * e[4] + w * e[5]) / p.r[1], c = (u * e[6] + v * e[7] + w * e[8]) / p.r[2], k0 = Math.sqrt(a * a + b * b + c * c), k1 = Math.hypot(a / p.r[0], b / p.r[1], c / p.r[2]); d = k1 > 1e-6 ? k0 * (k0 - 1) / k1 : -Math.min(...p.r); }
      else { const u = x - p.a[0], v = y - p.a[1], w = z - p.a[2], t = Math.max(0, Math.min(1, (u * bx + v * by + w * bz) / bb)), a = u - bx * t, b = v - by * t, c = w - bz * t; d = Math.sqrt(a * a + b * b + c * c) - p.r0 - (p.r1 - p.r0) * t; }
      if (p.s) d += szum(x, y, z) * p.s; const at = i * sx + j * sy + k * sz, s = pole[at], h = Math.max(0, p.k - Math.abs(s - d)); pole[at] = Math.min(s, d) - h * h / (4 * p.k || 1);
    }
    praca += (X[1] - X[0]) * (Y[1] - Y[0]) * (Z[1] - Z[0]); if (praca > 25000) { praca = 0; yield; }
  }
  // Siatka: jeden wierzchołek na oczko przecięte przez powierzchnię, ścianka na każdą przeciętą krawędź
  const v = [], idx = [], nr = new Int32Array(pole.length).fill(-1), R = [0, sx, sy, sx + sy, sz, sz + sx, sz + sy, sz + sx + sy];
  for (let k = 0; k < n[2] - 1; k++) {
    for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
      const at = i + j * sy + k * sz; let m = 0; for (let q = 0; q < 8; q++) if (pole[at + R[q]] < 0) m |= 1 << q; if (!m || m === 255) continue;
      let x = 0, y = 0, z = 0, c = 0; for (let q = 0; q < 8; q++) for (const b of [1, 2, 4]) { if (q & b) continue; const f = pole[at + R[q]], g = pole[at + R[q | b]]; if (f < 0 === g < 0) continue; const t = f / (f - g); x += (q & 1) + (b === 1 ? t : 0); y += (q >> 1 & 1) + (b === 2 ? t : 0); z += (q >> 2) + (b === 4 ? t : 0); c++; }
      nr[at] = v.length / 3; v.push(lo[0] + (i + x / c) * oczko, lo[1] + (j + y / c) * oczko, lo[2] + (k + z / c) * oczko);
    }
    if (k % 12 === 11) yield;
  }
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const at = i + j * sy + k * sz, w = pole[at] < 0; for (const [o, a, b] of [[sx, sy, sz], [sy, sz, sx], [sz, sx, sy]]) if (pole[at + o] < 0 !== w) { const p = nr[at], q = nr[at - a], r = nr[at - a - b], s = nr[at - b]; w ? idx.push(p, q, r, p, r, s) : idx.push(p, r, q, p, s, r); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/**
 * Ludzka postać z punktów stawów; `s` = 1 to 6 jednostek wzrostu. m: miednica, k: klatka, g: głowa, b: barki, l: łokcie, d: dłonie, n: kolana, p: stopy, c: palce stóp ([lewy, prawy] patrząc od frontu).
 */
export function postac({ m, k, g, b, l, d, n, p, c, w = [0, 0, 1] }, s = 1, kobieta = false) { // w: dokąd patrzy twarz
  const r = q => q * s * 1.06, F = (o, y = 0) => [g[0] + w[0] * r(o), g[1] + w[1] * r(o) + y * s, g[2] + w[2] * r(o)], o = [], mid = (a, e, t) => a.map((v, i) => v + (e[i] - v) * t), Z = 0.14 * s, szer = kobieta ? 0.9 : 1.05;
  o.push(kosc(k, m, r(0.6 * szer), r(kobieta ? 0.5 : 0.52), Z), kosc(b[0], b[1], r(0.34 * szer), r(0.34 * szer), r(0.25)), jajo(m, [r(0.66), r(0.5), r(0.52)], [0, 0, 0], r(0.25)));
  o.push(kosc(mid(b[0], b[1], 0.5), g, r(0.21), r(0.19), Z), jajo(g, [r(0.31), r(0.4), r(0.35)], [0, 0, 0], r(0.06)));
  o.push(jajo(F(0.34, -0.02), [r(0.07), r(0.13), r(0.09)], [0, 0, 0], r(0.05)), jajo(F(0.2, -0.27), [r(0.19), r(0.13), r(0.17)], [0, 0, 0], r(0.06)), jajo(F(-0.1, 0.13), [r(0.36), r(0.34), r(0.38)], [0, 0, 0], r(0.04), r(0.05))); // nos, broda, włosy
  if (kobieta) for (const e of [0.24, 0.76]) { const q = mid(b[0], b[1], e); o.push(jajo([q[0], q[1] - r(0.5), q[2] + r(0.36)], [r(0.25), r(0.25), r(0.24)], [0, 0, 0], r(0.12))); }
  for (const i of [0, 1]) {
    const bio = [m[0] + (n[i][0] - m[0]) * 0.12 + (i ? 1 : -1) * r(0.3), m[1] - r(0.1), m[2] + (n[i][2] - m[2]) * 0.12];
    o.push(kosc(b[i], l[i], r(0.25), r(0.19), Z), kosc(l[i], d[i], r(0.19), r(0.12), r(0.08)), jajo(d[i], [r(0.16), r(0.2), r(0.14)], [0, 0, 0], r(0.08)));
    o.push(kosc(bio, n[i], r(0.42), r(0.27), Z), kosc(n[i], mid(n[i], p[i], 0.35), r(0.25), r(0.27), r(0.1)), kosc(mid(n[i], p[i], 0.35), p[i], r(0.27), r(0.14), r(0.1)), kosc(p[i], c[i], r(0.16), r(0.1), r(0.08)));
  }
  return o;
}

const skala = (a, b, r0, r1, s = 0.35) => kosc(a, b, r0, r1, 0.5, s);

/** Fontanna Potop: grupa główna na skale, z lewej niedźwiedź z małym w pysku, z prawej mężczyzna z wężem (według zdjęć po rekonstrukcji z 2014 r.). */
export const POTOP = () => [
  // skała
  skala([-2.6, -0.4, 0.4], [3, -0.4, 0], 2.3, 2.4), skala([-1.4, 0, 2.6], [2.8, 0, 2.2], 1.1, 1.2), skala([0.6, 0.6, -0.8], [0.8, 3.4, -0.5], 2.5, 1.6), jajo([0.8, 4.35, -0.3], [2.35, 0.95, 1.65], [0, 0, 0.05], 0.5, 0.25), skala([-2.3, 0.2, 1.4], [-0.6, 3.4, 0.2], 1, 0.8),
  // mężczyzna trzymający omdlałą kobietę
  ...postac({ m: [0.8, 8.1, -0.2], k: [0.7, 9.7, -0.2], g: [-0.35, 11, 0.35], w: [-0.5, -0.5, 0.7], b: [[-0.1, 10.35, -0.1], [1.35, 10.25, -0.1]], l: [[-0.9, 9.6, 0.1], [1.75, 9.2, 0.55]], d: [[-0.5, 9, 0.75], [0.85, 8.95, 1.05]], n: [[-0.1, 6.8, 0], [1.35, 6.8, 0.35]], p: [[-0.5, 5.25, -0.3], [1.5, 5.25, 0]], c: [[-0.75, 5.2, 0.35], [1.75, 5.2, 0.7]] }, 1.05),
  ...postac({ m: [1.15, 8.5, 0.7], k: [-0.05, 9.2, 0.75], g: [-1.35, 8.75, 0.75], w: [-0.4, 0.8, 0.4], b: [[-0.6, 9.25, 1.05], [-0.5, 9.35, 0.4]], l: [[-0.72, 8.05, 1.15], [-1.1, 8.4, 0.2]], d: [[-0.65, 6.9, 1.15], [-1.15, 7.2, 0.1]], n: [[2.15, 7.35, 0.85], [2.4, 7.5, 0.45]], p: [[2.75, 5.95, 0.75], [3.2, 6.1, 0.3]], c: [[2.95, 5.6, 0.85], [3.45, 5.7, 0.35]] }, 0.86),
  kosc([-1.35, 8.75, 0.75], [-1.2, 7.7, 0.6], 0.3, 0.08), ...[0, 1, 2, 3, 4].map(i => kosc([0.2 + i * 0.16, 8.4, 0.35 + (i % 2) * 0.2], [0.1 + i * 0.22, 5.2, 0.15 + (i % 2) * 0.3], 0.18, 0.15, 0.08)), ...[0, 1, 2].map(i => kosc([1.5 + i * 0.2, 8, 0.2], [2 + i * 0.45, 5.9 + i * 0.25, -0.1 + i * 0.1], 0.24, 0.12, 0.12)),
  // mężczyzna wciągany na skałę
  ...postac({ m: [-2.2, 2.7, 1], k: [-2.1, 4.3, 0.9], g: [-1.75, 5.55, 1], w: [0.5, 0.6, 0.3], b: [[-2.75, 4.8, 1.1], [-1.55, 4.85, 0.7]], l: [[-3, 3.7, 1.5], [-1.1, 5.4, 0.3]], d: [[-2.85, 2.7, 1.75], [-0.55, 6.2, 0.2]], n: [[-3.1, 1.6, 1.5], [-1.7, 1.4, 1.5]], p: [[-3.5, 0.3, 0.9], [-1.9, 0.1, 1.1]], c: [[-3.6, 0, 1.4], [-2, -0.1, 1.6]] }, 0.95),
  // umierająca matka z ocalonym dzieckiem
  ...postac({ m: [0.3, 1.35, 3.1], k: [-0.95, 1.85, 2.9], g: [-1.95, 2.25, 2.7], b: [[-1.35, 1.85, 3.3], [-1.3, 2.15, 2.4]], l: [[-1.9, 1, 3.6], [-0.4, 2.3, 2.6]], d: [[-2.4, 0.4, 3.7], [0.2, 2, 2.9]], n: [[1.5, 1.35, 3.5], [1.6, 1, 3]], p: [[2.5, 0.5, 3.7], [2.8, 0.4, 3.1]], c: [[2.9, 0.4, 3.8], [3.2, 0.3, 3.1]] }, 0.82, true),
  jajo([-0.1, 2.35, 3.2], [0.36, 0.42, 0.34]), jajo([0.02, 2.95, 3.25], [0.26, 0.28, 0.26], [0, 0, 0], 0.08), kosc([0.1, 2.1, 3.3], [0.75, 2, 3.4], 0.15, 0.12, 0.08), kosc([-0.2, 2.5, 3.4], [-0.7, 2.3, 3.4], 0.12, 0.09, 0.08), ...[0, 1, 2].map(i => kosc([0.2 + i * 0.5, 1.1, 3.4], [0.9 + i * 0.7, 0.1, 3.8], 0.3, 0.16, 0.2)),
  // lew wspinający się na skałę
  kosc([3.1, 2.7, 1.4], [3.9, 2, -1.8], 1.05, 0.85, 0.3), jajo([2.95, 3.05, 2.25], [1.12, 1.2, 0.95], [0, 0, 0], 0.25, 0.14), jajo([2.8, 2.9, 3.05], [0.58, 0.62, 0.6], [0.2, 0, 0], 0.12), jajo([2.75, 2.55, 3.55], [0.36, 0.3, 0.36], [0, 0, 0], 0.12), jajo([2.15, 3.75, 2.6], [0.2, 0.24, 0.14], [0, 0, 0], 0.06), jajo([3.5, 3.8, 2.6], [0.2, 0.24, 0.14], [0, 0, 0], 0.06),
  kosc([2.4, 2.2, 1.9], [2.2, 1.2, 3], 0.46, 0.34), kosc([2.2, 1.2, 3], [2.2, 1.1, 3.6], 0.34, 0.28), kosc([3.9, 2.3, 1.7], [3.9, 1.2, 2.8], 0.46, 0.34), kosc([3.9, 1.2, 2.8], [3.9, 1.1, 3.4], 0.34, 0.28), kosc([4.1, 1.8, -1.9], [4.5, 0.4, -3.1], 0.72, 0.36), kosc([4.5, 0.4, -3.1], [4.6, -0.2, -4.3], 0.34, 0.22), kosc([3.4, 1.7, -1.9], [3.2, 0.2, -3], 0.66, 0.34), kosc([3.9, 2.2, -2.5], [4.9, 1, -3.4], 0.14, 0.12, 0.08), jajo([5, 0.8, -3.5], [0.2, 0.3, 0.2]),
  // niedźwiedź
  skala([-10.6, -0.6, 0], [-7.8, -0.6, 0], 1, 1.1), jajo([-8.4, 1.5, 0], [1.9, 1.25, 1.15], [0, 0, -0.08], 0.4, 0.1), jajo([-9.4, 1.95, 0], [1.05, 1.05, 1], [0, 0, 0], 0.4, 0.1), kosc([-9.9, 1.9, 0], [-10.9, 1.7, 0.1], 0.72, 0.56, 0.3), kosc([-11, 1.65, 0.1], [-11.75, 1.4, 0.15], 0.42, 0.26, 0.15), jajo([-10.7, 2.35, 0.5], [0.2, 0.22, 0.12], [0, 0, 0], 0.06), jajo([-10.7, 2.35, -0.3], [0.2, 0.22, 0.12], [0, 0, 0], 0.06), jajo([-11.8, 0.85, 0.2], [0.34, 0.6, 0.32], [0, 0, 0.3], 0.1), jajo([-11.7, 0.3, 0.25], [0.24, 0.24, 0.24], [0, 0, 0], 0.08),
  kosc([-9.6, 1.4, 0.8], [-10.4, 0.4, 0.95], 0.48, 0.32), kosc([-9.6, 1.4, -0.8], [-10.7, 0.8, -0.95], 0.48, 0.32), kosc([-7.2, 1.2, 0.8], [-7.2, 0.1, 0.95], 0.6, 0.36), kosc([-7.2, 1.2, -0.8], [-7, 0.1, -0.95], 0.6, 0.36),
  // walka z wężem morskim
  skala([8.6, -0.7, 0], [10.6, -0.7, 0], 1, 1), ...postac({ m: [9.6, 2.3, 0], k: [9.55, 1.15, 0.45], g: [9.5, 0.75, 1.35], b: [[8.95, 1.05, 0.9], [10.15, 1.05, 0.9]], l: [[8.2, 0.7, 1], [11, 1.3, 0.8]], d: [[7.9, 0.2, 0.7], [11.2, 2.3, 0.6]], n: [[8.7, 3.5, 0.2], [10.2, 3.6, -0.2]], p: [[8.1, 2.7, 0.2], [10.7, 2.4, -0.3]], c: [[7.7, 2.9, 0.3], [11.1, 2.3, -0.3]] }, 0.9),
  ...Array.from({ length: 22 }, (_, i) => { const P = t => { const a = t * 0.62; return [9.9 + Math.cos(a) * (1.35 - t * 0.012), 0.7 + t * 0.115, Math.sin(a) * (1.1 - t * 0.012) + 0.1]; }; return kosc(P(i), P(i + 1), 0.24 - i * 0.004, 0.24 - i * 0.004, 0.06); }), jajo([10.4, 3.5, 1.05], [0.42, 0.26, 0.32], [0, 0.4, 0], 0.08),
];

/** Łuczniczka Ferdinanda Lepckego: stoi na palcach stopy, łuk uniesiony w lewej ręce, prawa przy głowie. Bez cokołu. */
export const LUCZNICZKA = () => [
  ...postac({ m: [0.1, 3.05, 0], k: [-0.12, 4.25, 0.12], g: [0.02, 5.42, 0.08], w: [0.5, 0, 0.85], b: [[-0.55, 4.72, 0.02], [0.42, 4.86, 0.02]], l: [[-1.05, 5.12, 0], [0.8, 5.2, 0.7]], d: [[-0.22, 5.2, 0.42], [1, 5.45, 1.35]], n: [[-0.12, 1.72, 0.2], [0.3, 1.66, 0.05]], p: [[-0.1, 0.26, -0.08], [0.24, 0.2, -0.12]], c: [[-0.22, 0.08, 0.36], [0.36, 0.08, 0.34]] }, 0.88, true),
  jajo([0.05, 5.5, -0.22], [0.36, 0.36, 0.32], [0, 0, 0], 0.08), jajo([0.08, 5.45, -0.58], [0.18, 0.18, 0.18], [0, 0, 0], 0.08), jajo([0.05, 0, 0.05], [0.75, 0.12, 0.65], [0, 0, 0], 0.06),
];
/** Łuk Łuczniczki: łamana przez dłoń. */
export const LUK = [[1.12, 3.75, 1.1], [1.24, 4.3, 1.32], [1.16, 4.95, 1.42], [1.02, 5.5, 1.42], [0.84, 6.1, 1.3], [0.6, 6.75, 1.08], [0.44, 7.15, 0.94], [0.44, 7.35, 0.98]];
/** Strzała: od prawej dłoni za lewą. */
export const STRZALA = [[-0.2, 5.24, 0.44], [1.2, 5.52, 1.75]];

/** Kompozytorzy i pisarze: postać w długim płaszczu z ręką na biodrze (jak granitowy Sienkiewicz). */
export const STOJACY = () => [
  ...postac({ m: [0, 3.1, 0], k: [0, 4.3, 0], g: [0, 5.55, 0.08], b: [[-0.62, 4.85, 0], [0.62, 4.85, 0]], l: [[-0.85, 3.75, 0.1], [1.2, 3.85, -0.05]], d: [[-0.3, 3.2, 0.55], [0.55, 3.25, 0.4]], n: [[-0.32, 1.7, 0.1], [0.32, 1.7, 0]], p: [[-0.34, 0.2, 0], [0.38, 0.2, 0]], c: [[-0.42, 0.1, 0.5], [0.46, 0.1, 0.45]] }, 0.98),
  kosc([0, 4.1, 0], [0, 1.6, 0], 0.66, 0.76, 0.2), kosc([-0.35, 1.7, 0], [-0.4, 0.4, 0], 0.42, 0.4, 0.15), kosc([0.35, 1.7, 0], [0.4, 0.4, 0], 0.42, 0.4, 0.15), kosc([-0.95, 0.2, -0.3], [-0.9, 2.9, -0.2], 0.42, 0.34, 0.12, 0.1), jajo([0, 5.22, 0.34], [0.2, 0.24, 0.16], [0, 0, 0], 0.08), jajo([0, 5.75, -0.1], [0.38, 0.34, 0.4], [0, 0, 0], 0.08),
];
/** Siedząca postać (ławeczka prof. Mackiewicza, muzycy na skwerze przed filharmonią). Siedzisko na wysokości 1. */
export const SIEDZACY = () => postac({ m: [0, 1.25, 0], k: [0, 2.25, -0.08], g: [0, 3.3, 0.05], b: [[-0.52, 2.72, -0.08], [0.52, 2.72, -0.08]], l: [[-0.85, 1.95, 0.05], [0.95, 2.1, -0.1]], d: [[-0.35, 1.5, 0.75], [1.3, 1.6, 0.25]], n: [[-0.34, 1.2, 1.1], [0.34, 1.25, 1.1]], p: [[-0.36, 0.15, 1.1], [0.4, 0.15, 1.15]], c: [[-0.4, 0.08, 1.5], [0.46, 0.08, 1.55]] }, 0.82);
/** Popiersie: głowa z włosami, szyja i ścięte ramiona; podstawa na wysokości 0. */
export const POPIERSIE = () => [
  jajo([0, 2.1, 0], [0.42, 0.52, 0.5], [0, 0, 0], 0.08), jajo([0, 1.78, 0.18], [0.31, 0.33, 0.34], [0, 0, 0], 0.12), jajo([0, 2.02, 0.5], [0.08, 0.16, 0.12], [0.25, 0, 0], 0.05), kosc([-0.2, 2.18, 0.44], [0.2, 2.18, 0.44], 0.07, 0.07, 0.08), kosc([-0.2, 1.8, 0.46], [0.2, 1.8, 0.46], 0.07, 0.07, 0.04), jajo([0, 1.62, 0.42], [0.16, 0.2, 0.13], [0, 0, 0], 0.06),
  jajo([0, 2.28, -0.12], [0.5, 0.44, 0.5], [0, 0, 0], 0.04, 0.05), jajo([-0.43, 2, 0], [0.07, 0.13, 0.1], [0, 0, 0], 0.04), jajo([0.43, 2, 0], [0.07, 0.13, 0.1], [0, 0, 0], 0.04), kosc([0, 1, 0], [0, 1.7, 0], 0.32, 0.28, 0.12), kosc([-0.78, 0.72, -0.02], [0.78, 0.72, -0.02], 0.34, 0.34, 0.25),
  jajo([0, 0.45, 0.02], [0.98, 0.62, 0.46], [0, 0, 0], 0.2, 0.03), kosc([-0.1, 1.12, 0.36], [-0.36, 0.4, 0.44], 0.1, 0.08, 0.05), kosc([0.1, 1.12, 0.36], [0.36, 0.4, 0.44], 0.1, 0.08, 0.05), jajo([0, 1.14, 0.38], [0.18, 0.09, 0.09], [0, 0, 0], 0.03)];
/** Muzyk oparty o kamień we fraku (jak żeliwny Karol Kurpiński). */
export const OPARTY = () => [
  ...postac({ m: [0, 2.9, 0], k: [0, 4.05, 0], g: [-0.05, 5.3, 0.1], w: [-0.5, 0, 0.85], b: [[-0.56, 4.6, 0], [0.58, 4.6, 0]], l: [[-0.85, 3.6, -0.1], [0.85, 3.5, 0.2]], d: [[-0.8, 2.75, 0], [0.1, 2.75, 0.62]], n: [[0.1, 2.45, 0.85], [0.6, 1.5, 0.1]], p: [[0.15, 1.15, 0.8], [0.75, 0.2, 0]], c: [[0.1, 1.05, 1.2], [0.85, 0.1, 0.4]] }, 0.94),
  kosc([0, 4, -0.05], [0.2, 2.9, -0.1], 0.6, 0.62, 0.2), kosc([0.45, 2.8, -0.2], [0.75, 0.5, -0.35], 0.42, 0.34, 0.15), kosc([-0.3, 4.75, 0.25], [-0.15, 3.6, 0.55], 0.1, 0.08, 0.06), kosc([0.3, 4.75, 0.25], [0.15, 3.6, 0.55], 0.1, 0.08, 0.06), kosc([-0.28, 4.85, 0], [0.28, 4.85, 0], 0.26, 0.26, 0.08)];
/** Kopernik w kształcie drzewa: suknia z konarów, z której wyrasta postać. */
export const KOPERNIK = () => [
  ...Array.from({ length: 18 }, (_, i) => { const a = i / 18 * 6.283, q = 1 + Math.sin(i * 2.7) * 0.14; return kosc([Math.cos(a) * 1.5 * q, -0.1, Math.sin(a) * 1.4 * q], [Math.cos(a + 0.4) * 0.4, 4.1 + Math.sin(i * 1.9) * 0.5, Math.sin(a + 0.4) * 0.34], 0.14, 0.11, 0.07, 0.05); }), ...Array.from({ length: 9 }, (_, i) => { const a = i / 9 * 6.283 + 0.2; return kosc([Math.cos(a) * 0.34, 3.6, Math.sin(a) * 0.3], [Math.cos(a + 0.5) * 0.24 + 0.1, 6.4, Math.sin(a + 0.5) * 0.2], 0.12, 0.09, 0.07, 0.04); }),
  kosc([0.1, 6.2, 0], [0.25, 7, 0.1], 0.26, 0.17, 0.1), jajo([0.3, 7.35, 0.18], [0.32, 0.42, 0.36], [0.2, 0, 0], 0.08), kosc([0.35, 5.8, 0], [0.95, 4.9, 0.5], 0.16, 0.13, 0.08), kosc([0.95, 4.9, 0.5], [1.7, 4.8, 0.7], 0.12, 0.07, 0.06), kosc([-0.1, 5.8, 0], [-0.6, 5, 0.6], 0.16, 0.12, 0.08), kosc([-0.6, 5, 0.6], [-0.2, 5.6, 0.95], 0.12, 0.08, 0.06), kosc([1.7, 4.8, 0.7], [2.1, 5, 0.75], 0.05, 0.03, 0.03), kosc([1.7, 4.8, 0.7], [2, 4.6, 0.9], 0.05, 0.03, 0.03),
];
