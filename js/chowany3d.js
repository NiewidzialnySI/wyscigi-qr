// Wygląd Chowanego: świecąca granica strefy, strumień wody, siatka i pociski.
import * as THREE from 'three';
import { STREFA } from './chowany.js';
import { height } from './miasto.js';

/** Półprzezroczysta ściana wokół strefy: u dołu wyraźna, ku górze znika. */
export function makeStrefa(scene, x, z) {
  const n = 128, v = [], c = [], idx = []; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, X = x + Math.cos(a) * STREFA, Z = z + Math.sin(a) * STREFA, y = height(X, Z); v.push(X, y - 12, Z, X, y + 34, Z); c.push(1, 0.42, 0.1, 0.5, 1, 0.42, 0.1, 0); if (i < n) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 4)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false })); m.renderOrder = 4; scene.add(m);
  return () => { m.removeFromParent(); g.dispose(); m.material.dispose(); };
}
/** Woda ze strażackiej armatki, jedna klatka strumienia z (x, y, z) do celu q. */
export function struga(P, x, y, z, q, kolor, dt) {
  const dx = q.x - x, dz = q.z - z, d = Math.hypot(dx, dz) || 1, v = 78, t = Math.max(0.12, d / v), g = 26, ile = Math.max(1, Math.round(dt * 150));
  for (let i = 0; i < ile; i++) { const u = Math.random() * dt; P.spawn(x + dx / d * v * u, y, z + dz / d * v * u, { color: kolor, vx: dx / d * v, vz: dz / d * v, vy: (q.y - y) / t + g * t / 2, jitter: 1.6, g, life: t * 1.1, size: 0.35, grow: 1.5, alpha: 0.62, drag: 0 }); }
  if (Math.random() < dt * 40) P.burst(q.x, q.y, q.z, 3, { color: kolor, jitter: 8, vy: 6, g: 30, life: 0.6, size: 0.4, grow: 1.4, alpha: 0.5, drag: 0.8 });
}
/** Jeden strzał: smuga do celu i rozbłysk na końcu. */
export function smuga(P, bron, x, y, z, q) {
  const dx = q.x - x, dy = q.y - y, dz = q.z - z, d = Math.hypot(dx, dy, dz) || 1, siatka = bron === 'siatka', n = Math.min(60, Math.ceil(d / 1.5));
  for (let i = 0; i < n; i++) { const u = i / n; P.spawn(x + dx * u, y + dy * u, z + dz * u, siatka ? { color: '#f2efe4', jitter: 0.8, life: 0.18 + u * 0.22, size: 0.16, grow: 0.3, alpha: 0.85 } : { color: '#ffb03a', power: 4, add: 1, life: 0.1 + u * 0.12, size: 0.3, grow: 0.05 }); }
  if (siatka) for (let i = 0; i < 28; i++) { const a = i / 28 * 6.283; P.spawn(q.x, q.y + 1, q.z, { color: '#f2efe4', vx: Math.cos(a) * 14, vz: Math.sin(a) * 14, vy: 2, g: 12, life: 0.7, size: 0.22, grow: 0.3, alpha: 0.9, drag: 4 }); }
  else P.burst(q.x, q.y, q.z, 14, { color: '#ffd9a0', power: 4, add: 1, jitter: 9, vy: 3, g: 24, life: 0.35, size: 0.22, grow: 0.05 });
}
