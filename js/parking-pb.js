// Wnętrze Parkingu Pod Blankami (Jana Kazimierza 6): trzy poziomy, rampa, miejsca i szlabany. Czysta logika, bez DOM i three.js.
// Układ lokalny: u wzdłuż budynku (0 przy przejściu, 158 przy wjeździe od Jana Kazimierza), v w głąb od ulicy Pod Blankami.
const A = [-161.2, 338.4], LW = Math.hypot(151, 45.6), DX = 151 / LW, DZ = 45.6 / LW;
export const uvP = (x, z) => [(x - A[0]) * DX + (z - A[1]) * DZ, (z - A[1]) * DX - (x - A[0]) * DZ], xzP = (u, v) => [A[0] + DX * u - DZ * v, A[1] + DZ * u + DX * v], KIER = Math.atan2(DZ, DX);
/** Wymiary: hala, skrzydło z rampą, wjazd. Jednostka to pół metra. */
export const PB = { h: 8.1, sufit: 7.5, u0: 2.2, u1: 157.2, v0: 0.6, v1: 29.6, w0: 6.3, w1: 76, v2: 44.6, r0: 16, r1: 64, bram: 150, dojazd: 164, wjazd: [11.4, 19.8], wyjazd: [20.8, 29.2], dol: null };
const P = PB; let teren = null;
export function ulozParking(height) { teren = height; const h = v => height(...xzP(158.4, v)); P.dol = (h(15.6) + h(25)) / 2; }
const hala = (u, v) => u > P.u0 && u < P.u1 && v > P.v0 && v < P.v1, skrzydlo = (u, v) => u > P.w0 && u < P.w1 && v >= P.v1 && v < P.v2, dojazd = (u, v) => u >= P.u1 && u < P.dojazd && v > P.wjazd[0] && v < P.wyjazd[1];
export const wParkingu = (x, z) => { const [u, v] = uvP(x, z); return hala(u, v) || skrzydlo(u, v); };
/** Czy auto na wysokości y jest w środku albo na wjeździe: wtedy nie dotyczą go ściany i teren z zewnątrz. */
export const naParkingu = (x, z, y) => { if (P.dol === null || y < P.dol - 4 || y > P.dol + P.h * 2 + P.sufit) return false; const [u, v] = uvP(x, z); return hala(u, v) || skrzydlo(u, v) || y < P.dol + 6 && dojazd(u, v); };
const poziomy = (u, v) => { const l = k => P.dol + P.h * k; if (v < P.v1) return u > 149 ? [P.dol + (teren(...xzP(157.6, v)) - P.dol) * Math.min(1, (u - 149) / 8.2), l(1), l(2)] : [l(0), l(1), l(2)]; if (u < P.r0) return [l(0), l(1)]; if (u > P.r1) return [l(1), l(2)]; const k = (u - P.r0) / (P.r1 - P.r0); return [l(k), l(1 + k)]; };
/** Podłoga pod autem na wysokości y. */
export function podloga(x, z, y) { const [u, v] = uvP(x, z); if (u >= P.u1) return teren(x, z); let b = null; for (const h of poziomy(u, v)) if (b === null || h <= y + 2.6) b = h; return b; }
export const pietro = y => Math.max(0, Math.min(2, Math.round((y - P.dol) / P.h)));
/** Ściany [u0, v0, u1, v1, piętra]. */
export const SCIANY = [[P.u0, P.v0, P.u1, P.v0, 7], [P.u0, P.v0, P.u0, P.v1, 7], [P.w1, P.v1, P.u1, P.v1, 7], [P.u0, P.v1, P.w0, P.v1, 7], [P.u1, P.v0, P.u1, P.v1, 6], [P.u1, P.v0, P.u1, P.wjazd[0], 1], [P.u1, P.wjazd[1], P.u1, P.wyjazd[0], 1], [P.u1, P.wyjazd[1], P.u1, P.v1, 1], [P.r0, P.v1, P.r1, P.v1, 7], [P.r1, P.v1, P.w1, P.v1, 1], [P.w0, P.v1, P.r0, P.v1, 4], [P.w0, P.v1, P.w0, P.v2, 7], [P.w0, P.v2, P.w1, P.v2, 7], [P.w1, P.v1, P.w1, P.v2, 7], [144, 20.3, P.u1, 20.3, 1]];
/** Mur na zewnątrz: ściana z dwoma otworami bramy [ax, az, bx, bz]. */
export const MUR_BRAMY = [[158.2, 9.2, 158.2, P.wjazd[0]], [158.2, P.wjazd[1], 158.2, P.wyjazd[0]], [158.2, P.wyjazd[1], 158.2, 30.2]].map(([a, b, c, d]) => [...xzP(a, b), ...xzP(c, d)]);
const los = i => { const s = Math.sin(i * 91.7 + 5.3) * 43758.5; return s - Math.floor(s); };
/** Miejsca postojowe: { u, v, k: piętro, d: w którą stronę przodem, auto: czy zajęte }. */
export const MIEJSCA_PB = []; for (let k = 0; k < 3; k++) { const rzad = (a, b, v, d) => { for (let u = a; u + 5 <= b + 0.01; u += 5) { const n = MIEJSCA_PB.length; MIEJSCA_PB.push({ u: u + 2.5, v, k, d: los(n + 400) < 0.75 ? d : -d, auto: los(n) < [0.62, 0.5, 0.26][k], n }); } }; rzad(17, k ? 152 : 142, 6, -1); rzad(k > 1 ? 42 : 17, 62, 24.1, 1); // na górze zostaje plac do zawracania
  rzad(80, k ? 155 : 125, 24.1, 1); }
