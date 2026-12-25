// Mosty: przęsła, dźwigary, filary, przyczółki i balustrady, a do tego znane mosty Bydgoszczy według wymiarów z opisów technicznych i zdjęć.
import * as THREE from 'three';
import { TILE, dodajFilar, height, lustro, wObrysie } from './miasto.js';
import { GLEB } from './woda.js';
import { ZNANE } from './mosty-znane.js';
import { opisMostu } from './mosty-dane.js';

const kolory = new Map(), rgb = k => { let c = kolory.get(k); if (!c) { const q = new THREE.Color(k); kolory.set(k, c = [q.r, q.g, q.b]); } return c; };
const BETON = '#b9b5ab', SPOD = '#8f8c85', KAPA = '#c9c5bb', STAL = '#5d666e', MUR = '#a39c90';

/** Rysownik brył: wszystko trafia do jednej siatki kafla z kolorem w wierzchołkach. */
function rysownik(cx, cz) {
  const v = [], color = [], idx = [];
  const quad = (a, b, c, d, k) => { const n = v.length / 3, q = rgb(k); for (const p of [a, b, c, d]) { v.push(p[0] - cx, p[1], p[2] - cz); color.push(...q); } idx.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  /** Belka od p do q: s szerokość w poziomie, h wysokość. */
  const belka = (p, q, s, h, k, konce = false) => {
    const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(...d) || 1, poz = Math.hypot(d[0], d[2]), pion = poz < 1e-3 * L + 1e-6, n = pion ? [1, 0, 0] : [-d[2] / poz, 0, d[0] / poz], u = pion ? [0, 0, 1] : [-d[1] * d[0] / poz / L, poz / L, -d[1] * d[2] / poz / L];
    const R = (o, a, b) => [o[0] + n[0] * a * s / 2 + u[0] * b * h / 2, o[1] + u[1] * b * h / 2, o[2] + n[2] * a * s / 2 + u[2] * b * h / 2], K = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let i = 0; i < 4; i++) { const [a, b] = K[i], [c, e] = K[(i + 1) % 4]; quad(R(p, a, b), R(p, c, e), R(q, c, e), R(q, a, b), k); }
    if (konce) { quad(...K.map(([a, b]) => R(p, a, b)).reverse(), k); quad(...K.map(([a, b]) => R(q, a, b)), k); }
  };
  /** Rura przez kolejne punkty; r: promień albo [w poziomie, w pionie/wzdłuż] dla każdego punktu. */
  const rura = (pts, r, k, n = 10, plaska = [0, 0, 1]) => {
    let pop = null; for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...t) || 1, T = t.map(q => q / L), w = plaska, s = [T[1] * w[2] - T[2] * w[1], T[2] * w[0] - T[0] * w[2], T[0] * w[1] - T[1] * w[0]], l = Math.hypot(...s) || 1, S = s.map(q => q / l), W = [S[1] * T[2] - S[2] * T[1], S[2] * T[0] - S[0] * T[2], S[0] * T[1] - S[1] * T[0]], q = typeof r === 'function' ? r(i / (pts.length - 1)) : r, [rs, rw] = Array.isArray(q) ? q : [q, q];
      const kolo = Array.from({ length: n }, (_, j) => { const f = j / n * Math.PI * 2, c = Math.cos(f) * rs, e = Math.sin(f) * rw; return [pts[i][0] + S[0] * c + W[0] * e, pts[i][1] + S[1] * c + W[1] * e, pts[i][2] + S[2] * c + W[2] * e]; });
      const m = v.length / 3, c = rgb(k); for (const p of kolo) { v.push(p[0] - cx, p[1], p[2] - cz); color.push(...c); } if (pop !== null) for (let j = 0; j < n; j++) { const e = (j + 1) % n; idx.push(pop + j, m + j, m + e, pop + j, m + e, pop + e); } pop = m;
    }
  };
  /** Prostopadłościan stojący: środek, pół długości wzdłuż (dx, dz), pół szerokości w poprzek, od y0 do y1. */
  const blok = (x, z, dx, dz, a, b, y0, y1, k, zw = 1) => { const P = (e, f, y, m) => [x + dx * a * e * m - dz * b * f * m, y, z + dz * a * e * m + dx * b * f * m], K = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (let i = 0; i < 4; i++) { const [e, f] = K[i], [g, h] = K[(i + 1) % 4]; quad(P(e, f, y0, 1), P(g, h, y0, 1), P(g, h, y1, zw), P(e, f, y1, zw), k); } quad(...K.map(([e, f]) => P(e, f, y1, zw)), k); };
  return { v, color, idx, quad, belka, rura, blok };
}

