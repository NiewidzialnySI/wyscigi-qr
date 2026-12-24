import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FREE } from '../js/tracks.js';
import { ZNAKI } from '../js/znaki.js';
import { inBuilding, loadTerrain, loadThings, loadTile, exists } from '../js/miasto.js';
import { createTraffic, loadDrogi } from '../js/ulica.js';
import { STEP, createCar, createWorld, step } from '../js/sim.js';
import { auto } from '../js/auta.js';
import { autopilot, najblizej, punkt, sledz, trasaOdAuta, wskazowka, wyznacz } from '../js/nawigacja.js';

const read = k => JSON.parse(readFileSync(new URL(`../miasto/${k}.json`, import.meta.url)));
{ const b = readFileSync(new URL('../miasto/teren-lekki.bin', import.meta.url)); await loadTerrain(async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); await loadThings(async () => read('obiekty')); await loadDrogi(async () => read('drogi')); }
const m = n => ZNAKI.find(z => z.name === n);

test('trasa łączy każde dwa znane miejsca i nie ma w niej przerw', () => {
  const start = m('Stary Rynek'); let n = 0;
  // zapas 5500 (2,75 km): uliczki wokół rynku są zamknięte dla aut, więc na Wyspę Młyńską jedzie się legalnym objazdem
  for (const z of ZNAKI) { if (z === start) continue; const t = wyznacz(start, z); assert.ok(t, z.name); n++; const k = t.pts.at(-1), b = najblizej(z.x, z.z); assert.ok(Math.hypot(k[0] - b.x, k[1] - b.z) < 14, `${z.name}: koniec trasy ${Math.hypot(k[0] - b.x, k[1] - b.z)}`); for (let i = 1; i < t.pts.length; i++) assert.ok(t.pts[i][2] > t.pts[i - 1][2]); const prosto = Math.hypot(z.x - start.x, z.z - start.z); assert.ok(t.dl < prosto * 3.2 + 5500, `${z.name}: ${t.dl} zamiast ${prosto}`); assert.equal(t.man.at(-1).typ, 'cel'); }
  assert.ok(n > 30);
});
for (const [a, b] of [['Dworzec Główny', 'Focus Mall'], ['Stary Rynek', 'Katedra']]) test(`autopilot dojeżdża: ${a} – ${b}`, async t => {
  const plac = a === 'Stary Rynek', B = m(b), seen = new Set(); if (plac) for (let i = -2; i < 2; i++) for (let j = -2; j < 2; j++) { seen.add(`${i}_${j}`); await loadTile(i, j, async q => read(q)); }
  const P = { x: -43, z: 121, a: 0 }, T = plac ? trasaOdAuta(P, B) : wyznacz(m(a), B), s = plac ? P : punkt(T, 0);
  for (const p of T.pts) for (const dx of [-160, 160]) for (const dz of [-160, 160]) { const i = Math.floor((p[0] + dx) / 1000), j = Math.floor((p[1] + dz) / 1000), k = `${i}_${j}`; if (!seen.has(k) && exists(i, j)) { seen.add(k); await loadTile(i, j, async q => read(q)); } }
  let r = 7; const rng = () => ((r = (r * 16807) % 2147483647) - 1) / 2147483646, w = createWorld(FREE, Infinity, rng), c = createCar(FREE, 0, null, s); w.traffic = createTraffic(rng, 20); c.spec = auto('sedan').spec; c.skala = 1; c.bieg = 0; w.cars.push(c); let czas = 0, daleko = 0, wsciane = 0, dent = 0;
  while (!T.koniec && czas < 420) { const inp = autopilot(T, c, w, czas, STEP); w.now = czas; step(w, new Map([[0, inp]])); daleko = Math.max(daleko, sledz(T, c.x, c.z)); if (inBuilding(c.x, c.z)) wsciane++; for (const e of w.events.splice(0)) if (e.type === 'crash' && e.slot === 0) dent++; czas += STEP; }
  t.diagnostic(`${(T.metry / 1000).toFixed(1)} km, ${czas.toFixed(0)} s, największe odchylenie ${(daleko / 2).toFixed(1)} m, stłuczki ${dent}, uszkodzenia ${(c.dmg * 100).toFixed(0)}%`);
  assert.ok(T.koniec, `utknął na ${(T.s / T.dl * 100).toFixed(0)}% trasy (${c.x.toFixed(0)}, ${c.z.toFixed(0)})`); assert.equal(wsciane, 0); assert.ok(daleko < 22, String(daleko)); assert.ok(dent < 4, `stłuczki ${dent}`); assert.ok(wskazowka(T).tekst);
});
