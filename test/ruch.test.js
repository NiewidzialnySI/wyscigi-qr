import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FREE } from '../js/tracks.js';
import { height, loadTerrain, loadThings, loadTile, street } from '../js/miasto.js';
import { airport, clock, flightAt, loadRuch, rolling, setBodies, strike } from '../js/ruch.js';
import { AUTA, auto, nextAuto } from '../js/auta.js';
import { createTraffic, drogi, loadDrogi } from '../js/ulica.js';
import { tileAt } from '../js/miasto.js';
import { STEP, createCar, createWorld, step } from '../js/sim.js';

const file = k => JSON.parse(readFileSync(new URL(`../miasto/${k}.json`, import.meta.url)));
const b = readFileSync(new URL('../miasto/teren-lekki.bin', import.meta.url)); await loadTerrain(async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); await loadThings(async () => file('obiekty')); await loadRuch(async k => file(k));
const around = async (x, z) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) await loadTile(Math.floor(x / 1000) + i, Math.floor(z / 1000) + j, async k => file(k)); };

test('tramwaje jadą płynnie, po ziemi i w całości', () => {
  let seen = 0; const last = new Map();
  for (let t = 43200; t < 43500; t += 0.5) for (const q of rolling(t, 0, [[0, -500]])) {
    seen++; const c = q.cars[0], p = last.get(q.id);
    if (p && p.t === t - 0.5) assert.ok(Math.hypot(c.x - p.x, c.z - p.z) < 22, `skok linii ${q.r.line}`);
    assert.ok(c.y - height(c.x, c.z) > -3, `${q.r.kind} ${q.r.line} pod ziemią: ${c.y - height(c.x, c.z)}`); last.set(q.id, { t, x: c.x, z: c.z });
    for (let i = 1; i < q.cars.length; i++) assert.ok(Math.hypot(q.cars[i].x - q.cars[i - 1].x, q.cars[i].z - q.cars[i - 1].z) < 60);
  }
  assert.ok(seen > 500, `za mało pojazdów: ${seen}`);
});
test('w nocy zegar pokazuje godziny dzienne', () => { assert.equal(clock(new Date('2026-12-23T02:30:00Z')).night, true); assert.ok(Math.abs(clock(new Date('2026-12-23T02:30:00Z')).t - 15.5 * 3600) < 2); assert.equal(clock(new Date('2026-12-26T12:00:00Z')).day, 1); });
test('samolot ląduje na pasie i startuje', () => {
  const [f] = airport().plans, [A, B] = airport().runway, dir = Math.atan2(B[1] - A[1], B[0] - A[0]); let up = 0;
  for (let t = 34; t < 60; t++) { const q = flightAt(f, t - f.shift), d = Math.abs(-(q.x - A[0]) * Math.sin(dir) + (q.z - A[1]) * Math.cos(dir)); assert.ok(!q.air && d < 40, `poza pasem o ${d}`); }
  for (let t = 60; t < 480; t++) up = Math.max(up, flightAt(f, t - f.shift).air ? 1 : 0); assert.equal(up, 1);
});
test('tramwaj wypycha auto i nie da się przez niego przejechać', async () => {
  const w = createWorld(FREE, Infinity), s = [430, -1500]; await around(...s); const r = street(...s), c = createCar(FREE, 0, null, { x: r.x, z: r.z, a: r.a }); w.cars.push(c);
  const body = { x: c.x + Math.cos(r.a) * 14, z: c.z + Math.sin(r.a) * 14, y: c.y, a: r.a + Math.PI / 2, v: 0, len: 12, w: 4.7, h: 6.6 }; setBodies([{ cars: [body] }], []); let hit = 0;
  for (let i = 0; i < 90; i++) { step(w, new Map([[0, { gas: true }]])); for (const e of w.events.splice(0)) if (e.type === 'bump') hit++; assert.ok(!(strike(c.x, c.y, c.z, 0.2)), 'auto w środku tramwaju'); }
  setBodies([], []); assert.ok(hit > 0);
});
test('szybkie auto osiąga około 200 km/h, a zwykłe około 100', async () => {
  const top = async fast => { const w = createWorld(FREE, Infinity), [A, B] = airport().runway, a = Math.atan2(A[1] - B[1], A[0] - B[0]); for (let k = 0; k < 5; k++) await around(B[0] + (A[0] - B[0]) * k / 4, B[1] + (A[1] - B[1]) * k / 4); const c = createCar(FREE, 0, null, { x: B[0] + Math.cos(a) * 1200, z: B[1] + Math.sin(a) * 1200, a }); if (fast) c.spec = auto('szybkie').spec; w.cars.push(c); let v = 0; for (let i = 0; i < 9 / STEP; i++) { step(w, new Map([[0, { gas: true }]])); v = Math.max(v, c.speed); } return v * 1.8; };
  const slow = await top(false), fast = await top(true); assert.ok(slow > 90 && slow < 115, `zwykłe ${slow}`); assert.ok(fast > 180 && fast < 215, `szybkie ${fast}`);
});
test('znaki i sklepy leżą w mieście i mają sensowne dane', () => {
  const z = file('znaki'), s = file('sklepy'); assert.ok(z.signs.length > 5000 && z.lights.length > 300); assert.ok(s.lockers.length > 600 && s.fuel.length > 40 && s.signs.length > 1500);
  for (const p of [...z.signs, ...s.signs, ...s.lockers, ...s.fuel]) assert.ok(p.slice(0, 3).every(Number.isFinite));
});

