// Zakład Unilever przy ul. Kraszewskiego 20. Bryły i kolizje są w kaflach, tu dochodzą urządzenia na dachach, zbiorniki, naczepy i panele (dane: tools/unilever.py).
import * as THREE from 'three';
import { TILE, height } from './miasto.js';
import { FONT, canvasTex, merge } from './models.js';
import { nawierzchnie, ustaw } from './unilever-dane.js';

const litera = (c, x, y, r, k) => { c.strokeStyle = k; c.lineWidth = r * 0.42; c.beginPath(); c.moveTo(x - r * 0.75, y - r); c.lineTo(x - r * 0.75, y + r * 0.1); c.arc(x, y + r * 0.1, r * 0.75, Math.PI, 0, true); c.lineTo(x + r * 0.75, y - r); c.stroke(); };
let D = null;
export async function loadUnilever(read = () => fetch(new URL('../miasto/unilever.json', import.meta.url), { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(`Unilever: ${r.status}`); return r.json(); })) { D ??= await read(); ustaw(D.M); }
export const plac = () => D && D.yard;


export function* unileverTile(t, root, cx, cz, std, dach) {
  if (!D || !t.builds.some(b => b.orto)) return; 
  const here = (x, z) => x >= t.ox && x < t.ox + TILE && z >= t.oz && z < t.oz + TILE, g = new THREE.Group(); g.position.set(-cx, 0, -cz); root.add(g);
  const add = (list, color, o = {}) => { if (!list.length) return; const flat = list.map(q => { const n = q.index ? q.toNonIndexed() : q; if (!o.map) n.deleteAttribute('uv'); return n; }), m = new THREE.Mesh(merge(flat), std({ color, roughness: 0.6, ...o })); m.userData.own = true; m.castShadow = m.receiveShadow = true; g.add(m); };
  const tube = (a, b, r) => { const d = b.clone().sub(a), q = new THREE.CylinderGeometry(r, r, d.length(), 8, 1); q.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); return q.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  // Urządzenia na dachach: centrale, świetliki i kanały wykryte w pomiarze wysokości
  const top = [], side = [];
  for (const [k, i, lo, hi, ...q] of D.roof) {
    if (k !== t.key) continue; const r = t.builds[i].r, n = r.length / 2; let base = 0; for (let j = 0; j < r.length; j += 2) base += height(r[j], r[j + 1]) / n; const y0 = base + lo * 2 - 0.4, y1 = base + hi * 2, P = [0, 1, 2, 3].map(j => [q[j * 2], q[j * 2 + 1]]), cw = P.reduce((s, p, j) => { const c = P[(j + 1) % 4]; return s + p[0] * c[1] - c[0] * p[1]; }, 0) > 0; if (cw) P.reverse();
    const v = [], uv = [], put = (p, y) => { v.push(p[0], y, p[1]); uv.push(p[0] / 24, p[1] / 24); }; for (const j of [0, 1, 2, 0, 2, 3]) put(P[j], y1); const a = new THREE.BufferGeometry(); a.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); a.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); a.computeVertexNormals(); top.push(a);
    const w = []; P.forEach((p, j) => { const c = P[(j + 1) % 4]; for (const [e, y] of [[p, y1], [p, y0], [c, y0], [p, y1], [c, y0], [c, y1]]) w.push(e[0], y, e[1]); }); const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(w, 3)); b.computeVertexNormals(); side.push(b);
  }
  if (top.length) { const q = merge(top); q.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(q.attributes.position.count * 3).fill(0.78), 3)); const m = new THREE.Mesh(q, dach); m.receiveShadow = true; g.add(m); }
  add(side, '#b9c0c4', { metalness: 0.3, side: THREE.DoubleSide }); yield;
  // Zbiorniki: obręcze, barierka u góry i drabina
  const steel = [];
  for (const [x, z, r, h] of D.tank) { if (!here(x, z)) continue; const y = height(x, z); for (const e of [0.35, 0.7, 1]) steel.push(new THREE.TorusGeometry(r + 0.05, 0.12, 5, 28).rotateX(Math.PI / 2).translate(x, y + h * e, z)); steel.push(new THREE.TorusGeometry(r - 0.2, 0.07, 4, 28).rotateX(Math.PI / 2).translate(x, y + h + 2, z)); for (let i = 0; i < 10; i++) { const a = i * 0.6283; steel.push(tube(V(x + Math.cos(a) * (r - 0.2), y + h, z + Math.sin(a) * (r - 0.2)), V(x + Math.cos(a) * (r - 0.2), y + h + 2, z + Math.sin(a) * (r - 0.2)), 0.06)); } for (const e of [-0.4, 0.4]) steel.push(tube(V(x + r + 0.35, y, z + e), V(x + r + 0.35, y + h + 2, z + e), 0.07)); for (let i = 1; i < h; i += 1) steel.push(tube(V(x + r + 0.35, y + i, z - 0.4), V(x + r + 0.35, y + i, z + 0.4), 0.05)); }
  // Estakady z rurami nad placem
  for (const l of [...D.pipe, [[-4832, -2235], [-4800, -2262], [-4757, -2290]], [[-5128, -2208], [-5060, -2176], [-4990, -2142]]]) for (let i = 0; i + 1 < l.length; i++) { const [a, b] = [l[i], l[i + 1]]; if (!here((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) continue; const L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L, H = 11; for (const [e, d] of [[-0.9, 0], [-0.3, 0.1], [0.4, 0.05], [0.9, 0]]) steel.push(tube(V(a[0] + nx * e, height(...a) + H + d, a[1] + nz * e), V(b[0] + nx * e, height(...b) + H + d, b[1] + nz * e), 0.24)); for (let s = 0; s <= L; s += 16) { const x = a[0] + (b[0] - a[0]) * s / L, z = a[1] + (b[1] - a[1]) * s / L; for (const e of [-1.2, 1.2]) steel.push(tube(V(x + nx * e, height(x, z), z + nz * e), V(x + nx * e, height(x, z) + H, z + nz * e), 0.16)); } }
  add(steel, '#aeb6bb', { metalness: 0.6, roughness: 0.4 });
  // Naczepy: koła i podwozie pod skrzynią z kafla
  const black = []; for (const [a, b] of D.truck) { if (!here(...a)) continue; const L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; for (const s of [3, 5.6, 8.2, L - 3]) for (const e of [-2.62, 2.62]) { const x = a[0] + u[0] * s - u[1] * e, z = a[1] + u[1] * s + u[0] * e; black.push(new THREE.CylinderGeometry(1, 1, 0.5, 12).rotateX(Math.PI / 2).rotateY(-Math.atan2(u[1], u[0])).translate(x, height(x, z) + 1, z)); } }
  add(black, '#17181a', { roughness: 0.9 });
  // Farma fotowoltaiczna za parkingiem
  const pv = [], legs = []; for (const [a, b] of D.pv) { if (!here((a[0] + b[0]) / 2, a[1])) continue; const L = Math.hypot(b[0] - a[0], b[1] - a[1]), x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, y = height(x, z), q = new THREE.BoxGeometry(L, 0.15, 7.4), w = q.attributes.uv; for (let i = 0; i < w.count; i++) w.setXY(i, w.getX(i) * L / 7.4, w.getY(i)); pv.push(q.rotateX(0.42).rotateY(-Math.atan2(b[1] - a[1], b[0] - a[0])).translate(x, y + 2.6, z)); for (let s = 3; s < L; s += 7) legs.push(tube(V(a[0] + (b[0] - a[0]) * s / L, y - 0.3, a[1] + (b[1] - a[1]) * s / L), V(a[0] + (b[0] - a[0]) * s / L, y + 2.6, a[1] + (b[1] - a[1]) * s / L), 0.14)); }
  add(legs, '#8b9094'); if (pv.length) add(pv, '#ffffff', { roughness: 0.2, metalness: 0.4, map: canvasTex(256, 256, c => { c.fillStyle = '#16294a'; c.fillRect(0, 0, 256, 256); c.strokeStyle = '#7f95b5'; c.lineWidth = 2; for (let i = 0; i <= 256; i += 32) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 256); c.moveTo(0, i); c.lineTo(256, i); c.stroke(); } c.lineWidth = 7; for (const i of [0, 128, 256]) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 256); c.moveTo(0, i); c.lineTo(256, i); c.stroke(); } }, { repeat: [1, 1] }) });
  // Rama przy ścianie: punkt początkowy, kierunek wzdłuż ściany i na zewnątrz
  const rama = (A, B) => { const L = Math.hypot(B[0] - A[0], B[1] - A[1]), u = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], n = [-u[1], u[0]], y0 = (height(...A) + height(...B)) / 2; return { L, y0, a: Math.atan2(n[0], n[1]), at: (s, o) => [A[0] + u[0] * s + n[0] * o, A[1] + u[1] * s + n[1] * o] }; };
  const farba = {}, B = (r, c, s, y, o, w, h, d) => { const [x, z] = r.at(s, o); (farba[c] ??= []).push(new THREE.BoxGeometry(w, h, d).rotateY(r.a).translate(x, r.y0 + y + h / 2, z)); };
  const slup = (c, x, z, r, h, y = 0) => (farba[c] ??= []).push(new THREE.CylinderGeometry(r, r, h, 8).translate(x, height(x, z) + y + h / 2, z));
  const obraz = (r, s, y, o, w, h, px, f) => { const [x, z] = r.at(s, o), q = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateY(r.a).translate(x, r.y0 + y, z), std({ transparent: true, roughness: 0.5, map: canvasTex(px, Math.round(px * h / w), f, { repeat: [1, 1] }) })); q.userData.own = true; g.add(q); };
  // Biurowiec: tablica z nazwą, wejście, maszty z flagami, szklana klatka schodowa i urządzenia na dachu
  if (here(-4948, -2176)) {
    const p = rama([-4954.2, -2130.4], [-4917.4, -2209]), t2 = rama([-4942.6, -2220.8], [-4979, -2141.8]);
    obraz(p, p.L * 0.56, 24, 0.5, 34, 7.5, 1024, (c, W, H) => { c.clearRect(0, 0, W, H); c.fillStyle = '#fff'; c.fillRect(0, 0, 250, H); litera(c, 125, H * 0.42, 62, '#1f36c7'); c.fillStyle = '#1f36c7'; c.font = `700 40px ${FONT}`; c.textAlign = 'center'; c.fillText('Unilever', 125, H - 22, 220); c.fillStyle = '#fff'; c.font = `700 92px ${FONT}`; c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillText('Unilever Polska', 290, H * 0.55, 720); });
    B(p, '#2f6fc4', p.L * 0.52, 0, 1.2, 9, 7, 2.4); B(p, '#22303a', p.L * 0.52, 0.3, 2.45, 6, 5.6, 0.1); B(p, '#d7dadb', p.L * 0.52, 7, 2.6, 13, 0.6, 6); B(p, '#c9c4b6', p.L * 0.52, 0, 4, 12, 0.35, 5);
    for (const e of [0.2, 0.36, 0.72, 0.86]) B(p, '#4f7a3a', p.L * e, 0, 2.2, 9, 1.5, 1.8);
    [['#ffffff', '#d4213d'], ['#1c3f94', '#1c3f94'], ['#ffffff', '#1f36c7']].forEach(([g1, g2], i) => { const s = p.L * (0.1 + i * 0.1), [x, z] = p.at(s, 11); slup('#e6e9ea', x, z, 0.13, 17); const y = height(x, z) - p.y0; B(p, g1, s + 2.4, y + 14.8, 11, 4.6, 1.4, 0.06); B(p, g2, s + 2.4, y + 13.4, 11, 4.6, 1.4, 0.06); if (i === 1) for (let k = 0; k < 8; k++) B(p, '#ffcc00', s + 2.4 + Math.cos(k * 0.785) * 0.8, y + 14.7 + Math.sin(k * 0.785) * 0.8, 11, 0.24, 0.24, 0.12); if (i === 2) B(p, '#1f36c7', s + 2.4, y + 15, 11, 1.2, 0.9, 0.1); });
    B(t2, '#6fa3c4', t2.L * 0.55, 8, 0.4, 13, 23, 1); for (let i = 0; i <= 4; i++) B(t2, '#1f4fa0', t2.L * 0.55 - 6.5 + i * 3.25, 8, 0.95, 0.35, 23.3, 0.3); for (let i = 0; i <= 5; i++) B(t2, '#1f4fa0', t2.L * 0.55, 8 + i * 4.6, 0.95, 13.2, 0.35, 0.3);
    for (let i = 0; i < 14; i++) B(p, '#c4c9cb', 6 + i * 5.7, 33, -8 - (i * 7 % 11), 1.8 + i % 3, 1.6 + i % 2, 1.8); { const [x, z] = p.at(5, -20); slup('#9aa0a3', x, z, 0.12, 14, 33); }
  }
  // Ściana nad rampami od strony torów: blacha, rząd okien i niebieska tablica „UNILEVER Polska”
  yield;
  if (here(-5056, -2186)) { const p = rama([-5091, -2197.2], [-5024.9, -2166.3]); obraz(p, p.L / 2, 18.4, 0.15, p.L, 13.4, 2048, (c, W, H) => {
    c.fillStyle = '#d9dcdc'; c.fillRect(0, 0, W, H); for (let x = 0; x < W; x += 14) { c.fillStyle = 'rgba(50,58,64,.18)'; c.fillRect(x, 0, 4, H); }
    for (let i = 0; i < 13; i++) { const x = 40 + i * 155; c.fillStyle = '#f4f4f0'; c.fillRect(x - 4, H * 0.56, 108, H * 0.2); c.fillStyle = '#2b373f'; for (let k = 0; k < 3; k++) c.fillRect(x + k * 34, H * 0.575, 30, H * 0.17); }
  });
    yield; const q = rama([-5073.6, -2189.2], [-5014.3, -2160.7]); obraz(q, q.L / 2, 22.3, 0.15, q.L, 6.6, 2048, (c, W, H) => { c.fillStyle = '#17408f'; c.fillRect(0, 0, W, H); c.fillStyle = '#fff'; c.font = `700 ${H * 0.72}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('UNILEVER Polska', W / 2, H * 0.54, W * 0.8); }); }
  // Wiata na rowery przy parkingu pracowników: beżowy dach na niebieskich słupach
  yield;
  if (here(-4815, -2234)) { const p = rama([-4829.6, -2231.2], [-4804.7, -2248.7]), q = -1; B(p, '#d8c99a', p.L / 2, 10, 9.2 * q * -1, p.L + 1, 0.9, 20); for (const s of [0.6, p.L / 2, p.L - 0.6]) for (const o of [0.6, 17.6]) { const [x, z] = p.at(s, o); slup('#2f6fc4', x, z, 0.25, 10.4); } obraz({ ...p, a: p.a }, p.L / 2, 8.6, 19.4, 9, 1.8, 512, (c, W, H) => { c.fillStyle = '#1f4fa0'; c.fillRect(0, 0, W, H); c.fillStyle = '#fff'; c.font = `700 ${H * 0.6}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Rowery', W / 2, H * 0.54); }); }
  // Brama: budka ochrony i znak STOP; obok, na skwerze, żółte pole dla drona
  const N = nawierzchnie();
  if (N && here(...N.dron)) {
    const p = rama([-4891.4, -2099.8], [-4885.8, -2112.4]); obraz(p, p.L / 2, 7.6, 0.4, 8, 1.5, 512, (c, W, H) => { c.fillStyle = '#1f4fa0'; c.fillRect(0, 0, W, H); c.fillStyle = '#fff'; c.font = `700 ${H * 0.7}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('OCHRONA', W / 2, H * 0.56); });
    const [x, z] = N.dron, y = height(x, z); for (const [a, b] of [[-5, -5], [5, -5], [5, 5], [-5, 5]]) { (farba['#e2662a'] ??= []).push(new THREE.ConeGeometry(0.35, 0.9, 10).translate(x + a * 1.12, height(x + a * 1.12, z + b * 1.12) + 0.45, z + b * 1.12)); }
    const c = (k, q) => (farba[k] ??= []).push(q); c('#e9ecee', new THREE.BoxGeometry(1.5, 0.45, 0.9).translate(x, y + 0.85, z)); c('#17181a', new THREE.SphereGeometry(0.22, 10, 8).translate(x + 0.75, y + 0.62, z)); for (const e of [-0.45, 0.45]) { c('#2b2f33', new THREE.BoxGeometry(1.5, 0.08, 0.08).translate(x, y + 0.1, z + e)); for (const d of [-0.5, 0.5]) c('#2b2f33', new THREE.BoxGeometry(0.07, 0.7, 0.07).translate(x + d, y + 0.42, z + e)); }
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c('#cfd4d7', tube(V(x, y + 0.95, z), V(x + a * 1.15, y + 1.05, z + b * 1.15), 0.07)); c('#2b2f33', new THREE.CylinderGeometry(0.13, 0.13, 0.3, 8).translate(x + a * 1.15, y + 1.15, z + b * 1.15)); c('#1c1e20', new THREE.BoxGeometry(1.5, 0.03, 0.12).rotateY(a * b * 0.7).translate(x + a * 1.15, y + 1.32, z + b * 1.15)); }
    slup('#c9cdd0', x + 8, z - 7, 0.09, 6); c('#e2662a', new THREE.ConeGeometry(0.42, 2.4, 10, 1, true).rotateZ(1.45).translate(x + 9.3, height(x + 8, z - 7) + 5.7, z - 7));
  }
  for (const [c, l] of Object.entries(farba)) add(l, c);
  yield;
}
