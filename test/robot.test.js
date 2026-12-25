import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FREE } from '../js/tracks.js';
import { AUTA, PIESZO, SKALA, SKALA_ROBOTA } from '../js/auta.js';
import { height, loadTerrain, loadThings, loadTile } from '../js/miasto.js';
import { STEP, createCar, createWorld, hurt, step } from '../js/sim.js';
import { akcja, przemien } from '../js/burzenie.js';

const read = k => JSON.parse(readFileSync(new URL(`../miasto/${k}.json`, import.meta.url)));
{ const b = readFileSync(new URL('../miasto/teren-lekki.bin', import.meta.url)); await loadTerrain(async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); await loadThings(async () => read('obiekty')); for (let i = -1; i < 1; i++) for (let j = -1; j < 1; j++) await loadTile(i, j, async k => read(k)); }
/** Auto „Robot” na Starym Rynku. */
const swiat = () => { const w = createWorld(FREE, 1, () => 0.5), c = createCar(FREE, 0, null, { x: -20, z: 110, a: 0 }); w.cars.push(c); Object.assign(c, { spec: AUTA.find(q => q.id === 'robot').spec, skala: SKALA, moce: true, y: height(-20, 110) }); return [w, c]; };
const jedz = (w, input, t, co) => { for (let i = 0; i < t / STEP; i++) { step(w, new Map([[0, input]])); co?.(w.cars[0]); } return w.cars[0]; };
const kat = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

test('przemiana w obie strony na postoju', () => {
  const [w, c] = swiat(); assert.ok(przemien(w, c)); assert.ok(c.robot && !c.air && c.skala === SKALA_ROBOTA && c.spec === PIESZO); jedz(w, {}, 1); assert.ok(przemien(w, c)); assert.ok(!c.robot && c.skala === SKALA && c.spec !== PIESZO); jedz(w, { gas: true }, 0.6); assert.ok(c.speed > 8);
});
test('rozpędzone auto wyskakuje i ląduje jako robot z falą, a robot w biegu jedzie dalej jako auto', () => {
  const [w, c] = swiat(); c.vx = 30; c.speed = 30; przemien(w, c); assert.ok(c.air && c.robot && c.slam); const typy = new Set(); jedz(w, { ruch: [1, 0] }, 3, () => w.events.splice(0).forEach(e => typy.add(e.type))); assert.ok(typy.has('grzmot'), [...typy].join()); assert.ok(!c.air);
  const v = Math.hypot(c.vx, c.vz); przemien(w, c); assert.ok(Math.abs(Math.hypot(c.vx, c.vz) - v) < 1); assert.ok(kat(c.a, Math.atan2(c.vz, c.vx)) < 0.01 || v < 6);
});
test('moc w skoku auta to przemiana, a nie skrzydła', () => { const [w, c] = swiat(); c.vx = 30; c.y += 12; c.air = true; c.charge = 99; jedz(w, {}, 0.05); jedz(w, { use: true }, 0.05); assert.ok(c.robot && !c.wings); });
test('robot idzie w stronę wychylenia gałki i tam się obraca', () => {
  for (const a of [0, 2, -1.4, 3]) { const [w, c] = swiat(); przemien(w, c); const x = c.x, z = c.z; jedz(w, { ruch: [Math.cos(a) * 0.5, Math.sin(a) * 0.5] }, 0.7); assert.ok(Math.hypot(c.x - x, c.z - z) > 4, `ruszył ${a}`); assert.ok(kat(Math.atan2(c.z - z, c.x - x), a) < 0.25, `kierunek ${a}`); assert.ok(kat(c.a, a) < 0.1, `obrót ${a}`); const v = Math.hypot(c.vx, c.vz) * 1.8; assert.ok(v < 48, `pół wychylenia to pół prędkości: ${v}`); }
});
test('robot nie lata: przytrzymany skok kończy się na ziemi, a krótki jest niższy', () => {
  const skok = t => { const [w, c] = swiat(); przemien(w, c); let top = 0; jedz(w, { use: true }, t, q => { top = Math.max(top, q.hop); }); jedz(w, {}, 5, q => { top = Math.max(top, q.hop); }); assert.ok(!c.air); return top; }, wysoki = skok(6), niski = skok(0.05);
  assert.ok(wysoki > 20 && wysoki < 34, `wysoki ${wysoki}`); assert.ok(niski > 4 && niski < wysoki * 0.6, `krótki ${niski}`);
});
test('laser leci tam, gdzie pokazuje celownik, a robot się tam obraca', () => { const [w, c] = swiat(); przemien(w, c); jedz(w, {}, 0.2); const P = [c.x - 40, c.y + 60, c.z + 5]; akcja(w, c, 'laser'); jedz(w, { cel: P, patrz: 0 }, 0.6); const k = c.promien; assert.ok(k); assert.ok(kat(Math.atan2(k[2] - c.z, k[0] - c.x), Math.atan2(5, -40)) < 0.02); assert.ok(k[1] > c.y + 30, 'w górę'); assert.ok(kat(c.a, Math.atan2(5, -40)) < 0.1); });
test('pięść z maski odrzuca gracza przed autem i ma przerwę', () => { const [w, c] = swiat(), o = createCar(FREE, 1, null, { x: c.x + 5, z: c.z, a: 0 }); o.y = c.y; o.skala = SKALA; w.cars.push(o); assert.ok(akcja(w, c, 'cios')); assert.ok(o.vx > 15 && o.air); assert.equal(c.dmg, 0); assert.equal(akcja(w, c, 'cios'), false); });
test('kamuflaż: wielkość auta z ulicy, znika po czasie i po uderzeniu; inne auta go nie mają', () => {
  const [w, c] = swiat(); assert.ok(akcja(w, c, 'kamuflaz')); assert.ok(c.kamuf >= 1 && c.kamuf <= 24 && c.skala === SKALA_ROBOTA); hurt(w, c, 1, 0, 20); assert.ok(!c.kamuf && c.skala === SKALA); assert.equal(akcja(w, c, 'kamuflaz'), false, 'przerwa'); jedz(w, {}, 8.2); assert.ok(akcja(w, c, 'kamuflaz')); jedz(w, {}, 20.2); assert.equal(c.kamuf, 0);
  const [v, d] = swiat(); d.moce = false; for (const co of ['cios', 'laser', 'kamuflaz']) assert.ok(!akcja(v, d, co)); assert.ok(!przemien(v, d));
});
