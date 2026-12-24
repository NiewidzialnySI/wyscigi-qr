import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FREE } from '../js/tracks.js';
import { height, loadTerrain, loadTile, touch } from '../js/miasto.js';
import { STEP, createCar, createWorld, step } from '../js/sim.js';
import { POL, bezOtworow, obrys, otwor, podZiemia, tunele, wSrodku } from '../js/tunele.js';

await loadTerrain(async () => { const b = readFileSync(new URL('../miasto/teren-lekki.bin', import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); });
const read = k => JSON.parse(readFileSync(new URL(`../miasto/${k}.json`, import.meta.url)));
const swiat = () => { const w = createWorld(FREE, Infinity, () => 0.5); return w; };
{ swiat(); const [x, , z] = tunele.box; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) await loadTile(Math.floor(x / 1000) + i, Math.floor(z / 1000) + j, async k => read(k)); }

test('każdym zejściem da się zjechać i wyjechać', t => {
  for (const [n, o] of tunele.zej.entries()) {
    const w = swiat(), a = Math.atan2(o.dz, o.dx), c = createCar(FREE, 0, null, { x: o.a[0] - o.dx * 3, z: o.a[1] - o.dz * 3, a }); w.cars.push(c); let dno = 0, uciekl = 0;
    const jedz = (s, inp) => { for (let i = 0; i < s / STEP; i++) { step(w, new Map([[0, { steer: 0, ...inp }]])); if (podZiemia(c.x, c.z, c.y)) { dno = Math.max(dno, height(c.x, c.z) - c.y); if (!wSrodku(c.x, c.z)) uciekl++; } assert.ok(Number.isFinite(c.x + c.y + c.z)); } };
    jedz(2.6, { gas: true }); assert.ok(dno > 6, `zejście ${n}: głębokość ${dno.toFixed(1)}, koło: ${JSON.stringify(touch(c.x, c.z, 2)?.o?.kind ?? null)}`); assert.equal(uciekl, 0, `zejście ${n}: auto poza ścianami`);
    Object.assign(c, { x: o.b[0] - o.dx * 2, z: o.b[1] - o.dz * 2, a: a + Math.PI, vx: 0, vz: 0, vy: 0, y: tunele.podloga }); jedz(4, { gas: true }); assert.ok(!podZiemia(c.x, c.z, c.y), `zejście ${n}: nie wyjechało`);
  }
});
test('szalona jazda w środku nie przebija ścian ani sufitu', () => {
  const w = swiat(), o = tunele.odc.reduce((p, q) => q.L > p.L ? q : p), c = createCar(FREE, 0, null, { x: o.a[0], z: o.a[1], a: Math.atan2(o.dz, o.dx) }); w.cars.push(c); c.y = tunele.podloga; let zle = 0, pod = 0;
  for (let i = 0; i < 40 / STEP; i++) { step(w, new Map([[0, { gas: true, steer: Math.sin(i * 0.013) * 1.2, use: i % 90 === 0 }]])); if (podZiemia(c.x, c.z, c.y)) { pod++; if (!wSrodku(c.x, c.z)) zle++; } }
  assert.ok(pod > 200, `pod ziemią ${pod}`); assert.equal(zle, 0);
});
test('otwory: grunt jest wycięty, a obrys ścian zamknięty', () => {
  swiat(); const [x0, x1, z0, z1] = tunele.box, P = bezOtworow([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]), pole = p => Math.abs(p.reduce((s, q, i) => { const r = p[(i + 1) % p.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0)) / 2, S = P.reduce((s, p) => s + pole(p), 0);
  for (const p of P) { const c = p.reduce((s, q) => [s[0] + q[0] / p.length, s[1] + q[1] / p.length], [0, 0]); assert.ok(!otwor(...c)); }
  assert.ok((x1 - x0) * (z1 - z0) - S > 1000); for (const s of obrys()) assert.ok(wSrodku((s[0] + s[2]) / 2 + s[4] * 0.3, (s[1] + s[3]) / 2 + s[5] * 0.3)); assert.ok(POL > 3);
});