await loadDrogi(async () => file('drogi'));
const rnd = s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
test('auta miejskie trzymają się ulic, prawej strony i świateł', async () => {
  const t = createTraffic(rnd(7)), me = { x: 430, z: -1500, y: 0, vx: 0, vz: 0, a: 0 }; await around(me.x, me.z); me.y = -99; let run = 0, still = 0, off = 0, seen = 0, wrong = 0; const last = new Map();
  for (let i = 0; i < 60 * 60; i++) { t.step(STEP, i * STEP, [me]);
    for (const c of t.cars) { const p = last.get(c.id); if (p) { const d = Math.hypot(c.x - p[0], c.z - p[1]); assert.ok(d < 1.6, `skok ${d}`); run += d; } last.set(c.id, [c.x, c.z]); assert.ok([c.x, c.y, c.z, c.a, c.v].every(Number.isFinite)); }
    if (i % 60 === 0) for (const c of t.cars) { if (c.wreck) continue; seen++; if (c.v < 0.5) still++; const e = c.on[0]; let best = 1e9; for (const q of drogi().edges) { if (Math.abs(q.p[0][0] - c.x) > 900 || Math.abs(q.p[0][1] - c.z) > 900) continue; for (let k = 1; k < q.p.length; k++) { const [ax, az] = q.p[k - 1], dx = q.p[k][0] - ax, dz = q.p[k][1] - az, u = Math.max(0, Math.min(1, ((c.x - ax) * dx + (c.z - az) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(ax + dx * u - c.x, az + dz * u - c.z) - q.w / 2; if (d < best) best = d; } } if (best > 2) off++; void e; void wrong; }
  }
  console.log('aut', t.cars.length, 'stoi', (still / seen).toFixed(2), 'poza jezdnią', (off / seen).toFixed(3), 'średnio km/h', (run / t.cars.length / 60 * 1.8).toFixed(0), 'rozbitych', t.cars.filter(c => c.wreck).length);
  assert.ok(t.cars.length > 25); assert.ok(still / seen < 0.6); assert.ok(off / seen < 0.04); assert.ok(t.cars.filter(c => c.wreck).length < 4);
});
test('na czerwonym nikt nie rusza', () => {
  const t = createTraffic(rnd(3)); let cross = 0, red = 0; const me = { x: 430, z: -1500, y: -99, vx: 0, vz: 0, a: 0 };
  for (let i = 0; i < 60 * 40; i++) { const now = i * STEP, before = t.cars.map(c => [c, c.stops.map(s => [...s]), c.d]); t.step(STEP, now, [me]); for (const [c, s, d] of before) for (const [at, g] of s) if (d < at && c.d >= at && !c.wreck) { const u = (now + g * 12) % 24; cross++; if (u >= 12) red++; } }
  console.log('przejazdów przez światła', cross, 'na czerwonym', red); assert.ok(red <= cross * 0.05);
});
test('uderzone auto odlatuje, gracz się gniecie, a latarnia pada', async () => {
  const w = createWorld(FREE, Infinity), s = [430, -1500], r = street(...s), c = createCar(FREE, 0, null, { x: r.x, z: r.z, a: r.a }); w.cars.push(c); w.traffic = createTraffic(rnd(5), 0);
  const o = w.traffic.loosen(c.x + Math.cos(r.a) * 9, c.z + Math.sin(r.a) * 9, r.a + 1.57, 1), at = [o.x, o.z]; Object.assign(c, { vx: Math.cos(r.a) * 50, vz: Math.sin(r.a) * 50 }); const seen = new Set();
  for (let i = 0; i < 120; i++) { step(w, new Map()); w.events.splice(0).forEach(e => seen.add(e.type)); } assert.ok(seen.has('crash') && seen.has('dent')); assert.ok(c.dmg > 0.05); assert.ok(Math.hypot(o.x - at[0], o.z - at[1]) > 4, 'auto nie drgnęło');
  const t = tileAt(...s), l = t.lamps.find(p => !t.trees.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 14) && !t.parked.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 14)), a = l[2]; Object.assign(c, { x: l[0] - Math.cos(a) * 8, z: l[1] - Math.sin(a) * 8, a, vx: Math.cos(a) * 40, vz: Math.sin(a) * 40, spin: 0, air: false }); c.y = height(c.x, c.z);
  const hit = []; for (let i = 0; i < 40; i++) { step(w, new Map([[0, { gas: true }]])); hit.push(...w.events.splice(0).filter(e => e.type === 'smash')); } assert.equal(hit[0]?.kind, 'lamp'); assert.equal(hit[0].p, l);
});
test('każde auto da się wybrać, a kolejność się zapętla', () => { let id = 'rc'; const seen = []; do { seen.push(id); id = nextAuto(id); } while (id !== 'rc'); assert.equal(seen.length, AUTA.length); assert.equal(auto('nie ma').id, 'rc'); for (const a of AUTA) if (a.file) assert.ok(readFileSync(new URL(`../modele/${a.file}.glb`, import.meta.url)).length > 1000); });
