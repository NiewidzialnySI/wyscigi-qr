import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inWater, loadTerrain, loadTile } from '../js/miasto.js';
import { drogi, loadDrogi } from '../js/ulica.js';
const plik = k => JSON.parse(readFileSync(new URL(`../miasto/${k}.json`, import.meta.url))), b = readFileSync(new URL('../miasto/teren-lekki.bin', import.meta.url));
await loadTerrain(async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); await loadDrogi(async () => plik('drogi'));
const KAFLE = ['-16_-6', '-1_-1', '-1_-2', '-7_-3', '15_2', '2_0'];
test('poręcze nie stoją w poprzek jezdni na mostach, a przy brzegach zostają', async () => {
  const po = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (const k of KAFLE) { const t = await loadTile(...k.split('_').map(Number), async q => plik(q)); assert.ok(t.rail.length); for (const l of t.rail) for (let i = 0; i + 3 < l.length; i += 2) { const p = [l[i], l[i + 1]], q = [l[i + 2], l[i + 3]]; for (const e of drogi().edges) for (let j = 1; j < e.p.length; j++) { const r = e.p[j - 1], s = e.p[j]; assert.ok(!(po(p, q, r) * po(p, q, s) < 0 && po(r, s, p) * po(r, s, q) < 0), `${k}: ${p}`); } } }
});
test('szczelina przy moście to nie woda, a rzeka nadal jest wodą', async () => {
  await loadTile(-1, -1, async q => plik(q)); for (let x = -758; x < -752; x += 0.1) for (let z = -297; z < -291; z += 0.1) if (inWater(x, z)) assert.ok(inWater(x + 0.5, z) || inWater(x - 0.5, z) || inWater(x, z + 0.5) || inWater(x, z - 0.5));
  let w = 0; for (let x = -990; x < 0; x += 10) for (let z = -990; z < 0; z += 10) w += inWater(x, z); assert.ok(w > 50, `${w}`);
});
