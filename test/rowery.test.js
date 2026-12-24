// Ścieżki rowerowe: komplet rodzajów, żadna nie biegnie środkiem jezdni ani przez dom, a przejazdy leżą na jezdni.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { KAFLE } from '../js/miasto-dane.js'; import { loadMeble, naSciezce, sciezki } from '../js/meble-dane.js'; import { inPoly, loadTile } from '../js/miasto.js';
const file = f => JSON.parse(readFileSync(new URL(`../miasto/${f}.json`, import.meta.url), 'utf8')); await loadMeble(async () => file('meble'));
const punkty = l => { const o = []; for (let i = 0; i + 3 < l.length; i += 2) { const d = Math.hypot(l[i + 2] - l[i], l[i + 3] - l[i + 1]), n = Math.max(1, Math.round(d / 6)); for (let k = 0; k < n; k++) o.push([l[i] + (l[i + 2] - l[i]) * (k + 0.5) / n, l[i + 1] + (l[i + 3] - l[i + 1]) * (k + 0.5) / n, d / n / 2]); } return o; };
test('w mieście jest ponad 190 km ścieżek i ciągów, przejazdy oraz pasy na jezdni', () => {
  const m = {}; for (const k of KAFLE.keys()) for (const r of ['cycle', 'wspol', 'razem', 'przejazd', 'pasr']) for (const l of sciezki(k, r)) for (const p of punkty(l)) m[r] = (m[r] ?? 0) + p[2];
  assert.ok(m.cycle + m.wspol + m.razem > 190000, JSON.stringify(m)); assert.ok(m.przejazd > 8000 && m.pasr > 3000, JSON.stringify(m));
});
test('ścieżki omijają jezdnie i domy, a przejazdy przecinają jezdnie', async () => {
  let ile = 0, zle = 0, dom = 0, przej = 0, naJezdni = 0; for (const k of ['-5_-4', '-5_-3', '-4_-3', '2_-5', '3_-7', '11_-2', '0_-4', '4_1', '13_-3', '1_-2']) {
    const t = await loadTile(...k.split('_').map(Number), async q => file(q)), na = (x, z) => [t.asphalt, t.cobble, t.kostka].some(l => l.some(p => inPoly(p, x, z)));
    for (const r of ['cycle', 'wspol', 'razem']) for (const l of sciezki(k, r)) for (const [x, z] of punkty(l)) { ile++; if (na(x, z)) zle++; if (t.builds.some(b => inPoly([b.r], x, z))) dom++; const wsr = x - t.ox > 1 && x - t.ox < 999 && z - t.oz > 1 && z - t.oz < 999; assert.ok(!wsr || naSciezce(x, z), `${r} ${x} ${z}`); }
    for (const l of sciezki(k, 'przejazd')) for (const [x, z] of punkty(l)) { przej++; if (na(x, z)) naJezdni++; }
  }
  assert.ok(ile > 500, `punktów ${ile}`); assert.ok(zle / ile < 0.03, `na jezdni ${zle} z ${ile}`); assert.ok(dom / ile < 0.005, `w domach ${dom} z ${ile}`); assert.ok(naJezdni / przej > 0.6, `przejazdy na jezdni ${naJezdni} z ${przej}`);
});
