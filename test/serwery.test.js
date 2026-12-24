import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX, PUBLICZNE, createCzat, createLista, czysc, czytajId, kodSerwera, noweId } from '../js/serwery.js';

const A = 'a'.repeat(16), id = noweId();
test('hasło: ten sam kod dla tego samego hasła, inny dla złego', async () => {
  const [a, b, zle, bez] = await Promise.all([kodSerwera(id, 'tajne'), kodSerwera(id, 'tajne'), kodSerwera(id, 'tajna'), kodSerwera(id)]);
  assert.deepEqual(a, b); assert.notEqual(a.v, zle.v); assert.notEqual(a.kod, zle.kod); assert.notEqual(a.kod, bez.kod); assert.match(a.v, /^[0-9a-f]{16}$/); assert.ok(!a.kod.includes(a.v)); assert.equal(bez.v, '');
  assert.notDeepEqual(await kodSerwera(noweId(), 'tajne'), a, 'ten sam wyraz na innym serwerze daje inny kod');
});
test('lista: publiczne są zawsze, własne znikają, a śmieci są odrzucane', () => {
  const l = createLista(); assert.equal(l.wszystkie().length, PUBLICZNE.length); l.przyjmij({ id: 'rynek', nazwa: 'Podróbka', v: 'a'.repeat(16), ile: 3 }, 0); assert.deepEqual([l.daj('rynek').nazwa, l.daj('rynek').ile, l.daj('rynek').v], ['Stary Rynek', 3, '']);
  l.przyjmij({ id, nazwa: 'Ekipa', v: 'b'.repeat(16), ile: 1 }, 0); l.przyjmij({ id, nazwa: 'Inna', v: '', ile: 2 }, 5); assert.deepEqual([l.daj(id).nazwa, l.daj(id).v, l.daj(id).ile], ['Ekipa', 'b'.repeat(16), 2]);
  for (const s of [null, 5, {}, { id: '../zly', nazwa: 'x', ile: 1 }, { id: noweId(), nazwa: ' \u202e ', ile: 1 }, { id: noweId(), nazwa: 'x', ile: MAX + 1 }, { id: noweId(), nazwa: 'x', ile: 1.5 }]) l.przyjmij(s, 5); assert.equal(l.wszystkie().length, PUBLICZNE.length + 1);
  l.sprzataj(30); assert.equal(l.daj(id), null); assert.equal(l.daj('rynek').ile, 0); assert.equal(czytajId('zly'), null);
});
test('czat: powtórki raz, zgubione dochodzą, limit u obu stron i wyciszanie', () => {
  const a = createCzat(), b = createCzat(); assert.deepEqual(a.napisz('  Cześć\n<b>wam</b> ', 0), ['Cześć <b>wam</b>', '']); a.napisz('druga', 1);
  assert.deepEqual(b.odbierz(A, a.wiadomosc(2).cz, 2), ['Cześć <b>wam</b>', 'druga']); assert.deepEqual(b.odbierz(A, a.wiadomosc(3).cz, 3), []); assert.deepEqual(a.wiadomosc(20), {});
  let n = 0; for (let i = 0; i < 20; i++) if (a.napisz('x', 30)[0]) n++; assert.equal(n, 5); assert.match(a.napisz('x', 30)[1], /Za szybko/);
  n = 0; for (let i = 100; i < 200; i++) n += b.odbierz(A, [[i, 'spam']], 40).length; assert.equal(n, 8);
  b.wyciszeni.add(A); assert.deepEqual(b.odbierz(A, [[300, 'nic']], 90), []); b.wyciszeni.delete(A); assert.deepEqual(b.odbierz(A, [[300, 'nic'], [301, 'jest'], ['x', 1], [302, {}]], 91), ['jest']); assert.deepEqual(b.odbierz(A, 'zle', 92), []);
});
test('czyszczenie tekstu', () => { assert.equal(czysc('a\u202eb\u0000c  d', 9), 'abc d'); assert.equal([...czysc('🚗'.repeat(20), 14)].length, 14); assert.equal(czysc(null, 5), ''); });
