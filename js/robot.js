// Robot, w którego zmienia się auto „Robot”. Układ: y w górę, twarz w +x, stopy na y = 0. Każda sztywna część to jedna siatka, więc cały robot kosztuje kilkanaście wywołań rysowania.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bryla } from './wzory.js';
import { soft } from './wnetrze.js';

const mix = (a, b, k) => a + (b - a) * k, ogr = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), gladko = t => t * t * (3 - 2 * t), okres = (t, a, b) => gladko(ogr((t - a) / (b - a))), PI = Math.PI;
/** Kości: udo, goleń, kostka nad ziemią, ramię, przedramię; WZROST to skala stojącego robota względem auta. */
const UDO = 1.12, GOLEN = 1.15, KOSTKA = 0.3, RAMIE = 1, STOI = UDO + GOLEN + KOSTKA;
export const WZROST = 1.38;

/* ---------- budowa części ---------- */
/** Rodzaje powierzchni: kolor, chropowatość, metaliczność, świecenie, ile koloru gracza. */
const FARBA = { lak: ['#ffffff', 0.32, 0.2, 0, 1], cien: ['#8a8a8a', 0.4, 0.25, 0, 1], graf: ['#30353d', 0.42, 0.55, 0, 0], stal: ['#a3abb5', 0.28, 0.9, 0, 0], ciemny: ['#121419', 0.6, 0.4, 0, 0], jasny: ['#e6eaee', 0.35, 0.25, 0, 0], blask: ['#ffffff', 0.4, 0, 1, 0] };
const C = new THREE.Color();
function maluj(g, rodzaj) {
  const [kol, r, m, s, l] = FARBA[rodzaj], q = g.index ? g.toNonIndexed() : g, n = q.attributes.position.count, a = new Float32Array(n * 3), b = new Float32Array(n * 4); C.set(kol); for (let i = 0; i < n; i++) { a.set([C.r, C.g, C.b], i * 3); b.set([r, m, s, l], i * 4); }
  for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); q.setAttribute('mat', new THREE.BufferAttribute(b, 4)); return q;
}
/** Zbiera bryły jednej części robota. e: strona (-1 lewa, 1 prawa), odbija wszystko względem środka. */
function warsztat(e = 1) {
  const l = [], dodaj = (g, rodzaj) => { l.push(maluj(g, rodzaj)); };
  return {
    /** Płyta ze ściętymi krawędziami; gx, gz zwężają górę, dx przesuwa ją do przodu; obrót wokół własnego środka. */
    plyta(rodzaj, [w, h, d], [x, y, z], { gx = 1, gz = 1, dx = 0, dz = 0, rx = 0, ry = 0, rz = 0, r = 0.05 } = {}) { const g = soft(w, h, d, Math.min(r, 0.3 * Math.min(w, h, d))), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = p.getY(i) / h + 0.5; p.setXYZ(i, p.getX(i) * mix(1, gx, k) + dx * k, p.getY(i), p.getZ(i) * mix(1, gz, k) + dz * k); } g.computeVertexNormals(); dodaj(g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z), rodzaj); return this; },
    /** Zarys z boku [x, y] wyciągnięty w szerz. */
    profil(rodzaj, pts, gr, z = 0, r = 0.03) { dodaj(bryla(pts, gr, Math.min(r, gr * 0.3)).translate(0, 0, z), rodzaj); return this; },
    /** Zarys z przodu [z, y] o grubości gr, na głębokości x. */
    tarcza(rodzaj, pts, gr, x = 0, r = 0.03, rz = 0, ry = 0) { dodaj(bryla(pts.map(([z, y]) => [-z, y]), gr, Math.min(r, gr * 0.3)).rotateY(PI / 2).rotateZ(rz).rotateY(ry).translate(x, 0, 0), rodzaj); return this; },
    walec(rodzaj, r0, r1, h, [x, y, z], os = 'y', n = 16) { const g = new THREE.CylinderGeometry(r1, r0, h, n); if (os === 'z') g.rotateX(PI / 2); else if (os === 'x') g.rotateZ(-PI / 2); dodaj(g.translate(x, y, z), rodzaj); return this; },
    kula(rodzaj, r, [x, y, z], s = [1, 1, 1]) { dodaj(new THREE.SphereGeometry(r, 16, 12).scale(...s).translate(x, y, z), rodzaj); return this; },
    /** Siłownik między dwoma punktami: gruby cylinder i cienki tłok. */
    tlok(a, b, r = 0.05) { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), h = d.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); dodaj(new THREE.CylinderGeometry(r * 0.55, r * 0.55, h, 8).translate(0, h / 2, 0).applyQuaternion(q).translate(...a), 'stal'); dodaj(new THREE.CylinderGeometry(r, r, h * 0.55, 10).translate(0, h * 0.28, 0).applyQuaternion(q).translate(...a), 'graf'); return this; },
    /** Przewód: gięta rurka przez punkty. */
    kabel(pts, r = 0.028) { dodaj(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 12, r, 6), 'ciemny'); return this; },
    gotowe() { const g = mergeGeometries(l); if (e < 0) { for (const k of ['position', 'normal']) { const a = g.attributes[k]; for (let i = 0; i < a.count; i++) a.setZ(i, -a.getZ(i)); } for (const a of Object.values(g.attributes)) { const n = a.itemSize, q = a.array; for (let i = 0; i < a.count; i += 3) for (let j = 0; j < n; j++) { const t = q[(i + 1) * n + j]; q[(i + 1) * n + j] = q[(i + 2) * n + j]; q[(i + 2) * n + j] = t; } } } return g; },
  };
}

