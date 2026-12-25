// Stary Rynek: które ściany dostają własne elewacje, płyta rynku i latarnie. Obrysy z OpenStreetMap, wysokości z GUGiK, w jednostkach gry (1 m = 2).
import { FRONTY_BLANKI, poprawBlanki } from './blanki-dane.js';
import { FRONTY_CIESZK, dachyCieszk, naCieszk } from './cieszkowskiego.js';
import { przyBloku, znajdzBloki } from './bloki.js';
import { FRONTY_RONDA, naRondzie, poprawDomyRonda, przyBanku, resztaRonda } from './rondo-domy.js';
/** [wygląd, lewy i prawy koniec ściany widzianej z zewnątrz, wysokość, kolor muru pod spodem]. */
export const FRONTY = [
  ['n1', -44.2, -39, -15.4, -29.4, 35.7, '#cfd2a8'], ['n1bok', -34.2, -71, -44.2, -39, 35.2, '#cfd2a8'], ['n3', -15.4, -29.4, 4.8, -23.2, 29.7, '#e0c98a'], ['n5', 4.8, -23.2, 28.6, -16.2, 32.2, '#d9b3bd'], ['n7', 28.6, -16.2, 44.2, -11.8, 30, '#dfe2ea'], ['n7bok', 44.2, -11.8, 60.2, -68.8, 27.6, '#dfe2ea'],
  ['n9bok', 87, -76.8, 71.8, -30.6, 28, '#cdc8ba'], ['n9', 71.8, -30.6, 66.4, -6.4, 28, '#cdc8ba'], ['n9', 66.4, -6.4, 87.4, -1.8, 28, '#cdc8ba'], ['n13', 87.6, -2.6, 114.4, 4.2, 28, '#c9c2b0'],
  ['e15', 120, 21.6, 110.4, 58.9, 24.2, '#d3cd86'], ['e17', 110.4, 58.9, 107.3, 71, 24.2, '#b4c6e2'], ['e19', 107.3, 71, 103.4, 86, 24.4, '#ecd6b8'], ['e21', 103.4, 86, 99.6, 99.8, 24.6, '#c9d9e0'], ['e23', 99.6, 99.8, 96.2, 113, 33, '#e2cf9c'], ['e25', 96.2, 113, 93.2, 124.2, 23.8, '#eddfbd'], ['e27', 93.2, 124.2, 86.4, 150.6, 26, '#eee2c4'], ['e27bok', 86.4, 150.6, 111.8, 157.6, 26, '#eee2c4'],
  ['s24', 71.6, 159, 19.8, 143.8, 21.6, '#f0dca6'], ['s24bok', 63.4, 184.8, 71.6, 159, 21.6, '#f0dca6'], ['s22', 19.8, 143.8, 7, 140, 30.8, '#efe0ae'], ['s20', 7, 140, -16.8, 132, 37.4, '#e3d3a4'], ['s18', -16.8, 132, -30.4, 127.8, 30.8, '#e6c0b8'], ['s16', -30.4, 127.8, -55.4, 121.2, 33.2, '#a9bfc0'], ['s14', -55.4, 121.2, -68, 117.2, 30, '#efe9da'], ['s12', -68, 117.2, -80.8, 113, 29.8, '#ddd3c2'], ['s12bok', -80.8, 113, -107.4, 191.4, 29.4, '#ddd3c2'],
  ['z1', -98.6, 117, -115.6, 111.8, 26, '#ecd999'], ['z1bok', -113.8, 167, -98.6, 117, 26, '#ecd999'],
  ...FRONTY_BLANKI, ...FRONTY_RONDA, ...FRONTY_CIESZK,
].map(([s, ax, az, bx, bz, h, kolor]) => { const L = Math.hypot(bx - ax, bz - az), rx = (bx - ax) / L, rz = (bz - az) / L; return { s, ax, az, bx, bz, h, kolor, L, rx, rz, nx: -rz, nz: rx }; });
/** Front, który zakrywa ścianę o podanych końcach, albo undefined. */
export const frontSciany = (ax, az, bx, bz) => { const L = Math.hypot(bx - ax, bz - az) || 1, x = (ax + bx) / 2, z = (az + bz) / 2, ryzality = naCieszk(x, z); return !naRondzie(x, z) && !naCieszk(x, z) && (x < -300 || x > 125 || z < -85 || z > 425) ? undefined : FRONTY.find(f => { const u = (x - f.ax) * f.rx + (z - f.az) * f.rz, o = (x - f.ax) * f.nx + (z - f.az) * f.nz; return u > -1 && u < f.L + 1 && Math.abs(o) < (ryzality ? 3.4 : 1.7) && Math.abs(((bx - ax) * f.rx + (bz - az) * f.rz) / L) > 0.96; }) ?? resztaRonda(x, z); };

