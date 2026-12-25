// Poziom rzek pod mostami i równe wjazdy na mosty: node tools/mosty.mjs, potem node tools/kawalki.mjs
// Teren pod niskim mostem jest nasypem na wysokości jezdni (tools/obiekty.py), a woda leżała zawsze tyle samo pod terenem, więc rzeka wspinała się na każdy most.
// Tu liczymy prawdziwy poziom wody w węzłach siatki przy mostach i zapisujemy go w miasto/obiekty.json jako woda: [i, j, wysokość × 50, …].
// Uruchamiać raz po tools/teren.py i tools/obiekty.py; kolejne uruchomienie niczego nie psuje.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'; import { gunzipSync, gzipSync } from 'node:zlib';
const M = new URL('../miasto/', import.meta.url), T = 1000, G = 20, q = 0.2;
const s = gunzipSync(readFileSync(new URL('teren.bin', M))), a = new Int16Array(s.buffer.slice(s.byteOffset, s.byteOffset + s.length)), [tx, tz, w, h] = a, D = a.slice(4);
for (let j = 0; j < h; j++) for (let i = 1; i < w; i++) D[j * w + i] += D[j * w + i - 1];
const H = Float64Array.from(D, v => v / 50), ob = JSON.parse(readFileSync(new URL('obiekty.json', M), 'utf8'));

/* Równe najazdy: oś [x, z, wysokość]…, pół szerokości i pas, na którym nasyp schodzi do otoczenia. */
const OSIE = [
  ['Most Bernardyński', 44, 26, [[935, 34, 16.4], [893, 112, 17.3], [851, 190, 18.2], [820, 248, 18]]],
  ['Most Staromiejski', 20, 14, [[157, -311, 9.6], [146, -286, 9.5], [137, -256, 9.8], [128, -226, 9.3], [122, -212, 8.7]]],
  ['Most Uniwersytecki', 44, 30, [[2394, 104, 6], [2370, 170, 9.4], [2352, 230, 12.6], [2324, 300, 14.2], [2300, 360, 15.2], [2272, 440, 15.7]]],
  ['Most im. Żeglugi Bydgoskiej', 20, 18, [[11602, -240, 14.8], [11612, -190, 15], [11625, -140, 15.3], [11638, -85, 15.1], [11644, -58, 15]]],
];
for (const [, pol, pas, os] of OSIE) for (let j = 0; j < h; j++) { const z = (j + tz) * G; if (z < os[0][1] - 90 || z > os.at(-1)[1] + 90) continue; for (let i = 0; i < w; i++) {
  const x = (i + tx) * G; if (!os.some(p => Math.abs(p[0] - x) < 130)) continue; let best = null;
  for (let k = 1; k < os.length; k++) { const [ax, az, ay] = os[k - 1], [bx, bz, by] = os[k], dx = bx - ax, dz = bz - az, u = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), c = Math.max(0, Math.min(1, u)), d = Math.hypot(ax + dx * c - x, az + dz * c - z), poza = (k === 1 && u < 0) || (k === os.length - 1 && u > 1); if (!best || d < best.d) best = { d, y: ay + (by - ay) * c, poza }; }
  if (best.poza || best.d > pol + pas) continue; const f = Math.max(0, Math.min(1, (pol + pas - best.d) / pas)); H[j * w + i] += (best.y - H[j * w + i]) * f * f * (3 - 2 * f);
} }

