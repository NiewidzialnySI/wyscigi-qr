// Prawdziwe elewacje ze zdjęć na wolnej licencji, nałożone na ściany budynków z mapy.
import * as THREE from 'three';
import { height } from './miasto.js';

/** Zdjęcie: wycinek w punktach oryginału [lewo, góra, szerokość, wysokość], poziom ziemi i punkty na jednostkę gry.
    Dom: narożniki ściany od lewej do prawej, patrząc z ulicy, i obrys elewacji w punktach zdjęcia. */
export const ELEWACJE = [{ // Stary Rynek, pierzeja południowa; fot. Pit1233, Wikimedia Commons, CC0
  img: 'rynek-poludnie', cut: [55, 128, 1285, 656], floor: 905, scale: 16.2, domy: [
    { a: [7, 140], b: [-16.8, 132], x: [62, 468], o: [[62, 782], [468, 782], [468, 372], [345, 372], [322, 318], [300, 280], [268, 274], [236, 282], [214, 320], [192, 372], [62, 372]] },
    { a: [-16.8, 132], b: [-30.4, 127.8], x: [474, 694], o: [[474, 782], [694, 782], [694, 374], [622, 372], [612, 352], [586, 334], [556, 354], [546, 374], [474, 374]] },
    { a: [-30.4, 127.8], b: [-55.4, 121.2], x: [696, 1108], o: [[696, 782], [1108, 782], [1108, 392], [696, 392]] },
    { a: [-55.4, 121.2], b: [-68, 117.2], x: [1112, 1332], o: [[1112, 782], [1332, 782], [1314, 420], [1308, 318], [1266, 296], [1256, 250], [1232, 196], [1188, 160], [1152, 196], [1134, 250], [1128, 300], [1100, 322], [1104, 420]] },
  ] }];
const maps = new Map();
export function facades(t, root, cx, cz, std) {
  for (const f of ELEWACJE) {
    const list = f.domy.filter(d => Math.floor((d.a[0] + d.b[0]) / 2000) * 1000 === t.ox && Math.floor((d.a[1] + d.b[1]) / 2000) * 1000 === t.oz), v = [], uv = [], idx = [];
    for (const { a, b, x, o } of list) {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, nx = -dz * 0.35, nz = dx * 0.35, y0 = Math.max(height(...a), height(...b)), n = v.length / 3; // na zewnątrz, w stronę rynku
      for (const [px, py] of o) { const u = Math.max(0, Math.min(1, (px - x[0]) / (x[1] - x[0]))) * L; v.push(a[0] + dx * u + nx - cx, y0 + (f.floor - py) / f.scale, a[1] + dz * u + nz - cz); uv.push((px - f.cut[0]) / f.cut[2], 1 - (py - f.cut[1]) / f.cut[3]); }
      for (const q of THREE.ShapeUtils.triangulateShape(o.map(p => new THREE.Vector2(...p)), [])) idx.push(n + q[0], n + q[1], n + q[2]);
    }
    if (!idx.length) continue; if (!maps.has(f.img)) { const m = new THREE.TextureLoader().load(new URL(`../tekstury/${f.img}.jpg`, import.meta.url).href); m.colorSpace = THREE.SRGBColorSpace; m.anisotropy = 8; maps.set(f.img, m); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, std({ map: maps.get(f.img), side: THREE.DoubleSide, roughness: 0.85 })); m.castShadow = m.receiveShadow = true; root.add(m);
  }
}
