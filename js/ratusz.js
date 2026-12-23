// Ratusz (dawne kolegium jezuickie) odtworzony według zdjęć Pit1233 z Wikimedia Commons (CC0) i pomiaru dachu z GUGiK.
import { RATUSZ } from './miasto.js';

const W = 7.2, H = 33.6, N = 10; // kolumna tekstury to jedna oś okien, wysokość tekstury to cała ściana
const Y = [0, 2.6, 12.6, 23]; // cokół, parter, pierwsze piętro, drugie piętro
export const RATUSZ_SIZE = [W * N, H], RATUSZ_GRID = [N, 3];
const WIN = 0, HOOD = 1, WIN2 = 2, BLANK = 3, LOW = 4, SOUTH = 5, SOUTH2 = 6, DOOR = 7, MID = 8;

/** Rysuje osie elewacji w układzie 2560 × 1024. mode: 'kolor', 'noc' albo 'relief'; glass maluje szybę. */
export function drawRatusz(g, mode, glass) {
  const rel = mode === 'relief', py = y => 1024 * (1 - y / H), px = 256 / W;
  const f = (c, deep, x, y, w, h) => { const q = rel ? deep : mode === 'noc' ? 0 : null; g.fillStyle = q === null ? c : `rgb(${q},${q},${q})`; g.fillRect(x, y, w, h); };
  const path = (c, deep, draw) => { const q = rel ? deep : mode === 'noc' ? 0 : null; g.fillStyle = q === null ? c : `rgb(${q},${q},${q})`; g.beginPath(); draw(); g.fill(); };
  const WALL = '#e2d5a8', PALE = '#ede4c8', JOINT = '#b3a578', RED = '#6d1c1a', B = 172;
  f(WALL, B, 0, 0, 2560, 1024); f('#8a7c6e', B, 0, py(Y[1]), 2560, 1024 - py(Y[1]));
  if (mode === 'kolor') { let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 900; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,250,225,.10)' : 'rgba(120,100,60,.05)'; g.fillRect(r() * 2560, r() * 960, 20 + r() * 90, 6 + r() * 60); } for (let i = 0; i < 1500; i++) { g.fillStyle = r() > 0.5 ? '#ffffff14' : '#3a2a1c22'; g.fillRect(r() * 2560, py(Y[1]) + r() * 80, 3 + r() * 5, 2 + r() * 4); } for (let i = 0; i < 90; i++) { const x = r() * 2560, y = py([12.4, 22.8, 30][i % 3]); g.fillStyle = 'rgba(95,82,55,.06)'; g.fillRect(x, y, 3 + r() * 10, 30 + r() * 80); } }
  // boniowanie: grube na parterze, drobniejsze na piętrze, gładko u góry
  const rows = (a, b, n, w, hard) => { for (let i = 0; i <= n; i++) { const y = py(a + (b - a) * i / n); f(JOINT, hard ? 148 : 160, 0, y - w / 2, 2560, w); if (i < n) for (let x = (i % 2) * 64; x < 2560; x += 128) f(JOINT, hard ? 148 : 160, x, py(a + (b - a) * (i + 1) / n), w * 0.8, (b - a) / n * 1024 / H); } };
  rows(Y[1], Y[2], 9, 5, true); rows(Y[2] + 0.4, Y[3], 10, 3, false); for (let y = Y[3] + 1; y < 30; y += 1.2) f('#d9cda4', 166, 0, py(y), 2560, 2);
  for (const [a, b] of [[SOUTH, SOUTH2 + 1]]) { f(WALL, B, a * 256, 0, (b - a) * 256, py(9)); for (let y = 9.6; y < 30; y += 1.15) f('#ddd2ab', 166, a * 256, py(y), (b - a) * 256, 2); }

  /* okno: środek x, dół i góra w jednostkach gry, szerokość; arch: 0 prosto, 0–1 łuk odcinkowy, 1 pełny */
  let id = 0;
  const window = (cx, y0, y1, w, { arch = 0, trim = 11, hood = 0, keys = false, cross = 0.68, sill = true, col = RED } = {}) => {
    const x = cx - w * px / 2, ww = w * px, top = py(y1), bot = py(y0), rise = arch * ww / 2, n = id++;
    const shape = m => { g.moveTo(x - m, bot + (m > 0 ? 0 : -m)); g.lineTo(x - m, top + rise - (rise ? 0 : m)); if (rise) g.ellipse(cx, top + rise, ww / 2 + m, rise + m, 0, Math.PI, 0); else g.lineTo(x + ww + m, top - m); g.lineTo(x + ww + m, bot + (m > 0 ? 0 : -m)); g.closePath(); };
    if (keys) for (let i = -3; i <= 3; i++) path(PALE, 205, () => { const a = i * 0.27, r0 = ww * 0.56, r1 = r0 + 38; const o = top + rise + ww * 0.05; for (const [r, d] of [[r0, -0.115], [r1, -0.115], [r1, 0.115], [r0, 0.115]]) g.lineTo(cx + Math.sin(a + d) * r, o - Math.cos(a + d) * r); g.closePath(); });
    path(PALE, 212, () => shape(trim)); path('#cbbf98', 176, () => shape(trim * 0.35));
    g.save(); g.beginPath(); shape(0); g.clip(); glass(g, x, top, ww, bot - top, n);
    if (mode === 'kolor' && n % 3) { g.fillStyle = 'rgba(238,232,214,.5)'; g.fillRect(x, top, ww * 0.2, bot - top); g.fillRect(x + ww * 0.8, top, ww * 0.2, bot - top); }
    g.restore();
    const ty = top + (bot - top) * (1 - cross); f(col, 70, cx - 4, top, 8, bot - top); f(col, 70, x, ty - 5, ww, 10); f(col, 70, x, bot - 8, ww, 8); f(col, 70, x, top + rise * 0.7, 7, bot - top - rise * 0.7); f(col, 70, x + ww - 7, top + rise * 0.7, 7, bot - top - rise * 0.7);
    g.strokeStyle = rel ? 'rgb(70,70,70)' : mode === 'noc' ? '#000' : col; g.lineWidth = 7; if (rise) { g.beginPath(); g.ellipse(cx, top + rise, ww / 2 - 3, rise - 3, 0, Math.PI, 0); g.stroke(); } else f(col, 70, x, top, ww, 7);
    if (sill) { f(PALE, 230, x - trim - 5, bot, ww + trim * 2 + 10, 9); f('#8d815d', 160, x - trim - 5, bot + 9, ww + trim * 2 + 10, 4); }
    if (hood) { const hy = top - trim - 16; f(PALE, 214, x - trim - 3, hy, ww + trim * 2 + 6, 16); f('#d8cb9f', 184, x - trim + 6, hy + 4, ww + trim * 2 - 12, 8);
      if (hood === 1) { path(PALE, 236, () => { g.moveTo(x - 26, hy); g.quadraticCurveTo(cx, hy - 46, x + ww + 26, hy); g.closePath(); }); path('#d3c698', 178, () => { g.moveTo(x - 6, hy - 5); g.quadraticCurveTo(cx, hy - 31, x + ww + 6, hy - 5); g.closePath(); }); } else f(PALE, 236, x - 24, hy - 9, ww + 48, 10);
      for (const e of [x - trim - 6, x + ww + trim - 6]) f(PALE, 226, e, hy - 2, 12, 30); }
  };
  const c = k => k * 256 + 128;
  for (const k of [WIN, HOOD, WIN2, DOOR]) {
    if (k !== DOOR) window(c(k), 5, 10.6, 2.9, { arch: 0.55, keys: true, trim: 7 }); window(c(k), 14.6, 20, 2.6, { hood: k === WIN ? 1 : 2 }); window(c(k), 24.2, 28.9, 2.3, { arch: 1, trim: 13, cross: 0.6 });
  }
  { const x = c(DOOR); f(PALE, 214, x - 92, py(12.2), 184, py(0) - py(12.2)); f('#d9cda4', 176, x - 62, py(11), 124, py(0) - py(11)); window(x, 7.2, 10.6, 2.9, { arch: 0.8, trim: 6 }); f('#6b1a18', 100, x - 48, py(6.6), 96, py(0) - py(6.6)); for (const e of [-42, 4]) for (const y of [6.2, 3.4]) f('#86302a', 122, x + e, py(y), 38, 70); f('#2e0d0c', 60, x - 2, py(6.6), 4, 200); }
  window(c(LOW), 4.4, 8.8, 2.7, { arch: 0.4, trim: 8 }); window(c(LOW), 12.4, 15.6, 2, { arch: 0.9, trim: 9 });
  for (const k of [SOUTH, SOUTH2]) { window(c(k), 3.4, 8.2, 2.6, { trim: 7, sill: false }); window(c(k), 10.6, 15.2, 2.5, { hood: k === SOUTH ? 2 : 1 }); window(c(k), 17.6, 21.8, 2.4, { hood: 2 }); window(c(k), 24.2, 27, 2.1, { trim: 9 }); }
  // środek: drzwi pod balkonem, okno balkonowe i wysokie okno klatki schodowej
  { const x = MID * 256 + 256; f('#fbf5e2', 190, x - 118, py(9.6), 236, py(0) - py(9.6)); window(x, 0.2, 8.8, 3.6, { arch: 0.9, trim: 10, sill: false, cross: 0.66 }); for (const e of [-56, 8]) f('#7d2320', 90, x + e, py(5.6), 48, py(0) - py(5.6)); for (const e of [-1, 1]) window(x + e * 96, 3, 7.4, 1.1, { trim: 5, arch: 0.5 }); window(x, 12.7, 17.2, 3.2, { arch: 0.9, keys: true, trim: 8, sill: false }); window(x, 19.6, 28.6, 3.4, { arch: 1, trim: 15, cross: 0.6 }); }
}

