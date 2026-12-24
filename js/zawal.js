// Widok zawalonego budynku: wycina jego ściany z siatek kafla, zapada je pod ziemię w kurzu i zostawia gruz.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TILE, height, idBudynku, tileAt, wObrysie } from './miasto.js';
import { rng } from './models.js';

const odl = (r, x, z) => { let d = 1e9; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const ax = r[j], az = r[j + 1], dx = r[i] - ax, dz = r[i + 1] - az, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(ax + dx * u - x, az + dz * u - z)); } return d; };

/** kafle: Map z root każdego kafla, wspolne: geometrie używane w wielu miejscach (nie wolno ich zmieniać). */
export function makeZawal(scene, kafle, wspolne, std, odswiez) {
  const zburzone = [], leca = [], gruz = new Map(), matGruz = std({ vertexColors: true, roughness: 0.95 }), V = new THREE.Vector3(), M = new THREE.Matrix4();
  /** Wycina budynek z jednego kafla; zwraca wycięte trójkąty jako osobne siatki. */
  function wytnij(root, b, zbieraj) {
    const [x0, x1, z0, z1] = b.box, m = 3, box = new THREE.Box3(new THREE.Vector3(x0 - m, -1e4, z0 - m), new THREE.Vector3(x1 + m, 1e4, z1 + m)), B = new THREE.Box3(), out = [], blisko = []; for (const [a, c] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) for (const o of tileAt(a, c)?.builds ?? []) if (o !== b && !blisko.includes(o) && o.box[0] < x1 + 5 && o.box[1] > x0 - 5 && o.box[2] < z1 + 5 && o.box[3] > z0 - 5) blisko.push(o);
    const moje = (x, y, z, nx, nz) => { if (x < x0 - m || x > x1 + m || z < z0 - m || z > z1 + m) return false; if (wObrysie(b.r, x - nx * 0.4, z - nz * 0.4)) return y > height(x, z) + 0.35; if (y < height(x, z) + 0.6 || blisko.some(o => wObrysie(o.r, x - nx * 0.4, z - nz * 0.4) || odl(o.r, x, z) < 0.7)) return false; return odl(b.r, x, z) < 2.8; };
    root.traverse(o => {
      if (!o.isMesh || o.userData.gruz) return;
      if (o.isInstancedMesh) { let any = false; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); if (M.elements[0] === 0 && M.elements[5] === 0) continue; V.setFromMatrixPosition(M).applyMatrix4(o.matrixWorld); if (!moje(V.x, V.y, V.z, 0, 0)) continue; M.makeScale(0, 0, 0); o.setMatrixAt(i, M); any = true; } if (any) o.instanceMatrix.needsUpdate = true; return; }
      const g = o.geometry, p = g.attributes.position; if (!p || wspolne.has(g)) return; g.boundingBox ?? g.computeBoundingBox(); if (!B.copy(g.boundingBox).applyMatrix4(o.matrixWorld).intersectsBox(box)) return;
      const ix = g.index, n = ix ? ix.count : p.count, e = o.matrixWorld.elements, prosto = e[0] === 1 && e[5] === 1 && e[10] === 1, take = [], a = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3();
      if (o.userData.domy) { for (const [id, od, po] of o.userData.domy) if (id === idBudynku(b)) for (let i = od; i < po; i++) take.push(i * 3); } else for (let i = 0; i < n; i += 3) {
        const i0 = ix ? ix.getX(i) : i, i1 = ix ? ix.getX(i + 1) : i + 1, i2 = ix ? ix.getX(i + 2) : i + 2; if (i0 === i1 && ix) continue; a.fromBufferAttribute(p, i0); if (prosto) { const x = a.x + e[12], z = a.z + e[14]; if (x < x0 - 40 || x > x1 + 40 || z < z0 - 40 || z > z1 + 40) continue; a.x = x; a.y += e[13]; a.z = z; } else a.applyMatrix4(o.matrixWorld);
        c.fromBufferAttribute(p, i1).applyMatrix4(o.matrixWorld); d.fromBufferAttribute(p, i2).applyMatrix4(o.matrixWorld); const X = (a.x + c.x + d.x) / 3, Y = (a.y + c.y + d.y) / 3, Z = (a.z + c.z + d.z) / 3; let nx = (c.y - a.y) * (d.z - a.z) - (c.z - a.z) * (d.y - a.y), ny = (c.z - a.z) * (d.x - a.x) - (c.x - a.x) * (d.z - a.z), nz = (c.x - a.x) * (d.y - a.y) - (c.y - a.y) * (d.x - a.x); const L = Math.hypot(nx, ny, nz) || 1; if (!moje(X, Y, Z, nx / L, nz / L)) continue; take.push(i);
      }
      if (!take.length) return;
      if (zbieraj && take.length < 60000) { const q = new THREE.BufferGeometry(); for (const [k, at] of Object.entries(g.attributes)) { if (at.isInterleavedBufferAttribute) continue; const s = at.itemSize, f = new at.array.constructor(take.length * 3 * s); take.forEach((i, t) => { for (let j = 0; j < 3; j++) { const v = ix ? ix.getX(i + j) : i + j; for (let w = 0; w < s; w++) f[(t * 3 + j) * s + w] = at.array[v * s + w]; } }); q.setAttribute(k, new THREE.BufferAttribute(f, s, at.normalized)); } const w = new THREE.Mesh(q, o.material); w.matrix.copy(o.matrixWorld); w.matrixAutoUpdate = false; w.castShadow = false; out.push(w); }
      if (ix) { for (const i of take) { const v = ix.getX(i); ix.setX(i + 1, v); ix.setX(i + 2, v); } ix.needsUpdate = true; } else { for (const i of take) for (const j of [1, 2]) p.setXYZ(i + j, p.getX(i), p.getY(i), p.getZ(i)); p.needsUpdate = true; }
    });
    return out;
  }
  /** Hałda: nierówny kopiec w obrysie budynku oraz bloki betonu, cegły i pręty. */
  function halda(b) {
    const [x0, x1, z0, z1] = b.box, R = rng(Math.abs(b.r[0] * 13 + b.r[1] * 7) | 0), H = Math.min(9, 1.2 + b.h * 0.13), S = Math.max(2.4, Math.sqrt((x1 - x0) * (z1 - z0)) / 22), P = [], C = [], c = new THREE.Color(), col = () => c.set(['#8b857c', '#a39d92', '#7a5a4c', '#6d6a66', '#93614d', '#b4aea2'][R() * 6 | 0]).multiplyScalar(0.7 + R() * 0.45);
    const wys = new Map(), at = (i, j) => { const k = i * 4096 + j; let h = wys.get(k); if (!h) { const x = x0 + i * S, z = z0 + j * S, wew = wObrysie(b.r, x, z), d = odl(b.r, x, z), q = Math.sin(i * 91.7 + j * 37.3) * 43758.5; h = [x, height(x, z) + (wew ? 0.15 + H * Math.min(1, 0.15 + d / 16) * (0.45 + 0.75 * (q - Math.floor(q))) : -0.3), z]; wys.set(k, h); } return h; };
    for (let i = 0; i * S <= x1 - x0; i++) for (let j = 0; j * S <= z1 - z0; j++) { const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]; for (const t of [[q[0], q[2], q[1]], [q[0], q[3], q[2]]]) { const mx = (t[0][0] + t[1][0] + t[2][0]) / 3, mz = (t[0][2] + t[1][2] + t[2][2]) / 3; if (!wObrysie(b.r, mx, mz) && odl(b.r, mx, mz) > S * 0.5) continue; col(); for (const p of t) { P.push(...p); C.push(c.r, c.g, c.b); } } }
    const kopiec = new THREE.BufferGeometry(); kopiec.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); kopiec.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); kopiec.computeVertexNormals(); const L = [kopiec], n = Math.min(260, 30 + (x1 - x0) * (z1 - z0) / 14 | 0);
    for (let i = 0; i < n; i++) { const x = x0 - 3 + R() * (x1 - x0 + 6), z = z0 - 3 + R() * (z1 - z0 + 6), wew = wObrysie(b.r, x, z); if (!wew && odl(b.r, x, z) > 3.5) continue; const big = R() < 0.25, pret = R() < 0.14, g = (pret ? new THREE.BoxGeometry(0.12, 2 + R() * 4, 0.12) : new THREE.BoxGeometry(0.6 + R() * (big ? 4.5 : 1.4), 0.4 + R() * (big ? 1 : 0.9), 0.6 + R() * (big ? 3 : 1.4))).toNonIndexed(); g.deleteAttribute('uv'); g.rotateX((R() - 0.5) * (pret ? 1.6 : 1.1)).rotateY(R() * 6).rotateZ((R() - 0.5) * 1.1).translate(x, height(x, z) + (wew ? H * Math.min(1, 0.15 + odl(b.r, x, z) / 16) * (0.55 + R() * 0.4) : 0.15), z); pret ? c.set('#5a4438') : col(); const k = g.attributes.position.count, f = new Float32Array(k * 3); for (let v = 0; v < k; v++) f.set([c.r, c.g, c.b], v * 3); g.setAttribute('color', new THREE.BufferAttribute(f, 3)); L.push(g); }
    const m = new THREE.Mesh(mergeGeometries(L), matGruz); m.castShadow = m.receiveShadow = true; m.userData.gruz = true; m.layers.enable(1); return m;
  }
  const dotyka = (t, b) => b.box[0] < (t.i + 1) * TILE + 4 && b.box[1] > t.i * TILE - 4 && b.box[2] < (t.j + 1) * TILE + 4 && b.box[3] > t.j * TILE - 4;
  return {
    /** Budynek właśnie runął. */
    zawal(e) {
      const { b } = e; zburzone.push(b); const g = new THREE.Group(); for (const t of kafle.values()) if (t.root && dotyka(t, b)) wytnij(t.root, b, true).forEach(m => g.add(m)); const m = halda(b); m.scale.y = 0.01; m.position.y = 0; scene.add(g, m); gruz.set(b, m); odswiez();
      const d = Math.hypot(e.dx, e.dz) || 1; leca.push({ g, m, b, t: 0, T: 1.3 + Math.min(1.6, b.h / 45), ox: e.x, oy: height(e.x, e.z), oz: e.z, ax: -e.dz / d, az: e.dx / d });
    },
    /** Kafel wczytany po raz drugi: budynek ma pozostać zburzony. */
    kafel(t) { for (const b of zburzone) if (dotyka(t, b)) wytnij(t.root, b, false); },
    update(dt, kurz) {
      for (let i = leca.length; i--;) {
        const o = leca[i], k0 = o.t / o.T; o.t += dt; const k = Math.min(1, o.t / o.T), y = -(o.b.h + 6) * k * k, A = new THREE.Matrix4().makeTranslation(o.ox, o.oy + y, o.oz).multiply(new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(o.ax, 0, o.az), k * k * 0.22)).multiply(new THREE.Matrix4().makeTranslation(-o.ox, -o.oy, -o.oz));
        for (const q of o.g.children) { q.userData.baza ??= q.matrix.clone(); q.matrix.multiplyMatrices(A, q.userData.baza); q.matrixWorldNeedsUpdate = true; } const s = Math.max(0.01, Math.min(1, (k - 0.25) / 0.6)); { const h0 = o.oy; o.m.scale.y = s; o.m.position.y = h0 * (1 - s); } kurz?.(o.b, k0, k, o.oy); if (k < 1) continue;
        scene.remove(o.g); o.g.children.forEach(q => q.geometry.dispose()); leca.splice(i, 1); odswiez();
      }
      if (gruz.size > 30) { const [b, m] = gruz.entries().next().value; if (!leca.some(o => o.b === b)) { scene.remove(m); m.geometry.dispose(); gruz.delete(b); } }
    },
    dispose() { leca.forEach(o => { scene.remove(o.g); o.g.children.forEach(q => q.geometry.dispose()); }); for (const m of gruz.values()) { scene.remove(m); m.geometry.dispose(); } gruz.clear(); matGruz.dispose(); leca.length = 0; },
  };
}
