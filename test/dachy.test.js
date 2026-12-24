import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FREE } from '../js/tracks.js';
import { height, loadTerrain, loadThings, loadTile, roof, tileAt, wyburz } from '../js/miasto.js';
import { STEP, createCar, createWorld, moveTo, step } from '../js/sim.js';
import { SKALA_ROBOTA } from '../js/auta.js';

{ const b = readFileSync(new URL('../miasto/teren-lekki.bin', import.meta.url)); await loadTerrain(async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); await loadThings(async () => JSON.parse(readFileSync(new URL('../miasto/obiekty.json', import.meta.url)))); }
const read = k => JSON.parse(readFileSync(new URL(`../miasto/${k}.json`, import.meta.url)));
const swiat = () => createWorld(FREE, Infinity, () => 0.5);
/** Auto postawione na dachu (albo `nad` jednostek nad nim). */
const naDach = (w, x, z, a, v = 0, nad = 0.05) => { const c = createCar(FREE, 0, null, { x, z, a }); w.cars.push(c); c.y = roof(x, z) + nad; c.air = true; c.vx = Math.cos(a) * v; c.vz = Math.sin(a) * v; step(w, new Map()); return c; };
const jedz = (w, s, inp, each = () => {}) => { const c = w.cars[0]; for (let i = 0; i < s / STEP; i++) { const p = { x: c.x, y: c.y, z: c.z, v: Math.hypot(c.vx, c.vz), pitch: c.pitch }; step(w, new Map([[0, inp]])); const ev = w.events.splice(0); each(c, p, ev); } return c; };
const plynnie = (c, p, ev) => { assert.ok(!ev.some(e => e.type === 'respawn'), 'respawn'); const d = Math.hypot(c.x - p.x, c.z - p.z), v = Math.max(p.v, Math.hypot(c.vx, c.vz)); assert.ok(d < v * STEP + 0.35, `przeskok ${d.toFixed(2)} przy ${v.toFixed(0)}`); };

// Osiedle próbne na prawdziwym, pochyłym terenie; wymiary w jednostkach od rogu kafla 6_2
const X = 6000, Z = 2000, dm = l => l.map(v => v * 5), ob = (x0, z0, x1, z1) => dm([x0, z0, x1, z0, x1, z1, x0, z1]), plat = (p) => dm(p.flat());
/** Wysokość domu tak dobrana, by dachy z jednej grupy leżały na zadanym poziomie nad punktem (x, z), choć teren opada. */
const wys = (h, [x, z], r) => Math.round((height(X + x, Z + z) + h - [[0, 1], [2, 1], [2, 3], [0, 3]].reduce((s, [i, j]) => s + height(X + r[i], Z + r[j]) / 4, 0)) * 5) / 5;
const plaski = (H, od, ...r) => { const h = wys(H, od, r); return [h * 5, 1, 0, ob(...r), -1, [plat([[r[0], r[1], h], [r[2], r[1], h], [r[2], r[3], h], [r[0], r[3], h]])], 0]; };
const spad = (h, up, x0, z0, x1, z1) => { const m = (z0 + z1) / 2; return [h * 5, 0, 0, ob(x0, z0, x1, z1), -1, [plat([[x0, z0, h], [x1, z0, h], [x1, m, h + up], [x0, m, h + up]]), plat([[x0, m, h + up], [x1, m, h + up], [x1, z1, h], [x0, z1, h]])], 0]; };
const A = [220, 130];
await loadTile(6, 2, async () => ({ b: [plaski(16, A, 100, 100, 220, 160), plaski(16.8, A, 220, 100, 300, 160), plaski(24, A, 300, 100, 340, 160), spad(12, 12, 100, 300, 260, 360), spad(12, 36, 100, 450, 260, 510), plaski(4, [530, 130], 500, 100, 560, 160), plaski(12, [530, 330], 500, 300, 560, 360)] }));
const rozn = (a, b) => roof(X + a[0], Z + a[1]) - roof(X + b[0], Z + b[1]);