/** Fronty, których środek leży na tej ścianie (jedna ściana z mapy bywa wspólna dla kilku kamienic). */
export const srodkiFrontow = (ax, az, bx, bz) => frontSciany(ax, az, bx, bz) ? FRONTY.filter(f => { const u = (x, z) => (x - f.ax) * f.rx + (z - f.az) * f.rz, o = (x, z) => Math.abs((x - f.ax) * f.nx + (z - f.az) * f.nz), a = u(ax, az), b = u(bx, bz), m = f.L / 2, r = naCieszk(ax, az) ? 3.4 : 2.5; return Math.min(a, b) <= m && Math.max(a, b) >= m && o(ax, az) < r && o(bx, bz) < r; }) : [];

/** Zapamiętuje, jak daleko prawdziwa ściana wystaje przed prostą linię frontu, żeby elewacja stanęła przed nią. */
export function wystaje(ax, az, bx, bz) { for (const f of FRONTY) { const u = (x, z) => (x - f.ax) * f.rx + (z - f.az) * f.rz, o = (x, z) => (x - f.ax) * f.nx + (z - f.az) * f.nz, a = u(ax, az), b = u(bx, bz), A = o(ax, az), B = o(bx, bz); if (Math.abs(b - a) < 0.2 || Math.max(a, b) < 0.2 || Math.min(a, b) > f.L - 0.2 || Math.max(Math.abs(A), Math.abs(B)) > 6) continue; for (const e of [a, b]) { const t = (Math.max(0, Math.min(f.L, e)) - a) / (b - a), v = A + (B - A) * t; if (v < 2) f.odstep = Math.max(f.odstep ?? 0.45, v + 0.45); } } }

/** Punkt tuż przed elewacją domu przy Rondzie Jagiellonów. */
export const przyRondzie = (x, z) => przyBloku(x, z) || (naRondzie(x, z) || naCieszk(x, z)) && FRONTY.some(f => { const u = (x - f.ax) * f.rx + (z - f.az) * f.rz, o = (x - f.ax) * f.nx + (z - f.az) * f.nz; return u > -1 && u < f.L + 1 && Math.abs(o) < 1.6; });