/** Bryły wszystkich części; powstają raz i są wspólne dla wszystkich robotów. */
let bryly = null;
const zbuduj = () => bryly ??= {
  miednica: warsztat().plyta('graf', [0.56, 0.44, 0.66], [0, 0.02, 0], { gz: 1.2 }).tarcza('lak', [[-0.3, 0.26], [0.3, 0.26], [0.22, -0.12], [0.1, -0.36], [-0.1, -0.36], [-0.22, -0.12]], 0.16, 0.3).tarcza('jasny', [[-0.1, 0.16], [0.1, 0.16], [0.06, -0.2], [-0.06, -0.2]], 0.06, 0.4)
    .walec('stal', 0.17, 0.17, 1.24, [0, -0.02, 0], 'z').plyta('graf', [0.4, 0.34, 0.16], [-0.02, 0.14, 0.52], { gx: 0.8, rx: -0.3 }).plyta('graf', [0.4, 0.34, 0.16], [-0.02, 0.14, -0.52], { gx: 0.8, rx: 0.3 }).plyta('lak', [0.16, 0.4, 0.6], [-0.3, -0.02, 0], { gz: 1.2 }).gotowe(),
  brzuch: warsztat().walec('stal', 0.2, 0.2, 0.8, [0, 0.3, 0]).plyta('graf', [0.5, 0.2, 0.74], [0.05, 0.12, 0], { gz: 1.06 }).plyta('graf', [0.52, 0.2, 0.84], [0.06, 0.35, 0], { gz: 1.08 }).plyta('ciemny', [0.44, 0.6, 0.66], [0, 0.3, 0])
    .plyta('jasny', [0.05, 0.13, 0.26], [0.31, 0.12, 0]).plyta('jasny', [0.05, 0.13, 0.32], [0.33, 0.35, 0]).tlok([0.1, -0.08, 0.36], [0.12, 0.62, 0.56], 0.06).tlok([0.1, -0.08, -0.36], [0.12, 0.62, -0.56], 0.06).kabel([[-0.2, -0.05, 0.3], [-0.34, 0.25, 0.42], [-0.22, 0.6, 0.4]]).kabel([[-0.2, -0.05, -0.3], [-0.34, 0.25, -0.42], [-0.22, 0.6, -0.4]]).gotowe(),
  klata: warsztat().plyta('graf', [0.74, 1.02, 1.3], [-0.06, 0.56, 0], { gz: 1.22 }).plyta('ciemny', [0.3, 0.5, 1.02], [0.3, 0.3, 0], { gz: 1.3 })
    // żebra pod maską, rdzeń, kołnierz
    .tarcza('cien', [[0.1, 0.02], [0.5, 0.12], [0.62, 0.42], [0.1, 0.36]], 0.2, 0.42).tarcza('cien', [[-0.1, 0.02], [-0.1, 0.36], [-0.62, 0.42], [-0.5, 0.12]], 0.2, 0.42).walec('stal', 0.25, 0.25, 0.14, [0.66, 0.66, 0], 'x', 24).walec('ciemny', 0.2, 0.2, 0.17, [0.665, 0.66, 0], 'x', 24).walec('blask', 0.145, 0.145, 0.18, [0.67, 0.66, 0], 'x', 20)
    .tarcza('lak', [[0.22, 1.02], [0.3, 1.32], [0.78, 1.2], [0.86, 0.98]], 0.44, 0.02, 0.05).tarcza('lak', [[-0.22, 1.02], [-0.86, 0.98], [-0.78, 1.2], [-0.3, 1.32]], 0.44, 0.02, 0.05).plyta('graf', [0.4, 0.14, 0.5], [0.02, 1.08, 0]).walec('stal', 0.14, 0.12, 0.3, [0.02, 1.18, 0])
    // plecy: kręgosłup, dysze i kratki
    .plyta('graf', [0.3, 0.9, 0.62], [-0.5, 0.6, 0], { gz: 1.15 }).plyta('stal', [0.1, 0.8, 0.12], [-0.68, 0.56, 0]).walec('graf', 0.2, 0.16, 0.42, [-0.56, 0.24, 0.42]).walec('graf', 0.2, 0.16, 0.42, [-0.56, 0.24, -0.42]).walec('blask', 0.11, 0.11, 0.02, [-0.56, 0.022, 0.42]).walec('blask', 0.11, 0.11, 0.02, [-0.56, 0.022, -0.42])
    .kabel([[0.1, 1.1, 0.16], [-0.22, 1.24, 0.24], [-0.44, 1.02, 0.26]]).kabel([[0.1, 1.1, -0.16], [-0.22, 1.24, -0.24], [-0.44, 1.02, -0.26]]).walec('stal', 0.2, 0.2, 2.02, [-0.04, 0.84, 0], 'z').gotowe(),
  // Głowa: gładki hełm z grzebieniem, jeden szeroki wizjer i osłona szczęki
  glowa: warsztat().walec('ciemny', 0.13, 0.13, 0.2, [0, 0.02, 0]).plyta('graf', [0.4, 0.46, 0.4], [0, 0.3, 0], { gx: 0.9, gz: 0.92 }).profil('lak', [[-0.27, 0.16], [-0.3, 0.46], [-0.16, 0.64], [0.08, 0.68], [0.24, 0.58], [0.28, 0.45], [-0.02, 0.45], [-0.08, 0.16]], 0.46, 0, 0.06).profil('jasny', [[-0.32, 0.42], [-0.2, 0.7], [0.1, 0.75], [0.29, 0.6], [0.29, 0.52], [0.06, 0.62], [-0.14, 0.58], [-0.24, 0.4]], 0.1, 0, 0.02)
    .plyta('blask', [0.1, 0.085, 0.36], [0.2, 0.385, 0], { gz: 1.04, gx: 0.8 }).tarcza('stal', [[-0.17, 0.3], [0.17, 0.3], [0.15, 0.12], [0.07, 0.02], [-0.07, 0.02], [-0.15, 0.12]], 0.14, 0.2, 0.03).tarcza('graf', [[-0.05, 0.27], [0.05, 0.27], [0.03, 0.06], [-0.03, 0.06]], 0.05, 0.285)
    .walec('graf', 0.13, 0.13, 0.1, [-0.02, 0.34, 0.25], 'z', 6).walec('graf', 0.13, 0.13, 0.1, [-0.02, 0.34, -0.25], 'z', 6).profil('lak', [[-0.1, 0.32], [0.05, 0.34], [-0.16, 0.8], [-0.24, 0.78]], 0.045, 0.31, 0.012).profil('lak', [[-0.1, 0.32], [0.05, 0.34], [-0.16, 0.8], [-0.24, 0.78]], 0.045, -0.31, 0.012).gotowe(),
  ...Object.fromEntries([-1, 1].flatMap(e => Object.entries({
    bark: warsztat(e).kula('stal', 0.24, [0, 0, 0]).plyta('graf', [0.6, 0.5, 0.36], [0, 0.06, 0.14], { gx: 0.8, gz: 0.7 }).tarcza('lak', [[-0.2, 0.16], [-0.16, 0.44], [0.1, 0.54], [0.46, 0.34], [0.52, -0.1], [0.46, -0.36], [0.34, -0.3], [0.32, 0.06], [0.06, 0.2]], 0.86, 0, 0.07).tarcza('graf', [[0.47, 0.3], [0.54, 0.26], [0.57, -0.06], [0.5, -0.08]], 0.4, 0, 0.02).plyta('blask', [0.34, 0.03, 0.03], [0, -0.16, 0.51]).gotowe(),
    ramie: warsztat(e).walec('stal', 0.14, 0.14, 0.8, [0, -0.5, 0]).plyta('graf', [0.4, 0.46, 0.34], [0, -0.52, 0.03], { gx: 1.15, gz: 1.1 }).plyta('lak', [0.3, 0.36, 0.08], [0, -0.52, 0.22], { gx: 1.1 }).tlok([-0.2, -0.86, 0], [-0.22, -0.24, 0.02], 0.055).walec('graf', 0.2, 0.2, 0.44, [0, -RAMIE, 0], 'z').walec('stal', 0.11, 0.11, 0.5, [0, -RAMIE, 0], 'z').gotowe(),
    lokiec: warsztat(e).walec('stal', 0.15, 0.13, 0.9, [0, -0.5, 0]).plyta('graf', [0.42, 0.72, 0.4], [0.02, -0.5, 0.01], { gx: 0.85, gz: 0.85 }).tarcza('lak', [[0.12, -0.04], [0.28, -0.12], [0.34, -0.62], [0.28, -0.9], [0.14, -0.86]], 0.52, 0.02, 0.05).profil('lak', [[-0.3, 0.16], [-0.22, -0.1], [-0.2, -0.72], [-0.34, -0.5], [-0.38, -0.05]], 0.3, 0.02, 0.04).plyta('graf', [0.26, 0.4, 0.04], [0.02, -0.5, 0.34], { gx: 0.7, rx: 0.08 }).plyta('blask', [0.03, 0.34, 0.05], [0.25, -0.5, 0.06])
      .plyta('lak', [0.1, 0.5, 0.34], [0.24, -0.34, -0.02], { gz: 0.8 }).tlok([-0.1, -0.2, -0.2], [-0.02, -0.86, -0.17], 0.045).walec('ciemny', 0.15, 0.15, 0.1, [0, -0.93, 0]).gotowe(),
    dlon: warsztat(e).plyta('graf', [0.34, 0.26, 0.2], [0, -0.14, 0], { gx: 0.8 }).plyta('lak', [0.3, 0.16, 0.06], [0, -0.13, 0.12]).plyta('stal', [0.085, 0.2, 0.1], [0.11, -0.34, 0.02], { rx: 0.25 }).plyta('stal', [0.085, 0.22, 0.1], [0, -0.36, 0.02], { rx: 0.25 }).plyta('stal', [0.085, 0.2, 0.1], [-0.11, -0.34, 0.02], { rx: 0.25 })
      .plyta('graf', [0.08, 0.17, 0.09], [0.11, -0.47, -0.06], { rx: 0.9 }).plyta('graf', [0.08, 0.18, 0.09], [0, -0.5, -0.06], { rx: 0.9 }).plyta('graf', [0.08, 0.17, 0.09], [-0.11, -0.47, -0.06], { rx: 0.9 }).plyta('stal', [0.09, 0.22, 0.09], [0.2, -0.22, -0.08], { rz: 0.5, rx: 0.4 }).gotowe(),
    udo: warsztat(e).walec('stal', 0.16, 0.16, 1, [0, -0.52, 0]).plyta('graf', [0.42, 0.78, 0.4], [-0.02, -0.52, 0], { gx: 1.15, gz: 1.1 }).tarcza('lak', [[-0.2, -0.12], [0.22, -0.06], [0.24, -0.5], [0.16, -0.84], [-0.14, -0.84], [-0.22, -0.5]], 0.16, 0.24, 0.05).tarcza('graf', [[-0.06, -0.24], [0.08, -0.22], [0.06, -0.66], [-0.05, -0.66]], 0.05, 0.33)
      .plyta('cien', [0.34, 0.6, 0.1], [-0.02, -0.46, 0.25], { gx: 1.1 }).tlok([-0.24, -0.96, 0.1], [-0.26, -0.24, 0.12], 0.055).tlok([-0.24, -0.96, -0.1], [-0.26, -0.24, -0.12], 0.055).gotowe(),
    kolano: warsztat(e).walec('graf', 0.21, 0.21, 0.42, [0, 0, 0], 'z').walec('stal', 0.12, 0.12, 0.52, [0, 0, 0], 'z').profil('lak', [[0.12, 0.2], [0.3, 0.16], [0.37, -0.04], [0.32, -0.26], [0.14, -0.22]], 0.34, 0, 0.05)
      .walec('stal', 0.14, 0.16, 1, [0, -0.6, 0]).plyta('graf', [0.4, 0.78, 0.44], [-0.02, -0.64, 0], { gx: 0.8, gz: 0.8 }).tarcza('lak', [[-0.14, -0.2], [0.14, -0.2], [0.27, -0.62], [0.31, -1.02], [0.16, -1.1], [-0.16, -1.1], [-0.31, -1.02], [-0.27, -0.62]], 0.18, 0.24, 0.05).tarcza('graf', [[-0.06, -0.34], [0.06, -0.34], [0.11, -0.9], [-0.11, -0.9]], 0.06, 0.335).plyta('blask', [0.03, 0.36, 0.05], [0.372, -0.6, 0])
      .plyta('cien', [0.4, 0.6, 0.1], [0, -0.68, 0.27], { gx: 0.75, rx: 0.1 }).plyta('cien', [0.4, 0.6, 0.1], [0, -0.68, -0.27], { gx: 0.75, rx: -0.1 }).tlok([-0.18, -1.08, 0.1], [-0.22, -0.3, 0.1], 0.05).tlok([-0.18, -1.08, -0.1], [-0.22, -0.3, -0.1], 0.05).gotowe(),
    stopa: warsztat(e).walec('stal', 0.13, 0.13, 0.46, [0, 0, 0], 'z').profil('graf', [[-0.4, -0.3], [-0.42, -0.14], [-0.2, 0.06], [0.16, 0.08], [0.5, -0.1], [0.62, -0.3]], 0.46, 0, 0.04).profil('lak', [[0.06, 0.12], [0.24, 0.1], [0.78, -0.1], [0.92, -0.27], [0.56, -0.27], [0.4, -0.06]], 0.28, 0.17, 0.04).profil('lak', [[0.06, 0.12], [0.24, 0.1], [0.72, -0.1], [0.84, -0.27], [0.54, -0.27], [0.4, -0.06]], 0.28, -0.15, 0.04)
      .profil('lak', [[-0.56, -0.28], [-0.5, -0.02], [-0.3, 0.04], [-0.3, -0.28]], 0.4, 0, 0.04).plyta('ciemny', [1.3, 0.06, 0.52], [0.14, -0.27, 0]).gotowe(),
  }).map(([k, g]) => [k + e, g]))),
  // Pięść na tłoku, którą auto wyrzuca spod maski; zbudowana wzdłuż +x
  piesc: warsztat().plyta('graf', [0.42, 0.44, 0.5], [0, 0, 0]).plyta('lak', [0.34, 0.1, 0.42], [-0.02, 0.25, 0]).plyta('graf', [0.2, 0.12, 0.3], [0.12, -0.02, 0.24], { ry: 0.5 }).walec('graf', 0.2, 0.16, 0.2, [-0.3, 0, 0], 'x', 8).walec('blask', 0.17, 0.17, 0.03, [-0.24, 0, 0], 'x', 16)
    .plyta('stal', [0.16, 0.36, 0.105], [0.24, 0, -0.18]).plyta('stal', [0.18, 0.38, 0.105], [0.25, 0, -0.06]).plyta('stal', [0.18, 0.38, 0.105], [0.25, 0, 0.06]).plyta('stal', [0.16, 0.36, 0.105], [0.24, 0, 0.18]).gotowe(),
  tlok: warsztat().walec('stal', 0.09, 0.09, 1, [-0.5, 0, 0], 'x').walec('graf', 0.13, 0.13, 0.5, [-0.75, 0, 0], 'x').gotowe(),
  // Działko wysuwa się z prawego przedramienia
  dzialo: warsztat().walec('graf', 0.2, 0.2, 0.5, [0, -0.1, 0], 'y', 8).walec('stal', 0.13, 0.13, 0.62, [0, -0.5, 0]).walec('graf', 0.17, 0.19, 0.14, [0, -0.78, 0], 'y', 8).walec('blask', 0.1, 0.1, 0.03, [0, -0.86, 0]).plyta('blask', [0.44, 0.05, 0.05], [0, -0.06, 0]).plyta('lak', [0.12, 0.46, 0.12], [0.2, -0.2, 0], { gx: 0.6 }).plyta('lak', [0.12, 0.46, 0.12], [-0.2, -0.2, 0], { gx: 0.6 }).gotowe(),
};

