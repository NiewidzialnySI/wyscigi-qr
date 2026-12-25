// Brzegi wody z danych miasta: node tools/brzegi.mjs, potem node tools/kawalki.mjs. Wynik: miasto/brzegi.json (opis zapisu: js/woda.js).
// Poza środkiem miasta brzeg jest naturalny i schodzi łagodnie pod wodę; w środku stoją mury nabrzeży ze zjazdami co ok. 80 m. Przy mostach są przyczółki.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { height, loadTerrain, loadThings, lustro } from '../js/miasto.js';
import { BRZEG, GLEB } from '../js/woda.js';
const M = new URL('../miasto/', import.meta.url), json = f => JSON.parse(readFileSync(new URL(f + '.json', M), 'utf8')), T = 1000;
{ const b = readFileSync(new URL('teren-lekki.bin', M)); await loadTerrain(async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); await loadThings(async () => json('obiekty')); }
const MUR = [-950, 1350, -800, 420], CO = 160, SZER = 18; // środek miasta z betonowymi nabrzeżami; odstęp i szerokość zjazdów
const ring = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if (a[1] > z !== b[1] > z && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const kafle = new Map(); for (const f of readdirSync(M)) {
  const k = /^(-?\d+_-?\d+)\.json$/.exec(f)?.[1]; if (!k) continue; const d = json(k), [tx, tz] = k.split('_').map(Number), R = r => { const o = []; for (let i = 0; i < r.length; i += 2) o.push([r[i] / 5 + tx * T, r[i + 1] / 5 + tz * T]); return o; }, P = l => (l ?? []).map(p => p.map(R));
  kafle.set(k, { tx, tz, woda: P(d.w), most: P(d.m), domy: (d.b ?? []).map(b => R(b[3])) });
}
const kafel = (x, z) => kafle.get(`${Math.floor(x / T)}_${Math.floor(z / T)}`), w = (l, x, z) => l.some(p => ring(p[0], x, z) && !p.slice(1).some(h => ring(h, x, z))), mokro = (x, z) => { const t = kafel(x, z); return !!t && w(t.woda, x, z); };
// Odcinki brzegu: boki wielokątów wody poza cięciami na granicach kafli
const E = [], szew = (a, b, i, s) => Math.abs(a[i] - s) < 0.3 && Math.abs(b[i] - s) < 0.3;
for (const t of kafle.values()) for (const p of t.woda) for (const r of p) { let ciag = []; for (let i = 0; i < r.length; i++) {
  const a = r[i], b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.05) continue; const x0 = t.tx * T, z0 = t.tz * T; if (szew(a, b, 0, x0) || szew(a, b, 0, x0 + T) || szew(a, b, 1, z0) || szew(a, b, 1, z0 + T)) { ciag = []; continue; }
  const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; let nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L; if (!w(t.woda, mx + nx * 0.3, mz + nz * 0.3)) { nx = -nx; nz = -nz; } const e = { a, b, L, nx, nz, mx, mz, t, most: w(t.most, mx, mz) || w(t.most, mx - nx, mz - nz) || w(t.most, mx + nx, mz + nz), ciag }; ciag.push(e); E.push(e);
} }
for (const e of E) { // szerokość wody naprzeciw: wąski rów dostaje stromsze brzegi, żeby pośrodku została woda
  let W = 2; while (W < 60 && mokro(e.mx + e.nx * W, e.mz + e.nz * W)) W += 2; e.W = W; const srodek = e.mx > MUR[0] && e.mx < MUR[1] && e.mz > MUR[2] && e.mz < MUR[3];
  e.k = e.most || height(e.mx, e.mz) - lustro(e.mx, e.mz) > 6.5 ? 0 : srodek ? 0 : Math.round(Math.max(0.5, Math.min(1.3, 2.6 * (BRZEG + 5) / W)) * 100); e.mur = srodek && !e.k && !e.most;
}
const out = new Map(), daj = (a, b, r) => { const R = r ? (6.5 + GLEB) / ((r % 1000) / 100) : 6, x0 = Math.min(a[0], b[0]) - R, x1 = Math.max(a[0], b[0]) + R, z0 = Math.min(a[1], b[1]) - R, z1 = Math.max(a[1], b[1]) + R; for (let i = Math.floor(x0 / T); i <= Math.floor(x1 / T); i++) for (let j = Math.floor(z0 / T); j <= Math.floor(z1 / T); j++) { const k = `${i}_${j}`; if (!kafle.get(k)?.woda.length) continue; if (!out.has(k)) out.set(k, []); out.get(k).push(...[a[0] - i * T, a[1] - j * T, b[0] - i * T, b[1] - j * T].map(v => Math.round(v * 5)), r); } };
// Zjazdy w murach: tam, gdzie brzeg jest prosty, na lądzie nie stoi dom, a woda jest dość szeroka
let zjazdy = 0; const gotowe = [];
for (const c of new Set(E.map(e => e.ciag))) {
  const S = []; let s = 0; for (const e of c) { S.push(s); s += e.L; } const at = u => { let i = 0; while (i + 1 < c.length && S[i + 1] <= u) i++; const e = c[i], f = Math.min(1, (u - S[i]) / e.L); return { e, i, p: [e.a[0] + (e.b[0] - e.a[0]) * f, e.a[1] + (e.b[1] - e.a[1]) * f] }; };
  const ciecia = []; for (let u = SZER / 2; u + SZER / 2 < s; u += 4) {
    const p = at(u - SZER / 2), q = at(u + SZER / 2), m = at(u); let ok = true; for (let i = p.i; i <= q.i; i++) if (!c[i].mur || c[i].W < 44) ok = false; const ch = Math.hypot(q.p[0] - p.p[0], q.p[1] - p.p[1]), cx = (p.p[0] + q.p[0]) / 2, cz = (p.p[1] + q.p[1]) / 2; if (!ok || ch < SZER - 0.7 || Math.hypot(cx - m.p[0], cz - m.p[1]) > 0.7) continue;
    if (gotowe.some(g => Math.hypot(g[0] - cx, g[1] - cz) < CO)) continue; for (const f of [-0.5, 0, 0.5]) for (const d of [3, 8, 14]) { const X = m.p[0] - m.e.nx * d - m.e.nz * f * SZER, Z = m.p[1] - m.e.nz * d + m.e.nx * f * SZER, t = kafel(X, Z); if (!t || height(X, Z) - lustro(m.p[0], m.p[1]) > 7.5 || mokro(X, Z) || t.domy.some(r => ring(r, X, Z))) ok = false; } if (!ok) continue;
    if ([-1, 1].some(f => w(m.e.t.most, m.p[0] + m.e.nx * 6 + m.e.nz * f * 16, m.p[1] + m.e.nz * 6 - m.e.nx * f * 16))) continue; gotowe.push([cx, cz]); ciecia.push([u - SZER / 2, u + SZER / 2, p.p, q.p]); zjazdy++;
  }
  for (const [i, e] of c.entries()) { let L = [[S[i], S[i] + e.L]]; for (const [p, q] of ciecia) L = L.flatMap(([a, b]) => (q <= a || p >= b ? [[a, b]] : [[a, p], [q, b]].filter(([x, y]) => y - x > 0.05))); for (const [a, b] of L) { const P = u => [e.a[0] + (e.b[0] - e.a[0]) * (u - S[i]) / e.L, e.a[1] + (e.b[1] - e.a[1]) * (u - S[i]) / e.L]; daj(P(a), P(b), e.k); } }
  for (const [, , p, q] of ciecia) daj(p, q, 1045);
}
const o = {}; for (const k of [...out.keys()].sort()) o[k] = out.get(k); const s = JSON.stringify(o); writeFileSync(new URL('brzegi.json', M), s);
console.log(`kafle ${out.size}, odcinki ${E.length}, mury ${E.filter(e => !e.k).length}, zjazdy ${zjazdy}, ${(s.length / 1e3).toFixed(0)} kB`); console.log(gotowe.map(g => g.map(Math.round).join()).join(' '));
