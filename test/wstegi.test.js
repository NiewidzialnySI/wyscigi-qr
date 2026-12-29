// Wstęgi ścieżek i chodników: łączenia na zakrętach bez dziur, zaokrąglone końce,
// łączniki między urwanymi końcówkami tylko tam, gdzie środek jest wolny.
import test from 'node:test'; import assert from 'node:assert/strict';
import { laczniki, wstega } from '../js/wstegi.js';

const pole = q => { let s = 0; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; };

test('zakręt wstęgi ma wspólne narożniki sąsiednich odcinków, bez dziury i kolca', () => {
  const q = wstega([[0, 0, 40, 0, 40, 40]], 0, 4.5);
  const odcinki = q.filter(p => p.length === 4);
  assert.equal(odcinki.length, 2);
  // wspólna krawędź na zakręcie: te same dwa punkty w obu czworokątach
  const wspolne = odcinki[0].filter(p => odcinki[1].some(r => Math.hypot(p[0] - r[0], p[1] - r[1]) < 1e-9));
  assert.equal(wspolne.length, 2);
  // narożnik zewnętrzny nie wystaje dalej niż przekątna połowy szerokości
  for (const p of wspolne) assert.ok(Math.hypot(p[0] - 40, p[1]) < 4.5, JSON.stringify(p));
});

test('ostry zakręt jest ścięty, a nie wydłużony w kolec', () => {
  const q = wstega([[0, 0, 40, 0, 8, 6]], 0, 4.5);
  for (const p of q.flat().filter(p => p[0] > 30)) assert.ok(Math.hypot(p[0] - 40, p[1]) < 8, JSON.stringify(p));
});

test('końce wstęgi są zaokrąglone wachlarzem poza ostatni punkt łamanej', () => {
  const q = wstega([[0, 0, 40, 0]], 0, 4.5);
  const wachlarze = q.filter(p => p.length === 3);
  assert.equal(wachlarze.length, 10);
  assert.ok(q.flat().some(p => p[0] < -2), 'koniec wystaje za początek łamanej');
  assert.ok(q.flat().some(p => p[0] > 42), 'koniec wystaje za koniec łamanej');
  const razem = q.reduce((s, p) => s + pole(p), 0);
  assert.ok(razem > 40 * 4.5 && razem < 40 * 4.5 + 20, `pole ${razem}`);
});

test('kreski oznaczeń zostają kreskami, bez zaokrągleń', () => {
  const q = wstega([[0, 0, 40, 0]], 0, 0.16, 2.4);
  assert.ok(q.length > 5 && q.every(p => p.length === 4));
  assert.ok(q.flat().every(p => p[0] >= -0.01 && p[0] <= 40.01));
});

test('łączniki spinają tylko wzajemnie najbliższe końcówki na wolnym środku', () => {
  const konce = [[0, 0], [8, 0], [100, 0], [108, 0], [200, 0], [240, 0]];
  const lac = laczniki(konce, (x) => x < 50);
  assert.deepEqual(lac, [[0, 0, 8, 0]]);
});

test('łącznik nie powstaje przez przeszkodę ani na dużą odległość', () => {
  assert.deepEqual(laczniki([[0, 0], [10, 0]], () => false), []);
  assert.deepEqual(laczniki([[0, 0], [30, 0]], () => true), []);
  assert.deepEqual(laczniki([[0, 0], [0.5, 0]], () => true), []);
});
