import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FREE, TRACKS, pointAt } from '../js/tracks.js';
import { MIEJSCA, exists, height, inWater, loadTerrain, loadThings, loadTile, place, street, touch } from '../js/miasto.js';
import { STEP, createCar, createWorld, step, rank, hit, usePower } from '../js/sim.js';

{ const b = readFileSync(new URL('../miasto/teren.bin', import.meta.url)); await loadTerrain(async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); await loadThings(async () => JSON.parse(readFileSync(new URL('../miasto/obiekty.json', import.meta.url)))); }
const seeded = s => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const none = new Map();
const race = (track, n, laps = 1) => {
  const w = createWorld(track, laps, seeded(7));
  for (let i = 0; i < n; i++) w.cars.push(createCar(track, i, { lane: (i % 3 - 1) * 0.8, skill: 0.88 + i * 0.015 }));
  return w;
};
const drive = (w, input, t, each = () => {}) => { for (let i = 0; i < t / STEP; i++) { step(w, new Map([[0, input]])); each(w.cars[0]); } return w.cars[0]; };
const read = k => JSON.parse(readFileSync(new URL(`../miasto/${k}.json`, import.meta.url)));
const around = async (x, z) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) await loadTile(Math.floor(x / 1000) + i, Math.floor(z / 1000) + j, async k => read(k)); };

for (const track of TRACKS) {
  test(`${track.id}: trasa nie nachodzi na siebie`, () => {
    const { pts, N } = track;
    for (let i = 0; i < N; i++) for (let j = i + 25; j < N; j++) if (N - (j - i) >= 25) assert.ok(Math.hypot(pts[i].x - pts[j].x, pts[i].z - pts[j].z) > track.width + 3, `${i}/${j}`);
  });
  test(`${track.id}: boty kończą wyścig i trzymają się drogi`, t => {
    const w = race(track, 6, 2), count = {}; let air = 0, ticks = 0;
    while (w.cars.some(c => c.finish === null) && w.time < 400) {
      step(w, none);
      for (const e of w.events.splice(0)) count[e.type] = (count[e.type] || 0) + 1;
      for (const c of w.cars) { ticks++; if (c.air) air++; assert.ok(Number.isFinite(c.x + c.y + c.z + c.a)); assert.ok(c.y - height(c.x, c.z) < 3, 'za wysoko'); }
    }
    t.diagnostic(`${rank(w.cars).map(c => c.finish?.toFixed(1))} s; w powietrzu ${(air / ticks * 100).toFixed(2)}%; ${JSON.stringify(count)}`);
    assert.ok(w.cars.every(c => c.finish !== null));
    assert.ok(air / ticks < 0.01 && !count.fall && (count.respawn ?? 0) < 4);
  });
}

test('auto samo nie odrywa się od drogi, skacze tylko ze skoczni i na krótko', () => {
  const track = TRACKS[1], r = track.ramps[0], w = createWorld(track, 9, seeded(1)), p = pointAt(track, r.s0 - 25, r.lat);
  w.cars.push(createCar(track, 0, null, p)); Object.assign(w.cars[0], { progress: r.s0 - 25, lat: r.lat, vx: Math.cos(p.a) * 55, vz: Math.sin(p.a) * 55 });
  let top = 0, long = 0; drive(w, { gas: true }, 2.5, c => { top = Math.max(top, c.y - height(c.x, c.z)); long = Math.max(long, c.airTime); });
  assert.ok(top > 0.9 && top < 2.6 && long > 0.2 && long < 0.9, `${top} ${long}`);
});

test('przyczepność: skręt nie obraca auta w kółko, hamulec działa', () => {
  const w = createWorld(FREE, Infinity, seeded(1)); w.cars.push(createCar(FREE, 0, null, { x: 0.5, z: 0.5, a: 0 }));
  const c = w.cars[0]; Object.assign(c, { vx: 50 });
  let slip = 0; drive(w, { gas: true, steer: 1 }, 1, q => { slip = Math.max(slip, q.slip); });
  assert.ok(slip < 3, `poślizg ${slip}`); assert.ok(Math.abs(c.a) < 1.3);
  const v = c.speed; drive(w, { brake: true }, 0.5); assert.ok(c.speed < v - 18);
});

test('tarcza blokuje jedno trafienie, rakieta trafia auto z przodu', () => {
  const w = race(TRACKS[0], 2), [front, back] = w.cars;
  front.bot = back.bot = null;
  back.power = 'tarcza'; usePower(w, back);
  assert.equal(hit(w, back, 'oil'), false); assert.equal(back.shield, 0);
  const far = pointAt(w.track, 18, -5);
  Object.assign(front, { x: far.x, z: far.z, a: far.a, progress: 18, lat: -5 });
  back.power = 'rakieta'; usePower(w, back);
  for (let i = 0; i < 60; i++) step(w, none);
  assert.ok(w.events.some(e => e.type === 'boom' && e.slot === front.slot));
});

for (const [name, la, lo] of MIEJSCA) test(`jazda swobodna: ${name}`, async t => {
  const [x, z] = place(la, lo); assert.ok(exists(Math.floor(x / 1000), Math.floor(z / 1000)), 'brak kafla'); await around(x, z);
  const s = street(x, z); assert.ok(s && s.d < 120, `ulica ${s?.d}`); assert.ok(!inWater(s.x, s.z));
  const w = createWorld(FREE, Infinity, seeded(3)); w.cars.push(createCar(FREE, 0, null, s));
  let far = 0; const c = drive(w, { gas: true, steer: 0.05 }, 6, q => { far = Math.max(far, Math.hypot(q.x - s.x, q.z - s.z)); assert.ok(Number.isFinite(q.x + q.z) && q.y - height(q.x, q.z) > -0.01 && q.y - height(q.x, q.z) < 14); });
  t.diagnostic(`${s.name}: przejechał ${far.toFixed(0)}`); assert.ok(far > 12);
});

test('ściana na granicy kafli zatrzymuje auto', async () => { // ratusz leży w dwóch kaflach
  await around(-150, -20);
  assert.ok(touch(-139.7, -44.3, 0.95), 'skrzydło ratusza po drugiej stronie granicy kafla');
});
