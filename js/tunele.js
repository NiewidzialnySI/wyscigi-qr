// Przejścia podziemne pod Rondem Jagiellonów (© autorzy OpenStreetMap, ODbL): korytarze i zejścia, którymi da się wjechać. Bez DOM i three.js.
import { BEZ_TERENU, naParkingu, podloga, scianaP, ulozParking, uvP, wParkingu, zaslania } from './parking-pb.js';
// Punkty to [szerokość, długość]; zejście zaczyna się na chodniku, a kończy na dole.
const KORYTARZE = [
  [[53.12319, 18.007195], [53.123216, 18.007168], [53.123278, 18.007293], [53.123385, 18.007502], [53.123427, 18.007531], [53.123514, 18.007579], [53.123562, 18.007605]], [[53.123259, 18.007115], [53.123216, 18.007168]],
  [[53.123482, 18.007373], [53.123463, 18.007428], [53.123427, 18.007531]], [[53.123615, 18.007429], [53.123591, 18.00751], [53.123562, 18.007605]], [[53.123591, 18.00751], [53.123463, 18.007428]],
  [[53.123802, 18.00734], [53.123745, 18.007415], [53.123714, 18.007449], [53.123607, 18.007634], [53.123562, 18.007605]], [[53.123786, 18.007472], [53.123745, 18.007415]],
  [[53.123562, 18.007605], [53.123533, 18.007782], [53.123488, 18.008062], [53.123457, 18.00825]], [[53.123427, 18.007531], [53.123396, 18.007716], [53.123348, 18.007994], [53.123317, 18.008179]],
  [[53.123533, 18.007782], [53.123396, 18.007716]], [[53.123488, 18.008062], [53.123348, 18.007994]],
  [[53.123115, 18.008417], [53.123096, 18.008266], [53.123151, 18.008232], [53.123282, 18.008161], [53.123317, 18.008179], [53.123457, 18.00825]], [[53.12306, 18.008235], [53.123096, 18.008266]],
  [[53.123457, 18.00825], [53.123522, 18.008283], [53.123667, 18.008576], [53.123716, 18.008592]], [[53.123656, 18.008645], [53.123667, 18.008576]],
];
const ZEJSCIA = [
  [[53.123053, 18.007182], [53.12319, 18.007195]], [[53.123848, 18.007165], [53.123802, 18.00734]], [[53.123334, 18.006961], [53.123259, 18.007115]], [[53.123511, 18.007179], [53.123482, 18.007373]], [[53.12386, 18.007613], [53.123786, 18.007472]],
  [[53.123644, 18.007236], [53.123615, 18.007429]], [[53.12295, 18.008153], [53.12306, 18.008235]], [[53.123129, 18.008597], [53.123115, 18.008417]], [[53.123822, 18.008638], [53.123716, 18.008592]], [[53.123599, 18.0088], [53.123656, 18.008645]],
];
export const POL = 4.2, ZEJ = 3.3, SUFIT = 5.8, GLEB = 8.6; // połowa szerokości korytarza i zejścia, wysokość wnętrza, głębokość podłogi
const T = { odc: [], zej: [], podloga: 0, box: null, czynne: false };
/** Przelicza dane na jednostki gry. `place(szer, dł)` i `height(x, z)` podaje miasto.js. */
export function ulozTunele(place, height) {
  if (T.box) return; ulozParking(height); const P = ([a, b]) => place(a, b); let low = Infinity;
  for (const k of KORYTARZE) { const p = k.map(P); for (const q of p) low = Math.min(low, height(...q)); for (let i = 0; i + 1 < p.length; i++) { const [a, b] = [p[i], p[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > 0.05) T.odc.push({ a, b, L, dx: (b[0] - a[0]) / L, dz: (b[1] - a[1]) / L }); } }
  T.podloga = low - GLEB;
  for (const [t, d] of ZEJSCIA) { const a = P(t), b = P(d), L = Math.hypot(b[0] - a[0], b[1] - a[1]); T.zej.push({ a, b, L, dx: (b[0] - a[0]) / L, dz: (b[1] - a[1]) / L, gora: height(...a) }); }
  const X = [...T.odc, ...T.zej].flatMap(o => [o.a[0], o.b[0]]), Z = [...T.odc, ...T.zej].flatMap(o => [o.a[1], o.b[1]]); T.box = [Math.min(...X) - 12, Math.max(...X) + 12, Math.min(...Z) - 12, Math.max(...Z) + 12]; T.height = height;
}
/** Tunele działają w jeździe swobodnej; w wyścigu jezdnia i chodniki zostają całe. */
export const wlaczTunele = on => { T.czynne = on; };
export const tunele = T;
const blisko = (x, z) => T.czynne && T.box && x > T.box[0] && x < T.box[1] && z > T.box[2] && z < T.box[3];
const uv = (o, x, z) => [(x - o.a[0]) * o.dx + (z - o.a[1]) * o.dz, (z - o.a[1]) * o.dx - (x - o.a[0]) * o.dz];
const zejscie = (x, z) => T.zej.find(o => { const [u, v] = uv(o, x, z); return u >= 0 && u <= o.L && Math.abs(v) <= ZEJ; });
/** Czy w tym miejscu nie ma chodnika, bo jest otwór zejścia. */
const podParkingiem = (x, z) => { const [u, v] = uvP(x, z); return BEZ_TERENU.some(r => u > r[0] && v > r[1] && u < r[2] && v < r[3]); };
export const otwor = (x, z) => blisko(x, z) && !!zejscie(x, z) || T.czynne && podParkingiem(x, z);
const spadek = (o, u) => { const k = Math.max(0, Math.min(1, u / o.L)); return o.gora + (T.podloga - o.gora) * k; };
export const wKorytarzu = (x, z, h = POL) => T.odc.some(o => { const [u, v] = uv(o, x, z), k = Math.max(0, Math.min(o.L, u)) - u; return k * k + v * v <= h * h; });
/** Wysokość podłogi pod autem na wysokości y: zejście, korytarz albo null, gdy to zwykły grunt. */
export function tunel(x, z, y) {
  if (T.czynne && naParkingu(x, z, y)) return podloga(x, z, y);
  if (!blisko(x, z)) return null; const o = zejscie(x, z); if (o) return spadek(o, uv(o, x, z)[0]);
  return y < T.podloga + SUFIT + 0.6 && wKorytarzu(x, z, POL + 0.6) ? T.podloga : null;
}
/** Czy punkt jest pod ziemią (poniżej poziomu chodnika). */
export const podZiemia = (x, z, y) => T.czynne && naParkingu(x, z, y) || blisko(x, z) && y < T.height(x, z) - 1.4 && (y < T.podloga + SUFIT + 0.6 || !!zejscie(x, z));
/** Wnętrze albo dojście do schodów: tu może stać kamera za autem. */
export const wolne = (x, z, y, ox, oz) => T.czynne && y !== undefined && naParkingu(ox, oz, y) ? !zaslania(ox, oz, x, z, y) : blisko(x, z) && (wSrodku(x, z) || T.zej.some(o => { const [u, v] = uv(o, x, z); return u <= 0 && u > -22 && Math.abs(v) < ZEJ + 2.5; }));
export const wSrodku = (x, z) => T.czynne && wParkingu(x, z) || blisko(x, z) && (!!zejscie(x, z) || wKorytarzu(x, z));
/** Ściany: pod ziemią trzymają auto w korytarzu, na górze murki otaczają otwór z trzech stron. Zwraca wypchnięcie albo null. */
export function sciana(x, z, r, y) {
  if (T.czynne && naParkingu(x, z, y)) return scianaP(x, z, r, y);
  if (!blisko(x, z)) return null; let best = null;
  if (podZiemia(x, z, y)) {
    for (const o of T.odc) { const [u, v] = uv(o, x, z), k = Math.max(0, Math.min(o.L, u)), h = POL - r, px = o.a[0] + o.dx * k, pz = o.a[1] + o.dz * k, d = Math.hypot(x - px, z - pz); void v; if (d <= h) return null; if (!best || d - h < best.deep) best = { deep: d - h, nx: (px - x) / d, nz: (pz - z) / d }; }
    for (const o of T.zej) { const [u, v] = uv(o, x, z); if (u < -1 || u > o.L + 1) continue; const d = Math.abs(v) - (ZEJ - r); if (d <= 0) return null; if (!best || d < best.deep) { const s = -Math.sign(v); best = { deep: d, nx: -o.dz * s, nz: o.dx * s }; } }
    return best && best.deep < 8 ? best : null;
  }
  for (const o of T.zej) {
    const [u, v] = uv(o, x, z); if (u < 0.6 || u > o.L + r || Math.abs(v) > ZEJ + r) continue; const s = Math.sign(v) || 1, a = Math.abs(v), out = a > ZEJ;
    if (out) { if (u < o.L + r * 0.5) { const deep = ZEJ + r - a; if (!best || deep < best.deep) best = { deep, nx: -o.dz * s, nz: o.dx * s }; } }
    else if (u > o.L) { const deep = o.L + r - u; best = { deep, nx: o.dx, nz: o.dz }; }
    else if (a > ZEJ - r) best = { deep: a - (ZEJ - r), nx: o.dz * s, nz: -o.dx * s };
  }
  return best;
}
/** Wycina otwory zejść z wypukłego wielokąta [[x, z], …]; oddaje listę wypukłych kawałków. */
export function bezOtworow(p) {
  if (!T.czynne || !T.box) return [p]; const xs = p.map(q => q[0]), zs = p.map(q => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs); let L = [p];
  const tnij = pl => { const next = []; for (let rest of L) {
    if (pl.some(f => rest.every(q => f(q) >= 0))) { next.push(rest); continue; }
    for (const f of pl) { const a = [], b = []; for (let i = 0; i < rest.length; i++) { const q = rest[i], w = rest[(i + 1) % rest.length], s = f(q), t = f(w); if (s <= 0) a.push(q); if (s >= 0) b.push(q); if (s * t < 0) { const k = s / (s - t), m = [q[0] + (w[0] - q[0]) * k, q[1] + (w[1] - q[1]) * k]; a.push(m); b.push(m); } } if (b.length > 2) next.push(b); rest = a; if (rest.length < 3) break; }
  } L = next; };
  if (x1 > T.box[0] && x0 < T.box[1] && z1 > T.box[2] && z0 < T.box[3]) for (const o of T.zej) tnij([q => -uv(o, ...q)[0], q => uv(o, ...q)[0] - o.L, q => uv(o, ...q)[1] - ZEJ, q => -uv(o, ...q)[1] - ZEJ]);
  if (x1 > -190 && x0 < 10 && z1 > 335 && z0 < 420) for (const r of BEZ_TERENU) tnij([q => r[0] - uvP(...q)[0], q => uvP(...q)[0] - r[2], q => uvP(...q)[1] - r[3], q => r[1] - uvP(...q)[1]]);
  return L;
}
/** Obrys ścian: krótkie odcinki [ax, az, bx, bz, nx, nz] brzegu sumy wszystkich korytarzy, normalna do środka. */
export function obrys(krok = 1) {
  const out = [], wInnym = (x, z, me) => T.odc.some(o => { if (o === me) return false; const [u, v] = uv(o, x, z), k = Math.max(0, Math.min(o.L, u)) - u; return k * k + v * v < (POL - 0.03) ** 2; }) || T.zej.some(o => { const [u, v] = uv(o, x, z); return u > -0.5 && u < o.L + 0.4 && Math.abs(v) < ZEJ - 0.02; });
  for (const o of T.odc) {
    const pts = [], n = Math.max(1, Math.round(o.L / krok)), nx = -o.dz, nz = o.dx, at = Math.atan2(nz, nx), K = 12;
    for (let i = 0; i <= n; i++) { const u = o.L * i / n; pts.push([o.a[0] + o.dx * u + nx * POL, o.a[1] + o.dz * u + nz * POL]); }
    for (let i = 1; i <= K; i++) { const a = at - Math.PI * i / K; pts.push([o.b[0] + Math.cos(a) * POL, o.b[1] + Math.sin(a) * POL]); }
    for (let i = 1; i <= n; i++) { const u = o.L * (1 - i / n); pts.push([o.a[0] + o.dx * u - nx * POL, o.a[1] + o.dz * u - nz * POL]); }
    for (let i = 1; i <= K; i++) { const a = at + Math.PI - Math.PI * i / K; pts.push([o.a[0] + Math.cos(a) * POL, o.a[1] + Math.sin(a) * POL]); }
    for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = [pts[i], pts[i + 1]], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; if (wInnym(mx, mz, o)) continue; const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; out.push([...a, ...b, (b[1] - a[1]) / d * -1, (b[0] - a[0]) / d]); }
  }
  for (const s of out) { const mx = (s[0] + s[2]) / 2, mz = (s[1] + s[3]) / 2; if (!wKorytarzu(mx + s[4] * 0.4, mz + s[5] * 0.4)) { s[4] *= -1; s[5] *= -1; } }
  return out;
}
/** Pasy podłogi i sufitu [x0, z0, x1, z1]; sufit pomija otwory. */
export function pasy(sufit, k = 0.8) {
  const out = []; for (let z = T.box[2]; z < T.box[3]; z += k) { let s = null; for (let x = T.box[0]; x <= T.box[1] + k; x += k) { const mx = x + k / 2, mz = z + k / 2, on = x <= T.box[1] && wKorytarzu(mx, mz, POL + 0.7) && !(sufit && zejscie(mx, mz)); if (on && s === null) s = x; if (!on && s !== null) { out.push([s, z, x, z + k]); s = null; } } } return out;
}
export const poziom = spadek;
