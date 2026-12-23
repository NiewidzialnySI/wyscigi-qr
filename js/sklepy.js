// Szyldy sklepów, paczkomaty i stacje paliw w prawdziwych miejscach (OpenStreetMap).
import * as THREE from 'three';
import { height } from './miasto.js';
import { FONT, box, canvasTex, merge } from './models.js';

let store = null;
export async function loadSklepy(read = () => fetch(new URL('../miasto/sklepy.json', import.meta.url), { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(`Sklepy: ${r.status}`); return r.json(); })) {
  if (store) return; const d = await read(), t = new Map(), at = p => { const k = `${Math.floor(p[0] / 1000)}_${Math.floor(p[1] / 1000)}`; if (!t.has(k)) t.set(k, { signs: [], lockers: [], fuel: [] }); return t.get(k); };
  for (const k of ['signs', 'lockers', 'fuel']) for (const p of d[k]) at(p)[k].push(p); store = t;
}
const BARWY = [[/żabka/i, '#0b7a3b', '#fff'], [/biedronka/i, '#d5121e', '#ffe14a'], [/lidl/i, '#0050a0', '#ffe500'], [/rossmann/i, '#c3002d', '#fff'], [/pepco/i, '#1b4aa0', '#fff'], [/stokrotka/i, '#0c7d3e', '#fff'], [/polomarket/i, '#d6001c', '#fff'], [/aldi/i, '#00245d', '#fff'], [/netto/i, '#ffd400', '#111'], [/dino/i, '#c8102e', '#fff'], [/carrefour/i, '#1e5bc6', '#fff'], [/kaufland|auchan/i, '#d8121b', '#fff'], [/sowa/i, '#5b3a1e', '#f5e6c8'], [/apteka/i, '#0f8a4b', '#fff'], [/orlen/i, '#d9141e', '#fff'], [/shell/i, '#f8cf00', '#c4161c'], [/^bp$/i, '#0a8a3a', '#ffe600'], [/circle k/i, '#d6231e', '#fff'], [/amic/i, '#0a56a5', '#fff'], [/moya/i, '#0f3f86', '#fff'], [/inpost/i, '#ffcd00', '#1a1a1a'], [/dpd/i, '#c8102e', '#fff'], [/allegro/i, '#ff5a00', '#fff'], [/dhl/i, '#ffcc00', '#d40511'], [/pocztex|poczta/i, '#d8232a', '#fff']];
const INNE = [['#23262e', '#f3efe4'], ['#7a2230', '#fff'], ['#1f4a5c', '#fff'], ['#e9e2d0', '#2a2622'], ['#35523a', '#f3efe4'], ['#443a63', '#fff']];
const colors = s => BARWY.find(b => b[0].test(s))?.slice(1) ?? INNE[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % INNE.length];

