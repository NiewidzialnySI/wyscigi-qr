// Autka, pociski, cząsteczki i ślady opon.
import * as THREE from 'three';
import { auto as autoOf } from './auta.js';
import { carMaterial, nadwozie, wholeCar } from './nadwozia.js';
import { dentBody, model } from './graty.js';
import { latacz, wing } from './lataj.js';
import { makeRobot } from './robot.js';
import { drzwi, matWnetrza, wnetrze } from './wnetrze.js';
import { box, canvasTex, carParts, FONT, merge } from './models.js';

const lerp = (a, b, t) => a + (b - a) * t;

let swiatlo = null;
/** Miękka poświata: najjaśniejsza na obrysie auta, gaśnie na zewnątrz. */
const poswiata = () => swiatlo ??= canvasTex(148, 100, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.filter = 'blur(9px)'; g.fillStyle = '#fff'; g.beginPath(); g.roundRect(32, 27, w - 64, h - 54, 14); g.fill(); g.filter = 'none'; });

export function makeCar(color, name, number, auto = autoOf('rc')) {
  const P = carParts(), root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const mesh = (g, m, parent = body, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o; };

  const std = o => new THREE.MeshStandardMaterial(o);
  const tailMat = std({ color: '#300', emissive: '#ff1005', emissiveIntensity: 2, roughness: 0.2 });
  const darkMat = std({ color: '#17181c', roughness: 0.55, metalness: 0.1 }), metal = std({ color: '#c3c7cf', roughness: 0.25, metalness: 0.9 });
  const light = new THREE.Color(color).getHSL({}).l > 0.8;
  mesh(P.paint, new THREE.MeshPhysicalMaterial({ color, metalness: 0.25, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.05 }));
  mesh(P.glass, std({ color: '#0b1016', roughness: 0.06, metalness: 0.6 }));
  mesh(P.dark, darkMat);
  mesh(P.trim, std({ color: light ? '#24262d' : '#f4f1e8', roughness: 0.4 }), body, false);
  mesh(P.metal, metal, body, false);
  mesh(P.head, std({ color: '#fff', emissive: '#fff5e6', emissiveIntensity: 3, roughness: 0.1 }), body, false);
  mesh(P.tail, tailMat, body, false);

  // Number decal
  const numTex = canvasTex(128, 128, g => {
    g.fillStyle = '#f6f4ec'; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill();
    g.fillStyle = '#15161c'; g.font = `700 92px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(number, 64, 70);
  });
  const dec = mesh(new THREE.CircleGeometry(0.3, 24).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: numTex, transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 }), body, false);
  dec.position.set(-0.32, 1.505, 0); dec.name = 'numer';

  // Antenna
  const ant = new THREE.Group(); ant.position.set(-1.25, 1.06, -0.6); body.add(ant);
  mesh(new THREE.CylinderGeometry(0.016, 0.022, 1.9, 6).translate(0, 0.95, 0), darkMat, ant, false);
  mesh(new THREE.SphereGeometry(0.06, 10, 8).translate(0, 1.92, 0),
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.6 }), ant, false);

  // Turbo flames
  const flames = [0.4, -0.4].map(z => {
    const f = mesh(new THREE.ConeGeometry(0.17, 1.5, 12, 1, true).rotateZ(Math.PI / 2).translate(-0.75, 0, 0),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 3.2, 6), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), body, false);
    f.position.set(-1.96, 0.4, z); return f;
  });

  // Wheels (spin + steer)
  const rubber = std({ color: '#131316', roughness: 0.95 }), caliper = std({ color: light ? '#e8301f' : color, roughness: 0.4 });
  const wheels = P.wheels.map(([x, z]) => {
    const st = new THREE.Group(), sp = new THREE.Group();
    st.position.set(x, 0.42, z); st.add(sp); root.add(st);
    mesh(P.tyre, rubber, sp); mesh(P.hub, metal, sp, false); mesh(P.caliper, caliper, st, false);
    return { st, sp, front: x > 0, base: 0.42 };
  });

  // Wybrany model zamiast auta RC: szczegółowy (Eric Chadwick / DGG, CC BY 4.0) albo z Kenney Car Kit (CC0)
  // Odblask słońca na lakierze ma błyszczeć, a nie zalewać pół auta poświatą
  const calm = m => { if (m.userData.calm) return; m.userData.calm = true; m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'if (dot(totalEmissiveRadiance, vec3(1.)) < .01) outgoingLight = min(outgoingLight, vec3(1.3));\n #include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'lakier'; m.needsUpdate = true; };
  let rims = null, gone = false, lakier = null, ster = null; const own = [], skrzydla = [], oko = new THREE.Object3D(); oko.position.set(auto.fly === 'samolot' ? 3 : 0.5, auto.fly ? 1.1 : 1.8, 0); body.add(oko);
  if (auto.body) { // zwykłe auto z miasta w skali gracza, w jego kolorze
    [...body.children, ...wheels.map(w => w.st)].forEach(o => { if (!flames.includes(o)) o.visible = false; }); const N = nadwozie(auto.body), k = 0.42, m = new THREE.Group(), white = auto.id === 'policja' || auto.id === 'karetka';
    const bar = auto.id === 'policja' ? '#c9ced4' : auto.id === 'karetka' ? '#f2f2ee' : color, S = N.spec, Q = drzwi(auto.body, wholeCar(auto.body, false, false), S), W = wnetrze(auto.body, S, white ? '#3a5f9a' : color), okna = carMaterial(bar, 'same'), srodek = matWnetrza();
    lakier = carMaterial(bar, 'bez'); mesh(Q.reszta, lakier, m); mesh(Q.reszta, okna, m, false).renderOrder = 3; mesh(W.calosc, srodek, m, false); m.scale.setScalar(k); m.position.y = -0.05; body.add(m);
    ster = new THREE.Group(); ster.position.set(...W.os); ster.rotation.z = -0.38; mesh(W.kierownica, srodek, ster, false); m.add(ster); oko.position.set(...W.oczy); m.add(oko);
    Q.skrzydla.forEach((g, i) => { const e = i ? 1 : -1, h = new THREE.Group(); h.position.set(Q.zawias[0], 0, e * Q.zawias[1]); m.add(h); mesh(g, lakier, h); mesh(g, okna, h, false).renderOrder = 3; const b = mesh(W.boczek, srodek, h, false); b.position.z = -e * 0.1; b.scale.z = -e; skrzydla.push(q => { h.rotation.y = e * q * 1.1; }); });
    const put = (w, h, d, x, y, z, mat) => mesh(box(w, h, d, x, y, z), mat, m, false), top = Math.max(...S.roof.map(p => p[1])) + 0.13;
    if (auto.id === 'taxi') put(0.5, 0.34, 1.2, -0.7, top + 0.1, 0, std({ color: '#ffd23c', emissive: '#c98a10', emissiveIntensity: 0.8 }));
    if (white) { const blue = std({ color: '#1540d8', emissive: '#1238ff', emissiveIntensity: 2 }); put(0.42, 0.24, 2.3, auto.id === 'policja' ? -0.4 : 1.2, top + 0.05, 0, blue); const band = std({ color: auto.id === 'policja' ? '#1a3f9c' : '#d8261c' }); for (const s of [1, -1]) put(S.doors[1] + S.len * 0.46, 0.26, 0.03, (S.doors[1] - S.len * 0.46) / 2, 1.5, s * (S.w + 0.01), band); put(0.7, 0.03, 0.7, -1.6, top, 0, std({ color })); } // kwadrat na dachu ma kolor gracza
    rims = []; N.wheels.forEach(([x, y, z], i) => { const st = new THREE.Group(), sp = new THREE.Group(); st.position.set(x * k, y * k, z * k); st.scale.setScalar(k); st.add(sp); root.add(st); mesh(N.tyre, rubber, sp); mesh(N.hub, metal, sp, false); mesh(N.disc, metal, st, false); own.push({ st, sp, front: x > 0, r: S.r * k, y: y * k, i }); });
  }
  const robot = auto.robot ? makeRobot(color) : null; if (robot) { [...body.children, ...wheels.map(w => w.st)].forEach(o => { if (!flames.includes(o)) o.visible = false; }); body.add(robot.g); }
  const air = auto.fly ? latacz(auto.fly, color) : null;
  if (air) { [...body.children, ...wheels.map(w => w.st)].forEach(o => { o.visible = false; }); body.add(air.g); }
  if (auto.file) {
    const big = auto.file === 'concept', old = [...body.children, ...wheels.map(w => w.st)].filter(o => !flames.includes(o) && (big || o !== ant)); old.forEach(o => { o.visible = false; });
    model(auto.file).then(src => {
      if (gone) return; const m = src.clone(true), own = new Map(); m.rotation.y = Math.PI / 2; m.scale.setScalar(big ? 0.86 : 1.3); m.position.set(big ? -0.2 : 0, big ? 0.02 : -0.03, 0);
      m.traverse(o => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; let q = own.get(o.material); if (!q) { q = o.material.clone(); q.userData.shared = true; if (/^Paint 1/.test(q.name)) { q.color.set(color); q.clearcoatRoughness = 0.3; q.roughness = Math.max(q.roughness, 0.4); } if (/Glass/.test(q.name)) { Object.assign(q, { transparent: true, opacity: 0.5, depthWrite: false, roughness: 0.16, metalness: 0, clearcoat: 0, transmission: 0, specularIntensity: 0.25 }); q.color.set('#0c1218'); } if (/light/i.test(q.name)) q.emissiveIntensity = 0.7; if (!big) q.roughness = 0.45; own.set(o.material, q); } o.material = q; });
      own.forEach(calm); body.add(m); if (big) { // to auto ma wymodelowane wnętrze z fotelem kierowcy na środku i drzwi na osobnych zawiasach
        m.getObjectByName('BodyUnderside')?.add(oko); oko.position.set(0, -0.36, 0.98); for (const [n, e] of [['L', -1], ['R', 1]]) { const d = m.getObjectByName(`BodyDoor${n}Color1`); if (d) { d.rotation.order = 'ZYX'; skrzydla.push(q => { d.rotation.set(0, e * q * 0.45, e * q * 0.95); }); } } } rims = big ? ['FrontL', 'FrontR', 'RearL', 'RearR'].map(n => m.getObjectByName('Wheel' + n)).filter(Boolean) : ['front-left', 'front-right', 'back-left', 'back-right'].map(n => m.getObjectByName('wheel-' + n)).filter(Boolean);
      rims.forEach(r => { r.rotation.order = 'YXZ'; r.userData.r = big ? 0.42 : r.position.y * 1.3; r.traverse(o => { o.userData.keep = true; }); });
      if (!big) { ant.position.set(-1.35, 0.9, -0.72); } // kolor gracza widać na antence
    }).catch(e => { console.warn(e); old.forEach(o => { o.visible = true; }); });
  }

  // Składane skrzydła do szybowania: wysuwają się z boków w locie
  const wings = new THREE.Group(), wingMat = std({ color, roughness: 0.35, metalness: 0.2, side: THREE.DoubleSide }), wingDark = std({ color: '#17191c', roughness: 0.5, side: THREE.DoubleSide }); let open = 0; wings.visible = false; root.add(wings);
  const halves = air ? [] : [1, -1].map(e => { const h = new THREE.Group(); h.position.set(-0.05, 0.62, 0.62 * e); wings.add(h); mesh(wing(0, 0, 0, 3.9 * e, 1.5, 0.8, 0.42, 0.1, 0.55), wingMat, h); mesh(wing(-0.62, 0.1, 3.5 * e, 3.95 * e, 0.9, 0.5, 0.75, 0.1, 0.25), wingDark, h); mesh(wing(-1.55, 0.3, 0, 1.25 * e, 0.6, 0.4, 0.3, 0.09, 0.2), wingDark, h); return h; });

  // Shield bubble
  const shield = mesh(new THREE.SphereGeometry(2.5, 32, 20), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, k: { value: 1 } },
    vertexShader: 'varying vec3 n; varying vec3 v; varying vec3 p; void main(){ p=position; vec4 m=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=normalize(-m.xyz); gl_Position=projectionMatrix*m; }',
    fragmentShader: 'varying vec3 n; varying vec3 v; varying vec3 p; uniform float t,k; void main(){ float f=pow(1.-abs(dot(n,v)),2.4); float s=.5+.5*sin(p.y*7.-t*7.); gl_FragColor=vec4(vec3(.25,.9,1.6)*(f*1.7+s*.09),1.)*k; }',
  }), root, false);
  shield.position.y = 0.6; shield.visible = false;

  // Headlight beam on ground
  const beamTex = canvasTex(128, 256, (g, w, h) => {
    const r = g.createRadialGradient(64, 200, 4, 64, 150, 120); r.addColorStop(0, '#fff'); r.addColorStop(1, '#000');
    g.fillStyle = r; g.fillRect(0, 0, w, h);
  });
  const beam = mesh(new THREE.PlaneGeometry(9, 20).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: beamTex, color: '#8a7a58', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }), root, false);
  beam.position.set(10.5, 0.14, 0);

  // Name label
  const label = new THREE.Sprite(new THREE.SpriteMaterial({
    map: canvasTex(512, 96, g => {
      g.font = `700 62px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineJoin = 'round'; g.lineWidth = 13; g.strokeStyle = '#15161c'; g.strokeText(name, 256, 50, 480);
      g.fillStyle = '#fff'; g.fillText(name, 256, 50, 480);
    }), depthWrite: false, fog: false }));
  label.scale.set(6.4, 1.2, 1); label.position.y = 3.1; root.add(label);

  // Światła LED pod autem: poświata na jezdni i listwy pod progami
  const ledMat = new THREE.MeshBasicMaterial({ map: poswiata(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }), ledPas = new THREE.MeshBasicMaterial(), led = new THREE.Group(), barwa = new THREE.Color(); led.visible = false; root.add(led);
  mesh(new THREE.PlaneGeometry(7.4, 5).rotateX(-Math.PI / 2), ledMat, led, false).position.y = 0.09; const pasy = mesh(merge([box(1.5, 0.025, 0.02, 0, 0.2, 0.86), box(1.5, 0.025, 0.02, 0, 0.2, -0.86)]), ledPas, led, false); let uchyl = 0; if (auto.body) led.scale.set(nadwozie(auto.body).spec.len / 9.2, 1, nadwozie(auto.body).spec.w * 0.42 / 0.88);

  // Kierunkowskazy w rogach auta; miejsce bierzemy z rozmiaru widocznego modelu
  const orange = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1.7, 0.1) }), amber = [-1, 1].map(() => { const g = new THREE.Group(); g.visible = false; root.add(g); return g; }); let fitted = '';
  const fit = () => {
    const key = body.children.filter(o => o.visible).length + '|' + (rims?.length ?? 0); if (key === fitted) return; fitted = key; const B = new THREE.Box3(), b = new THREE.Box3(), rel = new THREE.Matrix4(), inv = root.matrixWorld.clone().invert(); amber.forEach(g => g.clear());
    body.traverseVisible(o => { if (!o.isMesh || flames.includes(o) || o === ant) return; o.geometry.boundingBox ?? o.geometry.computeBoundingBox(); B.union(b.copy(o.geometry.boundingBox).applyMatrix4(rel.multiplyMatrices(inv, o.matrixWorld))); }); if (B.isEmpty()) return;
    const y = B.min.y + (B.max.y - B.min.y) * 0.42, z = (B.max.z - B.min.z) / 2; amber.forEach((g, i) => { for (const x of [B.min.x + 0.1, B.max.x - 0.16]) mesh(box(0.12, 0.1, 0.26, x, y, (i ? 1 : -1) * z * 0.74), orange, g, false); });
  };

  // Suspension state tracking for smooth animation
  const suspState = [0, 0, 0, 0];
  let bounce = 0, bv = 0, wasVy = 0, spin = 0, lean = 0, last = null;
  return {
    root, label, beam, fly: auto.fly, drzwi: () => skrzydla.length > 0, oko, robot: !!robot,
    pose(c, a, dt, t) {
      root.position.set(c.x, c.y, c.z);
      const twirl = c.spin > 0 ? (1.1 - c.spin) * 11.4 : 0;
      root.rotation.set(0, 0, 0, 'YZX'); root.rotation.set(c.roll, -(a + twirl), c.pitch);

      // Suspension bounce from physics
      if (last && !c.air && last.air) bv = Math.max(-7, wasVy * 0.22);
      else if (last && !c.air) bv += Math.max(-2.4, Math.min(2.4, (wasVy - c.vy) * 0.3)); // garby uginają zawieszenie
      wasVy = c.vy; last = { air: c.air };
      bv += (-bounce * 260 - bv * 15) * dt; bounce = Math.max(-0.24, Math.min(0.2, bounce + bv * dt));
      lean = lerp(lean, c.air ? 0 : c.steer * Math.min(1, Math.abs(c.speed) / 40) * 0.1, Math.min(1, dt * 9));
      body.position.y = 0.05 + bounce; body.rotation.x = lean; body.rotation.z = c.boost > 0 ? 0.045 : 0;
      ant.rotation.z = Math.min(0.5, Math.abs(c.speed) * 0.005) + Math.sin(t * 21) * 0.03 - bounce; ant.rotation.x = -lean * 2 + Math.sin(t * 17) * 0.02;

      // Wheel spin from physics
      spin -= (c.speed / 0.42) * dt;

      if (rims?.length) rims.forEach((r, i) => { r.rotation.set((-spin * 0.42 / r.userData.r) % 6.283, i < 2 ? -c.steer * 0.5 : 0, 0); });
      for (const w of own) { w.st.rotation.y = w.front ? -c.steer * 0.5 : 0; w.sp.rotation.z = (spin * 0.42 / w.r) % 6.283; w.st.position.y = w.y - (c.air ? 0.06 : 0); }
      // Animate wheels with suspension travel
      for (let i = 0; i < 4; i++) {
        const w = wheels[i];
        const u = c.x * 0.9 + i * 2.7, q = c.z * 0.9 - i * 1.9, susp = c.air ? 0 : (Math.sin(u * 1.7 + q) + Math.sin(q * 2.9 - u * 0.6)) * 0.022 * Math.min(1, Math.abs(c.speed) / 15); // nierówności jezdni
        const targetSusp = (susp || 0) - (c.air ? 0.12 : 0);
        // Smooth suspension
        suspState[i] = lerp(suspState[i], targetSusp, Math.min(1, dt * 15));
        w.st.position.y = w.base + suspState[i];
        w.st.rotation.y = w.front ? -c.steer * 0.5 : 0;
        w.sp.rotation.z = spin % 6.283;
      }

      if (air) { air.step(dt, c); body.position.y = 0; body.rotation.set(0, 0, 0); }
      if (robot) { robot.step(dt, c, spin); body.position.y = 0.02 + bounce * (1 - robot.stan()); if (robot.stan() > 0.4) body.rotation.x = 0; }
      if (ster) ster.children[0].rotation.x = -c.steer * 1.9;
      if (Math.abs(uchyl - (c.drzwi ? 1 : 0)) > 0.002) { uchyl = lerp(uchyl, c.drzwi ? 1 : 0, Math.min(1, dt * 5)); if (uchyl < 0.004) uchyl = 0; skrzydla.forEach(f => f(uchyl)); }
      led.visible = c.led > 0 && !air && !(robot?.stan() > 0.4); if (led.visible) { if (c.led === 2) barwa.setHSL(t * 0.14 % 1, 1, 0.5); else { barwa.set(color); const h = barwa.getHSL({}); if (h.s > 0.1) barwa.setHSL(h.h, 1, 0.5); } ledMat.color.copy(barwa).multiplyScalar(c.air ? 0 : 1.7); ledPas.color.copy(barwa).multiplyScalar(1.6); pasy.position.y = bounce; }
      open = lerp(open, c.wings ? 1 : 0, Math.min(1, dt * 9)); wings.visible = open > 0.03 && !air; if (wings.visible) { wings.position.y = bounce; wings.rotation.x = lean; halves.forEach((h, i) => { h.scale.z = Math.max(0.05, open); h.rotation.x = (i ? 1 : -1) * (1 - open) * 0.9; }); }
      // Turbo flames
      const boosting = c.boost > 0 && !air;
      for (const f of flames) { f.visible = boosting; f.scale.set(0.8 + Math.random() * 0.6, 1, 1); }

      // Brake lights
      tailMat.emissiveIntensity = (c.braking || (c.slip > 5 && c.speed > 0)) ? 6 : 2; if (lakier) lakier.userData.lampy.y = tailMat.emissiveIntensity > 3 ? 4 : 0.7;

      const lit = c.turn && !air && !(robot?.stan() > 0.1) && t % 0.8 < 0.45; if (lit) fit(); amber.forEach((g, i) => { g.visible = !!lit && (c.turn === 2 || c.turn === (i ? 1 : -1)); });

      // Shield
      shield.visible = c.shield > 0; shield.material.uniforms.t.value = t; shield.material.uniforms.k.value = Math.min(1, c.shield);

      // Blink when respawning
      root.visible = !(c.safe > 0 && c.spin <= 0 && c.shield <= 0 && !air && Math.sin(t * 34) > 0.86);
      beam.visible = !c.air && !(robot?.stan() > 0.4);
    },
    /** Wgniata blachę od strony (dx, dz) w układzie auta. */
    dent: (dx, dz, power) => dentBody(body, dx, dz, power),
    dispose() { gone = true; root.traverse(o => { if (!o.material) return; if (!o.material.userData.shared && o.material.map !== swiatlo) o.material.map?.dispose(); o.material.dispose(); if (o.userData.bent) o.geometry.dispose(); }); },
  };
}

