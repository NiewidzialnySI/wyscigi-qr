// To, co się rozpada: przewracane latarnie i znaki, odłamki, a także rysowanie aut z ulicy.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { dno, height as teren } from './miasto.js';
const height = (x, z) => dno(x, z) ?? teren(x, z); // to, co wpadnie do rzeki, leży na dnie
import { LAKIERY, RODZAJE } from './ulica.js';
import { farCar, wholeCar } from './nadwozia.js';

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
/** Skuter z kurierem i żółtą torbą; kolory w wierzchołkach. */
function skuter(rower = false) {
  const C = new THREE.Color(), paint = (g, c) => { const q = g.index ? g.toNonIndexed() : g, n = q.attributes.position.count, a = new Float32Array(n * 3); C.set(c); for (let i = 0; i < n; i++) a.set([C.r, C.g, C.b], i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); q.deleteAttribute('uv'); return q; };
  const b = (w, h, d, x, y, z, c, rz = 0, rx = 0) => paint(new THREE.BoxGeometry(w, h, d, 2, 2, 2).rotateZ(rz).rotateX(rx).translate(x, y, z), c), cyl = (r0, r1, h, x, y, z, c, rz = 0, rx = 0) => paint(new THREE.CylinderGeometry(r0, r1, h, 12).rotateZ(rz).rotateX(rx).translate(x, y, z), c), ball = (r, x, y, z, c, s = [1, 1, 1]) => paint(new THREE.SphereGeometry(r, 14, 10).scale(...s).translate(x, y, z), c), S = '#e9eaec', K = '#17181b', Y = '#ffc244', J = '#2c3038';
  const wheel = x => [paint(new THREE.TorusGeometry(0.4, 0.13, 8, 18).translate(x, 0.52, 0), K), cyl(0.24, 0.24, 0.14, x, 0.52, 0, '#a9adb2', 0, Math.PI / 2)];
  const rider = [ball(0.44, -0.45, 2.2, 0, J, [0.72, 1.45, 0.95]), ball(0.37, -0.2, 3.12, 0, Y), b(0.12, 0.24, 0.5, 0.13, 3.1, 0, '#1a2026'), b(0.95, 1.05, 1.05, -1.2, 2.45, 0, Y), b(0.97, 0.06, 1.07, -1.2, 2.82, 0, '#d99a1e')];
  if (rower) { // rower: rama z rurek, cienkie koła, noga na pedale
    const bar = (x0, y0, x1, y1, r, c, z = 0) => cyl(r, r, Math.hypot(x1 - x0, y1 - y0), (x0 + x1) / 2, (y0 + y1) / 2, z, c, Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2), R = '#1f7a5c', ring = x => [paint(new THREE.TorusGeometry(0.64, 0.045, 6, 26).translate(x, 0.69, 0), K), ...[0, 1, 2, 3].map(i => cyl(0.012, 0.012, 1.24, x, 0.69, 0, '#b9bdc1', i * Math.PI / 4))];
    return mergeGeometries([...ring(1.15), ...ring(-1.1), bar(-1.1, 0.69, -0.1, 0.62, 0.05, R), bar(-1.1, 0.69, -0.42, 1.5, 0.045, R), bar(-0.1, 0.62, -0.5, 1.72, 0.06, R), bar(-0.1, 0.62, 0.86, 1.56, 0.06, R), bar(-0.45, 1.5, 0.82, 1.66, 0.055, R), bar(1.15, 0.69, 0.8, 1.95, 0.055, R), cyl(0.045, 0.045, 1.1, 0.76, 1.98, 0, K, 0, Math.PI / 2), b(0.6, 0.12, 0.3, -0.55, 1.78, 0, K), cyl(0.2, 0.2, 0.05, -0.1, 0.62, 0, K, 0, Math.PI / 2),
      ...[-1, 1].flatMap(e => { const px = -0.1 + e * 0.3, py = 0.62 + e * 0.16, kx = 0.42 + e * 0.06, ky = 1.5 + e * 0.12; return [bar(-0.45, 1.86, kx, ky, 0.15, '#262b38', e * 0.2), bar(kx, ky, px, py + 0.12, 0.11, '#c99a7c', e * 0.2), b(0.46, 0.14, 0.2, px + 0.08, py + 0.04, e * 0.2, '#e8e8e6'), cyl(0.12, 0.14, 1.1, 0.2, 2.3, e * 0.42, J, 1.05), ball(0.12, 0.72, 2.05, e * 0.46, '#c99a7c')]; }), ...rider]);
  }
  return mergeGeometries([...wheel(1.32), ...wheel(-1.2), b(1.35, 0.16, 0.6, 0.1, 0.62, 0, S), ball(0.62, -0.95, 1.05, 0, S, [1.25, 0.72, 0.55]), b(1.35, 0.2, 0.55, -0.72, 1.5, 0, K), b(0.16, 1.5, 0.72, 0.98, 1.25, 0, S, 0.32), cyl(0.07, 0.07, 1.1, 1.12, 1, 0, '#8a8e93', 0.32), cyl(0.05, 0.05, 1.25, 0.72, 2.12, 0, K, 0, Math.PI / 2), ball(0.2, 0.98, 1.95, 0, '#fff6d8', [0.6, 1, 1.2]), b(0.1, 0.16, 0.34, -1.72, 1.12, 0, '#c01818'), b(0.03, 0.26, 0.4, -1.74, 0.86, 0, '#f1f1ec'),
    ...[-1, 1].flatMap(e => [cyl(0.17, 0.2, 0.95, -0.2, 1.62, e * 0.28, '#262b38', 1.35), cyl(0.13, 0.16, 0.95, 0.32, 1.15, e * 0.3, '#262b38', 0.12), b(0.5, 0.18, 0.24, 0.42, 0.72, e * 0.3, K), cyl(0.12, 0.14, 1.0, 0.16, 2.35, e * 0.44, J, 1.05, e * -0.1), ball(0.13, 0.62, 2.16, e * 0.46, '#c99a7c'), cyl(0.02, 0.02, 0.4, 0.68, 2.3, e * 0.4, K), ball(0.14, 0.66, 2.52, e * 0.46, K, [0.4, 0.8, 1])]),
    ...rider]);
}
/** Naklejki firm na bokach: Uber na drzwiach, Glovo na torbie. */
const naklejka = (t, bg, fg) => { const c = document.createElement('canvas'); c.width = 256; c.height = 96; const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, 256, 96); g.fillStyle = fg; g.font = '700 66px Bahnschrift, "Segoe UI", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 128, 52, 236); const q = new THREE.CanvasTexture(c); q.colorSpace = THREE.SRGBColorSpace; q.anisotropy = 4; return new THREE.MeshStandardMaterial({ map: q, roughness: 0.4 }); };
export function makeTraffic(scene, carMat) {
  const MAX = 64, sets = new Map(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color(); let gone = false;
  const inst = (geo, mat, cast = true) => { const m = new THREE.InstancedMesh(geo, mat, MAX); m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; m.setColorAt(0, C.set('#fff')); scene.add(m); return m; };
  const roofs = { taxi: new THREE.BoxGeometry(0.5, 0.32, 1.1).translate(-0.7, 3.12, 0), police: new THREE.BoxGeometry(0.4, 0.22, 2.2).translate(-0.4, 3.08, 0) }, roofMat = { taxi: new THREE.MeshStandardMaterial({ color: '#ffd23c', emissive: '#c98a10', emissiveIntensity: 0.6 }), police: new THREE.MeshStandardMaterial({ color: '#1540d8', emissive: '#1238ff', emissiveIntensity: 1.6 }) };
  for (const k of RODZAJE) {
    if (k.firma) { const G = !!k.skuter, one = (x, y, z, w, h, e) => new THREE.PlaneGeometry(w, h).rotateY(e > 0 ? 0 : Math.PI).translate(x, y, e * z), geo = mergeGeometries(G ? [one(-1.2, 2.38, 0.535, 0.9, 0.42, 1), one(-1.2, 2.38, 0.535, 0.9, 0.42, -1), new THREE.PlaneGeometry(0.95, 0.46).rotateY(-Math.PI / 2).translate(-1.69, 2.38, 0)] : [1, -1].map(e => one(0.55, 1.36, k.w / 2 + 0.035, 1.25, 0.47, e))), tag = inst(geo, G ? naklejka('Glovo', '#ffc244', '#00a082') : naklejka('Uber', '#0b0b0c', '#ffffff'), false);
      const main = G ? inst(skuter(k.rower), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 })) : inst(wholeCar(k.body), carMat); tag.userData.own = true; if (G) main.userData.own = true; const l = G ? [main, tag] : [main, tag, inst(roofs.taxi, roofMat.taxi, false)]; if (!G) l.dal = inst(farCar(k.body), carMat); sets.set(k, l); continue; }
    if (k.body) { const l = sets.get(k) ?? [inst(wholeCar(k.body), carMat)]; if (k.taxi || k.police) l.push(inst(roofs[k.taxi ? 'taxi' : 'police'], roofMat[k.taxi ? 'taxi' : 'police'], false)); l.dal ??= inst(farCar(k.body), carMat); sets.set(k, l); continue; }
    flat(k.file).then(({ geo, mat }) => { if (gone) return; geo.computeBoundingBox(); const b = geo.boundingBox; geo.translate(-(b.min.x + b.max.x) / 2, 0, 0); const m = mat.clone(); m.roughness = 0.5; const q = inst(geo, m); q.userData = { own: true, fit: [k.len / (b.max.x - b.min.x), 2.7, k.w / (b.max.z - b.min.z)] }; sets.set(k, [q]); }).catch(e => console.warn(e));
  }
  const lampGeo = new THREE.PlaneGeometry(0.55, 0.2).rotateY(-Math.PI / 2), stop = inst(lampGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.12, 0.08) }), false);
  const amber = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1.7, 0.1) }), MAX * 4); amber.frustumCulled = false; amber.count = 0; scene.add(amber);
  // Po zmroku: reflektory, pozycje z tyłu i plama światła na jezdni
  const front = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.2, 0.42), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4.6, 3.7) }), MAX * 2), tail = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.16, 0.44), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 0.05, 0.03) }), MAX * 2);
  const plama = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 64, 128); g.filter = 'blur(7px)'; const r = g.createRadialGradient(32, 118, 4, 32, 118, 112); r.addColorStop(0, '#fff'); r.addColorStop(0.5, '#555'); r.addColorStop(1, '#000'); g.fillStyle = r; g.beginPath(); g.moveTo(24, 118); g.lineTo(40, 118); g.lineTo(52, 14); g.lineTo(12, 14); g.fill(); const q = new THREE.CanvasTexture(c); q.colorSpace = THREE.SRGBColorSpace; return q; })();
  const beam = new THREE.InstancedMesh(new THREE.PlaneGeometry(8, 17).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2).translate(8.5, 0.14, 0), new THREE.MeshBasicMaterial({ map: plama, color: '#7d705a', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }), MAX), nocne = [front, tail, beam];
  for (const m of nocne) { m.frustumCulled = false; m.count = 0; scene.add(m); }
  return {
    update(cars, t = 0, noc = false, oczy = null) { for (const m of nocne) m.count = 0;
      let am = 0; // migacze: każde auto miga własnym rytmem
      for (const l of sets.values()) { l.forEach(m => { m.count = 0; }); if (l.dal) l.dal.count = 0; } let lit = 0;
      for (const c of cars) {
        const l = sets.get(c.kind); if (!l || l[0].count >= MAX) continue; const daleko = !!(l.dal && oczy && !oczy.some(p => (p[0] - c.x) ** 2 + (p[1] - c.z) ** 2 < 8100)), prosty = !c.kind.body || daleko, bryla = daleko ? l.dal : l[0]; // od 45 m lżejsza bryła z osobnymi światłami
        const d = 2.4, up = c.air ? 0 : Math.atan((height(c.x + Math.cos(c.a) * d, c.z + Math.sin(c.a) * d) - height(c.x - Math.cos(c.a) * d, c.z - Math.sin(c.a) * d)) / (2 * d)), dent = c.dent ?? 0, f = l[0].userData.fit ?? [1, 1, 1];
        Q.setFromEuler(E.set(c.tilt + dent * 0.03, -c.a, c.on?.[0].br ? 0 : up, 'YZX')); M.compose(V.set(c.x, c.y, c.z), Q, S.set(f[0] * (1 - dent * 0.12), f[1] * (1 - dent * 0.08), f[2])); // zgniecione auto jest krótsze
        l.forEach((q, j) => { const m = j ? q : bryla, i = m.count++; m.setMatrixAt(i, M); if (!j) { C.set(c.kind.file || c.kind.skuter ? '#fff' : c.kind.police ? '#d9dde2' : LAKIERY[c.tint]); if (c.burnt) C.set('#1d1a18'); else if (dent) C.multiplyScalar(1 - dent * 0.45);
          if (c.kind.body && !c.burnt) { const mig = c.turn && (t + c.id * 0.13) % 0.8 < 0.45; C.r += (mig && c.turn !== 1 ? 2 : 0) + (mig && c.turn !== -1 ? 4 : 0); C.g += c.brake && !c.wreck ? 2 : 0; C.b += noc && !c.wreck ? 2 : 0; } // lampy świecą w samym nadwoziu (nadwozia.js)
          m.setColorAt(i, C); } });
        if (noc && !c.wreck && beam.count < MAX) { const one = c.kind.skuter, h = c.kind.body === 'suv' ? 1.55 : one ? 1.7 : 1.3; if (prosty) for (const e of one ? [0] : [-1, 1]) for (const [m, L] of [[front, c.kind.len / 2 - (one ? 0.7 : 0.12)], [tail, -c.kind.len / 2 + 0.06]]) { const z = e * (c.kind.w / 2 - 0.55); M.compose(V.set(c.x + Math.cos(c.a) * L - Math.sin(c.a) * z, c.y + h, c.z + Math.sin(c.a) * L + Math.cos(c.a) * z), Q, S.set(1, 1, 1)); m.setMatrixAt(m.count++, M); }
          M.compose(V.set(c.x + Math.cos(c.a) * c.kind.len / 2, c.y, c.z + Math.sin(c.a) * c.kind.len / 2), Q, S.set(1, 1, one ? 0.6 : 1)); beam.setMatrixAt(beam.count++, M); }
        if (c.brake && !c.wreck && !c.kind.skuter && prosty) for (const e of [-1, 1]) if (lit < MAX) { M.compose(V.set(c.x - Math.cos(c.a) * (c.kind.len / 2 - 0.06) - Math.sin(c.a) * e * 1.2, c.y + (c.kind.body === 'suv' ? 1.75 : 1.5), c.z - Math.sin(c.a) * (c.kind.len / 2 - 0.06) + Math.cos(c.a) * e * 1.2), Q, S.set(1, 1, 1)); stop.setMatrixAt(lit++, M); }
        if (c.turn && prosty && !c.burnt && !c.kind.rower && (t + c.id * 0.13) % 0.8 < 0.45) for (const e of c.turn === 2 ? [-1, 1] : [c.turn]) for (const f2 of [-1, 1]) if (am < MAX * 4) { const L = f2 * (c.kind.len / 2 - 0.2), z = e * (c.kind.w / 2 - (c.kind.skuter ? 0.42 : 0.34)); M.compose(V.set(c.x + Math.cos(c.a) * L - Math.sin(c.a) * z, c.y + (f2 > 0 ? 1.3 : 1.62), c.z + Math.sin(c.a) * L + Math.cos(c.a) * z), Q, S.set(1, 1, 1)); amber.setMatrixAt(am++, M); }
      }
      for (const m of nocne) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; } amber.count = am; amber.instanceMatrix.needsUpdate = true; stop.count = lit; stop.instanceMatrix.needsUpdate = true;
      for (const l of sets.values()) for (const m of l.dal ? [...l, l.dal] : l) { m.visible = m.count > 0; if (!m.visible) continue; m.instanceMatrix.needsUpdate = true; if (m === l[0] || m === l.dal) m.instanceColor.needsUpdate = true; }
    },
    dispose() { gone = true; for (const l of sets.values()) for (const m of l.dal ? [...l, l.dal] : l) { scene.remove(m); m.dispose(); if (m.userData.own) { m.geometry.dispose(); m.material.dispose(); } } for (const k of ['taxi', 'police']) { roofs[k].dispose(); roofMat[k].dispose(); } plama.dispose(); for (const m of nocne) { scene.remove(m); m.dispose(); m.geometry.dispose(); m.material.dispose(); } scene.remove(stop, amber); amber.dispose(); amber.geometry.dispose(); amber.material.dispose(); stop.dispose(); lampGeo.dispose(); stop.material.dispose(); },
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
