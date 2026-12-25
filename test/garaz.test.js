import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DOMYSLNY, EFEKTY, czytajGaraz, ledKolor } from '../js/garaz.js';
import { rozpakuj, spakuj } from '../js/ekipa.js';
import { FREE } from '../js/tracks.js';
import { AUTA, BIEGI, SKALA } from '../js/auta.js';
import { budynekPrzy, height, loadTerrain, loadThings, loadTile, touch } from '../js/miasto.js';
import { STEP, createCar, createWorld, step } from '../js/sim.js';
import { akcja, rozwal } from '../js/burzenie.js';

const read = k => JSON.parse(readFileSync(new URL(`../miasto/${k}.json`, import.meta.url)));
{ const b = readFileSync(new URL('../miasto/teren-lekki.bin', import.meta.url)); await loadTerrain(async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); await loadThings(async () => read('obiekty')); for (let i = -1; i < 1; i++) for (let j = -1; j < 1; j++) await loadTile(i, j, async k => read(k)); }
const swiat = (id = 'sedan') => { const w = createWorld(FREE, 1, () => 0.5), c = createCar(FREE, 0, null, { x: -20, z: 110, a: 0 }), a = AUTA.find(q => q.id === id); w.cars.push(c); Object.assign(c, { spec: a.spec, skala: SKALA, x: -20, z: 110, a: 0, vx: 0, vz: 0, y: height(-20, 110) }); return [w, c]; };
const jedz = (w, input, t) => { for (let i = 0; i < t / STEP; i++) step(w, new Map([[0, input]])); return w.cars[0]; };

test('garaż przyjmuje poprawne kolory, a śmieci zamienia na domyślne', () => {
  assert.deepEqual(czytajGaraz(null), DOMYSLNY); assert.deepEqual(czytajGaraz({ lakier: 'red;x', efekt: 99, led: '<b>', nitro: 5 }), DOMYSLNY);
  assert.deepEqual(czytajGaraz({ lakier: '#123456', efekt: 3, led: '#abcdef', nitro: '#00ff00' }), { lakier: '#123456', efekt: 3, led: '#abcdef', nitro: '#00ff00' });
  for (let e = 0; e < EFEKTY.length; e++) for (let t = 0; t < 3; t += 0.1) { const c = ledKolor(e, '#1f7dff', t, 0.3, 1, 20); assert.ok([...c].every(v => Number.isFinite(v) && v >= 0), `${EFEKTY[e]} ${c}`); }
});
test('wygląd auta przechodzi do innych w pokoju', () => {
  const [, c] = swiat(); Object.assign(c, { efekt: 5, ledKolor: '#00ff10', nitro: '#ff00aa', lakier: '#112233', robot: true, kamuf: 24, slip: 0, steer: 0 }); const g = rozpakuj(JSON.parse(JSON.stringify(spakuj('Ola', 'robot', c, false))));
  assert.equal(g.efekt, 5); assert.equal(g.ledKolor, '#00ff10'); assert.equal(g.nitro, '#ff00aa'); assert.equal(g.lakier, '#112233'); assert.ok(g.robot && g.kamuf === 24); assert.ok(rozpakuj(spakuj('Ola', 'sedan', c, false).slice(0, 15)), 'stara wersja gry też działa');
});
test('niższy bieg trzyma niższą prędkość', () => { let old = 0; for (const b of [1, 2, 3]) { const [w, c] = swiat('sport'); c.bieg = b; let v = 0; for (let i = 0; i < 6 / STEP; i++) { step(w, new Map([[0, { gas: true, steer: 0 }]])); v = Math.max(v, c.speed * 1.8); } assert.ok(v <= BIEGI[b] + 6, `bieg ${b}: ${v}`); assert.ok(v >= old, `bieg ${b}`); old = v; } });
test('robot burzy kamienicę, a gruz nie blokuje przejazdu', () => {
  const [w, c] = swiat('robot'); c.robot = true; const x = -20, z = 142; let b = budynekPrzy(x, z, 6); assert.ok(b, 'jest budynek'); let zawal = null;
  for (let i = 0; i < 60 && !zawal; i++) { rozwal(w, x, c.y + 5, z, 40, 6); zawal = w.events.splice(0).find(e => e.type === 'zawal'); } assert.ok(zawal, 'zawalił się'); const bx = zawal.b.box, X = (bx[0] + bx[1]) / 2, Z = (bx[2] + bx[3]) / 2; assert.notEqual(budynekPrzy(X, Z, 0)?.b, zawal.b); assert.equal(touch(X, Z, 1), null);
});
test('zwykłe auto nie strzela laserem, robot tak i musi odczekać', () => { const [w, c] = swiat('robot'); assert.equal(akcja(w, c, 'laser'), false); c.robot = true; assert.notEqual(akcja(w, c, 'laser'), false); assert.equal(akcja(w, c, 'laser'), false); jedz(w, {}, 0.5); assert.ok(c.promien, 'promień sięga celu'); });
