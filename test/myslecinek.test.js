import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MIEJSCA_M, WYBIEGI, ZWIERZETA, pozycjaZwierzecia } from '../js/myslecinek-dane.js';

test('Myślęcinek: kluczowe miejsca parku są na mapie', () => {
  const nazwy = MIEJSCA_M.map(m => m[0]);
  for (const n of ['Ogród Zoologiczny', 'Polana Różopole', 'Jezioro Myślęcińskie', 'Plaża i wakepark', 'Alpinarium', 'Zaginiony Świat']) assert.ok(nazwy.includes(n), n);
});

test('zoo: zwierzęta spacerują wewnątrz swoich wybiegów', () => {
  assert.ok(ZWIERZETA.length >= 15);
  for (const z of ZWIERZETA) {
    const [, cx, cz, hw, hd] = WYBIEGI[z[1]];
    for (let t = 0; t < 240; t += 7) {
      const [x, zz, a] = pozycjaZwierzecia(z, t);
      assert.ok(Math.abs(x - cx) <= hw - 8, `${z[0]} x=${x} poza wybiegiem`);
      assert.ok(Math.abs(zz - cz) <= hd - 6, `${z[0]} z=${zz} poza wybiegiem`);
      assert.ok(Number.isFinite(a));
    }
  }
});

test('zoo: są żubry, niedźwiedzie, wilki i rysie jak w prawdziwym ogrodzie', () => {
  const gatunki = new Set(ZWIERZETA.map(z => z[0]));
  for (const g of ['zubr', 'niedzwiedz', 'wilk', 'rys', 'jelen', 'los']) assert.ok(gatunki.has(g), g);
});