/** Balustrada wzdłuż odcinka na wysokościach y (dół) obu końców. styl: 'stal' słupki i trzy pręty, 'ozdobna' gęste tralki i słupki, 'szklo' brak. */
function porecz(B, a, b, styl, k) {
  const L = Math.hypot(b[0] - a[0], b[2] - a[2]); if (L < 0.3) return; const P = (t, y) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + y, a[2] + (b[2] - a[2]) * t], n = Math.max(1, Math.round(L / 4));
  B.belka(P(0, 2.15), P(1, 2.15), 0.2, 0.16, k);
  if (styl === 'ozdobna') { B.belka(P(0, 0.35), P(1, 0.35), 0.1, 0.1, k); const m = Math.max(2, Math.round(L / 0.8)), dx = (b[0] - a[0]) / L * 0.07, dz = (b[2] - a[2]) / L * 0.07; for (let i = 0; i < m; i++) { const p = P((i + 0.5) / m, 0.3), q = P((i + 0.5) / m, 2.1); B.quad([p[0] - dx, p[1], p[2] - dz], [p[0] + dx, p[1], p[2] + dz], [q[0] + dx, q[1], q[2] + dz], [q[0] - dx, q[1], q[2] - dz], k); } }
  else for (const y of [0.6, 1.1, 1.6]) B.belka(P(0, y), P(1, y), 0.07, 0.08, k);
  for (let i = 0; i <= n; i++) B.belka(P(i / n, -0.1), P(i / n, 2.2), 0.16, 0.16, k);
}

const odc = (ax, az, bx, bz, x, z) => { const dx = bx - ax, dz = bz - az, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(ax + dx * u - x, az + dz * u - z); };
const brzegi = r => { const o = []; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) o.push([r[j], r[j + 1], r[i], r[i + 1]]); return o; };