test('równy dach: rozpędzanie, skręt, hamulec i ręczny jak na ulicy', () => {
  const w = swiat(), c = naDach(w, X + 110, Z + 130, 0); const y0 = roof(c.x, c.z); jedz(w, 0.2, {});
  jedz(w, 1.8, { gas: true }, (q, p, ev) => { plynnie(q, p, ev); assert.ok(!q.air && Math.abs(q.y - y0) < 0.1 && Math.abs(q.pitch) < 0.09, `${q.y - y0} ${q.pitch}`); });
  assert.ok(c.speed > 25, `v ${c.speed}`); assert.ok(c.hop > 6 && c.naDachu); jedz(w, 1.2, { brake: true }, plynnie); assert.ok(c.speed < 3);
  const w2 = swiat(), d = naDach(w2, X + 110, Z + 130, 0, 28); let slip = 0; jedz(w2, 0.7, { gas: true, drift: true, steer: 0.8 }, q => { slip = Math.max(slip, q.slip); }); assert.ok(slip > 4 && d.naDachu, `poślizg ${slip}`);
});
test('niski garaż też ma dach', () => { const w = swiat(), c = naDach(w, X + 510, Z + 130, 0); jedz(w, 1, { gas: true }, plynnie); assert.ok(c.naDachu && c.speed > 15 && Math.abs(c.y - roof(c.x, c.z)) < 0.1); });
test('mały uskok da się przejechać w obie strony, wyższy sąsiad jest ścianą', () => {
  const u = rozn([230, 130], [210, 130]); assert.ok(u > 0.2 && u < 1.2, `uskok ${u}`);
  for (const [x, a] of [[190, 0], [250, Math.PI]]) { const w = swiat(), c = naDach(w, X + x, Z + 130, a, 20), v0 = 20; jedz(w, 1.2, { gas: true }, (q, p, ev) => { plynnie(q, p, ev); assert.ok(Math.abs(q.y - p.y) < 0.35, `skok ${q.y - p.y}`); assert.ok(!ev.some(e => e.type === 'wall')); }); assert.ok(c.speed > v0 && (c.x - X - 220) * Math.cos(a) > 0); }
  const w = swiat(), c = naDach(w, X + 270, Z + 130, 0, 25); let uderzyl = false; jedz(w, 0.1, {}); jedz(w, 2, { gas: true }, (q, p, ev) => { plynnie(q, p, ev); uderzyl ||= ev.some(e => e.type === 'wall'); assert.ok(q.x < X + 300 && !q.air); }); assert.ok(uderzyl);
});
test('spadzisty dach: nadwozie zgodne z połacią, na stromym auto się zsuwa', () => {
  const w = swiat(), c = naDach(w, X + 150, Z + 350, -Math.PI / 2, 12); jedz(w, 0.6, { gas: true }, plynnie); assert.ok(c.naDachu && Math.abs(c.pitch - Math.atan(0.4)) < 0.08, `pochylenie ${c.pitch}`);
  const b = swiat(), q = naDach(b, X + 150, Z + 345, 0); jedz(b, 1, {}); assert.ok(Math.abs(Math.abs(q.roll) - Math.atan(0.4)) < 0.06, `przechył ${q.roll}`); assert.ok(Math.hypot(q.vx, q.vz) < 1, 'na łagodnym stoi');
  const s = swiat(), d = naDach(s, X + 150, Z + 485, 0); jedz(s, 0.7, {}); assert.ok(d.vz > 5, `zsuwanie ${d.vz}`);
  const g = swiat(), e = naDach(g, X + 150, Z + 505, -Math.PI / 2); jedz(g, 0.8, { gas: true }); assert.ok(e.z > Z + 500, 'z miejsca nie podjedzie pod stromą połać');
});
test('z krawędzi auto spada w dół i odjeżdża ulicą', () => {
  for (const v of [2, 6, 15, 40]) { const w = swiat(), c = naDach(w, X + 105, Z + 130, Math.PI, v); let y = c.y; jedz(w, v > 20 ? 1.8 : 4, { gas: true }, (q, p, ev) => { plynnie(q, p, ev); assert.ok(q.y < y + 0.6); assert.ok(!ev.some(e => e.type === 'wall'), 'zaczepiło o ścianę'); }); assert.ok(!c.nad && !c.air && c.y - height(c.x, c.z) < 0.3 && c.x < X + 80, `v ${v}: ${c.nad} ${c.x - X}`); }
});
test('lot w ścianę odbija, a ulica przy domu jest jak była', () => {
  const w = swiat(), c = createCar(FREE, 0, null, { x: X + 70, z: Z + 130, a: 0 }); w.cars.push(c); Object.assign(c, { y: c.y + 4, air: true, vx: 40, vy: 5 }); jedz(w, 2, {}, (q, p, ev) => { plynnie(q, p, ev); assert.ok(q.x < X + 100); });
  const u = swiat(), d = createCar(FREE, 0, null, { x: X + 60, z: Z + 130, a: 0 }); u.cars.push(d); jedz(u, 3, { gas: true }, q => { assert.ok(q.x < X + 99 && !q.nad); });
});
test('dron i robot na dachu, przeniesienie z dachu na ulicę', () => {
  const w = swiat(), c = naDach(w, X + 510, Z + 330, 0); c.spec = { fly: 'dron', v: 60, a: 30 }; jedz(w, 0.5, { use: true }); assert.ok(c.y > roof(c.x, c.z) + 2); jedz(w, 1.35, { brake: true }); assert.ok(Math.abs(c.y - roof(c.x, c.z)) < 0.3);
  const r = swiat(), d = naDach(r, X + 530, Z + 330, 0, 0, 6); d.robot = true; d.skala = SKALA_ROBOTA; jedz(r, 1.5, { gas: false }, plynnie); assert.ok(d.naDachu && Math.abs(d.y - roof(d.x, d.z)) < 0.1);
  moveTo(d, { x: X + 60, z: Z + 60, a: 0 }); assert.ok(!d.nad && !d.naDachu); jedz(r, 0.5, {}); assert.ok(Math.abs(d.y - height(d.x, d.z)) < 0.1);
});
test('zawalony budynek przestaje trzymać auto', () => {
  const w = swiat(), c = naDach(w, X + 530, Z + 330, 0); jedz(w, 0.3, {}); assert.ok(c.naDachu); const t = tileAt(X + 530, Z + 330); wyburz(t, t.builds.find(b => b.box[0] === X + 500 && b.box[2] === Z + 300)); jedz(w, 3, {}, plynnie); assert.ok(!c.nad && !c.air && Math.abs(c.y - height(c.x, c.z)) < 0.1);
});
test('prawdziwe dachy: bez przeskoków, wiszenia i wpadania do środka', async t => {
  let ile = 0, nad = 0, n = 7; const los = () => (n = n * 16807 % 2147483647) / 2147483647;
  for (const [tx, tz] of [[0, -1], [10, -8], [3, -3]]) { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) await loadTile(tx + i, tz + j, async k => read(k)); const B = tileAt(tx * 1000 + 500, tz * 1000 + 500).builds.filter(b => b.parts?.length && b.h > 5);
    for (let k = 0; k < 14; k++) { const b = B[Math.floor(los() * B.length)], p = b.parts[0], x = p.reduce((s, v) => s + v[0] / p.length, 0), z = p.reduce((s, v) => s + v[1] / p.length, 0); if (roof(x, z) === null || roof(x, z) < height(x, z) + 3) continue;
      const w = swiat(), c = naDach(w, x, z, los() * 6.28, los() * 30); ile++; for (let i = 0; i < 240; i++) { const q = { x: c.x, z: c.z, y: c.y, v: Math.hypot(c.vx, c.vz) }; step(w, new Map([[0, { gas: i < 150, steer: Math.sin(i / 40 + k) * 0.6 }]])); if (w.events.splice(0).some(e => e.type === 'respawn')) break; const v = Math.max(q.v, Math.hypot(c.vx, c.vz)); assert.ok(Math.hypot(c.x - q.x, c.z - q.z) < v * STEP + 1.5, `przeskok ${JSON.stringify(q)} ${c.x} ${c.y} ${c.z} ${c.nad}`); if (c.naDachu) { nad++; assert.ok(Math.abs(c.pitch) < 1.4 && c.y - q.y < 1.7 * v * STEP + 0.6, `skok w górę ${c.y - q.y}`); } } } }
  t.diagnostic(`${ile} jazd, ${nad} kroków na dachu`); assert.ok(ile > 25 && nad > 1000);
});
test('dach obok parkingu z bramą: auto zostaje na dachu, nie wyrzuca go na ulicę', async () => {
  for (const [i, j] of [[-1, 0], [0, 0], [-1, 1], [0, 1], [-1, -1], [0, -1]]) await loadTile(i, j, async k => read(k)); let ile = 0;
  for (let x = -5; x <= 5; x += 2) for (let z = 338; z <= 356; z += 3) { const h = roof(x, z); if (h === null || h < height(x, z) + 6) continue; const w = swiat(), c = naDach(w, x, z, Math.PI, 6); if (!c.naDachu && !c.nad) assert.fail(`dach nie trzyma w ${x}, ${z}`); ile++; jedz(w, 1, { gas: true }, plynnie); }
  assert.ok(ile > 5, `${ile} startów`);
});
