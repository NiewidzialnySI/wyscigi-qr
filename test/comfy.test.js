import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SLUP, skoraBudynku, pasySciany, wGalerii } from '../js/galerie-dane.js';

const d = JSON.parse(readFileSync(new URL('../miasto/1_3.json', import.meta.url)));
const budynki = d.b.map(b => ({ r: b[3].map((v, i) => v / 5 + (i % 2 ? 3000 : 1000)), h: b[0] / 5, parts: b[5] }));
budynki.forEach(b => skoraBudynku(b));

test('Comfy Park na Glinkach: oba budynki mają nowy wygląd i wysokość bez starego pomiaru', () => {
  const c = budynki.filter(b => b.skora === 'comfy');
  assert.deepEqual(c.map(b => b.r.length / 2).sort((a, b) => a - b), [6, 28]);
  for (const b of c) { assert.equal(b.h, 16); assert.equal(b.parts, undefined); }
});

test('Comfy Park: front ciemny, tył jasny', () => {
  const b = budynki.find(q => q.skora === 'comfy' && q.r.length > 20), sk = i => pasySciany(b, b.r[i * 2], b.r[i * 2 + 1])[0][0];
  for (const i of [0, 1, 4, 5, 6, 7, 8, 9]) assert.equal(sk(i), 'comfy');
  for (const i of [12, 13, 17, 27]) assert.equal(sk(i), 'comfytyl');
});

test('słup z szyldami stoi poza budynkami', () => {
  for (const { r } of budynki) { let w = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > SLUP.z !== r[j + 1] > SLUP.z && SLUP.x < (r[j] - r[i]) * (SLUP.z - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) w = !w; assert.ok(!w); }
});

test('kryte galerie nie mają drzwi sklepów na zewnątrz, sąsiednie domy tak', () => {
  const kwadrat = { skora: 'arkady', r: [0, 0, 0, 50, 50, 50, 50, 0], box: [0, 50, 0, 50] }, t = { builds: [kwadrat, { ...kwadrat, skora: undefined, r: [60, 0, 60, 50, 90, 50, 90, 0], box: [60, 90, 0, 50] }] };
  assert.ok(wGalerii(t, 51, 20)); assert.ok(wGalerii(t, 25, 25)); assert.ok(!wGalerii(t, 60, 20)); assert.ok(!wGalerii({ builds: [{ ...kwadrat, skora: 'rywal' }] }, 51, 20));
});