/** Mosty, których jezdnia leży na terenie (js/miasto.js podaje wysokość jezdni): pod spodem dźwigary, płyta, filary i przyczółki aż do wody. */
function* niskie(t, B, R, along, drape, pairs) {
  const szwy = e => [t.ox, t.ox + TILE].some(s => Math.abs(e[0] - s) < 0.5 && Math.abs(e[2] - s) < 0.5) || [t.oz, t.oz + TILE].some(s => Math.abs(e[1] - s) < 0.5 && Math.abs(e[3] - s) < 0.5);
  const por = t.rail.flatMap(l => { const o = []; for (let i = 0; i + 3 < l.length; i += 2) o.push([l[i], l[i + 1], l[i + 2], l[i + 3]]); return o; });
  for (const l of t.rail) { const m = l.length >> 2 << 1, M = opisMostu(l[m], l[m + 1], 1.3), k = M?.porecz ?? STAL; for (const [ax, ay, az, bx, by, bz] of along(l)) { porecz(R, [ax, ay + 0.35, az], [bx, by + 0.35, bz], M?.styl, k); B.belka([ax, ay - 0.1, az], [bx, by - 0.1, bz], 0.8, 0.9, M?.kapa ?? KAPA); } }
  yield;
  for (const [nr, p] of t.deck.entries()) {
    const r = p[0], E = brzegi(r); let x = 0, z = 0; for (let i = 0; i < r.length; i += 2) { x += r[i] * 2 / r.length; z += r[i + 1] * 2 / r.length; }
    const M = opisMostu(x, z) ?? {}, przy = e => por.some(q => odc(...q, (e[0] + e[2]) / 2, (e[1] + e[3]) / 2) < 1), dl = e => Math.hypot(e[2] - e[0], e[3] - e[1]), bok = E.filter(e => przy(e)), os = (bok.length ? bok : E).reduce((a, e) => dl(e) > dl(a) ? e : a);
    const L0 = dl(os) || 1, dx = M.os ? M.os[0] : (os[2] - os[0]) / L0, dz = M.os ? M.os[1] : (os[3] - os[1]) / L0; let u0 = 1e9, u1 = -1e9, s0 = 1e9, s1 = -1e9; for (let i = 0; i < r.length; i += 2) { const u = r[i] * dx + r[i + 1] * dz, s = r[i + 1] * dx - r[i] * dz; u0 = Math.min(u0, u); u1 = Math.max(u1, u); s0 = Math.min(s0, s); s1 = Math.max(s1, s); }
    const L = u1 - u0, wolne = Math.max(0.8, height(x, z) - lustro(x, z)), gr = Math.min(M.gr ?? Math.max(0.9, Math.min(2.4, L / 26)), wolne * 0.5), kon = Math.min(M.luk ? gr * M.luk : gr, wolne * 0.8), G = (a, b) => { const u = Math.abs((a * dx + b * dz - u0) / L * 2 - 1); return gr + (kon - gr) * u * u; }, kd = M.dzwigar ?? SPOD, plyta = Math.min(0.55, gr * 0.6);
    /* płyta od spodu */
    const o = pairs(r), kaw = []; if (THREE.ShapeUtils.isClockWise(o)) o.reverse(); for (const f of THREE.ShapeUtils.triangulateShape(o, [])) drape(f.map(i => [o[i].x, o[i].y]), kaw);
    for (const w of kaw) for (let i = 1; i + 1 < w.length; i++) { const q = [w[0], w[i], w[i + 1]].map(([a, b]) => [a, height(a, b) - plyta, b]); B.quad(q[0], q[1], q[2], q[2], SPOD); }
    yield;
    /* dźwigary wzdłuż mostu, przycięte do obrysu */
    const sz = s1 - s0, ile = Math.max(2, Math.round(sz / 5.5)), w = Math.min(1, sz / ile * 0.3); for (let g = 0; g < ile; g++) {
      const s = s0 + 0.9 + (sz - 1.8) * g / (ile - 1), T = []; for (const e of E) { const a = e[1] * dx - e[0] * dz - s, b = e[3] * dx - e[2] * dz - s; if (a * b < 0) { const f = a / (a - b); T.push((e[0] + (e[2] - e[0]) * f) * dx + (e[1] + (e[3] - e[1]) * f) * dz); } } T.sort((a, b) => a - b);
      for (let i = 0; i + 1 < T.length; i += 2) { const P = u => [u * dx - s * dz, u * dz + s * dx], n = Math.max(1, Math.ceil((T[i + 1] - T[i]) / 8)); for (let j = 0; j < n; j++) { const [ax, az] = P(T[i] + (T[i + 1] - T[i]) * j / n), [bx, bz] = P(T[i] + (T[i + 1] - T[i]) * (j + 1) / n), ya = height(ax, az), yb = height(bx, bz), ga = G(ax, az), gb = G(bx, bz), Q = (X, Z, e, y) => [X - dz * e * w / 2, y, Z + dx * e * w / 2]; for (const e of [-1, 1]) B.quad(Q(ax, az, e, ya - 0.3), Q(bx, bz, e, yb - 0.3), Q(bx, bz, e, yb - gb), Q(ax, az, e, ya - ga), kd); B.quad(Q(ax, az, -1, ya - ga), Q(ax, az, 1, ya - ga), Q(bx, bz, 1, yb - gb), Q(bx, bz, -1, yb - gb), kd); } }
    }
    /* przyczółki tam, gdzie przęsło dochodzi do brzegu */
    for (const e of E) { if (dl(e) < 1 || szwy(e) || dl(e) > 12 && Math.abs((e[2] - e[0]) * dx + (e[3] - e[1]) * dz) > dl(e) * 0.8 || przy(e) || t.deck.some((q, i) => i !== nr && brzegi(q[0]).some(f => odc(...f, (e[0] + e[2]) / 2, (e[1] + e[3]) / 2) < 2))) continue; for (const [ax, ay, az, bx, by, bz] of along(e)) B.quad([ax, ay - 0.1, az], [bx, by - 0.1, bz], [bx, Math.min(by, lustro(bx, bz)) - GLEB - 1, bz], [ax, Math.min(ay, lustro(ax, az)) - GLEB - 1, az], M.przyczolek ?? MUR); }
    /* filary */
    const szew = E.some(szwy), fil = M.filary ?? (L > 80 && !szew ? Array.from({ length: Math.round(L / 56) - 1 }, (_, i) => (i + 1) / Math.round(L / 56)) : []);
    for (const f of fil) { const u = u0 + L * f, s = (s0 + s1) / 2, X = u * dx - s * dz, Z = u * dz + s * dx, y = height(X, Z) - gr, d = lustro(X, Z), b = sz / 2 - 1.2; if (!wObrysie(r, X, Z)) continue; B.blok(X, Z, dx, dz, 1.7, b + 0.4, d - GLEB - 1, d + 0.7, MUR); dodajFilar({ x: X, z: Z, dx, dz, a: 1.7, b: b + 0.4 }); B.blok(X, Z, dx, dz, 0.9, b, d + 0.7, y, M.filar ?? BETON); }
    yield;
  }
}

