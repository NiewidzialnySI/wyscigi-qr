// Zakład Unilever przy ul. Kraszewskiego 20. Bryły i kolizje są w kaflach, tu dochodzą dachy ze zdjęcia lotniczego, urządzenia, zbiorniki, naczepy i panele (dane: tools/unilever.py).
import * as THREE from 'three';
import { TILE, height } from './miasto.js';
import { FONT, canvasTex, merge } from './models.js';

let D = null;
export async function loadUnilever(read = () => fetch(new URL('../miasto/unilever.json', import.meta.url), { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(`Unilever: ${r.status}`); return r.json(); })) { D ??= await read(); }
/** Miejsce na zdjęciu lotniczym dla punktu miasta. */
export const naZdjeciu = (x, z) => D ? [(x * D.M[0][0] + z * D.M[1][0] + D.M[2][0]) / D.size[0], 1 - (x * D.M[0][1] + z * D.M[1][1] + D.M[2][1]) / D.size[1]] : [0, 0];
export const plac = () => D && D.yard;

let foto = null;
/** Zdjęcie wczytuje się dopiero, gdy ktoś podjedzie w okolice zakładu. */
function zdjecie(mat) { if (!foto) { foto = new THREE.TextureLoader().load(new URL('../tekstury/unilever.webp', import.meta.url).href, () => { mat.needsUpdate = true; }); foto.colorSpace = THREE.SRGBColorSpace; foto.anisotropy = 4; } if (mat.map !== foto) { mat.map = foto; mat.needsUpdate = true; } }

