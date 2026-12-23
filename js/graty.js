// To, co się rozpada: przewracane latarnie i znaki, odłamki, a także rysowanie aut z ulicy.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { height } from './miasto.js';
import { LAKIERY, RODZAJE } from './ulica.js';
import { wholeCar } from './nadwozia.js';

const files = new Map(), loader = new GLTFLoader();
/** Model z katalogu `modele`, wczytywany raz. */
export const model = name => { if (!files.has(name)) files.set(name, loader.loadAsync(new URL(`../modele/${name}.glb`, import.meta.url).href).then(g => { g.scene.updateMatrixWorld(true); return g.scene; }, e => { files.delete(name); throw e; })); return files.get(name); };
/** Cały model jako jedna bryła z jednym materiałem, przodem w stronę +x. */
const flat = async name => {
  const src = await model(name), list = []; let mat = null;
  src.traverse(o => { if (!o.isMesh) return; const g = o.geometry.clone().applyMatrix4(o.matrixWorld); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); list.push(g); mat ??= o.material; });
  return { geo: mergeGeometries(list).rotateY(Math.PI / 2), mat };
};
const LEKKIE = new Set(['bench', 'bin', 'fence', 'bollard', 'sign', 'bikes', 'rack', 'gate', 'post', 'charger', 'vend', 'hedge']);
const zero = new THREE.Matrix4().makeScale(0, 0, 0);

/** Auta z ulicy: po jednej siatce instancji na rodzaj, więc kilkadziesiąt aut kosztuje kilkanaście wywołań. */
export function makeTraffic(scene, carMat) {
  const MAX = 64, sets = new Map(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color(); let gone = false;
  const inst = (geo, mat, cast = true) => { const m = new THREE.InstancedMesh(geo, mat, MAX); m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; m.setColorAt(0, C.set('#fff')); scene.add(m); return m; };
  const roofs = { taxi: new THREE.BoxGeometry(0.5, 0.32, 1.1).translate(-0.7, 3.12, 0), police: new THREE.BoxGeometry(0.4, 0.22, 2.2).translate(-0.4, 3.08, 0) }, roofMat = { taxi: new THREE.MeshStandardMaterial({ color: '#ffd23c', emissive: '#c98a10', emissiveIntensity: 0.6 }), police: new THREE.MeshStandardMaterial({ color: '#1540d8', emissive: '#1238ff', emissiveIntensity: 1.6 }) };
  for (const k of RODZAJE) {
    if (k.body) { const l = sets.get(k) ?? [inst(wholeCar(k.body), carMat)]; if (k.taxi || k.police) l.push(inst(roofs[k.taxi ? 'taxi' : 'police'], roofMat[k.taxi ? 'taxi' : 'police'], false)); sets.set(k, l); continue; }
    flat(k.file).then(({ geo, mat }) => { if (gone) return; geo.computeBoundingBox(); const b = geo.boundingBox; geo.translate(-(b.min.x + b.max.x) / 2, 0, 0); const m = mat.clone(); m.roughness = 0.5; const q = inst(geo, m); q.userData = { own: true, fit: [k.len / (b.max.x - b.min.x), 2.7, k.w / (b.max.z - b.min.z)] }; sets.set(k, [q]); }).catch(e => console.warn(e));
  }
  const lampGeo = new THREE.PlaneGeometry(0.55, 0.2).rotateY(-Math.PI / 2), stop = inst(lampGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.12, 0.08) }), false);
  return {
    update(cars) {
      for (const l of sets.values()) l.forEach(m => { m.count = 0; }); let lit = 0;
      for (const c of cars) {
        const l = sets.get(c.kind); if (!l || l[0].count >= MAX) continue; const d = 2.4, up = c.air ? 0 : Math.atan((height(c.x + Math.cos(c.a) * d, c.z + Math.sin(c.a) * d) - height(c.x - Math.cos(c.a) * d, c.z - Math.sin(c.a) * d)) / (2 * d)), dent = c.dent ?? 0, f = l[0].userData.fit ?? [1, 1, 1];
        Q.setFromEuler(E.set(c.tilt + dent * 0.03, -c.a, c.on?.[0].br ? 0 : up, 'YZX')); M.compose(V.set(c.x, c.y, c.z), Q, S.set(f[0] * (1 - dent * 0.12), f[1] * (1 - dent * 0.08), f[2])); // zgniecione auto jest krótsze
        const i = l[0].count; l.forEach((m, j) => { m.setMatrixAt(i, M); m.count = i + 1; if (!j) { C.set(c.kind.file ? '#fff' : c.kind.police ? '#d9dde2' : LAKIERY[c.tint]); if (c.burnt) C.set('#1d1a18'); else if (dent) C.multiplyScalar(1 - dent * 0.45); m.setColorAt(i, C); } });
        if (c.brake && !c.wreck) for (const e of [-1, 1]) if (lit < MAX) { M.compose(V.set(c.x - Math.cos(c.a) * (c.kind.len / 2 + 0.05) - Math.sin(c.a) * e * 1.35, c.y + (c.kind.body === 'suv' ? 1.75 : 1.5), c.z - Math.sin(c.a) * (c.kind.len / 2 + 0.05) + Math.cos(c.a) * e * 1.35), Q, S.set(1, 1, 1)); stop.setMatrixAt(lit++, M); }
      }
      stop.count = lit; stop.instanceMatrix.needsUpdate = true;
      for (const l of sets.values()) l.forEach((m, j) => { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; if (!j) m.instanceColor.needsUpdate = true; });
    },
    dispose() { gone = true; for (const l of sets.values()) for (const m of l) { scene.remove(m); m.dispose(); if (m.userData.own) { m.geometry.dispose(); m.material.dispose(); } } for (const k of ['taxi', 'police']) { roofs[k].dispose(); roofMat[k].dispose(); } scene.remove(stop); stop.dispose(); lampGeo.dispose(); stop.material.dispose(); },
  };
}

