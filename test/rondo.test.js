import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { linie } from '../js/jezdnia.js';
import { height, loadTerrain, place } from '../js/miasto.js';
import { linieRonda, mebleRonda, naJezdni, naWyspie, nawierzchnieRonda, obwod, twarde, wWezle } from '../js/rondo-dane.js';
import { ZEJ, tunele, ulozTunele } from '../js/tunele.js';
import { loadDrogi, drogi } from '../js/ulica.js';

await loadDrogi(async () => JSON.parse(readFileSync(new URL('../miasto/drogi.json', import.meta.url))));
await loadTerrain(async () => { const b = readFileSync(new URL('../miasto/teren-lekki.bin', import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); }); ulozTunele(place, height);
const srodek = q => q.reduce((s, p) => [s[0] + p[0] / q.length, s[1] + p[1] / q.length], [0, 0]);
test('oznakowanie leży na jezdni i zastępuje linie z ogólnych danych', () => {
  const l = linieRonda(); assert.ok(l.length > 400); let poza = 0; for (const q of l) { const [x, z] = srodek(q); if (x > 895 && z > -388 && !naJezdni(x, z)) { poza++; if (Math.hypot(x - 1011.7, z + 272) < 80) assert.fail(`linia poza jezdnią ${x.toFixed(0)},${z.toFixed(0)}`); } } assert.ok(poza < 6, `${poza} poza jezdnią`);
  const wlasne = new Set(l), inne = [...linie(0, -1), ...linie(1, -1), ...linie(0, 0)].filter(q => !wlasne.has(q)); assert.ok(inne.length > 50); for (const q of inne) assert.ok(!wWezle(...srodek(q)));
});
test('ulice węzła mieszczą się na narysowanej jezdni', () => {
  for (const e of drogi().edges) if (obwod(e)) for (let i = 1; i < e.p.length; i++) for (let k = 0; k < 1; k += 0.25) { const [a, b] = [e.p[i - 1], e.p[i]], x = a[0] + (b[0] - a[0]) * k, z = a[1] + (b[1] - a[1]) * k; assert.ok(naJezdni(x, z), `${x.toFixed(0)},${z.toFixed(0)}`); }
});
test('perony, zejścia i ogrodzenia nie wchodzą na jezdnię', () => {
  const { perony } = nawierzchnieRonda(); assert.equal(perony.length, 4); for (const r of perony) assert.ok(!naJezdni(...srodek(r)));
  for (const o of tunele.zej) for (let u = 0; u <= o.L; u++) for (const v of [-ZEJ, 0, ZEJ]) assert.ok(!naJezdni(o.a[0] + o.dx * u - o.dz * v, o.a[1] + o.dz * u + o.dx * v));
  for (const k of ['0_-1', '1_-1']) { const t = { stop: [], zig: [] }; mebleRonda(k, t); assert.ok(t.panele.length > 5); for (const [x, z, a, d] of t.panele) for (const e of [-0.5, 0, 0.5]) { const X = x + Math.cos(a) * d * e, Z = z + Math.sin(a) * d * e; assert.ok(!naJezdni(X, Z), `płot na jezdni ${X.toFixed(0)},${Z.toFixed(0)}`); for (const [i, o] of tunele.zej.entries()) { const dx = X - o.a[0], dz = Z - o.a[1], u = dx * o.dx + dz * o.dz, v = dz * o.dx - dx * o.dz; assert.ok(u < -6 || u > o.L || Math.abs(v) > ZEJ, `płot w zejściu ${i}`); } } }
  assert.ok(naWyspie(1012, -262) && !naWyspie(1012, -500) && twarde(1012, -330) && !twarde(1020, -300));
});
