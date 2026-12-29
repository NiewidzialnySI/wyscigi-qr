import test from 'node:test'; import assert from 'node:assert/strict';
import { AUTA, KATEGORIE, filtrujAuta, kategoria, nextAuto, prevAuto } from '../js/auta.js';

test('każdy pojazd ma kategorię z listy galerii', () => {
  for (const a of AUTA) assert.ok(KATEGORIE.includes(kategoria(a)), a.id);
  assert.equal(kategoria(AUTA.find(a => a.id === 'dron')), 'Specjalne');
  assert.equal(kategoria(AUTA.find(a => a.id === 'policja')), 'Służbowe');
  assert.equal(kategoria(AUTA.find(a => a.id === 'sport')), 'Sportowe');
});

test('wyszukiwarka galerii działa też bez polskich znaków', () => {
  assert.deepEqual(filtrujAuta('straz').map(a => a.id), ['straz']);
  assert.deepEqual(filtrujAuta('TEREN').map(a => a.id), ['terenowka']);
  assert.ok(filtrujAuta('', 'Sportowe').every(a => a.kmh >= 190));
  assert.equal(filtrujAuta('nieistniejace').length, 0);
});

test('poprzedni i następny pojazd są swoimi odwrotnościami', () => {
  for (const a of AUTA) assert.equal(prevAuto(nextAuto(a.id)), a.id);
});