const M = RATUSZ.main, L = RATUSZ.annex;
/* ściany: [z rogu, do rogu, liczba osi, rodzaje osi, wysokość, dodatki] */
const E = (i, bays, kinds, h, o = {}) => ({ a: M[i], b: M[(i + 1) % M.length], bays, kinds, h, ...o });
const WALLS = [
  E(0, 5, [WIN, HOOD, DOOR, WIN, HOOD], 33.6, { piers: 1 }), E(1, 3, [HOOD, WIN, HOOD], 33.6, { gable: 1, flowers: 1 }), E(2, 2, [HOOD, WIN], 33.4), E(3, 2, [HOOD, HOOD], 32.8, { flowers: 1 }), E(4, 2, [HOOD, HOOD], 32.4),
  E(5, 1, [HOOD], 32.4, { flowers: 1 }), E(6, 0, [], 32.4), E(7, 1, [MID], 32.4, { mid: 1 }), E(8, 0, [], 32.4), E(9, 1, [HOOD], 32.4, { flowers: 1 }), E(10, 2, [HOOD, HOOD], 32.4), E(11, 5, [HOOD, WIN2, HOOD, WIN2, HOOD], 32, { flowers: 1 }),
  E(12, 4, [SOUTH], 30.4, { south: 1 }), E(13, 4, [SOUTH, SOUTH2, SOUTH2, SOUTH], 30.4, { south: 1 }), E(14, 7, [SOUTH, SOUTH2], 30.4, { south: 1 }), E(15, 4, [SOUTH, SOUTH2], 30.4, { south: 1 }), E(16, 16, [WIN, HOOD], 33.6, { piers: 1 }),
  ...L.slice(0, 3).map((a, i) => ({ a, b: L[i + 1], bays: [2, 3, 2][i], kinds: [LOW], h: 18.6, low: 1 })),
];

