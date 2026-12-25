import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FREE } from '../js/tracks.js';
import { SKALA, auto } from '../js/auta.js';
import { grunt, height, inBuilding, inWater, loadBrzegi, loadTerrain, loadThings, loadTile } from '../js/miasto.js';
import { STEP, createCar, createWorld, step } from '../js/sim.js';
import { createWspolny } from '../js/wspolny.js';
import { createTraffic, loadDrogi } from '../js/ulica.js';
import { CHOWAJACY, ETAPY, FINAL, STREFA, UKRYJ, czytajDane, dotyka, etap, faza, granica, kryjowki, losuj, nowyStan, radar, RADAR, rozpakujStan, slad, spakujStan, strzel, stygnie, trafiony, trzymaj, wCelu, widac, BRON } from '../js/chowany.js';

const read = k => JSON.parse(readFileSync(new URL(`../miasto/${k}.json`, import.meta.url)));
{ const b = readFileSync(new URL('../miasto/teren-lekki.bin', import.meta.url)); await loadTerrain(async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); await loadThings(async () => read('obiekty')); await loadBrzegi(async () => read('brzegi')); for (let i = -2; i < 2; i++) for (let j = -2; j < 2; j++) await loadTile(i, j, async k => read(k)); }
const wolneAuto = (x, z, a = 0) => Object.assign(createCar(FREE, 0, null, { x, z, a }), { skala: SKALA, y: height(x, z) });