export function makeShots(scene) {
  const rocket = merge([new THREE.CylinderGeometry(0.24, 0.24, 1.7, 12).rotateZ(-Math.PI / 2), new THREE.ConeGeometry(0.24, 0.6, 12).rotateZ(-Math.PI / 2).translate(1.15, 0, 0), box(0.5, 0.05, 1.1, -0.7, 0, 0), box(0.5, 1.1, 0.05, -0.7, 0, 0)]);
  const rMat = new THREE.MeshStandardMaterial({ color: '#f03a28', emissive: '#ff3010', emissiveIntensity: 0.5, roughness: 0.4 });
  const sh = new THREE.Shape(); for (let i = 0; i <= 40; i++) { const a = (i / 40) * 6.2832, r = 2.1 + Math.sin(a * 3) * 0.3 + Math.sin(a * 5 + 1) * 0.22; sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  const oil = new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2), oMat = new THREE.MeshPhysicalMaterial({ color: '#0a0810', roughness: 0.05, metalness: 0.7, iridescence: 1, iridescenceIOR: 1.6, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const live = new Map();
  return {
    update(shots) {
      const ids = new Set(shots.map(s => s.id));
      for (const [id, m] of live) if (!ids.has(id)) { scene.remove(m); live.delete(id); }
      for (const s of shots) {
        let m = live.get(s.id);
        if (!m) { m = new THREE.Mesh(s.type === 'olej' ? oil : rocket, s.type === 'olej' ? oMat : rMat); m.castShadow = s.type !== 'olej'; m.receiveShadow = true; scene.add(m); live.set(s.id, m); }
        m.position.set(s.x, s.y + (s.type === 'olej' ? 0.07 : 0), s.z); m.rotation.y = -s.a;
      }
    },
  };
}

export function makeParticles(scene, max = 2600) {
  const pos = new Float32Array(max * 3), col = new Float32Array(max * 4), dat = new Float32Array(max * 2), list = Array.from({ length: max }, () => ({ life: 0 }));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('col', new THREE.BufferAttribute(col, 4)); g.setAttribute('dat', new THREE.BufferAttribute(dat, 2));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { h: { value: 800 } },
    vertexShader: 'attribute vec4 col; attribute vec2 dat; varying vec4 c; varying float add; uniform float h; void main(){ c=col; add=dat.y; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=min(h*.7, dat.x*h*projectionMatrix[1][1]*.5/max(.1,-m.z)); c.a*=smoothstep(1.,4.,-m.z); }',
    fragmentShader: 'varying vec4 c; varying float add; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=c.a*smoothstep(1.,mix(.0,.35,add),d); if(a<.004) discard; gl_FragColor=vec4(c.rgb*a, a*(1.-add)); }',
  });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts);
  let head = 0; const C = new THREE.Color();
  const spawn = (x, y, z, o) => {
    const p = list[head]; head = (head + 1) % max; C.set(o.color); const k = o.power ?? 1, j = o.jitter ?? 0, r = () => (Math.random() - 0.5) * 2 * j;
    Object.assign(p, { x, y, z, vx: (o.vx || 0) + r(), vy: (o.vy || 0) + r(), vz: (o.vz || 0) + r(), g: o.g || 0, drag: o.drag ?? 1, life: o.life, max: o.life, s0: o.size, s1: o.grow ?? o.size, a: o.alpha ?? 1, add: o.add ? 1 : 0, r: C.r * k, gg: C.g * k, b: C.b * k });
  };
  return {
    spawn, mat,
    burst(x, y, z, n, o) { for (let i = 0; i < n; i++) spawn(x, y, z, o); },
    update(dt) {
      for (let i = 0; i < max; i++) {
        const p = list[i];
        if (p.life <= 0) { dat[i * 2] = 0; col[i * 4 + 3] = 0; continue; }
        p.life -= dt; const q = Math.max(0, 1 - p.drag * dt); p.vx *= q; p.vz *= q; p.vy = p.vy * q - p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        const k = Math.max(0, p.life / p.max);
        pos.set([p.x, p.y, p.z], i * 3); col.set([p.r, p.gg, p.b, p.a * k], i * 4); dat.set([lerp(p.s1, p.s0, k), p.add], i * 2);
      }
      for (const a of Object.values(g.attributes)) a.needsUpdate = true;
    },
  };
}

export function makeSkids(scene, max = 1800) {
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.15, 0.34).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#0b0b0d', transparent: true, opacity: 0.34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), max);
  m.instanceMatrix.array.fill(0); m.frustumCulled = false; m.renderOrder = 1; scene.add(m);
  let i = 0; const o = new THREE.Object3D(); o.rotation.order = 'YZX';
  return c => {
    for (const s of [-0.84, 0.84]) {
      const cs = Math.cos(c.a), sn = Math.sin(c.a);
      o.position.set(c.x - cs * 1.08 - sn * s, c.y + 0.05 + s * Math.tan(c.roll) * -1, c.z - sn * 1.08 + cs * s); o.rotation.set(c.roll, -c.a, c.pitch); o.updateMatrix(); m.setMatrixAt(i = (i + 1) % max, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  };
}
