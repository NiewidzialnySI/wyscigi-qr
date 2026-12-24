import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs'; import { gunzipSync } from 'node:zlib';
import { dodatki } from '../tools/kawalki.mjs'; import { height, loadDrzewa, loadParkingi, loadPlace, loadTerrain, loadTile, forget } from '../js/miasto.js'; import { here, loadMeble } from '../js/meble-dane.js'; import { loadPodworka, podworka } from '../js/podworka-dane.js';
const M = new URL('../miasto/', import.meta.url), bajty = f => readFileSync(new URL(f, M)), json = f => JSON.parse(bajty(f + '.json')), bufor = b => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);

test('kawałki miasta zgadzają się z danymi źródłowymi (po zmianie danych: node tools/kawalki.mjs)', () => {
  const D = dodatki(); assert.equal(readdirSync(new URL('dodatki/', M)).length, D.size); for (const [k, s] of D) assert.ok(bajty(`dodatki/${k}.json`).toString() === s, k);
});
test('lekki teren ma te same wysokości co pomiar', async () => {
  await loadTerrain(async () => bufor(bajty('teren-lekki.bin'))); const s = gunzipSync(bajty('teren.bin')), a = new Int16Array(bufor(s)), [x0, z0, w, h] = a; let zle = 0;
  for (let j = 0; j < h - 2; j++) for (let i = 0, v = 0; i < w - 2; i++) { v = (v + a[4 + j * w + i]) << 16 >> 16; if (Math.abs(height((x0 + i) * 20, (z0 + j) * 20) - v / 50) > 1e-6) zle++; } assert.equal(zle, 0);
});
test('kafel z kawałków jest taki sam jak z danych całego miasta', async () => {
  const K = ['0_0', '0_-1', '-5_-3', '6_3', '14_-2', '15_-6'], wez = async f => { const o = {}; for (const k of K) { const t = await loadTile(...k.split('_').map(Number), f); o[k] = JSON.stringify([t.trees, t.parked, t.stalls, t.place, t.lamps, here(k), podworka(k), [...t.grid].map(([i, l]) => [i, l.length])]); } K.forEach(forget); return o; };
  const siec = globalThis.fetch; globalThis.fetch = async u => new Response(readFileSync(u)); let nowe; try { nowe = await wez(); } finally { globalThis.fetch = siec; }
  const q = await import('../js/miasto.js?cale'); assert.ok(q); // osobny egzemplarz: dane całego miasta naraz
  const b = bajty('drzewa.bin'); await q.loadDrzewa(async () => bufor(b)); await q.loadParkingi(async () => json('parkingi')); await q.loadPlace(async () => json('place')); await loadMeble(async () => json('meble')); await loadPodworka(async () => json('podworka'));
  for (const k of K) { const t = await q.loadTile(...k.split('_').map(Number), async f => json(f)), n = JSON.parse(nowe[k]); assert.deepEqual(n.slice(0, 5), JSON.parse(JSON.stringify([t.trees, t.parked, t.stalls, t.place, t.lamps])), k); assert.ok(t.trees.length > 0, k); }
  const m = json('meble'), p = json('podworka'); for (const k of K) { const [, , , , , h, d] = JSON.parse(nowe[k]); assert.equal(!!h, !!(m[k] || p[k]?.mur?.length)); assert.equal(d?.groby.length ?? 0, (p[k]?.gr ?? []).reduce((s, r) => s + r[5], 0)); }
});
