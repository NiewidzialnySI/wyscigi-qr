// Trasa na ulicy: strzałki na jezdni przed autem, duży znak nad skrzyżowaniem i słupek celu.
import * as THREE from 'three';
import { canvasTex } from './models.js';
import { punkt, wysokosc } from './nawigacja.js';

const ILE = 15, CO = 9;
export function makeTrasa(scene) {
  const s = new THREE.Shape([[-1.3, -1.5], [0.5, 0], [-1.3, 1.5], [0.1, 1.5], [1.9, 0], [0.1, -1.5]].map(p => new THREE.Vector2(...p))), geo = new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2), mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.1, 1.15, 1.9), transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -10, fog: false });
  const m = new THREE.InstancedMesh(geo, mat, ILE); m.frustumCulled = false; m.renderOrder = 2; m.count = 0; scene.add(m);
  const znak = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(256, 256, g => { g.fillStyle = '#0b6fd8'; g.beginPath(); g.arc(128, 128, 118, 0, 7); g.fill(); g.lineWidth = 12; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#fff'; g.beginPath(); for (const [x, y] of [[128, 44], [196, 122], [152, 122], [152, 208], [104, 208], [104, 122], [60, 122]]) g.lineTo(x, y); g.fill(); }), fog: false, depthWrite: false })); znak.scale.set(5, 5, 1); znak.visible = false; scene.add(znak);
  const cel = new THREE.Group(), slup = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 60, 24, 1, true).translate(0, 30, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 1.6, 0.6), transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); cel.add(slup); cel.visible = false; scene.add(cel); const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3();
  return {
    update(t, c, czas) {
      m.visible = !!t && !t.koniec; znak.visible = cel.visible = false; if (!m.visible) return; let n = 0; const ruch = czas * 7 % CO, baza = Math.ceil((t.s + 10) / CO) * CO;
      for (let i = 0; i < ILE; i++) { const s = baza + i * CO + ruch - CO; if (s > t.dl || s < t.s + 8) continue; const p = punkt(t, s), y = wysokosc(p.x, p.z, c.y), q = punkt(t, Math.min(t.dl, s + 2)), k = Math.min(1, (s - t.s - 8) / 8, (t.s + ILE * CO - s) / 30); if (k <= 0) continue; M.compose(V.set(p.x, y + 0.16, p.z), Q.setFromEuler(E.set(0, -p.a, Math.atan2(wysokosc(q.x, q.z, y) - y, 2), 'YZX')), S.setScalar(k)); m.setMatrixAt(n++, M); }
      m.count = n; m.instanceMatrix.needsUpdate = true;
      const man = t.man.find(q => q.s > t.s - 2); if (man && man.typ !== 'cel' && man.s - t.s < 190) { const p = punkt(t, man.s); znak.visible = true; znak.position.set(p.x, wysokosc(p.x, p.z, c.y) + 9 + Math.sin(czas * 3) * 0.3, p.z); znak.material.rotation = man.typ === 'rondo' ? -man.kat : -Math.max(-2.6, Math.min(2.6, man.kat)); const d = Math.hypot(p.x - c.x, p.z - c.z), k = Math.max(3.4, Math.min(9, d * 0.06)); znak.scale.set(k, k, 1); }
      if (t.dl - t.s < 700) { const p = t.pts.at(-1); cel.visible = true; cel.position.set(p[0], wysokosc(p[0], p[1], c.y), p[1]); slup.material.opacity = 0.18 + Math.sin(czas * 3) * 0.05; }
    },
    dispose() { scene.remove(m, znak, cel); m.dispose(); geo.dispose(); mat.dispose(); znak.material.map.dispose(); znak.material.dispose(); slup.geometry.dispose(); slup.material.dispose(); },
  };
}
