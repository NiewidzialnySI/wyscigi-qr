import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dno, grunt, height, inWater, loadBrzegi, loadTerrain, loadThings, loadTile, lustro, tafla } from '../js/miasto.js';
import { STEP, createCar, createWorld, step } from '../js/sim.js';
import { FREE } from '../js/tracks.js';
const plik = k => JSON.parse(readFileSync(new URL(`../miasto/${k}.json`, import.meta.url))), b = readFileSync(new URL('../miasto/teren-lekki.bin', import.meta.url));
await loadTerrain(async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); await loadThings(async () => plik('obiekty')); await loadBrzegi(async () => plik('brzegi'));
const B = plik('brzegi'), wczytaj = async (...l) => { for (const [i, j] of l) await loadTile(i, j, async k => plik(k)); }, okolica = []; for (let i = -2; i < 3; i++) for (let j = -2; j < 2; j++) okolica.push([i, j]); await wczytaj(...okolica);
const swiat = (x, z, a, y) => { const w = createWorld(FREE, Infinity), c = createCar(w.track, 0, null, { x, z, a }); c.skala = 1.78; if (y !== undefined) { c.y = y; c.air = true; } w.cars.push(c); return [w, c]; };
/** Zjazdy w murach: środek górnej krawędzi i kierunek do wody. */
const zjazdy = okolica.flatMap(([i, j]) => { const d = B[`${i}_${j}`] ?? [], o = []; for (let k = 0; k < d.length; k += 5) { if (d[k + 4] < 1000) continue; const [ax, az, bx, bz] = [0, 1, 2, 3].map(q => d[k + q] / 5 + (q % 2 ? j : i) * 1000), x = (ax + bx) / 2, z = (az + bz) / 2, L = Math.hypot(bx - ax, bz - az); let nx = -(bz - az) / L, nz = (bx - ax) / L; if (!inWater(x + nx * 5, z + nz * 5)) { nx = -nx; nz = -nz; } if (Math.floor(x / 1000) === i && Math.floor(z / 1000) === j) o.push({ x, z, nx, nz }); } return o; });

test('zjazdem wjeżdża się do wody, auto całe znika pod taflą i potem wyjeżdża na brzeg', () => {
  assert.ok(zjazdy.length > 15); let ok = 0, pod = 0; for (const q of zjazdy) {
    const [w, c] = swiat(q.x - q.nx * 6, q.z - q.nz * 6, Math.atan2(q.nz, q.nx)), ev = []; for (let i = 0; i < 200 && c.woda !== 1 || i < 60; i++) { step(w, new Map([[0, { gas: true }]])); ev.push(...w.events.splice(0)); if (i > 199) break; }
    for (let i = 0; i < 90; i++) step(w, new Map([[0, { gas: c.y > lustro(c.x, c.z) - 6 }]])); assert.ok(!ev.some(e => e.type === 'respawn'), `${q.x} ${q.z}`);
    if (c.y + 3 < lustro(c.x, c.z)) pod++; for (let i = 0; i < 700 && !(c.woda === 0 && tafla(c.x, c.z, c.y) === null); i++) step(w, new Map([[0, { brake: true }]])); if (tafla(c.x, c.z, c.y) === null && Math.abs(c.y - height(c.x, c.z)) < 1.5) ok++;
  } assert.ok(pod >= zjazdy.length * 0.9, `pod wodą ${pod} z ${zjazdy.length}`); assert.ok(ok >= zjazdy.length * 0.9, `wyjechało ${ok}`);
});
test('mur nabrzeża trzyma pod wodą, a auto nie wskakuje spod wody na ląd', () => {
  let prob = 0; for (const q of zjazdy) for (const a of [0, 0.8, 1.6, 2.4, 3.2, 4, 4.8, 5.6]) {
    const x = q.x + q.nx * 28, z = q.z + q.nz * 28; if (!inWater(x, z)) continue; const [w, c] = swiat(x, z, a, grunt(x, z, -1e9)); c.safe = 0; prob++; let y = c.y;
    for (let i = 0; i < 480; i++) { step(w, new Map([[0, { gas: true, steer: Math.sin(i / 90 + a) * 0.5 }]])); assert.ok(Math.abs(c.y - y) < 1.6, `${x} ${z} ${a}: skok ${c.y - y}`); y = c.y; assert.ok(!w.events.splice(0).some(e => e.type === 'respawn')); }
  } assert.ok(prob > 60);
});
test('most nad rzeką jest jezdnią z góry, a pod wodą da się pod nim przejechać', () => {
  const x = 137, z = -256; assert.equal(dno(x, z, height(x, z)), null); assert.ok(dno(x, z, lustro(x, z) - 3) < lustro(x, z) - 6);
});
test('dno jest ciągłe na granicach kafli i przy naturalnym brzegu', async () => {
  await wczytaj([-7, -3], [-8, -3], [-7, -2], [-8, -2], [-6, -3], [-6, -2]); let n = 0, max = 0; const skok = (x, z, X, Z) => { const a = dno(x, z, -1e9), c = dno(X, Z, -1e9); if (a !== null && c !== null) { n++; max = Math.max(max, Math.abs(a - c)); } };
  for (const X of [-1000, 0, 1000, -7000, -6000]) for (let z = -2990; z < 1990; z += 2) skok(X - 0.05, z, X + 0.05, z); for (const Z of [-1000, 0, -2000]) for (let x = -7990; x < 2990; x += 2) skok(x, Z - 0.05, x, Z + 0.05); assert.ok(n > 50, `${n}`); assert.ok(max < 0.4, `uskok ${max}`);
});
