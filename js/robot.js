// Auto, które wstaje i zmienia się w robota. Zbudowane w układzie stojącym: y w górę, twarz w +x.
// Jako auto leży: góra robota (y) to przód auta, a przód robota (x) to dach i maska.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { soft } from './wnetrze.js';

const LEZY = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 1, 0).normalize(), Math.PI), STOI = new THREE.Quaternion(), mix = (a, b, k) => a + (b - a) * k, gladko = t => t * t * (3 - 2 * t);
/** Klocek ze ściętymi krawędziami; tw i td zwężają górę. */
function bryla(w, h, d, x, y, z, tw = 1, td = 1) {
  const r = Math.min(0.07, 0.24 * Math.min(w, h, d)), g = soft(w, h, d, r), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) * tw, p.getY(i), p.getZ(i) * td); g.translate(x, y, z); g.computeVertexNormals(); g.deleteAttribute('uv'); return g;
}
const rura = (r0, r1, h, x, y, z, rx = 0, rz = 0) => { const g = new THREE.CylinderGeometry(r1, r0, h, 14).toNonIndexed(); g.rotateX(rx).rotateZ(rz).translate(x, y, z); g.deleteAttribute('uv'); return g; };
export const WZROST = 1.38; // skala stojącego robota względem auta

export function makeRobot(color) {
  const std = o => new THREE.MeshStandardMaterial(o), lak = new THREE.MeshPhysicalMaterial({ color, metalness: 0.35, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08 }), bialy = std({ color: '#dfe3e8', roughness: 0.35, metalness: 0.4 }), stal = std({ color: '#8d949d', roughness: 0.3, metalness: 0.85 }), czarny = std({ color: '#1a1c21', roughness: 0.6, metalness: 0.3 }), szyba = std({ color: '#0c1620', roughness: 0.08, metalness: 0.5 }), guma = std({ color: '#131316', roughness: 0.95 }), swiatlo = std({ color: '#fff', emissive: '#eaf4ff', emissiveIntensity: 3 }), oczy = std({ color: '#7fd4ff', emissive: '#2aa8ff', emissiveIntensity: 5 }), tyl = std({ color: '#400', emissive: '#ff1408', emissiveIntensity: 2 });
  const g = new THREE.Group(), rig = new THREE.Group(); g.add(rig); const grupa = (p, x = 0, y = 0, z = 0) => { const o = new THREE.Group(); o.position.set(x, y, z); p.add(o); return o; }, dodaj = (p, mat, ...geo) => { const m = new THREE.Mesh(geo.length > 1 ? mergeGeometries(geo) : geo[0], mat); m.castShadow = m.receiveShadow = true; p.add(m); return m; };
  const kolo = (p, x, y, z, e) => { const o = grupa(p, x, y, z), s = grupa(o); dodaj(s, guma, rura(0.42, 0.42, 0.34, 0, 0, 0, Math.PI / 2)); dodaj(s, stal, rura(0.27, 0.27, 0.36, 0, 0, 0, Math.PI / 2)); dodaj(s, czarny, ...[0, 1, 2, 3, 4].map(i => { const q = bryla(0.07, 0.24, 0.02, 0, 0.13, e * 0.185); q.rotateZ(i * Math.PI * 0.4); return q; })); return { o, s }; };
  // Tułów: kabina (brzuch) i maska (klatka), z przodu auta reflektory
  const tulow = grupa(rig), pas = grupa(tulow, 0, 1.7, 0), klata = grupa(tulow, 0, 2.7, 0);
  dodaj(pas, lak, bryla(0.62, 1.06, 1.72, 0.42, 0.5, 0), bryla(0.12, 0.62, 1.34, 1.28, 0.34, 0, 1, 0.94)); dodaj(pas, szyba, bryla(0.56, 0.98, 1.44, 0.96, 0.44, 0, 0.45, 0.94)); dodaj(pas, czarny, bryla(0.2, 1.1, 1.5, 0.1, 0.5, 0)); dodaj(pas, bialy, bryla(0.03, 0.56, 0.16, 1.35, 0.34, -0.28), bryla(0.03, 0.56, 0.16, 1.35, 0.34, 0.28));
  dodaj(klata, lak, bryla(0.5, 1.4, 0.88, 0.62, 0.72, -0.45, 0.82, 0.94), bryla(0.5, 1.4, 0.88, 0.62, 0.72, 0.45, 0.82, 0.94), bryla(0.3, 1.46, 1.3, 0.32, 0.74, 0)); dodaj(klata, bialy, bryla(0.04, 1.2, 0.14, 0.88, 0.62, -0.3), bryla(0.04, 1.2, 0.14, 0.88, 0.62, 0.3)); dodaj(klata, czarny, bryla(0.34, 0.08, 1.02, 0.52, 1.46, 0), bryla(0.24, 0.12, 1.86, 0.24, 1.44, 0), bryla(0.1, 0.4, 0.5, 0.86, 0.34, 0)); dodaj(klata, stal, ...[-0.36, -0.18, 0, 0.18, 0.36].map(z => bryla(0.3, 0.04, 0.05, 0.52, 1.51, z)), bryla(0.3, 1.2, 1.5, 0.1, 0.7, 0)); dodaj(klata, swiatlo, bryla(0.17, 0.07, 0.3, 0.6, 1.45, -0.7), bryla(0.17, 0.07, 0.3, 0.6, 1.45, 0.7));
  // Detale: boczne szyby, wycieraczki, przetłoczenia, wlot na masce, tłoki
  dodaj(pas, szyba, bryla(0.4, 0.8, 0.03, 0.98, 0.44, 0.735, 0.4), bryla(0.4, 0.8, 0.03, 0.98, 0.44, -0.735, 0.4)); dodaj(pas, stal, ...[-0.6, 0.6].map(z => rura(0.05, 0.05, 1.1, 0.1, 0.5, z)), ...[-0.2, 0, 0.2].map(y => bryla(0.06, 0.05, 0.9, 0.02, 0.5 + y, 0)));
  dodaj(klata, czarny, bryla(0.07, 0.5, 0.42, 0.86, 1.0, 0), ...[-1, 1].flatMap(e => [bryla(0.02, 1.2, 0.025, 0.875, 0.66, e * 0.62), bryla(0.16, 0.5, 0.03, 0.6, 0.6, e * 0.895)])); dodaj(klata, stal, ...[0.84, 0.94, 1.04, 1.14].map(y => bryla(0.03, 0.03, 0.36, 0.905, y, 0)), ...[-0.55, 0.55].map(z => rura(0.045, 0.045, 0.16, 0.7, 1.5, z)));
  const rdzen = dodaj(klata, oczy, rura(0.17, 0.17, 0.06, 0.92, 0.36, 0, 0, Math.PI / 2));
  // Głowa wysuwa się spod maski
  const glowa = grupa(klata, 0.3, 0.7, 0); dodaj(glowa, lak, bryla(0.56, 0.5, 0.56, 0, 0.36, 0, 0.8, 0.8), bryla(0.14, 0.52, 0.1, 0.02, 0.62, -0.32, 0.4, 0.6), bryla(0.14, 0.52, 0.1, 0.02, 0.62, 0.32, 0.4, 0.6), bryla(0.4, 0.16, 0.16, 0.04, 0.66, 0)); dodaj(glowa, stal, bryla(0.2, 0.26, 0.36, 0.24, 0.24, 0, 0.8, 0.9), rura(0.15, 0.15, 0.3, 0, 0.02, 0)); dodaj(glowa, oczy, bryla(0.05, 0.07, 0.15, 0.285, 0.42, -0.11), bryla(0.05, 0.07, 0.15, 0.285, 0.42, 0.11));
  // Ręce: w aucie boki z drzwiami i przednie błotniki
  const rece = [-1, 1].map(e => {
    const bark = grupa(rig), ramie = grupa(bark), lokiec = grupa(ramie, 0, -1.02, 0); dodaj(bark, lak, bryla(0.78, 0.72, 0.4, 0, 0.05, 0, 0.8, 0.8)); dodaj(bark, stal, rura(0.2, 0.2, 0.5, 0, -0.06, -e * 0.2, Math.PI / 2));
    dodaj(ramie, stal, rura(0.15, 0.15, 0.9, 0, -0.5, 0)); dodaj(ramie, lak, bryla(0.44, 0.62, 0.3, 0, -0.5, e * 0.04)); dodaj(lokiec, lak, bryla(0.5, 0.86, 0.34, 0.02, -0.46, e * 0.04, 0.84, 0.84)); dodaj(lokiec, bialy, bryla(0.3, 0.5, 0.05, 0.02, -0.46, e * 0.21)); dodaj(ramie, czarny, ...[-0.34, -0.5, -0.66].map(y => bryla(0.3, 0.05, 0.03, 0, y, e * 0.2))); dodaj(lokiec, stal, rura(0.05, 0.05, 0.6, -0.22, -0.4, -e * 0.08), bryla(0.4, 0.06, 0.3, 0.02, -0.86, e * 0.04)); dodaj(lokiec, czarny, rura(0.16, 0.16, 0.42, 0, 0, 0, Math.PI / 2)); const dlon = grupa(lokiec, 0, -1.02, 0); dodaj(dlon, stal, bryla(0.32, 0.3, 0.26, 0, 0, 0), ...[-0.09, 0, 0.09].map(x => bryla(0.075, 0.26, 0.24, x, -0.22, 0))); return { e, bark, ramie, lokiec, dlon, kolo: kolo(bark, 0, 0, e * 0.05, e) };
  });
  // Nogi: połówki tyłu auta
  const nogi = [-1, 1].map(e => {
    const biodro = grupa(rig, 0.4, 1.7, 0), udo = grupa(biodro), kolano = grupa(biodro, 0, -0.72, 0), stopa = grupa(kolano, 0, -0.9, 0); dodaj(udo, stal, rura(0.19, 0.19, 0.8, 0, -0.36, 0)); dodaj(udo, lak, bryla(0.62, 0.6, 0.7, 0.05, -0.34, 0)); dodaj(kolano, lak, bryla(0.8, 0.94, 0.84, 0.04, -0.45, 0, 0.9, 0.92)); dodaj(kolano, bialy, bryla(0.05, 0.62, 0.3, 0.45, -0.42, 0)); dodaj(kolano, stal, bryla(0.12, 0.26, 0.4, 0.44, -0.02, 0), rura(0.05, 0.05, 0.7, -0.4, -0.4, e * 0.2), rura(0.05, 0.05, 0.7, -0.4, -0.4, -e * 0.2)); dodaj(kolano, czarny, bryla(0.04, 0.03, 0.56, 0.45, -0.78, 0), rura(0.2, 0.2, 0.7, 0, 0, 0, Math.PI / 2)); dodaj(stopa, czarny, bryla(0.86, 0.14, 0.82, 0.04, 0, 0)); dodaj(stopa, tyl, bryla(0.14, 0.05, 0.4, 0.22, -0.06, e * 0.16)); const czub = grupa(stopa); dodaj(czub, lak, bryla(0.5, 0.26, 0.66, 0.4, 0.06, 0, 0.6, 0.9)); return { e, biodro, udo, kolano, stopa, czub, kolo: kolo(kolano, 0, -0.1, e * 0.36, e) };
  });
  let t = 0, faza = 0, cios = 0, ktora = 1, pochyl = 0;
  const galki = [-1, 1].map(e => grupa(glowa, 0.3, 0.42, e * 0.11)), ogien = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }), dysze = [...nogi.map(n => grupa(n.stopa, 0, -0.1, 0)), ...[-1, 1].map(e => grupa(klata, -0.5, 0.2, e * 0.42))]; for (const d of dysze) { const m = dodaj(d, ogien, new THREE.ConeGeometry(0.24, 1.7, 12, 1, true).rotateX(Math.PI).translate(0, -0.85, 0)); m.castShadow = false; d.visible = false; } for (const e of [-1, 1]) dodaj(klata, stal, rura(0.2, 0.15, 0.5, -0.5, 0.4, e * 0.42));
  return {
    g, stan: () => t, nitro(k) { ogien.color.set(k).multiplyScalar(5); },
    /** Część robota, do której przyczepia się blacha albo koło. */
    czesc(n, e) { const i = e > 0 ? 1 : 0; return { bark: rece[i].bark, lokiec: rece[i].lokiec, klata, kolano: nogi[i].kolano, kolo0: rece[i].kolo.o, kolo1: nogi[i].kolo.o, oko: galki[i] }[n]; },
    step(dt, c, spin) {
      t = Math.max(0, Math.min(1, t + (c.robot ? dt : -dt) * 0.85)); for (const q of [...rece, ...nogi]) q.kolo.s.visible = false; const k = gladko(t), a = gladko(Math.min(1, t * 1.6)), b = gladko(Math.max(0, (t - 0.35) / 0.65)), v = c.speed ?? 0; faza += v * dt * 0.42; const idzie = Math.min(1, Math.abs(v) / 9) * b, S = Math.sin(faza), leci = !!c.leci, lot = c.air && !leci ? b : 0, szybko = leci || c.lot ? Math.min(1, Math.abs(v) / 60) * b : 0; pochyl += (szybko - pochyl) * Math.min(1, dt * 4); cios = Math.max(0, cios - dt * 2.4); if (c.cios) { cios = 1; ktora = c.cios === 2 ? -1 : 1; c.cios = false; } for (const d of dysze) { d.visible = leci && b > 0.8; d.scale.set(1, 0.7 + Math.random() * 0.6, 1); }
      rig.quaternion.slerpQuaternions(LEZY, STOI, k); rig.scale.setScalar(mix(0.42, WZROST, k)); rig.position.set(mix(-1, -0.45, k), k * (1 - k) * 2.2 + mix(0.3, 0, k) + Math.abs(Math.cos(faza)) * 0.18 * idzie, 0); g.rotation.z = -idzie * 0.12 - pochyl * 1.05 - Math.sin(cios * Math.PI) * 0.16; g.position.y = pochyl * 2.2;
      pas.scale.set(1, 1, mix(1, 0.66, a)); klata.scale.set(1, 1, mix(1, 1.06, b)); klata.position.y = mix(2.7, 2.62, b); klata.rotation.y = S * 0.09 * idzie + Math.sin(cios * Math.PI) * 0.55 * ktora; glowa.position.y = mix(0.6, 1.42, b); glowa.scale.setScalar(mix(0.55, 1, b)); glowa.visible = b > 0.02; rdzen.visible = b > 0.3;
      for (const r of rece) {
        const s = r.e, zamach = S * s * 0.62 * idzie, uderz = s === ktora ? Math.sin(cios * Math.PI) : 0; r.bark.position.set(mix(0.42, 0.42, b), mix(3.35, 3.82, b), s * mix(0.8, 1.42, a)); r.ramie.scale.set(1, mix(0.62, 1, b), mix(0.5, 1, b)); r.ramie.rotation.set(-s * 0.13 * b, 0, zamach + lot * 1.1 + uderz * 1.75 + 0.12 * b - pochyl * 0.5); r.lokiec.rotation.z = (0.38 + 0.3 * idzie + lot * 0.6 - uderz * 0.4) * b; r.dlon.visible = b > 0.05; r.dlon.scale.setScalar(Math.max(0.01, b)); r.kolo.o.rotation.y = -(c.steer ?? 0) * 0.5 * (1 - k); r.kolo.o.position.set(-0.42 * b, 0, s * mix(0.12, 0.12, b)); r.kolo.s.rotation.z = -spin * (1 - k);
      }
      for (const n of nogi) { const s = -n.e, q = Math.sin(faza) * s; n.biodro.position.set(0.42, 1.7, n.e * mix(0.44, 0.56, a)); n.biodro.rotation.z = q * 0.62 * idzie + lot * 0.5; n.kolano.rotation.z = -(Math.max(0, Math.cos(faza) * s) * 0.95 * idzie + lot * 0.9); n.udo.scale.set(mix(1, 0.8, b), 1, mix(1.2, 0.78, b)); n.stopa.rotation.z = -n.biodro.rotation.z * 0.5 - n.kolano.rotation.z * 0.5; n.czub.scale.setScalar(Math.max(0.01, b)); n.czub.visible = b > 0.05; n.kolo.s.rotation.z = -spin * (1 - k); n.kolo.o.position.x = mix(0, -0.34, b); }
      tyl.emissiveIntensity = c.braking ? 6 : 2;
    },
  };
}