const wys = (x, z) => { const u = x / G - tx, v = z / G - tz, i = u | 0, j = v | 0, f = u - i, g = v - j, o = j * w + i; return f + g <= 1 ? H[o] + (H[o + 1] - H[o]) * f + (H[o + w] - H[o]) * g : H[o + w + 1] + (H[o + w] - H[o + w + 1]) * (1 - f) + (H[o + 1] - H[o + w + 1]) * (1 - g); };
/* Kafle: woda i pomosty */
const inRing = (r, x, z) => { let o = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < (r[j] - r[i]) * (z - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) o = !o; return o; };
const bok = (r, x, z) => { let d = 1e9; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const ax = r[j], az = r[j + 1], dx = r[i] - ax, dz = r[i + 1] - az, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(ax + dx * u - x, az + dz * u - z)); } return d; };
const box = r => { let o = [1e9, -1e9, 1e9, -1e9]; for (let i = 0; i < r.length; i += 2) o = [Math.min(o[0], r[i]), Math.max(o[1], r[i]), Math.min(o[2], r[i + 1]), Math.max(o[3], r[i + 1])]; return o; };
const wez = (b, r, f) => { for (let i = Math.max(0, Math.ceil((b[0] - r) / G) - tx); i <= Math.min(w - 1, Math.floor((b[1] + r) / G) - tx); i++) for (let j = Math.max(0, Math.ceil((b[2] - r) / G) - tz); j <= Math.min(h - 1, Math.floor((b[3] + r) / G) - tz); j++) f(j * w + i, (i + tx) * G, (j + tz) * G); };
/* Chodnik wysokiego mostu bywa w danych osobnym pomostem tuż nad wodą: gra go nie rysuje (js/miasto.js), a jego szerokość dostaje samo przęsło jako chodnik [z lewej, z prawej] */
for (const b of ob.bridges) b[3] = [0, 0];
const chodnik = r => { let x = 0, z = 0; const n = r.length / 2; for (let i = 0; i < r.length; i += 2) { x += r[i] / n; z += r[i + 1] / n; } let best = null; for (const b of ob.bridges) { const [n, sz, p] = b; for (let i = 0; i + 5 < p.length; i += 3) { const [ax, az, ay, bx, bz, by] = p.slice(i, i + 6), dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz) || 1, u = Math.max(0, Math.min(L, ((x - ax) * dx + (z - az) * dz) / L)), d = Math.hypot(ax + dx * u / L - x, az + dz * u / L - z) - sz / 2; if (!best || d < best.d) best = { d, b, n, dx: dx / L, dz: dz / L, lat: ((z - az) * dx - (x - ax) * dz) / L, y: ay + (by - ay) * u / L }; } }
  if (!best || best.n === 'Most kolejowy' || best.d < 0.5 || best.d > 14 || best.y - wys(x, z) < 3) return; const S = []; for (let i = 0; i < r.length; i += 2) S.push(r[i + 1] * best.dx - r[i] * best.dz); const k = best.lat > 0 ? 1 : 0; best.b[3][k] = Math.max(best.b[3][k], Math.round(Math.max(3, Math.min(7, Math.max(...S) - Math.min(...S))) * 10) / 10); };
