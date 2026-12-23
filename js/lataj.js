// Samolot i dron gracza: modele i lot. Fizyka bez DOM; modele buduje `latacz`.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box } from './models.js';

const cyl = (r0, r1, h, n = 16) => new THREE.CylinderGeometry(r1, r0, h, n), join = l => mergeGeometries(l.map(g => (g.index ? g.toNonIndexed() : g)));
const rod = (a, b, r) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), g = cyl(r, r, d.length(), 8).translate(0, d.length() / 2, 0); return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(...a); };
/** Kadłub z przekrojów [x, wysokość środka, szerokość, wysokość]. */
function hull(sec, n = 20) {
  const v = [], uv = [], idx = []; sec.forEach(([x, y, w, h], i) => { for (let j = 0; j <= n; j++) { const a = j / n * 6.2832, c = Math.cos(a), s = Math.sin(a), k = 0.8; v.push(x, y + Math.sign(s) * Math.abs(s) ** k * h / 2, Math.sign(c) * Math.abs(c) ** k * w / 2); uv.push(i / sec.length, j / n); } });
  for (let i = 0; i + 1 < sec.length; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, b = a + n + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Płat: profil lotniczy rozciągnięty od nasady do końcówki. */
export function wing(x, y, z0, z1, c0, c1, up = 0, thick = 0.12, sweep = 0) {
  const P = [[0.5, 0], [0.4, 0.55], [0.15, 1], [-0.2, 0.75], [-0.5, 0.05], [-0.2, -0.3], [0.2, -0.45], [0.42, -0.3]], v = [], idx = [], n = P.length;
  for (const [z, c, u, sw] of [[z0, c0, 0, 0], [z1, c1, up, sweep]]) for (const [a, b] of P) v.push(x + a * c - sw, y + u + b * thick * c * 0.7, z); const f = z1 > z0;
  for (let j = 0; j < n; j++) { const a = j, b = (j + 1) % n; f ? idx.push(a, b, a + n, b, b + n, a + n) : idx.push(a, a + n, b, b, a + n, b + n); } for (let j = 1; j + 1 < n; j++) f ? idx.push(n, n + j, n + j + 1) : idx.push(n, n + j + 1, n + j);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(v.length / 3 * 2).fill(0), 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export function latacz(kind, color) {
  const g = new THREE.Group(), std = o => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...o }), paint = new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.08, side: THREE.DoubleSide }), white = std({ color: '#eceae3', roughness: 0.4 }), dark = std({ color: '#17191c', roughness: 0.6 }), metal = std({ color: '#b9bec3', roughness: 0.3, metalness: 0.8 }), glass = std({ color: '#101a22', roughness: 0.05, metalness: 0.5 });
  const blur = std({ color: '#30343a', transparent: true, opacity: 0.22, depthWrite: false }), lamp = c => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(3) });
  const put = (geo, mat, to = g, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; to.add(m); return m; }, spin = [];
  if (kind === 'samolot') {
    put(hull([[3.55, 1.35, 0.3, 0.3], [3.4, 1.35, 0.85, 0.85], [2.6, 1.38, 1.15, 1.15], [1.5, 1.45, 1.25, 1.3], [0, 1.5, 1.25, 1.35], [-1.4, 1.52, 0.9, 0.95], [-3, 1.62, 0.42, 0.5], [-3.9, 1.7, 0.14, 0.3]]), white);
    put(hull([[1.45, 1.95, 0.5, 0.1], [0.95, 2.15, 0.95, 0.85], [0.1, 2.2, 1, 1], [-0.8, 2.08, 0.85, 0.75], [-1.7, 1.85, 0.4, 0.2]]), glass);
    put(join([-1, 1].flatMap(s => [wing(0.55, 1.12, s * 0.45, s * 5.2, 1.7, 1.05, 0.42, 0.13, 0.25), wing(-3.35, 1.75, s * 0.1, s * 1.75, 0.95, 0.6, 0.05, 0.1, 0.2)])), paint);
    put(join([box(0.95, 1.5, 0.1, -3.55, 2.45, 0), box(0.5, 0.35, 0.09, -3, 1.95, 0)]), paint); put(join([-1, 1].map(s => box(0.75, 0.1, 0.12, 0.35, 1.58, s * 5.22))), paint);
    put(join([box(4.8, 0.13, 1.262, 0.3, 1.42, 0)]), paint, g, false);
    put(join([rod([1.0, 1.1, 0.55], [0.7, 0.4, 1.15], 0.06), rod([1.0, 1.1, -0.55], [0.7, 0.4, -1.15], 0.06), rod([2.7, 1.0, 0], [2.8, 0.35, 0], 0.06)]), metal); put(join([[0.7, 1.15], [0.7, -1.15], [2.8, 0]].map(([x, z]) => cyl(0.32, 0.32, 0.2, 18).rotateX(Math.PI / 2).translate(x, 0.32, z))), dark);
    const p = new THREE.Group(); p.position.set(3.68, 1.35, 0); g.add(p); put(new THREE.SphereGeometry(0.24, 14, 10).scale(1.5, 1, 1), paint, p); put(join([0, 1, 2].map(i => box(0.07, 1.5, 0.2, 0, 0.75, 0).rotateX(i * 2.094))), dark, p); spin.push([p, 'x', 60]); put(new THREE.CircleGeometry(1.5, 28).rotateY(Math.PI / 2).translate(3.75, 1.35, 0), blur, g, false);
    for (const [s, c] of [[-1, '#ff2010'], [1, '#20ff50']]) put(new THREE.SphereGeometry(0.07, 8, 6).translate(0.55, 1.6, s * 5.3), lamp(c), g, false);
  } else {
    put(hull([[1.05, 0.85, 0.3, 0.14], [0.85, 0.87, 0.62, 0.34], [0.2, 0.9, 0.82, 0.46], [-0.5, 0.92, 0.78, 0.44], [-0.95, 0.9, 0.5, 0.26]]), white); put(box(1.1, 0.12, 0.5, -0.1, 1.15, 0), paint); put(box(0.5, 0.06, 0.52, 0.35, 1.13, 0), dark);
    const M = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => [a * 1.25, b * 1.35]);
    put(join(M.map(([x, z]) => rod([x * 0.35, 0.92, z * 0.25], [x, 1.02, z], 0.085))), dark); put(join(M.map(([x, z]) => cyl(0.19, 0.17, 0.34).translate(x, 1.05, z))), metal); put(join(M.map(([x, z]) => new THREE.TorusGeometry(0.86, 0.045, 6, 28).rotateX(Math.PI / 2).translate(x, 1.24, z))), paint);
    put(join([-0.5, 0.5].flatMap(z => [rod([0.45, 0.7, z * 0.6], [0.6, 0.12, z * 1.3], 0.045), rod([-0.45, 0.7, z * 0.6], [-0.6, 0.12, z * 1.3], 0.045), rod([-0.95, 0.1, z * 1.3], [0.95, 0.1, z * 1.3], 0.05)])), dark);
    put(new THREE.SphereGeometry(0.21, 14, 12).translate(0.92, 0.6, 0), dark); put(cyl(0.12, 0.12, 0.08).rotateZ(Math.PI / 2).translate(1.12, 0.6, 0), glass);
    M.forEach(([x, z], i) => { const p = new THREE.Group(); p.position.set(x, 1.27, z); g.add(p); put(join([box(1.5, 0.025, 0.12), box(0.14, 0.1, 0.14)]), dark, p); spin.push([p, 'y', i % 3 ? 48 : -48]); put(new THREE.CircleGeometry(0.78, 22).rotateX(-Math.PI / 2).translate(x, 1.29, z), blur, g, false); put(new THREE.SphereGeometry(0.06, 8, 6).translate(x * 1.02, 0.86, z), lamp(x > 0 ? '#20ff50' : '#ff2010'), g, false); });
  }
  return { g, step(dt, c) { for (const [p, ax, v] of spin) p.rotation[ax] += v * dt * (kind === 'dron' ? 1 : 0.25 + Math.min(1, Math.abs(c.speed) / 60)); } };
}