/** Mosty i wiadukty nad ziemią: odcinki po kilka metrów, każdy z jezdnią, kapami, dźwigarem i balustradą. */
function* wysokie(t, B, R, J) {
  const jezdnia = (x, z) => [t.asphalt, t.cobble, t.kostka].some(l => l.some(p => wObrysie(p[0], x, z) && !p.slice(1).some(h => wObrysie(h, x, z)))) || t.train.some(l => { for (let i = 0; i + 3 < l.length; i += 2) if (odc(l[i], l[i + 1], l[i + 2], l[i + 3], x, z) < 4) return true; return false; });
  let ile = 0; for (const s of t.spans) {
    if (++ile % 20 === 0) yield; const L = Math.hypot(s.bx - s.ax, s.bz - s.az) || 1, dx = (s.bx - s.ax) / L, dz = (s.bz - s.az) / L, H = s.w / 2, P = (e, o, d) => [(e ? s.bx : s.ax) - dz * o, (e ? s.by : s.ay) + d, (e ? s.bz : s.az) + dx * o], kolej = s.name === 'Most kolejowy', M = opisMostu((s.ax + s.bx) / 2, (s.az + s.bz) / 2) ?? {};
    J(P, s, L); const gap = Math.min(s.ay - height(s.ax, s.az), s.by - height(s.bx, s.bz)), dol = Math.max(s.ay - height(s.ax, s.az), s.by - height(s.bx, s.bz)); const mokro = (x, z) => t.water.some(p => wObrysie(p[0], x, z) && !p.slice(1).some(q => wObrysie(q, x, z))) && !t.deck.some(p => wObrysie(p[0], x, z)), wolny0 = [-1, 1].map(e => { const q = P(0, e * (H + 0.5), 0), r = P(1, e * (H + 0.5), 0); return dol >= 0.5 || mokro((q[0] + r[0]) / 2, (q[2] + r[2]) / 2); }); if (!wolny0[0] && !wolny0[1]) continue;
    const gr = M.gr ?? Math.max(1.5, Math.min(2.6, s.w / 7)), g = [0, 1].map(e => gr * (M.luk ? 1 + (M.luk - 1) * Math.abs((s.i + e) / s.n * 2 - 1) ** 2.5 : 1)), kd = M.dzwigar ?? BETON, kap = kolej ? 0.6 : Math.min(2, s.w * 0.1);
    for (const e of [-1, 1]) {
      if (!wolny0[e < 0 ? 0 : 1]) continue; const ch = e < 0 ? s.cl : s.cp, a = e * (H + ch), b = e * (H - (ch ? 0 : kap)), c = e * H; if (!kolej) { B.quad(P(0, a, 0.16), P(1, a, 0.16), P(1, b, 0.16), P(0, b, 0.16), KAPA); B.quad(P(0, b, 0.16), P(1, b, 0.16), P(1, b, 0), P(0, b, 0), KAPA); }
      B.quad(P(0, a, 0.3), P(1, a, 0.3), P(1, a, -0.6), P(0, a, -0.6), M.kapa ?? KAPA); // gzyms
      B.quad(P(0, a, -0.6), P(1, a, -0.6), P(1, c * 0.72, -0.8), P(0, c * 0.72, -0.8), SPOD); // wspornik
      B.quad(P(0, c * 0.72, -0.8), P(1, c * 0.72, -0.8), P(1, c * 0.6, -g[1]), P(0, c * 0.6, -g[0]), kd);
      if (s.w > 12) { B.quad(P(0, c * 0.24, -0.8), P(1, c * 0.24, -0.8), P(1, c * 0.3, -g[1]), P(0, c * 0.3, -g[0]), kd); B.quad(P(0, c * 0.6, -g[0]), P(1, c * 0.6, -g[1]), P(1, c * 0.3, -g[1]), P(0, c * 0.3, -g[0]), SPOD); }
      if (dol > 1.2 || dol < 0.5) porecz(R, P(0, a - e * 0.15, 0.3), P(1, a - e * 0.15, 0.3), M.styl, M.porecz ?? STAL);
    }
    if (s.w > 12) B.quad(P(0, -H * 0.24, -0.8), P(1, -H * 0.24, -0.8), P(1, H * 0.24, -0.8), P(0, H * 0.24, -0.8), SPOD); else B.quad(P(0, -H * 0.6, -g[0]), P(1, -H * 0.6, -g[1]), P(1, H * 0.6, -g[1]), P(0, H * 0.6, -g[0]), SPOD);
    for (const [kiedy, e] of [[s.first, 0], [s.last, 1]]) if (kiedy) { const dno = (x, z) => Math.min(height(x, z), lustro(x, z) + 3) - 1.5, a = P(e, -H - s.cl, 0), b = P(e, H + s.cp, 0); B.quad([a[0], a[1] - 0.1, a[2]], [b[0], b[1] - 0.1, b[2]], [b[0], dno(b[0], b[2]), b[2]], [a[0], dno(a[0], a[2]), a[2]], MUR); }
    /* filar na złączu odcinków: równo rozstawione, z pominięciem jezdni i torów pod spodem */
    const n = Math.round(s.n * L / (M.przeslo ?? 52)); if (n < 2 || gap < 4) continue; const nogi = s.w > 12 ? [-H * 0.45, H * 0.45] : [0], wolny = i => i > 0 && i < s.n && nogi.every(o => { const k = i - s.i, X = s.ax + dx * L * k - dz * o, Z = s.az + dz * L * k + dx * o; return !jezdnia(X, Z); });
    for (let j = 1; j < n; j++) { const c = Math.round(s.n * j / n); if (Math.abs(c - s.i) > 2) continue; if ([0, 1, -1, 2, -2].map(q => c + q).find(wolny) !== s.i) continue;
      const y = s.ay - gr, rk = s.w > 12 ? 1.1 : 1.3; if (s.w > 12) B.blok(s.ax, s.az, dx, dz, 1.2, H * 0.66, y - 1.3, y + 0.1, BETON); for (const o of nogi) { const X = s.ax - dz * o, Z = s.az + dx * o, w = mokro(X, Z), g = Math.min(height(X, Z), lustro(X, Z)) - (w ? GLEB + 1 : 1.5); if (w) dodajFilar({ x: X, z: Z, r: rk }); B.rura([[X, g, Z], [X, y - (s.w > 12 ? 1.2 : 0), Z]], rk, M.filar ?? BETON, 10); } }
  }
}

