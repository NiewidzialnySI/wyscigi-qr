import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { AQUANUTKA, BASEN_POTOPU, KWIETNIKI, PARKI, POMNIKI, POTOP, bezBasenow, najblizszaAleja, parkPomnika, poprawParki, wParkowym, zPotopu } from '../js/parki-dane.js';

// Poza przeglądarką 'three' wskazuje mapa z index.html, więc tu trzeba ją podać
register(`data:text/javascript,${encodeURIComponent(`export const resolve = (s, c, n) => (s === 'three' ? { url: ${JSON.stringify(new URL('../vendor/three/three.module.js', import.meta.url).href)}, shortCircuit: true } : n(s, c));`)}`);
const { POTOP: rzezbaPotopu, LUCZNICZKA, ulep } = await import('../js/rzezby.js');
const pusty = (tx, tz) => ({ ox: tx * 1000, oz: tz * 1000, water: [], quay: [], lamps: [], trees: [] }), zrob = g => { let r; do r = g.next(); while (!r.done); return r.value; };

test('basen Potopu: rzeczna woda znika, zostają zamknięte mury wokół rzeźby, a stawy bez zmian', () => {
  const t = pusty(0, -1), staw = [[573, -648, 690, -648, 690, -579]]; t.water = [[[761, -895, 770, -895, 765, -890]], staw]; const m = poprawParki(t);
  assert.deepEqual(t.water, [staw]); assert.equal(m.length, BASEN_POTOPU.length); m.forEach((a, i) => { const b = m[(i + 1) % m.length]; assert.ok(Math.hypot(a[2] - b[0], a[3] - b[1]) < 1e-9); });
  const o = m.flatMap(a => [a[0], a[1]]); assert.ok(wParkowym(o, POTOP.x, POTOP.z) && wParkowym(o, ...zPotopu(14, 0)) && !wParkowym(o, ...zPotopu(18, 0)));
  const d = [(761 - 0) * 5, (-895 + 1000) * 5, 770 * 5, 105 * 5, 0, 600 * 5, 400 * 5, 610 * 5, 400 * 5, 0]; assert.deepEqual(bezBasenow(d, 0, -1000), d.slice(5)); assert.equal(bezBasenow(d, 5000, 5000), d);
});

test('latarnie parkowe stoją obok alejek, nie na nich, i nie w pomnikach', () => {
  let n = 0; for (const [x, z] of [[0, -1], [0, -2], [1, -1], [1, -2], [2, -1]]) { const t = pusty(x, z); poprawParki(t); n += t.lamps.length; for (const [a, b] of t.lamps) { const d = najblizszaAleja(a, b).d; assert.ok(d >= 4 && d < 5, `${a},${b}: ${d}`); assert.ok(POMNIKI.every(p => Math.hypot(p[0] - a, p[1] - b) >= 5)); } } assert.ok(n > 40 && n < 260, `${n}`);
});

test('każdy pomnik stoi w kaflu, w którym rysuje się jego park', () => {
  for (const [x, z] of POMNIKI) { const o = PARKI[parkPomnika(x, z)].obrys, X = Math.floor(x / 1000) * 1000, Z = Math.floor(z / 1000) * 1000, xs = o.filter((_, i) => !(i % 2)), zs = o.filter((_, i) => i % 2); assert.ok(Math.max(...xs) >= X && Math.min(...xs) <= X + 1000 && Math.max(...zs) >= Z && Math.min(...zs) <= Z + 1000, `${x},${z}`); }
});

test('kwietniki i baseny nie zachodzą na środek alejek', () => {
  for (const [r] of [...KWIETNIKI, [AQUANUTKA]]) { const [x, z] = r.length === 3 ? r : [0, 1].map(k => r.filter((_, i) => i % 2 === k).reduce((a, b) => a + b, 0) / (r.length / 2)); assert.ok(najblizszaAleja(x, z).d > 6, `${x},${z}`); }
  assert.equal(Object.keys(PARKI).length, 3);
});

test('rzeźby dają zamkniętą bryłę bez błędnych punktów', () => {
  for (const [f, oczko] of [[rzezbaPotopu, 0.4], [LUCZNICZKA, 0.16]]) { const g = zrob(ulep(f(), oczko)), p = g.attributes.position.array, i = g.index.array; assert.ok(p.every(Number.isFinite) && i.length > 3000); const k = new Map(); for (let q = 0; q < i.length; q += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const e = [i[q + a], i[q + b]].sort((x, y) => x - y).join(); k.set(e, (k.get(e) ?? 0) + 1); } assert.ok([...k.values()].every(v => v % 2 === 0)); }
});
