import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FREE } from '../js/tracks.js';
import { height, loadTerrain, loadTile } from '../js/miasto.js';
import { STEP, createCar, createWorld, step } from '../js/sim.js';
import { KIER, MIEJSCA_PB, PB, SZLABANY, naParkingu, pietro, uvP, wParkingu, xzP } from '../js/parking-pb.js';

await loadTerrain(async () => { const b = readFileSync(new URL('../miasto/teren-lekki.bin', import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); });
const swiat = () => createWorld(FREE, Infinity, () => 0.5); swiat();
for (const k of ['-1_0', '0_0']) await loadTile(...k.split('_').map(Number), async q => JSON.parse(readFileSync(new URL(`../miasto/${q}.json`, import.meta.url))));
const auto = (w, u, v, a, y) => { const [x, z] = xzP(u, v), c = createCar(FREE, 0, null, { x, z, a: KIER + a }); if (y !== undefined) c.y = y; w.cars.push(c); return c; };
/** Prowadzi auto po punktach [u, v] z rozsądną prędkością. */
const jedz = (w, c, punkty, vmax = 13) => { let max = 0; for (const [u, v] of punkty) { const [x, z] = xzP(u, v); let i = 0; for (; i < 25 / STEP; i++) { const d = Math.hypot(x - c.x, z - c.z); if (d < 3.4) break; let k = Math.atan2(z - c.z, x - c.x) - c.a; k = Math.atan2(Math.sin(k), Math.cos(k)); step(w, new Map([[0, { steer: Math.max(-1, Math.min(1, k * 2.6)), gas: c.speed < (Math.abs(k) > 0.35 ? 7 : vmax), brake: c.speed > vmax + 3 }]])); max = Math.max(max, c.y); } assert.ok(i < 25 / STEP, `nie dojechało do ${u}, ${v}: jest ${uvP(c.x, c.z).map(q => q.toFixed(1))}, piętro ${pietro(c.y)}`); } return max; };
const GORA = [[62, 15.2], [14, 15.4], [8.6, 22], [9.4, 32], [16, 37.4], [40, 37.2], [62, 37.2], [70, 33], [70, 24], [62, 15.4]], DOL = [[62, 15.2], [70, 24], [69, 33], [62, 37.2], [40, 37.2], [18, 37.2], [10, 33], [9, 24], [16, 15.4], [60, 15.2]];

test('wjazd od Jana Kazimierza, dwa piętra w górę, powrót i wyjazd', () => {
  const w = swiat(), c = auto(w, 174, 17, Math.PI); assert.ok(!naParkingu(c.x, c.z, c.y));
  jedz(w, c, [[160, 15.6], [150, 15.6]]); assert.ok(SZLABANY[0].k > 0.5, 'szlaban się podniósł'); jedz(w, c, [[135, 15.4]]); assert.equal(pietro(c.y), 0);
  jedz(w, c, GORA); assert.equal(pietro(c.y), 1); jedz(w, c, GORA); assert.equal(pietro(c.y), 2); jedz(w, c, [[40, 13], [28, 13], [17, 16], [15, 22], [21, 25.5], [30, 22], [42, 16]], 8);
  jedz(w, c, DOL); assert.equal(pietro(c.y), 1); jedz(w, c, DOL); assert.equal(pietro(c.y), 0);
  assert.equal(SZLABANY[0].k, 0, 'szlaban opadł'); jedz(w, c, [[120, 15.4], [136, 22], [146, 25], [158, 25], [170, 22]]); assert.ok(!naParkingu(c.x, c.z, c.y)); assert.ok(Math.abs(c.y - height(c.x, c.z)) < 1.5);
});
test('szalona jazda w środku nie wypycha auta przez ściany', () => {
  for (const y of [0, 1, 2]) { const w = swiat(), c = auto(w, 100, 15.2, y, PB.dol + PB.h * y); let poza = 0, w_srodku = 0; for (let i = 0; i < 30 / STEP; i++) { step(w, new Map([[0, { gas: true, steer: Math.sin(i * 0.011) * 1.3, use: i % 80 === 0 }]])); assert.ok(Number.isFinite(c.x + c.y)); if (naParkingu(c.x, c.z, c.y)) w_srodku++; else if (wParkingu(c.x, c.z) && c.y < PB.dol + 20) poza++; } assert.ok(w_srodku > 100); assert.equal(poza, 0); if (y) assert.ok(naParkingu(c.x, c.z, c.y)); }
});
test('przez ścianę obok bramy nie da się wjechać, a miejsca nie stoją na przejazdach', () => {
  const w = swiat(), c = auto(w, 176, 33, Math.PI); for (let i = 0; i < 4 / STEP; i++) step(w, new Map([[0, { gas: true, steer: 0 }]])); assert.ok(!wParkingu(c.x, c.z));
  assert.ok(MIEJSCA_PB.length > 120); for (const m of MIEJSCA_PB) assert.ok(m.v < 10.6 || m.v > 20 && m.v < 29.6);
});