test('runda: chowanie, szukanie, finał i koniec, a pojazdy przychodzą po kolei', () => {
  assert.equal(faza(0, 5), 'ukryj'); assert.equal(faza(UKRYJ, 5), 'szukaj'); assert.equal(faza(UKRYJ + 300 * FINAL + 1, 5), 'final'); assert.equal(faza(UKRYJ + 300, 5), 'koniec');
  assert.equal(etap(0, 5), 0); for (const [i, e] of ETAPY.entries()) { assert.equal(etap(UKRYJ + 300 * e.od + 0.01, 5), i); assert.ok(auto(e.id).id === e.id); } for (const id of CHOWAJACY) assert.equal(auto(id).id, id);
});
test('podpowiedź zawsze obejmuje kryjówkę, maleje, a mniejsze koło mieści się w większym', () => {
  assert.equal(slad(7, 'a0', 10, 20, UKRYJ - 1, 5), null); assert.ok(slad(7, 'a0', 10, 20, UKRYJ + 1, 5).r < 250); let was = null;
  for (let t = UKRYJ; t < UKRYJ + 300; t += 3) { const s = slad(7, 'a0', 10, 20, t, 5); assert.ok(Math.hypot(s.x - 10, s.z - 20) < s.r); if (was) { assert.ok(s.r <= was.r); assert.ok(Math.hypot(s.x - was.x, s.z - was.z) + s.r <= was.r + 1e-6); } was = s; } assert.ok(was.r < 60);
});
test('pierwsze trafienie spowalnia, drugie łapie; za późne drugie zaczyna od nowa; dotknięcie łapie od razu', () => {
  const c = wolneAuto(-20, 110); let s = nowyStan('c'); assert.equal(trafiony(s, c, 10), false); assert.ok(c.jam > 0); assert.equal(trafiony(s, c, 30), false); assert.equal(trafiony(s, c, 33), true); assert.equal(s.rola, 'z'); assert.equal(s.zlapany, 33); assert.equal(trafiony(s, c, 34), false);
  s = nowyStan('c'); assert.equal(trafiony(s, c, 5, 2), true);
});
test('celowanie pomaga tylko przy widocznym celu, nie przez ściany', () => {
  let mur = null; for (let x = -400; x < 400 && !mur; x += 7) for (let z = -400; z < 400 && !mur; z += 7) if (inBuilding(x, z) && !inBuilding(x - 40, z) && !inBuilding(x + 40, z) && !inWater(x - 40, z) && !inWater(x + 40, z) && Math.abs(height(x - 40, z) - height(x + 40, z)) < 2) mur = [x, z];
  const [x, z] = mur, a = wolneAuto(x - 40, z), b = wolneAuto(x + 40, z), obok = wolneAuto(x - 36, z); assert.equal(widac(a, b), false); assert.equal(widac(a, obok), true);
  assert.equal(wCelu(a, [{ klucz: 'b', car: b }], BRON.siatka, 1.8), null); assert.equal(wCelu(a, [{ klucz: 'b', car: b }, { klucz: 'o', car: obok }], BRON.siatka, 1.8).klucz, 'o'); a.a = Math.PI; assert.equal(wCelu(a, [{ klucz: 'o', car: obok }], BRON.siatka, 1.8), null, 'cel za plecami');
});
test('broń ma przerwy i po kilku pudłach się przegrzewa', () => {
  const s = nowyStan('s'), c = wolneAuto(-20, 110); assert.ok(strzel(s, c, [], 'policja', 'siatka')); assert.equal(strzel(s, c, [], 'policja', 'siatka'), null, 'przerwa'); let n = 1; for (let t = 0; t < 6 && !s.zar; t += STEP) { stygnie(s, STEP); if (strzel(s, c, [], 'policja', 'siatka')) n++; } assert.ok(s.zar && n >= 3 && n <= 8, `pudła: ${n}`); for (let t = 0; t < 3.5; t += STEP) stygnie(s, STEP); assert.equal(s.zar, false);
});
test('schowane auto stoi w miejscu, nawet gdy gracz wciska gaz, a w finale rusza', () => {
  const w = createWorld(FREE, 1, () => 0.5), c = wolneAuto(-20, 110), s = nowyStan('c'); w.cars.push(c); const krok = (stoj, t) => { for (let i = 0; i < t / STEP; i++) { step(w, new Map([[0, stoj || s.trzyma ? {} : { gas: true }]])); trzymaj(s, c, stoj, STEP); } };
  krok(false, 1); assert.ok(c.speed > 8); krok(true, 2); const { x, z } = c; assert.ok(s.trzyma); c.vx = 30; krok(true, 2); assert.deepEqual([c.x, c.z], [x, z]); krok(false, 1); assert.ok(Math.hypot(c.x - x, c.z - z) > 3);
});
test('granica strefy zawraca auto', () => { const c = wolneAuto(STREFA + 3, 0); c.vx = 40; assert.equal(granica({ x: 0, z: 0 }, c), true); assert.ok(Math.hypot(c.x, c.z) <= STREFA + 1e-6 && c.vx < 0); assert.equal(granica({ x: 0, z: 0 }, c), false); });
test('boty chowają się w strefie, poza budynkami i osobno', () => {
  let z = 5; const rng = () => (z = (z * 16807) % 2147483647) / 2147483647, k = kryjowki(4, 0, 0, rng); assert.equal(k.length, 4);
  for (const m of k) { assert.ok(!inBuilding(m.x, m.z)); assert.ok(Math.hypot(m.x, m.z) < STREFA); if (inWater(m.x, m.z)) assert.ok(Math.abs(m.y - grunt(m.x, m.z, m.y)) < 0.5); for (const o of k) if (o !== m) assert.ok(Math.hypot(o.x - m.x, o.z - m.z) > 80); }
});
test('dotknięcie: tylko z bliska i na tej samej wysokości', () => { const a = wolneAuto(-20, 110), b = wolneAuto(-17, 110); assert.ok(dotyka(a, b)); b.y += 8; assert.ok(!dotyka(a, b)); });
test('szukający nie powtarza się dwa razy z rzędu', () => { for (let i = 0; i < 20; i++) assert.notEqual(losuj(['a', 'b', 'c'], 'b'), 'b'); assert.equal(losuj(['a'], 'a'), 'a'); });
test('stan przechodzi przez sieć, a zła treść jest odrzucana', () => {
  const s = nowyStan('z'); s.zlapany = 71.26; s.strzal = [3, 1.234, 5, 6]; const d = rozpakujStan(JSON.parse(JSON.stringify(spakujStan(9, [s], new Map([['ab0', 2]])))), 9); assert.deepEqual(d, { trafienia: [['ab0', 2]], auta: [{ rola: 'z', zlapany: 71.3, strzal: [3, 1.2, 5, 6] }] });
  assert.equal(rozpakujStan([8, [], []], 9), null); assert.equal(rozpakujStan('x', 9), null); assert.deepEqual(rozpakujStan([9, [['a', 'b'], 4], [['q', 1, 1, 1, 1, 1], null]], 9), { trafienia: [], auta: [null, null] });
  const id = '0123456789abcdef'; assert.deepEqual(czytajDane([10, 20, id, 0.5]), { x: 10, z: 20, kto: id, los: 0.5 }); for (const zle of [null, [1, 2, 'x', 0.5], [NaN, 2, id, 0.5], [1, 2, id, 1], [1e9, 2, id, 0]]) assert.equal(czytajDane(zle), null);
});
test('start w pokoju przekazuje ustawienia Chowanego', () => {
  const A = createWspolny('a'), B = createWspolny('b'), w = A.zacznij('chowany', 5, 0, [1, 2, 'k', 0.3]); A.gotow(w.nr); assert.equal(B.odbierz('a', JSON.parse(JSON.stringify(A.wiadomosc(0))), 0, true), 'nowy'); assert.deepEqual(B.stan().dane, [1, 2, 'k', 0.3]); assert.equal(B.stan().tor, 'chowany');
});
test('auta z miasta zjeżdżają radiowozowi na sygnale', async () => {
  await loadDrogi(async () => read('drogi')); let z = 11; const rng = () => (z = (z * 16807) % 2147483647) / 2147483647, T = createTraffic(rng, 40), daleko = { x: 0, y: height(0, 0), z: 0, a: 0, vx: 0, vz: 0, speed: 0, skala: 1 }; for (let i = 0; i < 900; i++) T.step(STEP, i * STEP, [daleko]);
  const c = T.cars.find(q => !q.wreck && !q.kind.skuter && q.v > 8 && q.shift < 0.5 && q.path.length > 20); assert.ok(c); const P = { ...daleko, sygnal: true }; for (let i = 0; i < 180; i++) { Object.assign(P, { x: c.x - Math.cos(c.a) * 30, z: c.z - Math.sin(c.a) * 30, y: c.y, a: c.a }); T.step(STEP, 15 + i * STEP, [P]); } assert.ok(c.shift > 2, `odsunięcie ${c.shift}`); assert.ok(c.v < 10.5, `prędkość ${c.v}`);
});

