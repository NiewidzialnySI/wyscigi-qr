import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bridge, height, loadTerrain, loadThings } from '../js/miasto.js';
import { lineMap, loadRuch, resetRuch, rolling } from '../js/ruch.js';

const file = k => JSON.parse(readFileSync(new URL(`../miasto/${k}.json`, import.meta.url)));
const b = readFileSync(new URL('../miasto/teren-lekki.bin', import.meta.url)); await loadTerrain(async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); await loadThings(async () => file('obiekty')); await loadRuch(async k => file(k));
const turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

test('w południe po całym mieście jeżdżą autobusy i tramwaje różnych linii', () => {
  for (const day of [0, 1, 2]) { const v = lineMap(43200, day), bus = v.filter(q => q.bus), tram = v.filter(q => !q.bus); console.log('dzień', day, 'autobusy', bus.length, 'tramwaje', tram.length, 'linie', new Set(v.map(q => q.line)).size); assert.ok(bus.length > 50 && tram.length > 25); assert.ok(new Set(v.map(q => q.line)).size > 25); assert.ok(v.every(q => Number.isFinite(q.x + q.z) && q.head)); }
});
test('wozy jadą płynnie, po jezdni, trzymają rozkład i nie wjeżdżają w siebie', () => {
  resetRuch(); const last = new Map(), late = []; let run = 0, still = 0, hits = 0, low = 0, n = 0, worst = 0, spin = 0;
  for (let t = 43200, i = 0; t < 43920; t += 1 / 20, i++) for (const q of rolling(t, 0, [[430, -900]], t)) {
    if (!q.c) continue; const c = q.cars[0], p = last.get(q.id); if (p) { const d = Math.hypot(c.x - p[0], c.z - p[1]); worst = Math.max(worst, d); const w = turn(c.a, p[2]); if (w > 0.2 && process.env.DBG) console.log(q.r, w.toFixed(2), c.x | 0, c.z | 0, q.d | 0, q.c.len | 0, d.toFixed(2)); spin = Math.max(spin, w); if (Math.hypot(c.x - 430, c.z + 900) < 1000) assert.ok(d < 2.2, `skok ${q.r.kind} ${q.r.line} o ${d}`); run += d; } last.set(q.id, [c.x, c.z, c.a]);
    if (i % 40) continue; n++; if (q.v < 0.3) still++; if (q.late !== undefined) late.push(q.late / 14);
    const g = height(c.x, c.z); if (c.y < Math.max(g, bridge(c.x, c.z, c.y)?.y ?? -99) - 0.5) low++;
    for (const o of rolling(t, 0, [[430, -900]], t)) if (o.id > q.id && o.c && o.cars.some(a => q.cars.some(b => { const x = a.x - b.x, z = a.z - b.z, f = x * Math.cos(b.a) + z * Math.sin(b.a), l = -x * Math.sin(b.a) + z * Math.cos(b.a); return Math.cos(a.a - b.a) > 0.8 && Math.abs(f) < (a.len + b.len) / 2 - 1 && Math.abs(l) < 4; }))) { hits++; if (process.env.DBG) console.log(q.r.kind, q.r.line, o.r.line, c.x | 0, c.z | 0, q.v.toFixed(1), o.v.toFixed(1)); }
  }
  late.sort((a, b) => a - b); const at = u => late[Math.floor(late.length * u)].toFixed(0); console.log('wozów', last.size, 'próbek', n, 'stoi', (still / n).toFixed(2), 'nakładanie', hits, 'pod ziemią', low, 'opóźnienie s: 10%', at(0.1), '50%', at(0.5), '90%', at(0.9), 'max krok', worst.toFixed(2), 'obrót', spin.toFixed(2));
  assert.ok(last.size > 25); assert.ok(hits < n * 0.01, `nakładanie ${hits}`); assert.ok(low < n * 0.02); assert.ok(+at(0.9) < 120 && spin < 0.35);
});
test('autobus staje przed graczem', () => {
  resetRuch(); const pts = [[430, -900]]; rolling(43200, 0, pts); let q = null; for (let t = 43200.05; t < 43320 && !q; t += 0.05) q = rolling(t, 0, pts, t).find(o => o.bus && o.v > 14 && o.K.cars.length) ? { t, id: rolling(t, 0, pts, t).find(o => o.bus && o.v > 14).id } : null;
  assert.ok(q); const bus = rolling(q.t, 0, pts, q.t).find(o => o.id === q.id), c = bus.cars[0], me = { x: c.x + Math.cos(c.a) * 48, y: c.y, z: c.z + Math.sin(c.a) * 48, a: c.a, v: 0, len: 4, player: true }; let near = 99;
  for (let t = q.t + 0.05; t < q.t + 12; t += 0.05) { rolling(t, 0, pts, t, [me]); near = Math.min(near, Math.hypot(me.x - bus.cars[0].x, me.z - bus.cars[0].z)); }
  assert.ok(near > 12.5, `podjechał na ${near}`); 
});