/** Jeden materiał na całego robota: lakier, stal i światła rozróżnia atrybut `mat`. */
function material(color) {
  const blask = { value: new THREE.Color('#1f9dff') }, m = new THREE.MeshPhysicalMaterial({ vertexColors: true, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.2, defines: { STANDARD: '', PHYSICAL: '', BEZ_POGODY: 1 } }), lakier = { value: new THREE.Color(color) }; m.userData.blask = blask.value;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uLakier: lakier, uBlask: blask }); s.vertexShader = 'attribute vec4 mat; varying vec4 vMat;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vMat = mat;');
    s.fragmentShader = 'varying vec4 vMat; uniform vec3 uLakier, uBlask;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(vec3(1.), uLakier, vMat.w);').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = vMat.x;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = vMat.y;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += uBlask * vMat.z; diffuseColor.rgb *= 1. - .7 * vMat.z;').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.clearcoat *= vMat.w;');
  }; m.customProgramCacheKey = () => 'robot'; return m;
}

/** Moc auta: pięść, która wyskakuje spod maski, gdy c.cios. Zwraca krok(dt, c). */
export function makePiesc(color, body) {
  const B = zbuduj(), mat = material(color), g = new THREE.Group(), siatka = geo => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = m.userData.keep = true; g.add(m); return m; }, piesc = siatka(B.piesc), tlok = siatka(B.tlok); let k = 0; g.position.set(0.95, 0.74, 0); g.scale.setScalar(1.25); g.visible = false; body.add(g);
  return (dt, c) => { if (c.cios && !c.robot && !c.kamuf) k = 1; k = Math.max(0, k - dt * 2.6); g.visible = k > 0; if (!k) return; const w = k > 0.75 ? gladko((1 - k) * 4) : gladko(k / 0.75); piesc.position.x = w * 2.1; tlok.position.x = w * 2.1 - 0.3; tlok.scale.x = Math.max(0.05, w * 2); g.rotation.z = -0.06 * w; mat.userData.blask.set(c.nitro ?? '#1f9dff').multiplyScalar(2.5); };
}

