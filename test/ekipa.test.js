import test from 'node:test';
import assert from 'node:assert/strict';
import { createEkipa, czytajKod, nowyKod, rozpakuj, spakuj } from '../js/ekipa.js';

const car = (x, vx = 0) => ({ x, y: 1, z: 5, a: 0, vx, vy: 0, vz: 0, pitch: 0, roll: 0, steer: 0.5, dmg: 0.1, slip: 0, air: true, wings: true, boost: 2, spin: 0, fuse: 0, drift: 0 });
const A = 'a'.repeat(16), B = 'b'.repeat(16);
test('kod pokoju', () => { assert.equal(czytajKod(nowyKod()).length, 6); assert.equal(czytajKod(' ABC-def '), 'abcdef'); assert.equal(czytajKod('abc'), null); assert.equal(czytajKod('abc<b>'), null); });
test('stan auta przechodzi przez sieć, a śmieci są odrzucane', () => {
  const s = rozpakuj(JSON.parse(JSON.stringify(spakuj('Ola', 'sedan', car(10), true)))); assert.ok(s.wings && s.air && s.boost && s.braking); assert.equal(s.auto, 'sedan');
  const t = spakuj('Ola', 'sedan', car(10)); t[2] = 'x'; assert.equal(rozpakuj(t), null); assert.equal(rozpakuj(null), null); assert.equal(rozpakuj(spakuj('Ola', '../zly', car(1))).auto, 'rc');
});
test('cudze auto jedzie płynnie między wiadomościami, a cisza je usuwa', () => {
  const e = createEkipa(); assert.equal(e.przyjmij({ id: A, n: 1, imie: 'Ola', g: [spakuj('Ola', 'sedan', car(0, 50))] }, 0), 'Ola'); assert.equal(e.przyjmij({ id: A, n: 1, imie: 'Ola', g: [] }, 0), null); const g = [...e.goscie.values()][0]; let old = 0;
  for (let i = 1; i <= 60; i++) { const t = i / 60; if (i % 6 === 0) e.przyjmij({ id: A, n: 1 + i, imie: 'Ola', g: [spakuj('Ola', 'sedan', car(50 * (t - 0.08), 50))] }, t); e.krok(1 / 60, t); assert.ok(g.car.x > old - 0.01 && g.car.x - old < 2, `skok ${g.car.x - old}`); old = g.car.x; }
  assert.ok(Math.abs(old - 50) < 8, `pozycja ${old}`); assert.equal(e.kolejnosc(B), 1); assert.deepEqual(e.sprzataj(20), [[A, 'Ola']]); assert.equal(e.goscie.size, 0);
});
test('wyjście i ponowne dane', () => { const e = createEkipa(); e.przyjmij({ id: A, n: 1, g: [spakuj('A', 'rc', car(0))] }, 0); e.przyjmij({ id: A, n: 2, g: [], pa: 1 }, 1); assert.equal(e.ludzie.size + e.goscie.size, 0); assert.equal(e.przyjmij({ id: 'zly', n: 1, g: [] }, 1), null); });
