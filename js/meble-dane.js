// Położenie obiektów przy ulicach (OpenStreetMap) i ich kształt do zderzeń. Bez DOM i three.js.
import { podworka } from './podworka-dane.js';
import { MEBLE } from './unilever-dane.js';
let store = null; const ready = new Map(), PANEL = 6;
export async function loadMeble(read = () => fetch(new URL('../miasto/meble.json', import.meta.url), { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(`Obiekty uliczne: ${r.status}`); return r.json(); })) { store ??= await read(); }

const lines = (key, list, skip = 0) => { const [tx, tz] = key.split('_').map(Number); return (list ?? []).map(d => { const o = []; let x = 0, z = 0; for (let i = skip; i < d.length; i += 2) { x += d[i]; z += d[i + 1]; o.push(x / 5 + tx * 1000, z / 5 + tz * 1000); } return o; }); };
export const sciezki = key => lines(key, store?.[key]?.cycle);
export const przystanki = key => store?.[key]?.zig ?? [];
export const wewnetrzne = key => lines(key, store?.[key]?.serv);
/** Zawartość kafla; te same obiekty służą do rysowania i do zderzeń. */
export function here(key) {
  if (ready.has(key)) return ready.get(key); const mur = podworka(key)?.mur ?? [], d = store?.[key] ?? (mur.length ? {} : null); if (!d) return null; // mury cmentarzy to zwykłe przęsła
  const t = {}; for (const [k, v] of Object.entries(d)) if (!['fence', 'cycle', 'serv'].includes(k)) t[k] = v;
  for (const [k, l] of Object.entries(MEBLE[key] ?? {})) t[k] = [...(t[k] ?? []), ...l];
  t.panels = []; const all = [...(d.fence ?? []), ...mur], L = lines(key, all, 1); // płot jako osobne przęsła, żeby dało się go przebić w jednym miejscu
  L.forEach((l, j) => { for (let i = 0; i + 3 < l.length; i += 2) { const dx = l[i + 2] - l[i], dz = l[i + 3] - l[i + 1], len = Math.hypot(dx, dz), n = Math.max(1, Math.round(len / PANEL)); if (len < 0.4) continue; for (let k = 0; k < n; k++) t.panels.push([l[i] + dx * (k + 0.5) / n, l[i + 1] + dz * (k + 0.5) / n, Math.atan2(dz, dx), len / n, all[j][0]]); } });
  ready.set(key, t); if (ready.size > 60) ready.delete(ready.keys().next().value); return t;
}
// Kształt do zderzeń: długość wzdłuż (u) i w poprzek (v) kierunku obiektu albo promień
const SHAPE = { stop: ['l', [-1.5, -4, -1.5, 4]], bench: ['l', [0, -1.3, 0, 1.3]], bin: 0.4, bells: ['l', [0, -3, 0, 3]], bikes: null, rack: null, charger: 0.4, vend: 0.8, post: 0.5, clock: 0.3, bollard: 0.22, board: ['l', [0, -4.6, 0, 4.6]], column: 1.4, memo: 1.5, fountain: 0 };
/** Przeszkody kafla. `kind` oznacza rzecz, którą da się rozbić. */
export function mebleWalls(key) {
  const t = here(key), o = []; if (!t) return o; const seg = (p, u0, v0, u1, v1) => { const c = Math.cos(p[2]), s = Math.sin(p[2]); return [p[0] + c * u0 - s * v0, p[1] + s * u0 + c * v0, p[0] + c * u1 - s * v1, p[1] + s * u1 + c * v1]; };
  for (const p of t.panels) { const w = p[3] / 2, q = seg(p, -w, 0, w, 0); o.push(p[4] === 3 ? q : Object.assign(q, { kind: p[4] === 2 ? 'hedge' : p[4] === 4 ? 'rail' : 'fence', p, at: p })); }
  for (const [k, s] of Object.entries(SHAPE)) for (const p of t[k] ?? []) { if (s === null) continue; if (k === 'fountain') { o.push([p[0], p[1], p[2]]); continue; } const q = Array.isArray(s) ? seg(p, ...s[1]) : [p[0], p[1], s]; o.push(k === 'memo' ? q : Object.assign(q, { kind: k, p, at: p })); }
  for (const k of ['rack', 'bikes']) for (const p of t[k] ?? []) o.push(Object.assign(seg(p, 0, -p[3] * 0.7, 0, p[3] * 0.7), { kind: k, p, at: p }));
  for (const p of t.gate ?? []) o.push(Object.assign(seg(p, 0, -p[3] / 2, 0, p[3] / 2), { kind: 'gate', p, at: p }));
  for (const p of t.tall ?? []) o.push(Object.assign([p[0], p[1], p[2] === 4 ? 0.8 : p[2] === 5 ? 0.25 : p[4]], { h: p[3] }));
  return o;
}

