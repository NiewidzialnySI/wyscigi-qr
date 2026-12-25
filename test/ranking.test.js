import test from 'node:test';
import assert from 'node:assert/strict';
import { PROBA, SKLAD, START, czytajProfil, czytajSklad, czytajSzuka, czytajWizytowke, dobierz, kodMeczu, mojMecz, para, poMeczu, poznaj, punktyChowany, punktyWyscigu, tabela } from '../js/ranking.js';

const ID = n => n.toString(16).padStart(16, '0'), nowe = () => ID(99);
test('pięć pierwszych gier szybko ustala poziom, potem zmiany są małe', () => {
  let r = { p: START, n: 0 }; for (let i = 0; i < PROBA; i++) r = poMeczu(r, [{ p: START, s: 1 }]); assert.equal(r.n, PROBA); assert.ok(r.p > 1200, `po pięciu wygranych ${r.p}`);
  const d = poMeczu({ p: 1000, n: 9 }, [{ p: 1000, s: 1 }]).p - 1000; assert.equal(d, 24); assert.ok(poMeczu({ p: 1000, n: 9 }, [{ p: 1300, s: 1 }]).p > 1024, 'wygrana z lepszym daje więcej'); assert.ok(poMeczu({ p: 1300, n: 9 }, [{ p: 1000, s: 0 }]).p < 1276, 'przegrana ze słabszym kosztuje więcej');
  assert.equal(poMeczu({ p: 1000, n: 9 }, [{ p: 1000, s: 1 }, { p: 1000, s: 0 }]).p, 1000); assert.deepEqual(poMeczu({ p: 1000, n: 9 }, []), { p: 1000, n: 9 }); assert.equal(poMeczu({ p: 100, n: 0 }, [{ p: 100, s: 0 }]).p, 100);
});
test('wynik pary jest zgodny po obu stronach', () => {
  const W = [{ finish: 50, progress: 9 }, { finish: 60, progress: 9 }, { finish: null, progress: 5 }, { finish: null, progress: 3 }], C = [{ rola: 's' }, { rola: 'c', zlapany: null }, { rola: 'z', zlapany: 90 }, { rola: 'z', zlapany: 120 }];
  for (const [gra, L] of [['wyscig', W], ['chowany', C]]) for (const a of L) for (const b of L) if (a !== b) assert.equal(para(gra, a, b) + para(gra, b, a), 1);
  assert.equal(para('wyscig', W[0], W[1]), 1); assert.equal(para('wyscig', W[1], W[2]), 1); assert.equal(para('wyscig', W[2], W[3]), 1); assert.equal(para('chowany', C[0], C[1]), 0); assert.equal(para('chowany', C[0], C[2]), 1); assert.equal(para('chowany', C[3], C[2]), 1);
  assert.equal(para('wyscig', W[3], { ...W[2], uciekl: true }), 1); assert.equal(para('wyscig', W[1], { ...W[0], uciekl: true }), 0, 'kto dojechał i wyszedł, dalej jest pierwszy');
});
test('punkty: za miejsce, za znalezionych i za czas w ukryciu', () => {
  const l = [{ finish: 50 }, { finish: 55, bot: true }, { finish: null }]; assert.deepEqual(l.map((_, i) => punktyWyscigu(i, l)), [50, 40, 5]);
  const s = { rola: 's' }, c = { rola: 'c' }, z = { rola: 'z', zlapany: 60 + 90 }, W = [s, c, z]; assert.equal(punktyChowany(s, W, 240, 3), 55); assert.equal(punktyChowany(c, W, 240, 3), 100); assert.equal(punktyChowany(z, W, 240, 3), 40); assert.equal(punktyChowany(c, W, 61, 3), 10, 'przerwana runda nie daje pełnych punktów');
});
test('dobieranie: podobni razem, po minucie z kimkolwiek, a mecz ogłasza jedna osoba', () => {
  const q = (n, p, t) => ({ id: ID(n), p, t }), L = [q(1, 1000, 9), q(2, 1500, 8), q(3, 1040, 7), q(4, 1450, 6)]; assert.deepEqual(dobierz(L).map(g => g.map(k => k.id)), [[ID(1), ID(3)], [ID(2), ID(4)]]);
  assert.deepEqual(mojMecz(ID(1), L), [ID(1), ID(3)]); assert.equal(mojMecz(ID(3), L), null); assert.equal(mojMecz(ID(1), [L[0], L[1]]), null, 'za duża różnica'); assert.deepEqual(mojMecz(ID(1), [q(1, 1000, 61), L[1]]), [ID(1), ID(2)]); assert.equal(mojMecz(ID(1), [L[0], q(3, 1000, 1)]), null, 'chwila na resztę');
  const duzo = Array.from({ length: 8 }, (_, i) => q(i + 1, 1000, 20 - i)); assert.deepEqual(dobierz(duzo).map(g => g.length), [SKLAD, 2]); assert.equal(kodMeczu([ID(1), ID(2)]), kodMeczu([ID(2), ID(1)]));
});
test('złe dane z sieci i z pamięci są odrzucane', () => {
  assert.deepEqual(czytajSzuka(['wyscig', 1000, 3]), { gra: 'wyscig', p: 1000, t: 3 }); for (const x of [null, ['toString', 1000, 3], ['wyscig', NaN, 3], ['wyscig', 1e9, 3], ['wyscig', 1000, -1]]) assert.equal(czytajSzuka(x), null);
  assert.ok(czytajSklad(['chowany', [ID(1), ID(2)]])); for (const x of [['chowany', [ID(1)]], ['chowany', [ID(1), ID(1)]], ['chowany', ['x', ID(1)]], ['zly', [ID(1), ID(2)]]]) assert.equal(czytajSklad(x), null);
  assert.equal(czytajWizytowke([ID(1), 1000.5, 2]), null); assert.equal(czytajWizytowke(['<b>', 1000, 2]), null);
  for (const t of [null, 'nie json', '5', '{"pkt":-3,"rank":{"wyscig":{"p":"x"}},"znani":[null,{}],"trwa":{"gra":"x"}}']) { const p = czytajProfil(t, nowe); assert.deepEqual([p.id, p.pkt, p.rank.wyscig, p.znani, p.trwa], [ID(99), 0, { p: START, n: 0 }, [], null]); }
});
test('ranking graczy: od najlepszego, a bez pięciu gier na końcu', () => {
  const p = czytajProfil(null, nowe); p.rank.wyscig = { p: 1100, n: 7 }; poznaj(p, { id: ID(1), gra: 'wyscig', imie: 'Ala', p: 1200, n: 9 }); poznaj(p, { id: ID(2), gra: 'wyscig', imie: 'Bartek', p: 1400, n: 1 }); poznaj(p, { id: ID(1), gra: 'wyscig', imie: 'Ala', p: 1050, n: 10 });
  assert.deepEqual(tabela(p, 'wyscig', 'Ja').map(z => z.imie), ['Ja', 'Ala', 'Bartek']); assert.equal(tabela(p, 'chowany', 'Ja').length, 1); assert.deepEqual(czytajProfil(JSON.stringify(p), nowe), p);
});