export function* unileverTile(t, root, cx, cz, std, dach) {
  if (!D || !t.builds.some(b => b.orto)) return; zdjecie(dach);
  const here = (x, z) => x >= t.ox && x < t.ox + TILE && z >= t.oz && z < t.oz + TILE, g = new THREE.Group(); g.position.set(-cx, 0, -cz); root.add(g);
  const add = (list, color, o = {}) => { if (!list.length) return; const flat = list.map(q => { const n = q.index ? q.toNonIndexed() : q; if (!o.map) n.deleteAttribute('uv'); return n; }), m = new THREE.Mesh(merge(flat), std({ color, roughness: 0.6, ...o })); m.userData.own = true; m.castShadow = m.receiveShadow = true; g.add(m); };
  const tube = (a, b, r) => { const d = b.clone().sub(a), q = new THREE.CylinderGeometry(r, r, d.length(), 8, 1); q.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); return q.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  // Urządzenia na dachach: centrale, świetliki i kanały wykryte w pomiarze wysokości
  const top = [], side = [];
  for (const [k, i, lo, hi, ...q] of D.roof) {
    if (k !== t.key) continue; const r = t.builds[i].r, n = r.length / 2; let base = 0; for (let j = 0; j < r.length; j += 2) base += height(r[j], r[j + 1]) / n; const y0 = base + lo * 2 - 0.4, y1 = base + hi * 2, P = [0, 1, 2, 3].map(j => [q[j * 2], q[j * 2 + 1]]), cw = P.reduce((s, p, j) => { const c = P[(j + 1) % 4]; return s + p[0] * c[1] - c[0] * p[1]; }, 0) > 0; if (cw) P.reverse();
    const v = [], uv = [], put = (p, y) => { v.push(p[0], y, p[1]); uv.push(...naZdjeciu(p[0], p[1])); }; for (const j of [0, 1, 2, 0, 2, 3]) put(P[j], y1); const a = new THREE.BufferGeometry(); a.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); a.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); a.computeVertexNormals(); top.push(a);
    const w = []; P.forEach((p, j) => { const c = P[(j + 1) % 4]; for (const [e, y] of [[p, y1], [p, y0], [c, y0], [p, y1], [c, y0], [c, y1]]) w.push(e[0], y, e[1]); }); const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(w, 3)); b.computeVertexNormals(); side.push(b);
  }
  if (top.length) { const q = merge(top); q.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(q.attributes.position.count * 3).fill(1), 3)); const m = new THREE.Mesh(q, dach); m.receiveShadow = true; g.add(m); }
  add(side, '#b9c0c4', { metalness: 0.3, side: THREE.DoubleSide }); yield;
  // Zbiorniki: obręcze, barierka u góry i drabina
  const steel = [];
  for (const [x, z, r, h] of D.tank) { if (!here(x, z)) continue; const y = height(x, z); for (const e of [0.35, 0.7, 1]) steel.push(new THREE.TorusGeometry(r + 0.05, 0.12, 5, 28).rotateX(Math.PI / 2).translate(x, y + h * e, z)); steel.push(new THREE.TorusGeometry(r - 0.2, 0.07, 4, 28).rotateX(Math.PI / 2).translate(x, y + h + 2, z)); for (let i = 0; i < 10; i++) { const a = i * 0.6283; steel.push(tube(V(x + Math.cos(a) * (r - 0.2), y + h, z + Math.sin(a) * (r - 0.2)), V(x + Math.cos(a) * (r - 0.2), y + h + 2, z + Math.sin(a) * (r - 0.2)), 0.06)); } for (const e of [-0.4, 0.4]) steel.push(tube(V(x + r + 0.35, y, z + e), V(x + r + 0.35, y + h + 2, z + e), 0.07)); for (let i = 1; i < h; i += 1) steel.push(tube(V(x + r + 0.35, y + i, z - 0.4), V(x + r + 0.35, y + i, z + 0.4), 0.05)); }
  // Estakady z rurami nad placem
  for (const l of D.pipe) for (let i = 0; i + 1 < l.length; i++) { const [a, b] = [l[i], l[i + 1]]; if (!here((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) continue; const L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L, H = 11; for (const [e, d] of [[-0.9, 0], [-0.3, 0.1], [0.4, 0.05], [0.9, 0]]) steel.push(tube(V(a[0] + nx * e, height(...a) + H + d, a[1] + nz * e), V(b[0] + nx * e, height(...b) + H + d, b[1] + nz * e), 0.24)); for (let s = 0; s <= L; s += 16) { const x = a[0] + (b[0] - a[0]) * s / L, z = a[1] + (b[1] - a[1]) * s / L; for (const e of [-1.2, 1.2]) steel.push(tube(V(x + nx * e, height(x, z), z + nz * e), V(x + nx * e, height(x, z) + H, z + nz * e), 0.16)); } }
  add(steel, '#aeb6bb', { metalness: 0.6, roughness: 0.4 });
  // Naczepy: koła i podwozie pod skrzynią z kafla
  const black = []; for (const [a, b] of D.truck) { if (!here(...a)) continue; const L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; for (const s of [3, 5.6, 8.2, L - 3]) for (const e of [-2.62, 2.62]) { const x = a[0] + u[0] * s - u[1] * e, z = a[1] + u[1] * s + u[0] * e; black.push(new THREE.CylinderGeometry(1, 1, 0.5, 12).rotateX(Math.PI / 2).rotateY(-Math.atan2(u[1], u[0])).translate(x, height(x, z) + 1, z)); } }
  add(black, '#17181a', { roughness: 0.9 });
  // Farma fotowoltaiczna za parkingiem
  const pv = [], legs = []; for (const [a, b] of D.pv) { if (!here((a[0] + b[0]) / 2, a[1])) continue; const L = Math.hypot(b[0] - a[0], b[1] - a[1]), x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, y = height(x, z), q = new THREE.BoxGeometry(L, 0.15, 7.4), w = q.attributes.uv; for (let i = 0; i < w.count; i++) w.setXY(i, w.getX(i) * L / 7.4, w.getY(i)); pv.push(q.rotateX(0.42).rotateY(-Math.atan2(b[1] - a[1], b[0] - a[0])).translate(x, y + 2.6, z)); for (let s = 3; s < L; s += 7) legs.push(tube(V(a[0] + (b[0] - a[0]) * s / L, y - 0.3, a[1] + (b[1] - a[1]) * s / L), V(a[0] + (b[0] - a[0]) * s / L, y + 2.6, a[1] + (b[1] - a[1]) * s / L), 0.14)); }
  add(legs, '#8b9094'); if (pv.length) add(pv, '#ffffff', { roughness: 0.2, metalness: 0.4, map: canvasTex(256, 256, c => { c.fillStyle = '#16294a'; c.fillRect(0, 0, 256, 256); c.strokeStyle = '#7f95b5'; c.lineWidth = 2; for (let i = 0; i <= 256; i += 32) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 256); c.moveTo(0, i); c.lineTo(256, i); c.stroke(); } c.lineWidth = 7; for (const i of [0, 128, 256]) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 256); c.moveTo(0, i); c.lineTo(256, i); c.stroke(); } }, { repeat: [1, 1] }) });
  // Nazwa zakładu na najdłuższych ścianach najwyższych hal
  const big = t.builds.filter(b => b.orto && b.h > 26).sort((a, b) => (b.box[1] - b.box[0]) * (b.box[3] - b.box[2]) - (a.box[1] - a.box[0]) * (a.box[3] - a.box[2])).slice(0, 2), signs = [];
  for (const b of big) { const r = b.r, n = r.length / 2, mx = (b.box[0] + b.box[1]) / 2, mz = (b.box[2] + b.box[3]) / 2; let base = 0; const E = []; for (let j = 0; j < n; j++) { const c = (j + 1) % n, a = [r[j * 2], r[j * 2 + 1]], d = [r[c * 2], r[c * 2 + 1]]; base += height(...a) / n; E.push([Math.hypot(d[0] - a[0], d[1] - a[1]), a, d]); }
    for (const [L, a, d] of E.sort((p, q) => q[0] - p[0]).slice(0, 2)) { let nx = -(d[1] - a[1]) / L, nz = (d[0] - a[0]) / L; const x = (a[0] + d[0]) / 2, z = (a[1] + d[1]) / 2; if ((x - mx) * nx + (z - mz) * nz < 0) { nx = -nx; nz = -nz; } const w = Math.min(44, L * 0.6); signs.push(new THREE.PlaneGeometry(w, w / 4).rotateY(Math.atan2(nx, nz)).translate(x + nx * 0.35, base + b.h - w / 8 - 3, z + nz * 0.35)); } }
  if (signs.length) { const m = new THREE.Mesh(merge(signs), std({ transparent: true, roughness: 0.5, map: canvasTex(1024, 256, c => { c.clearRect(0, 0, 1024, 256); c.fillStyle = '#1f36c7'; c.font = `700 190px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Unilever', 512, 135, 1000); }, { repeat: [1, 1] }) })); m.userData.own = true; g.add(m); }
  yield;
}