/** Spis rozbijalnych rzeczy: który fragment których siatek rysuje dany słup. */
export function makeProps(scene) {
  const parts = new WeakMap(), falling = [], bits = []; let gone = false;
  const KIND = { bumper: 'debris-bumper', door: 'debris-door', plate: 'debris-plate-a', small: 'debris-plate-small-a', tire: 'debris-tire', bolt: 'debris-bolt', nut: 'debris-nut', spoiler: 'debris-spoiler-a' }, ready = {};
  for (const [k, f] of Object.entries(KIND)) flat(f).then(q => { ready[k] = q; q.geo.computeBoundingBox(); }).catch(e => console.warn(e));
  const note = (p, x) => { const l = parts.get(p); l ? l.push(x) : parts.set(p, [x]); };
  return {
    /** list[i] to rzecz, którą rysuje instancja i (na każdą rzecz przypada `per` kolejnych instancji). */
    inst(mesh, list, per = 1, only = false) { if (mesh) list.forEach((p, i) => { for (let k = 0; k < per; k++) note(p, { mesh, i: i * per + k, only }); }); },
    slice(p, geo, from, n, mat, cx, cz) { note(p, { geo, from, n, mat, cx, cz }); },
    forget(p) { parts.delete(p); },
    /** Usuwa rzecz z miasta, a na jej miejscu przewraca kopię. */
    fell(e) {
      const list = parts.get(e.p); if (!list) return; parts.delete(e.p); const y = height(e.x, e.z), g = new THREE.Group(), m4 = new THREE.Matrix4(), own = []; g.position.set(e.x, y, e.z);
      for (const q of list) {
        if (q.mesh) { q.mesh.getMatrixAt(q.i, m4); q.mesh.setMatrixAt(q.i, zero); q.mesh.instanceMatrix.needsUpdate = true; if (q.only || e.kind === 'parked') continue; const m = new THREE.Mesh(q.mesh.geometry, q.mesh.material); m.matrixAutoUpdate = false; m.matrix.copy(m4).premultiply(new THREE.Matrix4().makeTranslation(-e.x, -y, -e.z)); m.castShadow = true; g.add(m); }
        else { // tarcza znaku to kawałek wspólnej siatki
          const s = new THREE.BufferGeometry(), idx = []; for (const [k, w] of [['position', 3], ['normal', 3], ['uv', 2]]) s.setAttribute(k, new THREE.Float32BufferAttribute(q.geo.attributes[k].array.slice(q.from * w, (q.from + q.n) * w), w)); for (let i = 0; i < q.n; i += 4) idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
          s.setIndex(idx); s.translate(q.cx - e.x, -y, q.cz - e.z); own.push(s); const m = new THREE.Mesh(s, q.mat); m.castShadow = true; g.add(m); q.geo.attributes.position.array.fill(0, q.from * 3, (q.from + q.n) * 3); q.geo.attributes.position.needsUpdate = true;
        }
      }
      if (e.kind === 'parked' || !g.children.length) return; const v = Math.hypot(e.vx, e.vz) || 1; scene.add(g); falling.push({ g, own, axis: new THREE.Vector3(e.vz / v, 0, -e.vx / v), t: 0.12, w: Math.min(4, 0.8 + v * 0.05), vx: e.vx * 0.55, vz: e.vz * 0.55, life: 40, ...(LEKKIE.has(e.kind) ? { fly: 0.01, vy: 5 + Math.min(11, v * 0.13), vx: e.vx * 0.8, vz: e.vz * 0.8, w: 3 + Math.random() * 5 + v * 0.04 } : {}) });
      if (falling.length > 40) { const o = falling.shift(); scene.remove(o.g); o.own.forEach(s => s.dispose()); }
    },
    /** Odłamki lecące z miejsca zderzenia. */
    debris(x, y, z, vx, vz, kinds, size = 1) {
      if (gone) return; for (const k of kinds) { const q = ready[k]; if (!q) continue; const m = new THREE.Mesh(q.geo, q.mat); m.scale.setScalar(size); m.position.set(x, y + 0.7, z); m.castShadow = true; m.rotation.set(Math.random() * 6, Math.random() * 6, 0); scene.add(m); const r = () => Math.random() - 0.5;
        bits.push({ m, vx: vx * 0.5 + r() * 13, vz: vz * 0.5 + r() * 13, vy: 4 + Math.random() * 7, a: r() * 14, b: r() * 14, life: 18, low: size * 0.12 }); if (bits.length > 70) scene.remove(bits.shift().m); }
    },
    update(dt) {
      for (const o of falling) {
        o.life -= dt;
        if (o.fly) { // lekkie rzeczy lecą w powietrze i koziołkują
          o.vy -= 26 * dt; o.fly += o.vy * dt; o.t += o.w * dt; const p = o.g.position; p.x += o.vx * dt; p.z += o.vz * dt; if (o.fly <= 0) { if (o.vy < -9) { o.fly = 0.01; o.vy *= -0.3; o.vx *= 0.6; o.vz *= 0.6; o.w *= 0.7; } else { o.fly = 0; o.t = 1.53 + Math.PI * Math.round((o.t - 1.53) / Math.PI); } } p.y = height(p.x, p.z) + 0.12 + o.fly; o.g.quaternion.setFromAxisAngle(o.axis, o.t); continue;
        }
        if (o.t < 1.53) { o.w += Math.sin(o.t) * 7 * dt; o.t += o.w * dt; if (o.t >= 1.53) { o.t = 1.53; if (o.w > 1.2) { o.t = 1.529; o.w *= -0.22; } } } o.g.quaternion.setFromAxisAngle(o.axis, Math.max(0.1, o.t));
        const k = Math.max(0, 1 - 2.2 * dt); o.vx *= k; o.vz *= k; o.g.position.x += o.vx * dt; o.g.position.z += o.vz * dt; o.g.position.y = height(o.g.position.x, o.g.position.z) + 0.12 - Math.max(0, 1 - o.life) * 1.5;
      }
      for (const o of bits) {
        o.life -= dt; const p = o.m.position; if (o.rest) { if (o.life < 1) p.y -= dt * 0.8; continue; } o.vy -= 30 * dt; p.x += o.vx * dt; p.y += o.vy * dt; p.z += o.vz * dt; o.m.rotation.x += o.a * dt; o.m.rotation.y += o.b * dt; const g = height(p.x, p.z) + o.low;
        if (p.y < g) { p.y = g; o.vx *= 0.6; o.vz *= 0.6; o.a *= 0.5; o.b *= 0.5; o.vy *= -0.35; if (Math.abs(o.vy) < 1.5) { o.rest = true; o.m.rotation.set(0, o.m.rotation.y, 0); } }
      }
      for (const [l, off] of [[falling, o => { scene.remove(o.g); o.own.forEach(s => s.dispose()); }], [bits, o => scene.remove(o.m)]]) for (let i = l.length; i--;) if (l[i].life <= 0) { off(l[i]); l.splice(i, 1); }
    },
    info: () => ({ lezace: falling.length, odlamki: bits.length }),
    dispose() { gone = true; falling.forEach(o => { scene.remove(o.g); o.own.forEach(s => s.dispose()); }); bits.forEach(o => scene.remove(o.m)); falling.length = bits.length = 0; for (const q of Object.values(ready)) q.geo.dispose(); },
  };
}

