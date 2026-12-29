import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MASZTY, MIEJSCA_Z, STADION } from '../js/zawisza-dane.js';
import { place } from '../js/miasto.js';

test('stadion Zawiszy stoi w prawdziwym miejscu przy Gdańskiej 163', () => {
  const [x, z] = place(53.145556, 18.020278); // Wikipedia/Wikidata
  assert.ok(Math.hypot(STADION.x - x, STADION.z - z) < 4);
  assert.deepEqual(STADION.boisko, [105, 68]);
  assert.equal(STADION.bieznaTorow, 9);
  assert.equal(STADION.pojemnosc, 20559);
});

test('kompleks ma cztery maszty i boisko treningowe poza jezdnią Gdańskiej', () => {
  assert.equal(MASZTY.length, 4);
  for (const [x, z] of MASZTY) assert.ok(Math.abs(x - STADION.x) > 120 && Math.abs(z - STADION.z) > 160);
  const boisko = MIEJSCA_Z.find(m => m[0] === 'Boisko treningowe');
  assert.ok(boisko[1] + 95 < 3030, 'boisko nie wchodzi na ul. Gdańską');
  assert.ok(MIEJSCA_Z.some(m => m[0] === 'Hotel Zawisza'));
});

test('model stadionu zgadza się ze zdjęciami: żółte sektory, dach Trybuny B na zachodzie', async () => {
  const { readFileSync } = await import('node:fs');
  const kod = readFileSync(new URL('../js/zawisza.js', import.meta.url), 'utf8');
  assert.match(kod, /#e8c832/, 'żółte siedziska sektorów, nie biały pas');
  assert.doesNotMatch(kod, /#e8edf2/, 'bez białego pasa siedzisk');
  assert.match(kod, /dachB.*sx - 150/s, 'dach nad Trybuną B po stronie zachodniej');
  assert.match(kod, /szklana ściana|szklaną ścianą/, 'szklana ściana za Trybuną A');
});
