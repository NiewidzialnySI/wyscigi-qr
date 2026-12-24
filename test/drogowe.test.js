// Przepisy na skrzyżowaniach, autobus na przystanku, kurierzy i punkty za jazdę.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { height, loadTerrain } from '../js/miasto.js';
import { loadRuch } from '../js/ruch.js';
import { RODZAJE, createTraffic, drogaPod, drogi, loadDrogi } from '../js/ulica.js';
import { licz, nowePunkty } from '../js/punkty.js'; import { migacz } from '../js/migacz.js';
const file = f => JSON.parse(readFileSync(new URL(`../miasto/${f}.json`, import.meta.url), 'utf8')), STEP = 1 / 60;
const b = readFileSync(new URL('../miasto/teren-lekki.bin', import.meta.url)); await loadTerrain(async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); await loadRuch(async k => file(k)); await loadDrogi(async () => file('drogi'));
const rnd = s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
test('auta stają na znaku stop, ustępują i nie blokują się na zawsze', () => {
  const t = createTraffic(rnd(11)), me = { x: 22276, z: -5935, y: -99, vx: 0, vz: 0, a: 0 }; let stops = 0, bad = 0, held = 0, worst = 0, sig = 0, turns = 0, hits = 0, n = 0;
  for (let i = 0; i < 60 * 240; i++) {
    const was = t.cars.map(c => [c, c.d, c.gates?.map(g => g)]); t.step(STEP, i * STEP, [me]); t.events.length = 0;
    for (const [c, d, G] of was) for (const g of G ?? []) if (!c.wreck && d < g.s && c.d >= g.s) { if (g.stop && !g.lamp) { stops++; if (!g.done) bad++; } if (g.side && g.e.rank !== 8 && g.out.rank !== 8) { turns++; if (c.turn === g.side) sig++; } }
    if (i % 30 === 0) for (const c of t.cars) { n++; worst = Math.max(worst, c.hold); if (c.hold > 0.5) held++; for (const o of t.cars) if (o.id > c.id && Math.abs(o.y - c.y) < 3 && Math.hypot(o.x - c.x, o.z - c.z) < 3) hits++; }
  }
  console.log('stop', stops, 'bez zatrzymania', bad, 'skręty', turns, 'z migaczem', sig, 'czeka', (held / n).toFixed(3), 'najdłużej s', worst.toFixed(1), 'nakładanie', (hits / n).toFixed(4));
  assert.ok(turns > 10 && sig / turns > 0.95); assert.ok(stops > 2 && bad <= stops * 0.1); assert.ok(worst < 40); assert.ok(hits / n < 0.01);
});
test('potrącony kurier przewraca się i leci', () => {
  const t = createTraffic(rnd(3), 0), k = RODZAJE.find(r => r.rower), c = t.loosen(430, -1500, 0, 0, k); t.shove(c, 428, -1500, 12, 0); let up = 0; const x0 = c.x, me = { x: 430, z: -1500, y: -99, vx: 0, vz: 0, a: 0 };
  for (let i = 0; i < 120; i++) { t.step(STEP, i * STEP, [me]); up = Math.max(up, c.y - height(c.x, c.z)); } assert.ok(Math.abs(c.tilt) > 1.2, 'leży'); assert.ok(up > 0.4 && Math.hypot(c.x - x0) > 2); assert.ok(!c.fuse);
});
test('punkty: drift daje serię, stłuczka ją kasuje, migacz sam się wyłącza', () => {
  const p = nowePunkty(), c = { x: 0, z: 0, a: 0, speed: 30, slip: 20, drift: 1, steer: 0.8 }; for (let i = 0; i < 90; i++) licz(p, c, STEP); assert.ok(p.seria > 80 && p.razy === 1);
  c.drift = 0; const ev = []; for (let i = 0; i < 200; i++) ev.push(...licz(p, c, STEP)); assert.equal(ev[0]?.typ, 'bank'); assert.ok(p.suma > 80);
  c.drift = 1; for (let i = 0; i < 90; i++) licz(p, c, STEP); assert.equal(licz(p, c, STEP, [], true)[0].typ, 'strata'); assert.equal(p.seria, 0);
  const a = { steer: 0.8, speed: 12 }; for (let i = 0; i < 30; i++) migacz(a, STEP, null); assert.equal(a.turn, 1); a.steer = 0; for (let i = 0; i < 60; i++) migacz(a, STEP, null); assert.equal(a.turn, 0); migacz(a, STEP, 2); assert.equal(a.turn, 2);
});
test('droga pod autem zna kierunek i ograniczenie', () => { const e = drogi().edges.find(q => q.len > 100 && !q.one && !q.br && q.law === 50), i = Math.floor(e.p.length / 2), a = Math.atan2(e.p[i][1] - e.p[i - 1][1], e.p[i][0] - e.p[i - 1][0]), x = (e.p[i][0] + e.p[i - 1][0]) / 2, z = (e.p[i][1] + e.p[i - 1][1]) / 2, D = drogaPod(x - Math.sin(a) * 3, z + Math.cos(a) * 3, a); assert.equal(D.e.law, 50); assert.equal(D.dir, 1); assert.ok(D.off > 2); assert.equal(drogaPod(x, z, a + Math.PI).dir, -1); });
