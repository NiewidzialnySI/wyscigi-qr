import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DODATKI, skoraBudynku, pasySciany, wGalerii } from '../js/galerie-dane.js';
import { MUZEA, PRZESLA, przesla } from '../js/muzea-dane.js';

const kafel = (x, z) => { const X = Math.floor(x / 1000), Z = Math.floor(z / 1000), d = JSON.parse(readFileSync(new URL(`../miasto/${X}_${Z}.json`, import.meta.url))); return d.b.map(b => { const r = b[3].map((v, i) => v / 5 + (i % 2 ? Z : X) * 1000), xs = r.filter((_, i) => !(i % 2)), zs = r.filter((_, i) => i % 2); return { r, h: b[0] / 5, parts: b[5], box: [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)] }; }); };

test('każde muzeum trafia w dokładnie jeden budynek', () => {
  for (const [x, z, skora] of MUZEA) { const B = kafel(x, z); B.forEach(b => skoraBudynku(b)); assert.equal(B.filter(b => b.skora === skora).length, 1, skora); }
});

test('na ścianach muzeów mieszczą się całe okna, a wąskie ściany są gładkie', () => {
  for (const [k, [sz, ile]] of Object.entries(PRZESLA)) for (const len of [0.5, 2, 6, 17.3, 57.8, 126]) { const [a, e] = przesla(k, len), n = (e - a) * ile; if (len > sz / 2 + 0.01) assert.ok(Math.abs(n - Math.round(n)) < 1e-9 && n >= 1); else assert.ok(n < 0.2); }
  assert.equal(przesla('focus', 20), null);
});

test('Młyny Rothera: ceglany młyn w narożniku, dalej spichrze w pruski mur; wieża ciśnień bez płaskich ścian', () => {
  const B = kafel(-720, -140); B.forEach(b => skoraBudynku(b)); const b = B.find(q => q.skora === 'mrother'), s = i => pasySciany(b, b.r[i * 2], b.r[i * 2 + 1]).map(p => p[0]);
  assert.equal(b.r.length, 16); assert.deepEqual(s(0), ['mrotherc', 'mrother']); assert.deepEqual(s(3), ['mrotherc']); assert.deepEqual(s(5), ['mrother']); assert.deepEqual(s(7), ['mrother', 'mrotherc']);
  assert.deepEqual(pasySciany({ skora: 'mwieza', r: [0, 0, 1, 0, 1, 1] }, 0, 0), []);
});

test('muzea nie mają doklejonych szyldów, a schody i słupki stoją poza murami', () => {
  const b = { skora: 'mgdanska', r: [0, 0, 0, 50, 50, 50, 50, 0], box: [0, 50, 0, 50] }; assert.ok(wGalerii({ builds: [b] }, 51, 20)); assert.ok(!wGalerii({ builds: [b] }, 70, 20));
  for (const [x, z, skora] of MUZEA) for (const [a, c] of DODATKI[skora] ?? []) { const B = kafel(x, z); B.forEach(q => skoraBudynku(q)); const { r } = B.find(q => q.skora === skora); let w = false, d = 1e9; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { if (r[i + 1] > c !== r[j + 1] > c && a < (r[j] - r[i]) * (c - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) w = !w; const dx = r[i] - r[j], dz = r[i + 1] - r[j + 1], u = Math.max(0, Math.min(1, ((a - r[j]) * dx + (c - r[j + 1]) * dz) / (dx * dx + dz * dz))); d = Math.min(d, Math.hypot(r[j] + dx * u - a, r[j + 1] + dz * u - c)); } assert.ok(!w || d < 0.6, `${skora} ${a} ${c}`); }
});