/** Wgniata blachę auta w miejscu uderzenia. Kierunek (dx, dz) w układzie auta wskazuje, skąd przyszło. */
export function dentBody(body, dx, dz, power) {
  const hit = new THREE.Vector3(Math.max(-1.7, Math.min(1.7, dx * 2.4)), 0.65, Math.max(-0.9, Math.min(0.9, dz * 1.6))), R = 1.15, deep = Math.min(0.34, power * 0.007), v = new THREE.Vector3(), A = new THREE.Matrix4(), B = new THREE.Matrix4(); body.updateWorldMatrix(true, true); const inv = body.matrixWorld.clone().invert(), box = new THREE.Box3(), ball = new THREE.Sphere(hit, R);
  body.traverse(o => {
    if (!o.isMesh || !o.visible || !o.material.isMeshStandardMaterial || o.userData.keep) return; A.multiplyMatrices(inv, o.matrixWorld); o.geometry.boundingBox ?? o.geometry.computeBoundingBox(); if (!box.copy(o.geometry.boundingBox).applyMatrix4(A).intersectsSphere(ball)) return;
    if (!o.userData.bent) { o.geometry = o.geometry.clone(); o.userData.bent = true; const p = o.geometry.attributes.position; if (p.isInterleavedBufferAttribute || !(p.array instanceof Float32Array)) { const f = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { f[i * 3] = p.getX(i); f[i * 3 + 1] = p.getY(i); f[i * 3 + 2] = p.getZ(i); } o.geometry.setAttribute('position', new THREE.BufferAttribute(f, 3)); } }
    const p = o.geometry.attributes.position; B.copy(A).invert(); let any = false;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(A); const d = v.distanceTo(hit); if (d > R) continue; const n = Math.sin(v.x * 23.1 + v.y * 17.3 + v.z * 31.7) * 0.5 + 0.7, k = deep * (1 - d / R) * n; v.x -= dx * k; v.z -= dz * k; v.y -= k * 0.35; v.applyMatrix4(B); p.setXYZ(i, v.x, v.y, v.z); any = true; }
    if (any) { p.needsUpdate = true; if (p.count < 30000) o.geometry.computeVertexNormals(); }
  });
}