export const SLUPY = []; for (let u = 17; u <= 152; u += 15) SLUPY.push([u, 8.4, u > 142 ? 6 : 7]); for (const u of [17, 32, 47, 62]) SLUPY.push([u, 22, u < 40 ? 3 : 7]); for (const u of [80, 95, 110, 125, 140, 155]) SLUPY.push([u, 22, u > 125 ? 6 : 7]);
/** Szlabany: 0 zamknięty, 1 otwarty. */
export const SZLABANY = [{ tor: P.wjazd, k: 0, trzyma: 0 }, { tor: P.wyjazd, k: 0, trzyma: 0 }];
/** Szlaban podnosi się sam przed autem i opada, gdy odjedzie. */
export function krokParkingu(dt, auta) {
  if (P.dol === null) return; for (const s of SZLABANY) { s.trzyma -= dt; for (const c of auta) { if (Math.abs(c.y - P.dol) > 4) continue; const [u, v] = uvP(c.x, c.z); if (Math.abs(u - P.bram) < 17 && v > s.tor[0] - 1 && v < s.tor[1] + 1) s.trzyma = 0.9; } s.k = Math.max(0, Math.min(1, s.k + dt * (s.trzyma > 0 ? 1.7 : -1.1))); }
}
const odc = (u, v, r, a, b, c, d) => { const x = c - a, y = d - b, t = Math.max(0, Math.min(1, ((u - a) * x + (v - b) * y) / (x * x + y * y || 1))), p = u - a - x * t, q = v - b - y * t, l = Math.hypot(p, q); return l < r ? { deep: r - l, u: l ? p / l : 1, v: l ? q / l : 0 } : null; };
/** Wypchnięcie koła o promieniu r ze ścian, słupów, aut i szlabanu; `su, sv` to środek auta (z której jest strony ściany). */
export function scianaP(x, z, r, y) {
  const [u, v] = uvP(x, z), k = pietro(y), bit = 1 << k; let best = null; const daj = q => { if (q && (!best || q.deep > best.deep)) best = q; };
  // Punkt już za murem: wraca do środka najkrótszą drogą
  if (u < P.u1 && !hala(u, v) && !skrzydlo(u, v)) { const cel = [[P.u0, P.u1, P.v0, P.v1], [P.w0, P.w1, P.v1, P.v2]].map(([a, b, c, d]) => { const p = Math.max(a + r, Math.min(b - r, u)) - u, q = Math.max(c + r, Math.min(d - r, v)) - v, l = Math.hypot(p, q); return { deep: l, u: p / l, v: q / l }; }).sort((a, b) => a.deep - b.deep)[0]; if (cel.deep < 9) best = cel; }
  else {
    for (const s of SCIANY) if (s[4] & bit) daj(odc(u, v, r, s[0], s[1], s[2], s[3]));
    for (const s of SLUPY) if (s[2] & bit && Math.abs(s[0] - u) < 4) daj(odc(u, v, r + 0.45, s[0], s[1], s[0], s[1]));
    if (v < P.v1) for (const m of MIEJSCA_PB) if (m.auto && m.k === k && Math.abs(m.u - u) < 5) daj(odc(u, v, r + 1.75, m.u, m.v - 2.7, m.u, m.v + 2.7));
    if (!k) for (const s of SZLABANY) if (s.k < 0.55) daj(odc(u, v, r, P.bram, s.tor[0], P.bram, s.tor[1]));
  }
  return best && { deep: best.deep, nx: DX * best.u - DZ * best.v, nz: DZ * best.u + DX * best.v };
}
/** Czy między dwoma punktami na tym samym piętrze stoi ściana (kamera nie wchodzi w mur). */
export function zaslania(ax, az, bx, bz, y) {
  const [a, b] = uvP(ax, az), [c, d] = uvP(bx, bz), bit = 1 << pietro(y); if (c < P.u1 - 0.3 && !(c > P.u0 + 0.5 && d > P.v0 + 0.5 && d < P.v1 - 0.4 || c > P.w0 + 0.5 && c < P.w1 - 0.5 && d >= P.v1 - 0.4 && d < P.v2 - 0.5)) return true;
  return SCIANY.some(s => { if (!(s[4] & bit)) return false; const o = (p, q, r, t, e, f) => (r - p) * (f - q) - (t - q) * (e - p); return o(a, b, c, d, s[0], s[1]) * o(a, b, c, d, s[2], s[3]) < 0 && o(s[0], s[1], s[2], s[3], a, b) * o(s[0], s[1], s[2], s[3], c, d) < 0; });
}
/** Prostokąty, w których nie rysuje się terenu: [u0, v0, u1, v1]. */
export const BEZ_TERENU = [[0.5, 0.3, 157.6, 30], [5.8, 30, 76.5, 45]];
