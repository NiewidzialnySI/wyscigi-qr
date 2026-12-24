// Źdźbła trawy tylko wokół graczy: kępki stoją w stałej siatce świata, więc nie skaczą podczas jazdy.
import * as THREE from 'three';
import { TILE, height, tileAt } from './miasto.js';
import { naSciezce } from './meble-dane.js';
import { canvasTex, merge, rng } from './models.js';

const STEP = 1.6, R = 40, MAX = 3200;
const boxes = new WeakMap(), hash = (i, j, k) => { const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
const inside = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > z !== r[j + 1] > z && x < (r[j] - r[i]) * (z - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
const boxed = list => { let b = boxes.get(list); if (!b) boxes.set(list, b = list.map(p => { const q = [1e9, -1e9, 1e9, -1e9], o = p[0]; for (let i = 0; i < o.length; i += 2) { q[0] = Math.min(q[0], o[i]); q[1] = Math.max(q[1], o[i]); q[2] = Math.min(q[2], o[i + 1]); q[3] = Math.max(q[3], o[i + 1]); } return [q, p]; })); return b; };
const on = (list, x, z) => !!list && boxed(list).some(([b, p]) => x > b[0] && x < b[1] && z > b[2] && z < b[3] && inside(p[0], x, z) && !p.slice(1).some(h => inside(h, x, z)));

export function makeGrass(scene, std) {
  const r = rng(77), tex = canvasTex(128, 64, g => { for (let i = 0; i < 70; i++) { const x = 6 + r() * 116, h = 22 + r() * 38, l = (r() - 0.5) * 22, v = 120 + r() * 110, q = g.createLinearGradient(0, 64, 0, 64 - h); q.addColorStop(0, `rgb(${v * 0.72},${v * 0.76},${v * 0.6})`); q.addColorStop(1, `rgb(${v},${v},${v * 0.8})`); g.fillStyle = q; g.beginPath(); g.moveTo(x - 2, 64); g.quadraticCurveTo(x, 64 - h * 0.6, x + l, 64 - h); g.quadraticCurveTo(x + 2, 64 - h * 0.5, x + 2, 64); g.fill(); } });
  const geo = merge([0, 1.05, 2.1].map(a => { const g = new THREE.PlaneGeometry(2.3, 0.62).translate(0, 0.27, 0).rotateY(a), n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); return g; }));
  const mat = std({ map: tex, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 }), _ = (mat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);'); }), mesh = new THREE.InstancedMesh(geo, mat, MAX), M = new THREE.Matrix4(), C = new THREE.Color(), cols = ['#b4d472', '#c2dd80', '#a3c466', '#cdd07e'].map(c => new THREE.Color(c));
  mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.count = 0; mesh.setColorAt(0, C); scene.add(mesh);
  const known = new Map(); let last = [], pending = false;
  const grows = (i, j) => {
    const x = (i + hash(i, j, 1)) * STEP, z = (j + hash(i, j, 2)) * STEP, t = tileAt(x, z); if (!t) return undefined; if (t.beton?.(x, z) || naSciezce(x, z)) return null;
    const town = Math.hypot(t.ox + TILE / 2 - 200, t.oz + TILE / 2 + 900) < 2600; if (town && !on(t.green, x, z) && !on(t.wood, x, z)) return null;
    for (const k of ['asphalt', 'cobble', 'kostka', 'walk', 'paths', 'water', 'place']) if (on(t[k], x, z)) return null;
    for (const [a, b] of [[0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9]]) if (on(t.asphalt, x + a, z + b) || on(t.walk, x + a, z + b)) return null;
    if (t.builds.some(q => x > q.box[0] && x < q.box[1] && z > q.box[2] && z < q.box[3])) return null;
    return [x, height(x, z), z];
  };
  return {
    mesh,
    step(at) {
      if (!pending && at.length === last.length && at.every((p, i) => Math.hypot(p.x - last[i].x, p.z - last[i].z) < 3)) return;
      last = at.map(p => ({ x: p.x, z: p.z })); pending = false; let n = 0, budget = 50; if (known.size > 40000) known.clear(); const seen = at.length > 1 ? new Set() : null, rad = at.length > 1 ? 28 : R;
      for (const p of at) { const ci = Math.round(p.x / STEP), cj = Math.round(p.z / STEP), w = Math.ceil(rad / STEP);
        for (let i = ci - w; i <= ci + w; i++) for (let j = cj - w; j <= cj + w; j++) {
          const d = Math.hypot(i - ci, j - cj) / w; if (d > 1 || n >= MAX) continue; const key = i * 1e6 + j; if (seen) { if (seen.has(key)) continue; seen.add(key); }
          let q = known.get(key); if (q === undefined) { if (budget-- <= 0) { pending = true; continue; } q = grows(i, j); if (q === undefined) continue; known.set(key, q); } if (!q) continue;
          const s = (0.65 + hash(i, j, 3) * 0.7) * Math.min(1, (1 - d) * 5); if (s < 0.1) continue; M.makeRotationY(hash(i, j, 4) * 6.28).scale(new THREE.Vector3(s, s * (0.38 + hash(i, j, 5) * 0.4), s)).setPosition(q[0], q[1], q[2]); mesh.setMatrixAt(n, M); mesh.setColorAt(n++, cols[(hash(i, j, 6) * 4) | 0]);
        } }
      mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
    },
    dispose() { scene.remove(mesh); mesh.dispose(); geo.dispose(); mat.dispose(); tex.dispose(); },
  };
}