/** Cała płyta rynku i jej jaśniejszy środek z dużych płyt. */
export const PLYTA = [-46, -39, -15, -29, 29, -16, 46, -11, 66.4, -6, 88, -2, 115, 4.5, 120, 21.6, 99.6, 99.8, 86.4, 150.6, 72, 159, -68, 117, -81, 113, -84, 74, -61, -42];
export const SRODEK = [-52, -24, 0, -10, 62, 9, 102, 19, 84, 92, 72, 134, -64, 95, -77, 74];
const w = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > z !== r[j + 1] > z && x < (r[j] - r[i]) * (z - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
export const naRynku = (x, z) => x > -90 && x < 122 && z > -45 && z < 160 && w(PLYTA, x, z);
/** Szyld albo pylon, który należy do przerobionej ściany lub stałby na płycie. */
export const zRynku = (x, z) => naRynku(x, z) || przyBanku(x, z) || ((naCieszk(x, z) || (x > -300 && x < 125 && z > -85 && z < 425)) && FRONTY.some(f => { const u = (x - f.ax) * f.rx + (z - f.az) * f.rz, o = (x - f.ax) * f.nx + (z - f.az) * f.nz; return u > -1 && u < f.L + 1 && o > -2.5 && o < 4; }));

const wzdluz = (s, us, o) => { const f = FRONTY.find(q => q.s === s); return us.map(u => [f.ax + f.rx * u + f.nx * o, f.az + f.rz * u + f.nz * o, Math.atan2(f.rz, f.rx)]); };
/** Latarnie z dwoma kloszami, stoją wzdłuż pierzei. */
export const LATARNIE = [...wzdluz('n1', [4, 28], 9), ...wzdluz('n5', [4, 27], 9), ...wzdluz('n9', [], 9), ...wzdluz('n13', [2, 24], 10), ...wzdluz('e15', [12, 34], 11), ...wzdluz('e19', [6], 11), ...wzdluz('e23', [10], 11), ...wzdluz('e27', [14], 11), ...wzdluz('s24', [8, 44], 17), ...wzdluz('s20', [12], 19), ...wzdluz('s16', [2, 24], 19), [-80, 60, 1.3], [-71, 22, 1.3], [-62, -14, 1.3]];
/** Ogródki przed lokalami: [x, z, obrót]. */
export const OGRODKI = [...wzdluz('s20', [3, 11, 19], 7), ...wzdluz('s20', [3, 11, 19], 13.5), ...wzdluz('s18', [6], 7), ...wzdluz('s16', [2, 10, 18], 7), ...wzdluz('s16', [2, 10, 18], 13.5), ...wzdluz('s14', [6], 7), ...wzdluz('s12', [2, 9], 7), ...wzdluz('e15', [22, 30], 7), ...wzdluz('e17', [6], 7), ...wzdluz('e19', [4, 12], 7), ...wzdluz('e25', [5], 7), ...wzdluz('n5', [6, 15], 7), ...wzdluz('n7', [4, 12], 7)];
/** Stalowe donice z drzewkami. */
export const DONICE = [...wzdluz('e15', [6, 18, 30], 16), ...wzdluz('e19', [10], 16), ...wzdluz('s20', [-4, 26], 19), ...wzdluz('n5', [14], 13)];
export const STUDZIENKA = [37.9, 134.9], POMNIK = [-62.9, -18.3], KAMIEN = [-38.5, -23.4];

/** Poprawia dane kafla przy wczytywaniu: własne latarnie zamiast umownych i stromy szczyt kamienicy nr 14. */
export function poprawRynek(t) {
  poprawDomyRonda(t); dachyCieszk(t); znajdzBloki(t);
  if (!/^(-1|0)_(-1|0)$/.test(t.key)) return []; const moje = p => Math.floor(p[0] / 1000) === t.tx && Math.floor(p[1] / 1000) === t.tz;
  t.asphalt = t.asphalt.filter(p => { let x = 0, z = 0; const r = p[0], n = r.length / 2; for (let i = 0; i < r.length; i += 2) { x += r[i] / n; z += r[i + 1] / n; } return !naRynku(x, z); }); t.trees = t.trees.filter(p => !naRynku(p[0], p[1])); for (const p of DONICE) if (moje(p)) t.trees.push([p[0], p[1], 0.42, 1]);
  t.lamps = t.lamps.filter(p => !naRynku(p[0], p[1])); for (const p of LATARNIE) if (moje(p)) t.lamps.push(Object.assign([p[0], p[1], p[2], 0], { retro: true }));
  const b = t.builds.find(q => { let x = 1e9, z = 1e9; for (let i = 0; i < q.r.length; i += 2) { x = Math.min(x, q.r[i]); z = Math.min(z, q.r[i + 1]); } return Math.abs(x + 80.4) < 0.3 && Math.abs(z - 117.2) < 0.3; });
  if (b?.parts) { const E = 30, K = 41, A = [-55.4, 121.2], B = [-68, 117.2], M = [-61.7, 119.2], a = [-74.2, 179.4], c = [-80, 157], m = [-73.6, 158.9], k = [-77.3, 178.6]; b.parts = [[[...A, E], [...a, E], [...k, E + 5], [...m, K], [...M, K]], [[...B, E], [...M, K], [...m, K], [...c, E]], [[...m, K], [...k, E + 5], [-80.4, 178, E], [-75, 158, E]]]; b.h = K; }
  return poprawBlanki(t);
}
