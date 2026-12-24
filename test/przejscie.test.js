import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inBuilding, loadTerrain, loadTile, touch } from '../js/miasto.js';

const file = k => JSON.parse(readFileSync(new URL(`../miasto/${k}.json`, import.meta.url)));
const b = readFileSync(new URL('../miasto/teren-lekki.bin', import.meta.url)); await loadTerrain(async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
for (const [i, j] of [[-1, 0], [0, 0], [-1, -1]]) await loadTile(i, j, async k => file(k));

test('spod Przesmyku da się przejechać pod parkingiem na plac przy pomniku', () => {
  const T = [[-163, 327], [-166, 337], [-170, 353], [-174, 369.3], [-179, 390], [-182, 402]];
  for (let i = 1; i < T.length; i++) for (let u = 0; u <= 1; u += 0.05) { const x = T[i - 1][0] + (T[i][0] - T[i - 1][0]) * u, z = T[i - 1][1] + (T[i][1] - T[i - 1][1]) * u; assert.ok(!inBuilding(x, z), `budynek w ${x.toFixed(0)}, ${z.toFixed(0)}`); const q = touch(x, z, 2); assert.ok(!q, `przeszkoda w ${x.toFixed(0)}, ${z.toFixed(0)}: ${q?.o.kind ?? 'ściana'}`); }
  assert.ok(inBuilding(-185, 345) && inBuilding(-120, 370), 'reszta parkingu ma zostać pełna');
});