/** Dokłada ściany i detale do koszyków kafla. quad jest tą samą funkcją, którą rysuje resztę miasta. */
export function buildRatusz({ quad, block, color, base, low }) {
  const Z = [0, 0, 0, 0, 0, 0, 0, 0], C = Object.fromEntries(Object.entries({ white: '#fff', wall: '#e2d5a8', pale: '#ebe2c6', stone: '#83766a', red: '#a3231c', pink: '#c4443a', leaf: '#3f5a2c', brick: '#5a4a42', glass: '#2b3a47', metal: '#33363a', fw: '#f4f4f0', fr: '#c8202c', fb: '#1f4fa3', step: '#a9a297' }).map(([k, v]) => [k, color(v)]));
  for (const [x, z, y] of [[-166, -47, 40], [-171, -31, 40], [-176, -16, 40], [-181, 0, 40], [-186, 15, 40], [-191, 30, 40], [-158, -8, 39.5], [-196, 55, 38], [-181, 58, 38]]) for (const e of [-1.7, 1.7]) { const p = [x + e * 0.31, z - e * 0.95]; block('gladki', ...p, 0.31, 1.7, 2.4, base + y - 3, base + y + 2.6, C.brick); block('gladki', ...p, 0.31, 2.1, 2.8, base + y + 2.6, base + y + 3.1, C.metal); quad('gladki', [p[0] - 1, base + y + 3.1, p[1] + 1.4], [p[0] + 1, base + y + 3.1, p[1] + 1.4], [p[0] + 1, base + y + 3.1, p[1] - 1.4], [p[0] - 1, base + y + 3.1, p[1] - 1.4], Z, C.metal); }
  for (const w of WALLS) {
    const len = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), dx = (w.b[0] - w.a[0]) / len, dz = (w.b[1] - w.a[1]) / len, ox = dz, oz = -dx, P = (s, y, d = 0) => [w.a[0] + dx * s + ox * d, base + y, w.a[1] + dz * s + oz * d];
    /** Prostopadłościan na ścianie: od s0 do s1, wysokość y0–y1, wystaje o d. */
    const box = (s0, s1, y0, y1, d, c, d0 = 0) => { const f = (p, q, r, t) => quad('gladki', P(r, y0, t), P(p, y0, q), P(p, y1, q), P(r, y1, t), Z, c); f(s0, d, s1, d); f(s0, d0, s0, d); f(s1, d, s1, d0); quad('gladki', P(s1, y1, d), P(s0, y1, d), P(s0, y1, d0), P(s1, y1, d0), Z, c); quad('gladki', P(s1, y0, d0), P(s0, y0, d0), P(s0, y0, d), P(s1, y0, d), Z, c); };
    const face = (s0, s1, u0, u1) => quad('ratusz', P(s1, 0), P(s0, 0), P(s0, w.h), P(s1, w.h), [u0, 0, u1, 0, u1, w.h / H, u0, w.h / H], C.white);
    const bw = w.mid ? len : w.bays ? Math.min(w.south ? 7.4 : 7.8, (len - 2.4) / w.bays) : 0, m = (len - bw * w.bays) / 2, blank = (s0, s1) => { for (let s = s0; s < s1 - 0.02; s += W) { const e = Math.min(s1, s + W), k = w.south ? SOUTH : BLANK; if (w.south) face(s, e, (k + 0.01) / N, (k + 0.01 + (e - s) / W * 0.12) / N); else face(s, e, k / N + 0.0005, (k + (e - s) / W * 0.99) / N); } };
    blank(0, m); blank(len - m, len);
    for (let i = 0; i < w.bays; i++) { // widz stoi przed ścianą, więc osie liczymy od końca
      const k = w.kinds[i % w.kinds.length], s = m + (w.bays - 1 - i) * bw, n = w.mid ? 2 : 1, c = s + bw / 2; face(s, s + bw, (k + 0.004) / N, (k + n - 0.004) / N);
      if (w.flowers) for (const y of [5, 14.6, 24.2]) { box(c - 1.3, c + 1.3, y - 0.3, y, 0.5, C.leaf); for (let j = 0; j < 7; j++) { const q = Math.abs(Math.sin((j + 1) * 12.9 + y * 3 + i * 7 + len)), e = c - 1.3 + j * 0.37; box(e, e + 0.4, y - 0.1 - q * 0.25, y + 0.18 + q * 0.32, 0.5 + q * 0.18, j % 3 === 1 ? C.leaf : j % 2 ? C.pink : C.red); } }
      if (!w.mid && !w.south && !w.low) box(c - 1.95, c + 1.95, 21.1, 21.4, 0.5, C.pale);
      if (w.piers && i) for (const e of [-0.75, 0.25]) box(s + bw + e, s + bw + e + 0.5, 23.6, w.h - 3, 0.22, C.pale);
    }
    box(0, len, low - base - 0.5, 0, 0.02, C.stone); box(-0.2, len + 0.2, 0, 2.4, 0.2, C.stone); if (w.mid) box(-0.1, len + 0.1, 2.4, 2.6, 0.25, C.pale); else box(-0.3, len + 0.3, 2.4, 2.75, 0.3, C.pale);
    for (const y of w.low ? [10.8] : w.south ? [9.2, 16.4] : [12.35, 22.9]) if (!w.mid || y > 20) box(-0.35, len + 0.35, y, y + 0.45, 0.35, C.pale);
    // narożniki: bonie na dwóch kondygnacjach, wyżej pilaster
    if (len > 6 && !w.mid) for (const s of [0, len - 1.9]) { if (!w.low && !w.south) for (let y = 3; y < 22.4; y += 1.16) if (y < 11.5 || y > 12.6) box(s - (s ? 0 : 0.16), s + 1.9 + (s ? 0.16 : 0), y, y + 0.96, 0.17, C.wall); box(s + 0.25, s + 1.65, w.low ? 11.3 : w.south ? 17 : 23.5, w.h - 2.6, 0.25, C.pale); }
    // gzyms na kroksztynach
    const t = w.h; box(-0.3, len + 0.3, t - 2.7, t - 2.3, 0.35, C.pale); box(-0.2, len + 0.2, t - 1.5, t - 0.75, 0.25, C.pale); const n = Math.max(1, Math.round(len / 1.35)); for (let i = 0; i < n; i++) { const s = (i + 0.5) * len / n; box(s - 0.24, s + 0.24, t - 1.45, t - 0.7, w.low ? 0.6 : 0.95, C.pale); } const d = w.low ? 0.9 : 1.35; box(-d, len + d, t - 0.7, t - 0.35, d - 0.2, C.pale); box(-d, len + d, t - 0.35, t + 0.05, d, C.wall);
    if (w.gable) { // trójkątny szczyt od strony rynku
      const mid = len / 2, top = 40.7, tri = (d, y, e, c) => quad('gladki', P(len + e, y, d), P(-e, y, d), P(mid, top + 0.2, d), P(mid, top + 0.2, d), Z, c); tri(0.15, t, 0, C.wall);
      for (const [s, e] of [[-1.35, mid], [mid, len + 1.35]]) { const y0 = s < 0 ? t + 0.05 : top + 0.4, y1 = s < 0 ? top + 0.4 : t + 0.05, r = 0.95; for (const [d, q] of [[1.35, r], [0.9, r + 0.5]]) quad('gladki', P(e, y1 - q, d), P(s, y0 - q, d), P(s, y0, d), P(e, y1, d), Z, d > 1 ? C.pale : C.wall); quad('gladki', P(e, y1, 1.35), P(s, y0, 1.35), P(s, y0, -1.5), P(e, y1, -1.5), Z, C.metal); quad('gladki', P(e, y1 - r, 0), P(s, y0 - r, 0), P(s, y0 - r, 1.35), P(e, y1 - r, 1.35), Z, C.pale); }
      box(mid - 0.16, mid + 0.16, top, top + 9, -0.34, C.metal, -0.66); [C.fw, C.fr, C.fb].forEach((c, i) => { const y = top + 8.6 - i * 0.95; for (const e of [0, 1]) { const wv = j => Math.sin(j * 1.7) * 0.25 - 0.5, p = [0, 1, 2, 3]; p.forEach(j => { const a = P(mid + 0.1 + j * 1.05, y - 0.95, wv(j)), b = P(mid + 0.1 + (j + 1) * 1.05, y - 0.95, wv(j + 1)), up = q => [q[0], q[1] + 0.95, q[2]]; if (e) quad('gladki', b, a, up(a), up(b), Z, c); else quad('gladki', a, b, up(b), up(a), Z, c); }); } }); // flaga miasta: biel, czerwień, błękit
    }
    if (w.mid) { // attyka z zegarem, balkon i schody
      const c = len / 2, R = 2.9, prof = s => { const q = Math.abs(s - c); return q < R ? t + 2.2 + Math.sqrt(R * R - q * q) : q < R + 0.7 ? t + 2.2 : t + 2.2 - Math.min(1.7, (q - R - 0.7) * 0.45); }, S = Array.from({ length: 33 }, (_, i) => -0.6 + (len + 1.2) * i / 32); for (const q of [c - R, c + R]) S.push(q - 0.01, q + 0.01); S.sort((p, q) => p - q);
      for (let i = 0; i + 1 < S.length; i++) { const [a, b] = [S[i], S[i + 1]], ya = prof(a), yb = prof(b), D = 1.1, K = -0.6; quad('gladki', P(b, t, D), P(a, t, D), P(a, ya, D), P(b, yb, D), Z, C.wall); quad('gladki', P(a, t, K), P(b, t, K), P(b, yb, K), P(a, ya, K), Z, C.wall); quad('gladki', P(b, yb, D + 0.3), P(a, ya, D + 0.3), P(a, ya, K), P(b, yb, K), Z, C.pale); quad('gladki', P(b, yb - 0.45, D + 0.3), P(a, ya - 0.45, D + 0.3), P(a, ya, D + 0.3), P(b, yb, D + 0.3), Z, C.pale); }
      const disc = (r, d, col) => { for (let i = 0; i < 20; i++) { const a = i * 0.31416, b = a + 0.31416, y = t + 2.2; quad('gladki', P(c, y, d), P(c + Math.cos(b) * r, y + Math.sin(b) * r, d), P(c + Math.cos(a) * r, y + Math.sin(a) * r, d), P(c, y, d), Z, col); quad('gladki', P(c, y, d), P(c + Math.cos(a) * r, y + Math.sin(a) * r, d), P(c + Math.cos(b) * r, y + Math.sin(b) * r, d), P(c, y, d), Z, col); } }; disc(1.75, 1.14, C.pale); disc(1.45, 1.18, C.glass); box(c - 0.07, c + 0.07, t + 0.8, t + 3.6, 1.26, C.fw, 1.2); box(c - 1.35, c + 1.35, t + 2.13, t + 2.27, 1.26, C.fw, 1.2);
      box(c - 5.6, c + 5.6, 9.9, 10.5, 4.6, C.pale); box(c - 5.3, c + 5.3, 9.5, 9.9, 4.2, C.wall); for (const s of [c - 5, c - 2.6, c + 2, c + 4.4]) box(s, s + 0.6, 0, 9.5, 4, C.pale, 3.4);
      box(c - 5.6, c + 5.6, 12.3, 12.5, 4.6, C.metal, 4.4); for (const s of [c - 5.6, c + 5.4]) box(s, s + 0.2, 12.3, 12.5, 4.4, C.metal); for (let s = c - 5.5; s <= c + 5.5; s += 0.55) box(s, s + 0.09, 10.5, 12.3, 4.55, C.metal, 4.45); box(c - 1.6, c + 1.6, 10.6, 12.6, 4.75, C.fw, 4.6); box(c - 5.6, c - 1.7, 12.1, 12.8, 5, C.red, 4.55); box(c + 1.7, c + 5.6, 12.1, 12.8, 5, C.red, 4.55);
      for (let i = 0; i < 3; i++) box(c - 6.2 - i * 0.5, c + 6.2 + i * 0.5, low - base - 0.3, 0.75 - i * 0.25, 5.4 + i * 0.6, C.step);
    }
  }
}
