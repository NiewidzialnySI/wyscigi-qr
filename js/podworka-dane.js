// Cmentarze, place zabaw, boiska, działki i podwórka (dane: tools/podworka.py) oraz ich kształt do zderzeń. Bez DOM i three.js.
let store = null; const ready = new Map();
export async function loadPodworka(read = () => fetch(new URL('../miasto/podworka.json', import.meta.url), { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(`Podwórka: ${r.status}`); return r.json(); })) { store ??= await read(); }
/** Dane jednego kafla z kawałka miasta (tools/kawalki.mjs); null zapomina kafel. */
export function podworkaKafla(key, d) { store ??= {}; if (d) store[key] = d; else delete store[key]; }
export const GROB = 3.2; // odstęp między grobami w rzędzie
/** Zawartość kafla: groby rozwinięte z rzędów, nawierzchnie i przedmioty. */
export function podworka(key) {
  const d = store?.[key]; if (!d) return null; if (ready.has(key)) return ready.get(key); const [tx, tz] = key.split('_').map(Number), t = { obj: {}, groby: [], pow: [], mur: [] };
  for (const [k, v] of Object.entries(d)) if (!['gr', 'pow', 'mur'].includes(k)) t.obj[k] = v;
  for (const [kind, ...r] of d.pow ?? []) (t.pow[kind] ??= []).push(r.map(q => q.map((v, i) => v / 5 + (i % 2 ? tz : tx) * 1000)));
  for (const [kind, x0, z0, x1, z1, n] of d.gr ?? []) { const a = n > 1 ? Math.atan2(z1 - z0, x1 - x0) : 0; for (let i = 0; i < n; i++) { const f = n > 1 ? i / (n - 1) : 0, x = x0 + (x1 - x0) * f, z = z0 + (z1 - z0) * f, s = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1; t.groby.push([x, z, a, kind, s]); } }
  t.rzedy = d.gr ?? []; t.mur = d.mur ?? []; ready.set(key, t); if (ready.size > 40) ready.delete(ready.keys().next().value); return t;
}
// Kształt: liczba to promień, [u0, v0, u1, v1] to odcinek. Trzecia wartość: jak rzecz pęka (nazwa z KRUCHE w sim.js) albo null, gdy stoi twardo.
export const KSZTALT = {
  krzyz: [1.4, 12, null], trzepak: [[-1.7, 0, 1.7, 0], 4, null], smietnik: [[-2.2, 0, 2.2, 0], 4, null], sznury: [[-2.6, 0, 2.6, 0], 3.6, 'fence'], lawka: [[0, -1.3, 0, 1.3], 1.6, 'bench'], rowery: [[-2, 0, 2, 0], 1.8, 'rack'], komorka: [2.2, 5, null], kwietnik: [0.9, 1.4, 'bin'], drewno: [[-1.5, 0, 1.5, 0], 2.2, 'bench'], stol: [1.1, 1.6, 'bench'],
  hustawka: [[-2.8, 0, 2.8, 0], 5, 'fence'], zjezdzalnia: [[-2.4, 0, 2, 0], 4.5, 'fence'], drabinki: [1.8, 5, 'fence'], bujak: [0.6, 1.8, 'bin'], piaskownica: null, linie: null, bramka: null, kosz: [0.3, 7, null], brama: null,
  domek: [3, 6, null], szklarnia: [[-2.8, 0, 2.8, 0], 4.4, 'fence'], altana: null, trampolina: [2.2, 2, 'fence'], basen: [2.4, 2, 'fence'], grzadki: null, grzadki2: null, hustawka2: [[-1.8, 0, 1.8, 0], 4, 'fence'],
};
export function podworkaWalls(key) {
  const t = podworka(key), o = []; if (!t) return o; const seg = (p, [u0, v0, u1, v1]) => { const c = Math.cos(p[2]), s = Math.sin(p[2]); return [p[0] + c * u0 - s * v0, p[1] + s * u0 + c * v0, p[0] + c * u1 - s * v1, p[1] + s * u1 + c * v1]; };
  for (const [k, s] of Object.entries(KSZTALT)) if (s) for (const p of t.obj[k] ?? []) { const q = typeof s[0] === 'number' ? [p[0], p[1], s[0]] : seg(p, s[0]); o.push(s[2] ? Object.assign(q, { kind: s[2], p, at: p, h: s[1] }) : Object.assign(q, { h: s[1] })); }
  for (const p of t.obj.bramka ?? []) { const w = p[3] / 2; for (const v of [-w, w]) { const q = seg(p, [0, v, 0, v]); o.push(Object.assign([q[0], q[1], 0.25], { h: 5 })); } }
  for (const p of t.obj.brama ?? []) { const w = p[3] / 2 + 0.7; for (const u of [-w, w]) { const q = seg(p, [u, 0, u, 0]); o.push(Object.assign([q[0], q[1], 0.7], { h: 6 })); } }
  // Groby po trzy: auto zatrzymuje się na rzędzie, a między rzędami można przejechać alejką
  for (const [, x0, z0, x1, z1, n] of t.rzedy) { const m = Math.ceil(n / 3), dx = n > 1 ? (x1 - x0) / (n - 1) : GROB, dz = n > 1 ? (z1 - z0) / (n - 1) : 0; for (let i = 0; i < m; i++) { const a = i * 3 - 0.35, b = Math.min(n - 1, i * 3 + 2) + 0.35; o.push(Object.assign([x0 + dx * a, z0 + dz * a, x0 + dx * b, z0 + dz * b], { h: 2.2 })); } }
  return o;
}
