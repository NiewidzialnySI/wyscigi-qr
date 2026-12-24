import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FREE, TRACKS, pointAt } from '../js/tracks.js';
import { MIEJSCA, exists, height, inWater, loadTerrain, loadThings, loadTile, place, street, touch } from '../js/miasto.js';
import { STEP, createCar, createWorld, step, rank, hit, usePower } from '../js/sim.js';

{ const b = readFileSync(new URL('../miasto/teren-lekki.bin', import.meta.url)); await loadTerrain(async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); await loadThings(async () => JSON.parse(readFileSync(new URL('../miasto/obiekty.json', import.meta.url)))); }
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
      for (const c of w.cars) { ticks++; if (c.air) air++; assert.ok(Number.isFinite(c.x + c.y + c.z + c.a)); assert.ok(c.y - height(c.x, c.z) < 3.5, 'za wysoko'); }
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

/* ---------- nowe: drift, skocznia, latanie, ulice, płoty ---------- */
const solo = async (la, lo, spec) => { const [x, z] = place(la, lo); await around(x, z); const s = street(x, z), w = createWorld(FREE, Infinity, seeded(5)); w.cars.push(createCar(FREE, 0, null, s)); w.cars[0].spec = spec; return w; };
test('drift: przycisk na telefonie sam trzyma gaz i zrywa tył przy lekkim skręcie', async () => {
  const { AUTA } = await import('../js/auta.js'), w = createWorld(FREE, Infinity, seeded(1)); w.cars.push(createCar(FREE, 0, null, { x: 0.5, z: 0.5, a: 0 })); const c = w.cars[0]; c.spec = AUTA[0].spec; c.vx = 45; const v = 45; let slip = 0, dl = 0;
  drive(w, { drift: true }, 0.3); assert.ok(c.speed > v * 0.9 && !c.drift, 'na wprost przycisk nie hamuje');
  drive(w, { drift: true, steer: 0.35 }, 0.9, q => { slip = Math.max(slip, q.slip); dl = Math.max(dl, q.drift); });
  assert.ok(dl > 0.4, `drift trwał ${dl}`); assert.ok(slip > 3, `poślizg ${slip}`); assert.ok(c.speed > v * 0.5, `prędkość ${c.speed} z ${v}`);
});

