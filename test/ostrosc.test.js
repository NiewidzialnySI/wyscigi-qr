import test from 'node:test';
import assert from 'node:assert/strict';
import { NAJMNIEJ, START, makeOstrosc } from '../js/ostrosc.js';

/** Udawany telefon: klatka trwa tyle, ile wolniejsza z części: procesor albo karta (zależna od liczby pikseli), z lekkim drganiem i przycięciami przy doczytywaniu miasta. */
function jazda(o, sek, { cpu, gpu = 0, min = 16.7, zacina = 0 }) {
  let t = 0, i = 0, s = o.skala(); const skale = []; while (t < sek * 1000) { const ms = Math.max(min, cpu, gpu * (s / START) ** 2) * (0.97 + (i * 37 % 11) / 180) + (zacina && i % zacina === 0 ? 45 : 0); s = o.klatka(ms); skale.push([t, s]); t += ms; i++; } return skale;
}
const udzial = (l, f) => l.filter(q => f(q[1])).length / l.length;

test('wolny procesor nie rozmywa obrazu, bo mniejszy obraz nic by nie dał', () => {
  const o = makeOstrosc(), l = jazda(o, 180, { cpu: 48, gpu: 20 }); assert.ok(udzial(l, s => s >= START) > 0.95); assert.ok(l.at(-1)[1] >= START);
});
test('przycięcia przy doczytywaniu miasta nie zmieniają ostrości', () => {
  const l = jazda(makeOstrosc(), 120, { cpu: 30, gpu: 20, zacina: 6 }); assert.ok(l.every(q => q[1] >= START));
});
test('słaba karta dostaje mniejszy obraz, ale nie poniżej granicy', () => {
  const l = jazda(makeOstrosc(), 60, { cpu: 12, gpu: 55 }); assert.ok(l.at(-1)[1] < START); assert.ok(l.every(q => q[1] >= NAJMNIEJ));
});
test('po chwilowym spowolnieniu obraz wraca do pełnej ostrości, także przy stałych 30 klatkach', () => {
  const o = makeOstrosc(); jazda(o, 30, { cpu: 12, gpu: 55 }); assert.ok(o.skala() < START); jazda(o, 120, { cpu: 12, gpu: 15, min: 33.3 }); assert.ok(o.skala() >= START - 1e-9);
});
test('mocny telefon dochodzi do pełnej rozdzielczości i na niej zostaje', () => {
  const l = jazda(makeOstrosc(), 60, { cpu: 8, gpu: 7 }); assert.equal(l.at(-1)[1], 1);
});
