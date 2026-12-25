// Dzieli dane całego miasta na kawałki, żeby gra pobierała tylko okolicę auta: node tools/kawalki.mjs
// Uruchomić po każdej zmianie drzewa.bin, podworka.json, meble.json, parkingi.json, place.json, brzegi.json albo teren.bin (pilnuje tego test/kawalki.test.js).
// Wynik: miasto/dodatki/KAFEL.json { d: drzewa w base64, s: 1 na skraju pomiaru drzew, p: podwórka, m: meble, a: zaparkowane auta, l: place, w: brzegi wody } oraz miasto/teren-lekki.bin (te same wysokości, lepiej spakowane).
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url'; import { gunzipSync, gzipSync } from 'node:zlib';
const M = new URL('../miasto/', import.meta.url), json = f => JSON.parse(readFileSync(new URL(f + '.json', M), 'utf8'));

export function dodatki() {
  const b = readFileSync(new URL('drzewa.bin', M)), n = b.readUInt32LE(0), D = new Map(); let at = 4 + n * 8;
  for (let i = 0; i < n; i++) { const k = b.readUInt32LE(8 + i * 8); D.set(`${b.readInt16LE(4 + i * 8)}_${b.readInt16LE(6 + i * 8)}`, b.subarray(at, at += k * 6)); }
  const zrodla = { p: json('podworka'), m: json('meble'), a: json('parkingi'), l: json('place'), w: json('brzegi') }, out = new Map();
  for (const f of readdirSync(M)) {
    const k = /^(-?\d+_-?\d+)\.json$/.exec(f)?.[1]; if (!k) continue; const o = {}, [x, z] = k.split('_').map(Number), t = D.get(k);
    if (t?.length) { o.d = t.toString('base64'); if ([-1, 0, 1].some(i => [-1, 0, 1].some(j => !D.get(`${x + i}_${z + j}`)?.length))) o.s = 1; }
    for (const [q, d] of Object.entries(zrodla)) if (d[k]) o[q] = d[k]; out.set(k, JSON.stringify(o));
  }
  return out;
}
/** Wysokości: różnica od płaszczyzny przez trzech sąsiadów, osobno młodsze i starsze bajty. */
export function teren() {
  const s = gunzipSync(readFileSync(new URL('teren.bin', M))), a = new Int16Array(s.buffer.slice(s.byteOffset, s.byteOffset + s.length)), w = a[2], h = a[3], d = a.subarray(4), n = w * h, o = new Uint8Array(8 + n * 2);
  for (let j = 0; j < h; j++) for (let i = 1; i < w; i++) d[j * w + i] += d[j * w + i - 1];
  o.set(new Uint8Array(a.buffer, 0, 8)); for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) { const v = (d[k] - (i ? d[k - 1] : 0) - (j ? d[k - w] : 0) + (i && j ? d[k - w - 1] : 0)) << 16 >> 16, u = (v << 1 ^ v >> 31) & 65535; o[8 + k] = u & 255; o[8 + n + k] = u >> 8; }
  return gzipSync(o, { level: 9 });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const K = new URL('dodatki/', M); rmSync(K, { recursive: true, force: true }); mkdirSync(K); let razem = 0; for (const [k, s] of dodatki()) { writeFileSync(new URL(k + '.json', K), s); razem += s.length; }
  const t = teren(); writeFileSync(new URL('teren-lekki.bin', M), t); console.log(`dodatki ${(razem / 1e6).toFixed(1)} MB, teren ${(t.length / 1e6).toFixed(1)} MB`);
}
