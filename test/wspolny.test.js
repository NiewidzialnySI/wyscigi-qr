import test from 'node:test';
import assert from 'node:assert/strict';
import { createWspolny } from '../js/wspolny.js';

const A = 'a'.repeat(16), B = 'b'.repeat(16);
/** Dwa urządzenia i sieć, która gubi część wiadomości. */
function pokoj(gubi, opozn = 0) {
  const p = { [A]: createWspolny(A), [B]: createWspolny(B) }, start = {}, log = []; let ladujB = Infinity;
  const krok = t => { for (const [ja, on] of [[A, B], [B, A]]) { if (!gubi()) { const r = p[on].odbierz(ja, p[ja].wiadomosc(t), t + opozn, start[on] === undefined); if (r) { log.push([on, r]); ladujB = t + 2; } } const k = p[ja].krok(t, [on]); if (typeof k === 'number') start[ja] = t + k; } if (t > ladujB && p[B].stan()) p[B].gotow(p[B].stan().nr); };
  return { p, start, log, krok };
}
test('wszyscy ruszają razem, dopiero gdy każdy wczytał trasę', () => {
  let n = 0; const q = pokoj(() => ++n % 3 === 0), w = q.p[A].zacznij('rynek', 2, 0); q.p[A].gotow(w.nr); for (let t = 0.1; t < 12; t += 0.1) q.krok(t);
  assert.deepEqual(q.log, [[B, 'nowy']]); assert.equal(q.p[B].stan().tor, 'rynek'); assert.ok(q.start[A] > 5, 'czeka na drugiego'); assert.ok(Math.abs(q.start[A] - q.start[B]) < 0.25, `rozjazd ${q.start[A] - q.start[B]}`);
});
test('zakończony wyścig nie wraca, a zły wpis jest odrzucany', () => {
  const b = createWspolny(B); assert.equal(b.odbierz(A, { w: [5, 'rynek', 2, -1], gt: 5 }, 0, true), 'nowy'); b.zakoncz(); assert.equal(b.odbierz(A, { w: [5, 'rynek', 2, 3], gt: 5 }, 1, true), null);
  for (const w of [[6, 'x'], [6, 7, 2, -1], [6, 'x', 999, -1], [6, 'x', 2, NaN], 'x']) assert.equal(b.odbierz(A, { w }, 1, true), null); assert.equal(b.odbierz(A, { w: [8, 'rynek', 2, 60] }, 1, true), null, 'wyścig trwa od dawna'); assert.equal(b.odbierz(A, { w: [9, 'rynek', 2, -1] }, 1, false), null, 'jazda trwa');
});
test('dwa Starty naraz i zniknięcie zaczynającego', () => {
  const a = createWspolny(A), b = createWspolny(B); const wa = a.zacznij('t1', 2, 0), wb = b.zacznij('t2', 2, 0); assert.equal(a.odbierz(B, b.wiadomosc(0), 0, true), null); assert.equal(b.odbierz(A, a.wiadomosc(0), 0, true), 'nowy'); assert.equal(b.stan().nr, wa.nr); assert.notEqual(wa.nr, wb.nr);
  assert.equal(b.krok(40, [A]), 'koniec'); assert.equal(b.stan(), null);
});
