import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FRONTY_CIESZK, KAFLE_CIESZK, KARTY, naCieszk } from '../js/cieszkowskiego.js';
import { srodkiFrontow } from '../js/rynek-dane.js';

test('każdy dom z kartą przy Cieszkowskiego trafia na prawdziwą ścianę budynku', () => {
  const sa = new Set();
  for (const k of KAFLE_CIESZK) {
    const d = JSON.parse(readFileSync(new URL(`../miasto/${k}.json`, import.meta.url))), [tx, tz] = k.split('_').map(Number);
    for (const b of d.b) for (const p of b[5] ?? []) for (let i = 0, n = p.length; i < n; i += 3) { const x = j => p[j % n] / 5 + tx * 1000, z = j => p[(j + 1) % n] / 5 + tz * 1000; for (const f of srodkiFrontow(x(i), z(i), x(i + 3), z(i + 3))) sa.add(f.s + f.ax); }
  }
  assert.deepEqual(FRONTY_CIESZK.filter(f => !sa.has(f[0] + f[1])).map(f => f[0]), []);
});

test('okna, wykusze i szczyty z kart mieszczą się na ścianie', () => {
  for (const [s, ax, az, bx, bz] of FRONTY_CIESZK) {
    const k = KARTY[s.slice(1)], L = Math.hypot(bx - ax, bz - az); assert.ok(naCieszk((ax + bx) / 2, (az + bz) / 2), s);
    for (const q of [...k.wyk ?? [], ...k.szczyt ?? [], ...k.log ?? []]) assert.ok(q.u - q.w / 2 > -0.02 && q.u + q.w / 2 < 1.02, `${s}: element poza ścianą`);
    if (Array.isArray(k.os)) for (const u of k.os) assert.ok(u * L > 1 && (1 - u) * L > 1, `${s}: okno na krawędzi`);
  }
});