export const mostKit = std => ({ most: std({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.82 }) });
/** Wszystkie mosty kafla. mesh, along, drape i pairs podaje js/city.js. */
export function* mostyTile(t, cx, cz, kit, { mesh, along, drape, pairs }) {
  const B = rysownik(cx, cz), R = rysownik(cx, cz), jv = [], ju = [], ji = [], lin = rysownik(cx, cz);
  yield* niskie(t, B, R, along, drape, pairs); yield;
  yield* wysokie(t, B, R, (P, s, L) => { const H = s.w / 2, n = jv.length / 3; for (const [e, o] of [[0, -H], [1, -H], [1, H], [0, H]]) { const p = P(e, o, 0.05); jv.push(p[0] - cx, p[1], p[2] - cz); ju.push((o + H) / 11, (s.i + e) * L / 11); } ji.push(n, n + 2, n + 1, n, n + 3, n + 2); if (s.name !== 'Most kolejowy') { if (s.i % 2 === 0) lin.quad(P(0, -0.12, 0.09), P(0, 0.12, 0.09), P(1, 0.12, 0.09), P(1, -0.12, 0.09), '#e8e6df'); const kr = Math.min(2, s.w * 0.1); for (const e of [-1, 1]) { const k = ((e < 0 ? s.cl : s.cp) ? 0 : kr) + 0.5; lin.quad(P(0, e * (H - k) - 0.1, 0.09), P(0, e * (H - k) + 0.1, 0.09), P(1, e * (H - k) + 0.1, 0.09), P(1, e * (H - k) - 0.1, 0.09), '#e8e6df'); } } });
  yield; for (const m of ZNANE) for (const c of m()) if (Math.floor(c.x / TILE) === t.tx && Math.floor(c.z / TILE) === t.tz) { c.f(B, R); yield; }
  yield* mesh(jv, ji, kit.road, { uv: ju, cast: true }); yield* mesh(lin.v, lin.idx, kit.most, { color: lin.color }); yield* mesh(B.v, B.idx, kit.most, { color: B.color, cast: true }); yield* mesh(R.v, R.idx, kit.most, { color: R.color, lim: 420 });
}