const mokry = new Uint8Array(w * h), skaza = new Uint8Array(w * h); // mokry: 1 tuż przy wodzie, 2 w wodzie
for (const f of readdirSync(M)) {
  const k = /^(-?\d+)_(-?\d+)\.json$/.exec(f); if (!k) continue; const d = JSON.parse(readFileSync(new URL(f, M), 'utf8')), P = l => (l ?? []).map(p => p.map(r => Float64Array.from(r, (v, i) => v * q + (i % 2 ? k[2] : k[1]) * T)));
  for (const p of P(d.w)) wez(box(p[0]), 30, (n, x, z) => { if (mokry[n] === 2) return; const we = p.reduce((o, r) => o !== inRing(r, x, z), false); if (we) mokry[n] = 2; else if (!mokry[n] && Math.min(...p.map(r => bok(r, x, z))) < 29) mokry[n] = 1; });
  for (const p of P(d.m)) chodnik(p[0]); for (const p of P(d.m)) wez(box(p[0]), 60, (n, x, z) => { if (inRing(p[0], x, z) || bok(p[0], x, z) < 58) skaza[n] = 1; });
}
for (const [, sz, p] of ob.bridges) for (let i = 0; i < p.length; i += 3) wez([p[i], p[i], p[i + 1], p[i + 1]], sz / 2 + 40, n => { skaza[n] = 1; });
/* Czyste węzły w wodzie dają poziom, reszta przy mostach dostaje go od sąsiadów (gładkie przejście między górą a dołem jazu) */
const S = [1, -1, w, -w, w + 1, w - 1, -w + 1, -w - 1], L = Float64Array.from(H), znane = n => mokry[n] === 2 && !skaza[n], szuk = [], ma = new Uint8Array(w * h);
for (let n = 0; n < w * h; n++) if (znane(n)) ma[n] = 1; else if (mokry[n] && (skaza[n] || S.some(e => znane(n + e)))) szuk.push(n);
let fala = szuk; for (let k = 0; k < 60 && fala.length; k++) { const nowe = []; fala = fala.filter(n => { const l = S.filter(e => ma[n + e] === 1).map(e => L[n + e]); if (!l.length) return true; L[n] = l.reduce((p, v) => p + v, 0) / l.length; nowe.push(n); return false; }); if (!nowe.length) break; nowe.forEach(n => { ma[n] = 1; }); }
const zostaly = new Set(fala), lic = szuk.filter(n => !zostaly.has(n)); for (let k = 0; k < 400; k++) for (const n of lic) { let c = 0, v = 0; for (const e of S) if (ma[n + e]) { c++; v += L[n + e]; } L[n] = v / c; }
const woda = []; for (const n of lic) if (Math.abs(L[n] - H[n]) > 0.1) woda.push(n % w + tx, Math.floor(n / w) + tz, Math.round(Math.min(L[n], H[n] + 2) * 50));
ob.woda = woda;
/* Przęsło Mostu Uniwersyteckiego leży na tym samym najeździe co druga jezdnia */
for (const [n, , p] of ob.bridges) if (n === 'Most Uniwersytecki') for (let i = 0; i + 3 < p.length; i += 3) p[i + 2] = Math.round((wys(p[i], p[i + 1]) + 0.2) * 10) / 10;
/* Most kolejowy przy ul. Królowej Jadwigi: dane dzielą tory nad samym nurtem, więc niektóre schodziły tam do wody. Wszystkie leżą na wspólnym poziomie; pociągi (miasto/ruch.json) jadą tą samą linią */
const ru = JSON.parse(readFileSync(new URL('ruch.json', M), 'utf8')), KA = [-2150, -2255, 29.6], KB = [-1999, -2344, 32.6], KL = Math.hypot(KB[0] - KA[0], KB[1] - KA[1]), kx = (KB[0] - KA[0]) / KL, kz = (KB[1] - KA[1]) / KL; let tory = 0;
const naMost = p => { for (let i = 0; i + 2 < p.length; i += 3) { const u = (p[i] - KA[0]) * kx + (p[i + 1] - KA[1]) * kz, v = (p[i + 1] - KA[1]) * kx - (p[i] - KA[0]) * kz; if (u < -4 || u > KL + 6 || v < -38 || v > 14) continue; const y = KA[2] + (KB[2] - KA[2]) * u / KL; if (p[i + 2] < y - 0.05) { p[i + 2] = Math.round(y * 10) / 10; tory++; } } };
for (const b of ob.bridges) if (b[0] === 'Most kolejowy') naMost(b[2]); ru.over.forEach(o => naMost(o[1])); ru.paths.forEach(naMost); writeFileSync(new URL('ruch.json', M), JSON.stringify(ru)); console.log('punkty torów', tory);
writeFileSync(new URL('obiekty.json', M), JSON.stringify(ob));
for (let k = 0; k < w * h; k++) D[k] = Math.round(H[k] * 50); const o = new Int16Array(4 + w * h); o.set([tx, tz, w, h]); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) o[4 + j * w + i] = D[j * w + i] - (i ? D[j * w + i - 1] : 0);
writeFileSync(new URL('teren.bin', M), gzipSync(new Uint8Array(o.buffer), { level: 9 })); console.log('węzły wody', woda.length / 3, 'bez poziomu', fala.length);