export function shopKit(std) {
  const cab = new Map();
  return {
    white: std({ color: '#eceeee', roughness: 0.5 }), grey: std({ color: '#8b9094', roughness: 0.5, metalness: 0.4 }), dark: std({ color: '#2a2d31', roughness: 0.6 }), pump: box(1.1, 3.4, 1.8, 0, 1.9, 0), screen: merge([box(1.16, 0.8, 1.2, 0, 2.7, 0), box(1.16, 0.12, 1.86, 0, 3.55, 0)]), isle: box(2.6, 0.35, 7, 0, 0.17, 0), post: box(0.7, 1, 0.7, 0, 0.5, 0), roof: box(1, 1, 1, 0, 0.5, 0), locker: box(1.3, 4.4, 1, 0.1, 2.2, 0), top: box(2.5, 0.16, 1.03, 0.5, 4.5, 0),
    cabinet(brand) { // każda firma ma swoją szafę
      const key = colors(brand)[0] + brand; if (cab.has(key)) return cab.get(key); const [bg, fg] = colors(brand);
      const face = std({ roughness: 0.45, map: canvasTex(512, 320, g => {
        g.fillStyle = bg; g.fillRect(0, 0, 512, 320); g.fillStyle = fg; g.font = `700 40px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(brand, 256, 30, 480);
        for (let c = 0; c < 8; c++) { if (c === 4) { g.fillStyle = '#20242a'; g.fillRect(c * 63 + 6, 58, 58, 256); g.fillStyle = '#7fc4ff'; g.fillRect(c * 63 + 13, 110, 44, 58); continue; } let y = 58; const H = [[42, 42, 42, 64, 64], [64, 42, 42, 42, 64], [90, 64, 58, 42]][c % 3]; for (const h of H) { g.fillStyle = /inpost/i.test(brand) ? '#e9eaeb' : '#dfe1e3'; g.fillRect(c * 63 + 7, y, 57, h - 4); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(c * 63 + 57, y + h / 2 - 7, 3, 12); y += h; } }
      }) }), side = std({ color: bg, roughness: 0.5 }), m = [face, side, side, side, side, side]; cab.set(key, m); return m;
    },
    bin() { return [this.white, this.grey, this.dark, ...[...cab.values()].flat()]; }, shared() { return [this.pump, this.screen, this.isle, this.post, this.roof, this.locker, this.top]; },
  };
}
/** Czy w punkcie jest stacja paliw (tam naprawia się auto). */
export const atFuel = (x, z) => [...(store?.values() ?? [])].some(t => t.fuel.some(f => Math.hypot(f[0] - x, f[1] - z) < 26));
/** Przeszkody: szafy jako odcinki, dystrybutory i słupy jako koła. */
export function shopWalls(key) {
  const d = store?.get(key), o = []; if (!d) return o;
  for (const [x, z, a, , w] of d.lockers) { const s = Math.sin(a) * w / 2, c = Math.cos(a) * w / 2, n = Math.max(2, Math.round(w / 1.2)); for (let i = 0; i <= n; i++) { const k = i / n * 2 - 1; o.push([x - s * k, z + c * k, 0.7]); } }
  for (const f of d.fuel) for (const [x, z] of pumps(f)) for (const e of [-2, 0, 2]) o.push([x - Math.sin(f[2]) * e, z + Math.cos(f[2]) * e, 1.1]);
  return o;
}
const pumps = ([x, z, a, L, W]) => { const n = Math.max(1, Math.min(5, Math.round(L / 15))), m = W > 26 ? 2 : 1, o = []; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const u = (i + 0.5) / n * L - L / 2, v = m > 1 ? (j - 0.5) * W * 0.5 : 0; o.push([x + Math.cos(a) * u - Math.sin(a) * v, z + Math.sin(a) * u + Math.cos(a) * v]); } return o; };

export function* shopTile(key, root, cx, cz, k, std, { many, mat4, clear }) {
  const d = store?.get(key); if (!d) return; const g = new THREE.Group(); g.position.set(-cx, 0, -cz); root.add(g); const o = { parent: g };
  const by = new Map(); for (const p of d.lockers) if (clear(p[0], p[1])) (by.get(p[3]) ?? by.set(p[3], []).get(p[3])).push(mat4(p[0], height(p[0], p[1]), p[1], -p[2], [1, 1, p[4]]));
  for (const [b, l] of by) { many(k.locker, k.cabinet(b), l, o); many(k.top, k.dark, l, o); } yield;
  const plates = d.signs.filter(p => clear(p[0], p[1])).map(p => ({ x: p[0], z: p[1], a: p[2], w: p[3], h: Math.min(1.7, p[3] * 0.2) + (p[5] ? 0.7 : 0), s: p[4], y: p[5] ? 6.4 : 5.6 })), pu = [], po = [], ro = [], is = [], st = [];
  for (const f of d.fuel) {
    if (!clear(f[0], f[1])) continue; const [x, z, a, L, W, name, tx, tz, ta] = f, y = height(x, z), c = Math.cos(a), s = Math.sin(a);
    ro.push(mat4(x, y + 10, z, -a, [L, 1.7, W])); for (const [X, Z] of pumps(f)) { const h = height(X, Z); is.push(mat4(X, h, Z, -a)); for (const e of [-1.7, 1.7]) pu.push(mat4(X - s * e, h + 0.2, Z + c * e, -a)); po.push(mat4(X, h, Z, -a, [1, y + 10 - h, 1])); }
    for (const [r, w, D] of [[0, W, L], [1, L, W], [2, W, L], [3, L, W]]) { const b = a + r * Math.PI / 2; plates.push({ x: x + Math.cos(b) * (D / 2 + 0.06), z: z + Math.sin(b) * (D / 2 + 0.06), a: b, w: Math.min(w, 15), h: 1.6, s: name, y: 10.85, base: y }); }
    if (clear(tx, tz)) { const h = height(tx, tz); st.push(mat4(tx, h - 0.4, tz, -ta, [0.8, 13, 5.4])); for (const e of [0, Math.PI]) { const b = ta + e, P = (dy, H, t) => plates.push({ x: tx + Math.cos(b) * 0.36, z: tz + Math.sin(b) * 0.36, a: b, w: 5, h: H, s: t, y: dy, base: h, cn: t === name ? null : ['#101215', '#ffb21a'] }); P(11.2, 1.8, name); ['95', '98', 'ON', 'LPG'].forEach((t, i) => P(8.8 - i * 1.6, 1.3, t)); } }
  }
  many(k.roof, k.white, ro, o); many(k.pump, k.white, pu, o); many(k.screen, k.dark, pu, o); many(k.isle, k.grey, is, o); many(k.post, k.grey, po, o); many(k.roof, k.dark, st, o); yield;
  if (!plates.length) return;
  // Wszystkie szyldy kafla na jednym obrazku
  const cells = new Map(); for (const p of plates) { p.k = p.s + (p.cn ?? ''); if (!cells.has(p.k)) cells.set(p.k, [cells.size, p]); }
  const cols = 4, rows = Math.max(1, Math.ceil(cells.size / cols)), cw = 256, ch = 48, H = rows * ch, tex = canvasTex(cw * cols, H, q => { for (const [i, p] of cells.values()) { const [bg, fg] = p.cn ?? colors(p.s), x = (i % cols) * cw, y = Math.floor(i / cols) * ch; q.fillStyle = bg; q.fillRect(x, y, cw, ch); q.fillStyle = fg; q.font = `700 33px ${FONT}`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(p.s, x + cw / 2, y + ch / 2 + 2, cw - 18); } });
  const v = [], uv = [], idx = [], bx = [];
  for (const p of plates) {
    const c = Math.cos(p.a), s = Math.sin(p.a), y = (p.base ?? height(p.x, p.z)) + p.y, i = cells.get(p.k)[0], u0 = (i % cols) / cols, v1 = 1 - Math.floor(i / cols) / rows, n = v.length / 3;
    for (const [e, f] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) { v.push(p.x + c * 0.24 + s * e * p.w / 2 - cx, y + f * p.h / 2, p.z + s * 0.24 - c * e * p.w / 2 - cz); uv.push(u0 + (e > 0 ? 1 : 0) / cols, v1 - (f > 0 ? 0 : 1) / rows); } idx.push(n, n + 2, n + 1, n, n + 3, n + 2);
    if (p.base === undefined) bx.push(mat4(p.x + c * 0.1, y - p.h / 2, p.z + s * 0.1, -p.a, [0.26, p.h, p.w]));
  }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setIndex(idx); q.computeVertexNormals();
  const m = new THREE.Mesh(q, std({ map: tex, emissiveMap: tex, emissive: '#fff', emissiveIntensity: 0.22, roughness: 0.5 })); m.userData.own = true; root.add(m); many(k.roof, k.dark, bx, o);
}