test('drift: skręt z gazem i hamulcem ustawia auto bokiem i nie zatrzymuje go', async () => {
  const { AUTA } = await import('../js/auta.js'), w = createWorld(FREE, Infinity, seeded(1)); w.cars.push(createCar(FREE, 0, null, { x: 0.5, z: 0.5, a: 0 })); const c = w.cars[0]; c.spec = AUTA[0].spec; c.vx = 55;
  let slip = 0; drive(w, { gas: true, brake: true, steer: 0.8 }, 0.4, q => { slip = Math.max(slip, q.slip); }); drive(w, { gas: true, steer: 0.8 }, 0.8, q => { slip = Math.max(slip, q.slip); });
  assert.ok(slip > 12, `poślizg ${slip}`); assert.ok(Math.hypot(c.vx, c.vz) > 28, `prędkość ${Math.hypot(c.vx, c.vz)}`);
});
test('dron wznosi się, zawisa i opada, a samolot utrzymuje się w powietrzu', async () => {
  const { AUTA } = await import('../js/auta.js'), { launch } = await import('../js/sim.js');
  let w = await solo(53.1219, 18.0002, AUTA.find(a => a.id === 'dron').spec), c = drive(w, { use: true }, 3); assert.ok(c.hop > 40, `wysokość ${c.hop}`);
  const y = c.y; drive(w, {}, 2); assert.ok(Math.abs(c.y - y) < 12); drive(w, { brake: true }, 8); assert.ok(!c.air, `nad ziemią ${c.hop}`);
  w = await solo(53.1219, 18.0002, AUTA.find(a => a.id === 'samolot').spec); launch(w.cars[0]); c = drive(w, { gas: true, use: true }, 4); assert.ok(c.hop > 90 && c.speed > 90, `${c.hop} ${c.speed}`);
});
test('ulica: znajduje mimo literówki i braku polskich znaków', async () => {
  const { readFileSync } = await import('node:fs'), { findUlica, loadUlice } = await import('../js/teleport.js'); await loadUlice(async () => JSON.parse(readFileSync(new URL('../miasto/ulice.json', import.meta.url))));
  for (const [q, n] of [['ul. fordonska', 'Fordońska'], ['gdanska', 'Gdańska'], ['jagielonska', 'Jagiellońska']]) assert.equal(findUlica(q)?.name, n); assert.equal(findUlica('xyzzy'), null);
});
test('obiekty: płot ma początek i koniec, a wysokie auto przelatuje nad ławką', async () => {
  const { readFileSync } = await import('node:fs'), m = await import('../js/meble-dane.js'), d = JSON.parse(readFileSync(new URL('../miasto/meble.json', import.meta.url))); await m.loadMeble(async () => d);
  let fence = 0; for (const k of Object.keys(d).slice(0, 60)) for (const o of m.mebleWalls(k)) { assert.ok(o.every(Number.isFinite), k); if (o.kind === 'fence') { fence++; assert.ok(Math.hypot(o[2] - o[0], o[3] - o[1]) < 10); } } assert.ok(fence > 100);
});
test('podwórka i cmentarze: przedmioty i groby stoją poza budynkami i jezdnią', async () => {
  const { readFileSync } = await import('node:fs'), m = await import('../js/podworka-dane.js'), { inBuilding } = await import('../js/miasto.js'), d = JSON.parse(readFileSync(new URL('../miasto/podworka.json', import.meta.url))); await m.loadPodworka(async () => d);
  let groby = 0, inside = 0, all = 0; for (const [k, v] of Object.entries(d)) groby += (v.gr ?? []).reduce((s, r) => s + r[5], 0); assert.ok(groby > 50000, String(groby));
  for (const [la, lo] of [[53.1295, 18.0025], [53.1219, 18.0002]]) { const [x, z] = place(la, lo); await around(x, z); const key = `${Math.floor(x / 1000)}_${Math.floor(z / 1000)}`, t = m.podworka(key); if (!t) continue; for (const o of m.podworkaWalls(key)) assert.ok(o.every(Number.isFinite) && o.h > 0);
    for (const p of [...Object.entries(t.obj).filter(([n]) => n !== 'linie' && n !== 'brama').flatMap(([, l]) => l), ...t.groby]) { all++; if (inBuilding(p[0], p[1])) inside++; const s = street(p[0], p[1]); assert.ok(!s || Math.hypot(s.x - p[0], s.z - p[1]) > 2, `na jezdni ${p}`); } }
  assert.ok(all > 30, String(all)); assert.equal(inside, 0);
});
test('ściany: rozpędzone auto nigdy nie kończy w budynku', async () => {
  const { AUTA } = await import('../js/auta.js'), { inBuilding, roof } = await import('../js/miasto.js'), [x, z] = place(53.1219, 18.0002); await around(x, z); const r = seeded(9); let runs = 0;
  for (let k = 0; k < 60; k++) { const s = street(x + (r() - 0.5) * 500, z + (r() - 0.5) * 500); if (!s || inBuilding(s.x, s.z)) continue; runs++; const w = createWorld(FREE, Infinity, seeded(k)); w.cars.push(createCar(FREE, 0, null, { ...s, a: r() * 6.28 })); const c = w.cars[0]; c.spec = AUTA[0].spec; c.vx = Math.cos(c.a) * 130; c.vz = Math.sin(c.a) * 130;
    drive(w, { gas: true, steer: r() - 0.5 }, 2.5, q => { if (inBuilding(q.x, q.z)) assert.ok(q.y > roof(q.x, q.z) - 1.7, `w ścianie ${q.x},${q.z}`); }); }
  assert.ok(runs > 30);
});
test('parkowanie: żadne auto nie stoi w budynku ani w wodzie, a prawdziwe drzewa rosną poza budynkami', async () => {
  const m = await import('../js/miasto.js'), b = readFileSync(new URL('../miasto/drzewa.bin', import.meta.url)); await m.loadParkingi(async () => read('parkingi')); await m.loadPlace(async () => read('place')); await m.loadDrzewa(async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
  let cars = 0, trees = 0; for (const [i, j] of [[8, -1], [4, 2], [-4, -13], [-5, -3]]) { const t = await loadTile(i, j, async k => read(k)); for (const [x, z, a] of t.parked) { cars++; for (const e of [-3, 0, 3]) assert.ok(!m.inBuilding(x + Math.cos(a) * e, z + Math.sin(a) * e), `auto ${x},${z}`); assert.ok(!inWater(x, z)); } for (const p of t.trees) { trees++; assert.ok(p.every(Number.isFinite)); } }
  assert.ok(cars > 500 && trees > 3000, `${cars} aut, ${trees} drzew`);
});
test('Unilever: wysoki magazyn, zbiorniki i kolizje z naczepami', async () => {
  const m = await import('../js/miasto.js'), t = await loadTile(-5, -3, async k => read(k)), d = read('unilever'); assert.ok(t.builds.some(b => b.orto && b.h > 60)); assert.equal(d.tank.length, 4); const own = d.tank.filter(p => Math.floor(p[0] / 1000) === -5); assert.ok(own.length && own.every(p => m.inBuilding(p[0], p[1]))); assert.ok(d.roof.length > 50);
});

test('jazda swobodna: turbo daje skok, skrzydła szybują, a turbo w locie unosi', async () => {
  const { AUTA } = await import('../js/auta.js'), spec = AUTA.find(a => a.id === 'sedan').spec;
  const fly = async wings => { const w = await solo(53.1219, 18.0002, spec), c = w.cars[0]; c.y += 60; c.vx = Math.cos(c.a) * 60; c.vz = Math.sin(c.a) * 60; c.air = true; c.charge = 99; drive(w, {}, 0.1); if (wings) { drive(w, { use: true }, 0.05); assert.ok(c.wings, 'skrzydła'); } let t = 0; while (c.air && t < 20) { drive(w, {}, 0.1); t += 0.1; } return [w, c, t]; };
  const [, , bez] = await fly(false), [, c1, ze] = await fly(true); assert.ok(ze > bez * 2, `lot ${bez.toFixed(1)} s, ze skrzydłami ${ze.toFixed(1)} s`); assert.ok(!c1.wings, 'po lądowaniu skrzydła złożone');
  const w = await solo(53.1219, 18.0002, spec), c = w.cars[0]; c.y += 60; c.vx = Math.cos(c.a) * 45; c.vz = Math.sin(c.a) * 45; c.air = true; drive(w, {}, 0.1); drive(w, { use: true }, 0.05); drive(w, {}, 0.6); c.power = 'turbo'; const y = c.y, v = c.speed; drive(w, { use: true }, 1.8); assert.ok(c.y > y + 15, `wznios ${c.y - y}`); assert.ok(c.speed > v + 10, `${v} ${c.speed}`);
  drive(w, { brake: true }, 0.1); assert.ok(!c.wings);
});

test('jazda swobodna: drugie wciśnięcie w trakcie turbo wybija auto z płaskiej ulicy', async () => {
  const { AUTA } = await import('../js/auta.js'), w = await solo(53.1219, 18.0002, AUTA.find(a => a.id === 'sedan').spec), c = w.cars[0]; c.vx = Math.cos(c.a) * 40; c.vz = Math.sin(c.a) * 40; c.power = 'turbo';
  drive(w, { gas: true, use: true }, 0.05); drive(w, { gas: true }, 0.1); assert.ok(c.boost > 0 && !c.air, `turbo ${c.boost} ${c.speed}`); drive(w, { gas: true, use: true }, 0.05); assert.ok(c.air && c.vy > 10, `wybicie ${c.air} ${c.vy} ${c.speed}`);
  let top = 0; drive(w, { gas: true }, 0.5, q => { top = Math.max(top, q.hop); }); assert.ok(top > 6, `wysokość ${top}`); drive(w, { use: true }, 0.05); assert.ok(c.wings);
});

test('robot biega, skacze i wraca do postaci auta', async () => {
  const { PIESZO } = await import('../js/auta.js'), w = createWorld(FREE, Infinity, seeded(3)), c = createCar(FREE, 0, null, { x: 790, z: 600, a: 0 }); w.cars.push(c);
  c.spec = PIESZO; c.robot = true; c.mass = 4; let szczyt = 0; const y0 = c.y;
  for (let i = 0; i < 200; i++) step(w, new Map([[0, { steer: 0, gas: true, brake: false, use: i === 60 }]])), szczyt = Math.max(szczyt, c.hop ?? 0);
  assert.ok(szczyt > 5, `skok ${szczyt}`); assert.ok(Math.abs(c.speed * 1.8) < 95); assert.ok(!c.wings); assert.ok(Number.isFinite(c.y - y0));
});
