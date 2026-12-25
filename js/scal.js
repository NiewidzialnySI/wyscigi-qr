// Scalanie modelu z pliku: części o wspólnym materiale stają się jedną siatką, więc karta dostaje kilka razy mniej osobnych poleceń rysowania.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Warstwa siatek, które tylko rzucają cień i nie są rysowane w kadrze. */
export const TYLKO_CIEN = 4;
const gotowe = new WeakMap();

/** Zwykłe tablice zamiast przeplatanych, już w układzie części `odwrot`. */
function wypiecz(o, odwrot, nazwy) {
  const g = new THREE.BufferGeometry(), M = new THREE.Matrix4().multiplyMatrices(odwrot, o.matrixWorld), n = o.geometry.attributes.position.count;
  for (const k of nazwy) { const a = o.geometry.attributes[k], t = new Float32Array(n * a.itemSize); for (let i = 0; i < n; i++) for (let j = 0; j < a.itemSize; j++) t[i * a.itemSize + j] = a.getComponent(i, j); g.setAttribute(k, new THREE.BufferAttribute(t, a.itemSize)); }
  const idx = o.geometry.index ? Array.from(o.geometry.index.array) : Array.from({ length: n }, (_, i) => i); if (M.determinant() < 0) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; // lustrzana część ma odwrócone trójkąty
  g.setIndex(idx); return g.applyMatrix4(M);
}

/**
 * Kopia modelu ze scalonymi siatkami. Części z listy `osobno` (koła, drzwi, lampy) zachowują swoje nazwy i miejsce w drzewie, więc nadal mogą się ruszać.
 * Cień rzuca jedna wspólna siatka każdej części ruchomej.
 */
export function scal(src, osobno) {
  if (gotowe.has(src)) return gotowe.get(src);
  src.updateMatrixWorld(true); const wynik = new THREE.Group(), czesci = new Map(), swiat = new THREE.Matrix4().copy(src.matrixWorld).invert();
  const czesc = o => { // najbliższy przodek z listy; reszta należy do całego nadwozia
    while (o && o !== src && !osobno.includes(o.name)) o = o.parent; const k = o && o !== src ? o : src; if (czesci.has(k)) return czesci.get(k);
    const c = { g: k === src ? wynik : new THREE.Group(), odwrot: new THREE.Matrix4().copy(k.matrixWorld).invert(), siatki: [] }; czesci.set(k, c);
    if (k !== src) { const nad = czesc(k.parent); c.g.name = k.name; new THREE.Matrix4().multiplyMatrices(nad.odwrot, k.matrixWorld).decompose(c.g.position, c.g.quaternion, c.g.scale); nad.g.add(c.g); } else c.odwrot.copy(swiat);
    return c;
  };
  src.traverse(o => { if (osobno.includes(o.name)) czesc(o); if (!o.isMesh) return; const c = czesc(o), nazwy = Object.keys(o.geometry.attributes).sort(), grupa = c.siatki.find(q => q.mat === o.material && q.nazwy.join() === nazwy.join()); if (grupa) grupa.l.push(o); else c.siatki.push({ mat: o.material, nazwy, l: [o] }); });
  const czarny = new Map(), cien = side => { if (!czarny.has(side)) czarny.set(side, new THREE.MeshBasicMaterial({ side, name: 'cien' })); return czarny.get(side); };
  for (const c of czesci.values()) {
    const strony = new Map();
    for (const { mat, nazwy, l } of c.siatki) {
      const m = new THREE.Mesh(mergeGeometries(l.map(o => wypiecz(o, c.odwrot, nazwy))), mat); m.name = l.length > 1 ? '' : `${l[0].name} siatka`; m.userData.bezCienia = true; c.g.add(m);
      if (!strony.has(mat.side)) strony.set(mat.side, []); strony.get(mat.side).push(...l);
    }
    for (const [side, l] of strony) { const m = new THREE.Mesh(mergeGeometries(l.map(o => wypiecz(o, c.odwrot, ['position']))), cien(side)); m.layers.set(TYLKO_CIEN); m.userData.cien = true; c.g.add(m); }
  }
  gotowe.set(src, wynik); return wynik;
}
