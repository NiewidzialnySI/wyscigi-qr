// Położenie obiektów przy ulicach (OpenStreetMap) i ich kształt do zderzeń. Bez DOM i three.js.
import { podworka } from './podworka-dane.js';
import { MEBLE } from './unilever-dane.js';
import { mebleRonda, naJezdni } from './rondo-dane.js';
let store = null; const ready = new Map(), PANEL = 6;
export async function loadMeble(read = () => fetch(new URL('../miasto/meble.json', import.meta.url), { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(`Obiekty uliczne: ${r.status}`); return r.json(); })) { store ??= await read(); }
/** Dane jednego kafla z kawałka miasta (tools/kawalki.mjs); null zapomina kafel. */
export function mebleKafla(key, d) { store ??= {}; if (d) store[key] = d; else delete store[key]; }

const lines = (key, list, skip = 0) => { const [tx, tz] = key.split('_').map(Number); return (list ?? []).map(d => { const o = []; let x = 0, z = 0; for (let i = skip; i < d.length; i += 2) { x += d[i]; z += d[i + 1]; o.push(x / 5 + tx * 1000, z / 5 + tz * 1000); } return o; }); };
/** Rodzaje: cycle (osobna), wspol (część dla rowerów i część dla pieszych), razem (bez podziału), przejazd (przez jezdnię), pasr (pas na jezdni). Dane układa tools/rowery.mjs. */
export const sciezki = (key, rodzaj = 'cycle') => lines(key, store?.[key]?.[rodzaj]);
const siatki = new Map(), SZER = { cycle: 2.8, wspol: 4.6, razem: 3.5, chodnik: 2.4, dukt: 1.8 };
/** Czy punkt leży na ścieżce rowerowej; tam nie rośnie trawa. */
export function naSciezce(x, z) {
  const key = `${Math.floor(x / 1000)}_${Math.floor(z / 1000)}`; if (!store?.[key]) return false; let g = siatki.get(key); if (!g) { siatki.set(key, g = new Map()); if (siatki.size > 60) siatki.delete(siatki.keys().next().value); for (const [k, w] of Object.entries(SZER)) for (const l of sciezki(key, k)) for (let i = 0; i + 3 < l.length; i += 2) { const s = [l[i], l[i + 1], l[i + 2], l[i + 3], w]; for (let a = Math.floor((Math.min(s[0], s[2]) - w) / 25); a <= Math.floor((Math.max(s[0], s[2]) + w) / 25); a++) for (let b = Math.floor((Math.min(s[1], s[3]) - w) / 25); b <= Math.floor((Math.max(s[1], s[3]) + w) / 25); b++) { const q = `${a}_${b}`; g.has(q) ? g.get(q).push(s) : g.set(q, [s]); } } }
  return (g.get(`${Math.floor(x / 25)}_${Math.floor(z / 25)}`) ?? []).some(([ax, az, bx, bz, w]) => { const dx = bx - ax, dz = bz - az, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(ax + dx * u - x, az + dz * u - z) < w; });
}
export const przystanki = key => store?.[key]?.zig ?? [];
export const wewnetrzne = key => lines(key, store?.[key]?.serv);
/** Zawartość kafla; te same obiekty służą do rysowania i do zderzeń. */
export function here(key) {
  if (ready.has(key)) return ready.get(key); const mur = podworka(key)?.mur ?? [], d = store?.[key] ?? (mur.length ? {} : null); if (!d) return null; // mury cmentarzy to zwykłe przęsła
  const t = {}; for (const [k, v] of Object.entries(d)) if (!['fence', 'cycle', 'serv', 'wspol', 'razem', 'przejazd', 'pasr', 'chodnik', 'dukt'].includes(k)) t[k] = v;
  mebleRonda(key, t);
  for (const [k, l] of Object.entries(MEBLE[key] ?? {})) t[k] = [...(t[k] ?? []), ...l];
  t.panels = []; const all = [...(d.fence ?? []), ...mur], L = lines(key, all, 1); // płot jako osobne przęsła, żeby dało się go przebić w jednym miejscu
  L.forEach((l, j) => { for (let i = 0; i + 3 < l.length; i += 2) { const dx = l[i + 2] - l[i], dz = l[i + 3] - l[i + 1], len = Math.hypot(dx, dz), n = Math.max(1, Math.round(len / PANEL)); if (len < 0.4) continue; for (let k = 0; k < n; k++) t.panels.push([l[i] + dx * (k + 0.5) / n, l[i + 1] + dz * (k + 0.5) / n, Math.atan2(dz, dx), len / n, all[j][0]]); } });
  if (t.panele) { t.panels = t.panels.filter(p => !naJezdni(p[0], p[1])); for (const [x, z, a, d, k] of t.panele) { const n = Math.max(1, Math.round(d / PANEL)); for (let i = 0; i < n; i++) { const u = ((i + 0.5) / n - 0.5) * d; t.panels.push([x + Math.cos(a) * u, z + Math.sin(a) * u, a, d / n, k]); } } delete t.panele; }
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