test('radar pokazuje auto dopiero po przejściu promienia, tylko w zasięgu, i punkt gaśnie', () => {
  const c = { x: 0, z: 0 }, blisko = { klucz: 'a', car: { x: 0, y: 500, z: 100 } }, daleko = { klucz: 'b', car: { x: 0, y: 500, z: RADAR.zasieg + 20 } }, pam = new Map(); let razy = 0, ile = 0; // auto na południe, czyli ćwierć obrotu
  assert.equal(radar(c, [blisko, daleko], 0, pam).punkty.length, 0);
  for (let t = 0.05; t < RADAR.obieg * 2; t += 0.05) { const o = radar(c, [blisko, daleko], t, pam); razy += o.nowe.length; ile = Math.max(ile, o.punkty.length); if (t < RADAR.obieg * 0.24) assert.equal(o.punkty.length, 0); assert.ok(!o.nowe.includes('b')); }
  assert.equal(razy, 2); assert.equal(ile, 1);
});
test('działko drona strzela tam, gdzie patrzy gracz', () => {
  const c = { x: 0, y: 500, z: 0, a: 0, oko: Math.PI / 2, okoP: 0, hop: 20 }, przed = { car: { x: 60, y: 500, z: 0 } }, bok = { car: { x: 0, y: 500, z: 60 } };
  assert.equal(wCelu(c, [przed, bok], BRON.dzialko, 0.4, true), bok); assert.equal(wCelu({ ...c, oko: 0 }, [przed, bok], BRON.dzialko, 0.4, true), przed);
});
