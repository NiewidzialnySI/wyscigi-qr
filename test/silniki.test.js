import test from 'node:test';
import assert from 'node:assert/strict';
import { AUTA } from '../js/auta.js';
import { BRZMIENIA, brzmienie, silnik } from '../js/silniki.js';

const SR = 22050, los = () => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
/** Udział energii w pasmach: prosty odcisk brzmienia. */
function odcisk(d) { const F = [60, 110, 200, 360, 640, 1150, 2100, 3800].map(f => { let a = 0, b = 0; for (let i = 0; i < d.length; i++) { const w = i / SR * f * 6.2832; a += d[i] * Math.cos(w); b += d[i] * Math.sin(w); } return Math.log10(1 + Math.hypot(a, b)); }); return F; }
test('każde brzmienie jest poprawnym dźwiękiem i różni się od pozostałych', () => {
  const W = Object.entries(BRZMIENIA).map(([id, b]) => { const d = new Float32Array(SR); silnik(d, SR, b, los()); let e = 0; for (const v of d) { assert.ok(Number.isFinite(v), id); e += v * v; } assert.ok(Math.sqrt(e / d.length) > 0.02, `${id} jest za cichy`); return [id, d]; });
  for (let i = 0; i < W.length; i++) for (let j = i + 1; j < W.length; j++) { const a = odcisk(W[i][1]), b = odcisk(W[j][1]); assert.ok(a.reduce((s, v, k) => s + Math.abs(v - b[k]), 0) > 0.8, `${W[i][0]} brzmi jak ${W[j][0]}`); }
});
test('auta do wyboru mają co najmniej 14 różnych brzmień', () => { const S = new Set(AUTA.map(a => brzmienie(a.id))); assert.ok(S.size >= 14, `${S.size}`); for (const s of S) assert.ok(BRZMIENIA[s]); assert.equal(brzmienie('robot', true), 'serwo'); });