export function makeRobot(color) {
  const B = zbuduj(), mat = material(color), g = new THREE.Group(), rig = new THREE.Group(); g.add(rig);
  const czesc = (nazwa, p, x = 0, y = 0, z = 0) => { const o = new THREE.Group(); o.position.set(x, y, z); p.add(o); if (nazwa) { const m = new THREE.Mesh(B[nazwa], mat); m.castShadow = m.receiveShadow = m.userData.keep = true; o.add(m); } return o; };
  const miednica = czesc('miednica', rig, 0, STOI, 0), brzuch = czesc('brzuch', miednica, 0, 0.28, 0), klata = czesc('klata', brzuch, 0, 0.56, 0), glowa = czesc('glowa', klata, 0.04, 1.24, 0);
  const rece = [-1, 1].map(e => { const bark = czesc('bark' + e, klata, -0.04, 0.84, e * 1.18), ramie = czesc('ramie' + e, bark, 0, -0.06, e * 0.12), lokiec = czesc('lokiec' + e, ramie, 0, -RAMIE, 0), dlon = czesc('dlon' + e, lokiec, 0, -0.94, 0); return { e, bark, ramie, lokiec, dlon }; });
  const nogi = [-1, 1].map(e => { const udo = czesc('udo' + e, miednica, 0, 0, e * 0.46), kolano = czesc('kolano' + e, udo, 0, -UDO, 0), stopa = czesc('stopa' + e, kolano, 0, -GOLEN, 0); return { e, udo, kolano, stopa }; });
  const dzialo = czesc('dzialo', rece[1].lokiec, 0, -0.5, 0), lufa = czesc(null, dzialo, 0, -0.9, 0), nitro = new THREE.Color('#1f9dff');
  let t = 0, faza = 0, cios = 0, ktora = 1, cel = 0, lot = 0, przysiad = 0, bieg = 0, wPowietrzu = false, spad = 0, zegar = 0, uderz = 0;
  return {
    g, stan: () => t, lufa, nitro(k) { nitro.set(k); },
    /** Część robota, do której przyczepia się blacha albo koło auta. */
    czesc(n, e) { const i = e > 0 ? 1 : 0; return { bark: rece[i].bark, klata, kolano: nogi[i].kolano, miednica }[n]; },
    step(dt, c) {
      t = ogr(t + (c.robot ? dt : -dt) * 0.85); if (!t) return; zegar += dt;
      const v = Math.hypot(c.vx ?? c.speed ?? 0, c.vz ?? 0) * ((c.speed ?? 0) < -1 ? -1 : 1), s = okres(t, 0.75, 1), na = (stare, nowe, tempo) => stare + (nowe - stare) * Math.min(1, dt * tempo);
      if (c.cios) { cios = 1; ktora = c.cios === 2 ? -1 : 1; } cios = Math.max(0, cios - dt * 2.4); cel = na(cel, c.laser > 0 || c.celuje ? 1 : 0, 14); lot = na(lot, c.air ? 1 : 0, c.air ? 12 : 20); bieg = na(bieg, ogr(Math.abs(v) / 40), 8);
      if (wPowietrzu && !c.air) przysiad = Math.min(1, -spad / 40); if (c.grzmot) { uderz = 1; przysiad = 1; } wPowietrzu = !!c.air; spad = c.vy ?? 0; przysiad = Math.max(0, przysiad - dt * 2.6); uderz = Math.max(0, uderz - dt * 1.3);
      faza += v * dt * mix(0.3, 0.23, bieg); const idzie = ogr(Math.abs(v) / 7) * (1 - lot) * s, S = Math.sin(faza), krok = mix(0.34, 0.78, bieg) * idzie, wznosi = ogr((c.vy ?? 0) / 25, -1, 1), P = Math.sin(cios * PI), oddech = Math.sin(zegar * 1.7) * (1 - idzie), ug = gladko(przysiad), U = gladko(ogr(uderz * 1.6));
      // Rozkładanie: auto wybija się w górę, tułów prostuje się z leżenia, nogi schodzą na ziemię, na końcu wysuwa się głowa
      const k = okres(t, 0.08, 0.68), kn = okres(t, 0.16, 0.8), kk = okres(t, 0.25, 0.92), kr = okres(t, 0.3, 0.95), kg = okres(t, 0.66, 0.98), zwoj = 1 - k;
      for (const n of nogi) {
        const q = S * n.e, zgiecie = Math.max(0, Math.cos(faza) * n.e), wpow = lot * (wznosi > 0 ? 1 : 0.55);
        n.a = krok * q + wpow * (n.e > 0 ? 0.95 : 0.2) + ug * 1.05 + U * 0.25 + bieg * 0.12 * idzie; n.b = -(zgiecie * mix(0.5, 1.5, bieg) * idzie + 0.12 * idzie + wpow * (n.e > 0 ? 1.45 : 0.9) + ug * 1.75 + U * 0.3 + 0.04);
        n.udo.rotation.z = mix(-PI / 2 + 0.25, n.a, kn); n.kolano.rotation.z = mix(-2.5, n.b, kk); n.stopa.rotation.z = mix(-0.9, -(n.a + n.b) * mix(1, 0.55, Math.max(lot, zgiecie * idzie)), kk); n.udo.rotation.x = -n.e * (0.07 + 0.1 * ug) * kn; n.stopa.rotation.x = n.e * (0.07 + 0.1 * ug) * kn;
      }
      const stoi = Math.max(...nogi.map(n => UDO * Math.cos(n.a) + GOLEN * Math.cos(n.a + n.b))) + KOSTKA, skala = mix(0.34, WZROST, okres(t, 0, 0.72)); // stopa podporowa zawsze sięga ziemi
      rig.scale.setScalar(skala); rig.position.set(mix(-0.35, 0, k), mix(0.3, 0, k) + Math.sin(PI * okres(t, 0, 0.8)) * 0.9, 0); miednica.position.y = mix(0, stoi, k); miednica.rotation.set(0, S * 0.13 * idzie, -0.06 * idzie - 0.2 * bieg * idzie - 0.12 * ug);
      brzuch.rotation.set(0, -S * 0.1 * idzie, mix(-PI / 2 + 0.1, -0.05 * bieg * idzie - 0.32 * ug - 0.5 * U + lot * (wznosi > 0 ? -0.18 : 0.1), k)); klata.rotation.set(0, -S * 0.2 * idzie + P * 0.6 * ktora + cel * 0.16, zwoj * 0.1 + oddech * 0.012 - P * 0.12 - 0.25 * U); klata.position.y = mix(0.25, 0.56, k);
      const kark = 0.18 * bieg * idzie + 0.35 * ug + 0.6 * U; glowa.position.y = mix(0.55, 1.24, kg); glowa.scale.setScalar(mix(0.5, 1, kg)); glowa.visible = kg > 0; glowa.rotation.set(0, S * 0.12 * idzie - P * 0.55 * ktora - cel * 0.16 + Math.sin(zegar * 0.6) * 0.22 * (1 - idzie) * (1 - cel), kark + (c.steer ?? 0) * cel * 0.6);
      for (const r of rece) {
        const e = r.e, bije = e === ktora ? P : 0, garda = e !== ktora ? P : 0, mierzy = e > 0 ? cel : 0, wali = e > 0 ? U : 0, zam = -S * e * mix(0.3, 0.95, bieg) * idzie;
        const a = mix(zam + lot * (wznosi > 0 ? -0.7 : 0.5) + ug * -0.2 + 0.06 + oddech * 0.02, PI / 2 + (c.steer ?? 0) * 0.9 - brzuch.rotation.z - klata.rotation.z, mierzy) + bije * 1.6 + garda * 0.5 + wali * 1.35, b = mix(0.22 + (0.25 + bieg * 1.05) * idzie + lot * 0.5, 0, mierzy) * (1 - bije) + garda * 1.7;
        r.bark.position.set(mix(0.1, -0.04, kr), mix(0.6, 0.84, kr), e * mix(0.6, 1.18, okres(t, 0.2, 0.7))); r.bark.rotation.z = zam * 0.25 * kr; r.ramie.rotation.set(-e * (0.16 + lot * 0.35 + U * (e < 0 ? 0.8 : 0)) * (1 - mierzy) * (1 - bije) * kr, 0, mix(-2.9, a - zam * 0.25, kr)); r.lokiec.rotation.z = mix(2.5, b, kr); r.dlon.scale.setScalar(Math.max(0.01, kg)); r.dlon.rotation.z = garda * 0.3; r.dlon.visible = kg > 0 && !(e > 0 && cel > 0.5);
      }
      dzialo.visible = cel > 0.03 && s > 0; dzialo.position.y = mix(-0.3, -0.72, cel); const puls = 1 + 0.12 * Math.sin(zegar * 3); mat.userData.blask.copy(nitro).multiplyScalar((1.5 + 2.2 * Math.max(cel * (c.laser > 0 ? 1 : 0.3), 1 - Math.abs(2 * t - 1))) * puls);
    },
  };
}
