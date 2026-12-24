// Gładkość jazdy: auta z miasta, autopilot i boty nie skaczą, nie obracają się w miejscu, nie szarpią kierownicą ani pedałami.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { loadTerrain, loadThings } from '../js/miasto.js';
import { createTraffic, lane, lanes, drogi, loadDrogi, naTorze } from '../js/ulica.js';
import { autopilot, punkt, sledz, wyznacz } from '../js/nawigacja.js';
import { FREE, TRACKS } from '../js/tracks.js'; import { STEP, createCar, createWorld, step } from '../js/sim.js'; import { auto } from '../js/auta.js';
const file = f => JSON.parse(readFileSync(new URL(`../miasto/${f}.json`, import.meta.url), 'utf8')), wrap = d => Math.atan2(Math.sin(d), Math.cos(d));
const b = readFileSync(new URL('../miasto/teren-lekki.bin', import.meta.url)); await loadTerrain(async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); await loadThings(async () => file('obiekty')); await loadDrogi(async () => file('drogi'));
const rnd = s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, proc = (a, u) => a.sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * u))] ?? 0;
for (const [nazwa, x, z, ziarno] of [['Stary Rynek', 0, 0, 7], ['Rondo Jagiellonów', 1000, -60, 42], ['Unilever', -4500, -2900, 7], ['Fordon', 22276, -5935, 42]]) test(`auta z miasta jadą gładko: ${nazwa}`, t => {
  const T = createTraffic(rnd(ziarno)), me = { x, z, y: -99, vx: 0, vz: 0, a: 0 }, L = new Map(), obr = [], skokObr = [], bok = [], rozjazd = []; let s = 0, stoi = 0, zmiany = 0, nagle = 0;
  for (let i = 0; i < 60 * 75; i++) {
    T.step(STEP, i * STEP, [me]); T.events.length = 0;
    for (const c of T.cars) {
      if (c.wreck) { L.delete(c.id); continue; } assert.ok([c.x, c.y, c.z, c.a, c.v, c.shift].every(Number.isFinite)); const p = L.get(c.id), d = p && Math.hypot(c.x - p.x, c.z - p.z), w = p ? wrap(c.a - p.a) / STEP : 0; let ruch = null, znak = p?.znak ?? 0, ham = p?.ham ?? false;
      if (p) {
        s += STEP; assert.ok(d <= Math.max(c.v, p.v) * STEP * 1.35 + 0.02, `skok ${d.toFixed(2)} przy ${c.v.toFixed(1)}`); obr.push(Math.abs(w)); if (p.w !== null) skokObr.push(Math.abs(w - p.w) / STEP);
        if (c.v === 0 && p.v === 0) { stoi++; assert.ok(d < 1e-6 && Math.abs(w) < 1e-6 && c.shift === p.shift, 'stojące auto się przesuwa albo obraca'); }
        if (c.v > 2) { ruch = Math.atan2(c.z - p.z, c.x - p.x); rozjazd.push(Math.abs(wrap(ruch - c.a))); bok.push(c.v * Math.abs(w)); }
        const a = (c.v - p.v) / STEP, q = a > 0.8 ? 1 : a < -0.8 ? -1 : 0; if (q && q !== znak) { if (znak) zmiany++; znak = q; } if (a < -15 && !ham) { nagle++; ham = true; } else if (a > -5) ham = false;
      }
      L.set(c.id, { x: c.x, z: c.z, a: c.a, v: c.v, shift: c.shift, w: p ? w : null, znak, ham });
    }
  }
  const min = s / 60, wynik = { obrot: proc(obr, 0.999), skokObrotu: proc(skokObr, 0.99), rozjazd: proc(rozjazd, 0.99), bok: proc(bok, 0.99), 'gaz-hamulec/min': zmiany / min, 'nagłe/min': nagle / min }; t.diagnostic(Object.entries(wynik).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(', '));
  assert.ok(stoi > 0); assert.ok(wynik.obrot < 1.3, 'za szybki obrót'); assert.ok(wynik.skokObrotu < 3, 'szarpnięcia kierownicą'); assert.ok(wynik.rozjazd < 0.33, 'jedzie bokiem'); assert.ok(wynik.bok < 9, 'za szybko w zakręcie'); assert.ok(wynik['gaz-hamulec/min'] < 14, 'szarpie gazem'); assert.ok(wynik['nagłe/min'] < 0.6, 'nagłe hamowania');
});
test('tory są gładkie: bez pętli, cofnięć i ostrych załamań', () => {
  let pkt = 0, ostre = 0; for (const [x, z, s] of [[0, 0, 3], [1000, -60, 5], [22276, -5935, 9]]) { const T = createTraffic(rnd(s)); T.step(STEP, 0, [{ x, z, y: -99, vx: 0, vz: 0, a: 0 }]); for (const c of T.cars) for (let i = 1; i + 1 < c.path.length; i++) { const [a, b, d] = [c.path[i - 1], c.path[i], c.path[i + 1]], k = Math.abs(wrap(Math.atan2(d[1] - b[1], d[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]))); pkt++; assert.ok(k < 1.2, `załamanie ${k}`); if (k > 0.35) ostre++; assert.ok(b[2] > a[2]); } }
  assert.ok(pkt > 3000 && ostre / pkt < 0.004, `${ostre}/${pkt}`);
  let n = 0, tyl = 0; for (const e of drogi().edges) for (const d of e.one ? [1] : [1, -1]) for (let k = 0; k < lanes(e); k++) { const l = lane(e, d, k); for (let i = 2; i < l.length; i++) { n++; if (Math.abs(wrap(Math.atan2(l[i][1] - l[i - 1][1], l[i][0] - l[i - 1][0]) - Math.atan2(l[i - 1][1] - l[i - 2][1], l[i - 1][0] - l[i - 2][0]))) > 2.4) tyl++; } } assert.ok(tyl / n < 0.001, `cofnięcia pasa ${tyl}/${n}`);
  const P = [[0, 0, 0, 5, 0], [2, 0, 2, 5, 0], [4, 0, 4, 5, 0], [6, 0, 6, 5, 0]]; for (const s of [0.3, 1, 2.5, 4, 5.7]) assert.ok(Math.abs(naTorze(P, s).x - s) < 1e-9);
});
test('autopilot nie pulsuje pedałami i nie szarpie kierownicą', t => {
  const T = wyznacz({ x: 22276, z: -5935 }, { x: 20500, z: -6500 }), w = createWorld(FREE, Infinity, rnd(7)), c = createCar(FREE, 0, null, punkt(T, 0)); c.spec = auto('sedan').spec; c.skala = 1; c.bieg = 0; w.cars.push(c); let czas = 0, zm = 0, lp = '', st = 0, zn = 0, ls = 0, maks = 0;
  while (!T.koniec && czas < 200) { const i = autopilot(T, c, w, czas, STEP); step(w, new Map([[0, i]])); w.events.length = 0; sledz(T, c.x, c.z); const p = `${i.gas}${i.brake}`; if (p !== lp) { zm++; lp = p; } maks = Math.max(maks, Math.abs(i.steer - st) / STEP); st = i.steer; const z = i.steer > 0.06 ? 1 : i.steer < -0.06 ? -1 : 0; if (z && z !== ls) { zn++; ls = z; } czas += STEP; }
  t.diagnostic(`pedały ${(zm / czas).toFixed(1)}/s, kierownica ${(zn / czas * 60).toFixed(1)} zmian strony na minutę, ${czas.toFixed(0)} s`); assert.ok(T.koniec); assert.ok(zm / czas < 9); assert.ok(zn / czas * 60 < 6); assert.ok(maks < 3.1);
});
test('boty w wyścigu nie jadą slalomem', t => {
  const r = rnd(5), w = createWorld(TRACKS[0], 1, r), X = []; for (let i = 0; i < 6; i++) { w.cars.push(createCar(w.track, i, { lane: r() * 2 - 1, skill: 0.92 + r() * 0.08 })); X.push({ z: 0, p: '' }); } let zn = 0, ped = 0, n = 0;
  for (let i = 0; i < 60 * 45; i++) { step(w, new Map()); w.events.length = 0; w.cars.forEach((c, k) => { if (c.finish !== null || c.spin > 0 || c.jam > 0) return; n++; const z = c.steer > 0.08 ? 1 : c.steer < -0.08 ? -1 : 0, p = `${c.gas}${c.hamuje}`; if (z && z !== X[k].z) { zn++; X[k].z = z; } if (p !== X[k].p) { ped++; X[k].p = p; } }); }
  const min = n / 3600; t.diagnostic(`zmian strony kierownicy ${(zn / min).toFixed(1)}/min, pedały ${(ped / min / 60).toFixed(2)}/s`); assert.ok(zn / min < 38); assert.ok(ped / min / 60 < 1.6);
});
test('w kolejce na czerwonym nikt nie przejeżdża przez stojące auto', () => {
  const T = createTraffic(rnd(4), 64), me = { x: 2500, z: -1500, y: -99, vx: 0, vz: 0, a: 0 }, zle = []; let kolejka = 0;
  for (let i = 0; i < 60 * 110; i++) { T.step(STEP, i * STEP, [me]); T.events.length = 0; for (const c of T.cars) { const o = c.who; if (c.wreck || c.v > 0.5 || !o?.stops?.[0]?.[2]) continue; kolejka++; if (c.bold > 0) zle.push(`${c.id} za ${o.id} w ${i / 60 | 0} s`); } }
  assert.ok(kolejka > 1000); assert.deepEqual(zle.slice(0, 3), []);
});
test('trasa z samego końca ulicy i do celu tuż obok', () => {
  for (const [x, z, X, Z] of [[7087.3301769191075, -735.62993776632, 6370.8, 2018.2], [5034.641873797305, 4936.490069703358, 2569.2, 3388.8], [-4391.489188436809, 1477.2849667662451, -4391.4, 1477.2]]) { const t = wyznacz({ x, z }, { x: X, z: Z }); assert.ok(t.pts.length > 1 && t.pts.every(p => p.every(Number.isFinite))); }
});
