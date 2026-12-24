import test from 'node:test';
import assert from 'node:assert/strict';
import { DROGOWE, MIJANIA, SWIATLA, lampy, nastepne } from '../js/swiatla.js';

test('przełącznik przechodzi przez wszystkie światła i wraca', () => { let s = MIJANIA; const bylo = new Set(); for (let i = 0; i < SWIATLA.length; i++) { bylo.add(s); s = nastepne(s); } assert.equal(bylo.size, SWIATLA.length); assert.equal(s, MIJANIA); assert.equal(nastepne(undefined), DROGOWE); });
test('zgaszone nic nie świecą, drogowe świecą mocniej niż mijania', () => { const z = lampy({ swiatla: 0, speed: 20 }, false, 1), m = lampy({ swiatla: MIJANIA, speed: 20 }, false, 1), d = lampy({ swiatla: DROGOWE, speed: 20 }, false, 1); assert.deepEqual([z.przod, z.tyl, z.plama], [0, 0, 0]); assert.ok(d.przod > m.przod && d.plama > m.plama && d.dlugie && !m.dlugie); assert.equal(lampy({ swiatla: MIJANIA, speed: 0 }, false, 0).plama, 0); });
test('stop świeci przy hamowaniu także przy zgaszonych światłach, a cofanie zapala białe lampy', () => { const h = lampy({ swiatla: 0, speed: 20 }, true, 0); assert.deepEqual([h.stop, h.cofania], [1, 0]); const c = lampy({ speed: -6 }, true, 0); assert.deepEqual([c.stop, c.cofania], [0, 1]); assert.equal(lampy({ speed: -6 }, false, 0, true).stop, 1); });
