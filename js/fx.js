// Autka, pociski, cząsteczki i ślady opon.
import { lampy } from './swiatla.js';
import * as THREE from 'three';
import { KAMUFLAZ, KAMUFLAZ_LAKIER, auto as autoOf } from './auta.js';
import { carMaterial, nadwozie, samaKabina, wholeCar, lampyNadwozia, naklejka, opaska } from './nadwozia.js';
import { FARBY, specjalny } from './specjalne.js';
import { bryla as plaska } from './wzory.js';
import { dentBody, model } from './graty.js';
import { scal } from './scal.js';
import { latacz, wing } from './lataj.js';
import { makePiesc, makeRobot } from './robot.js';
import { drzwi, matWnetrza, wnetrze, wytnij } from './wnetrze.js';
import { ledKolor } from './garaz.js';
import { box, canvasTex, carParts, FONT, merge } from './models.js';

const lerp = (a, b, t) => a + (b - a) * t;

let swiatlo = null;
/** Miękka poświata: najjaśniejsza na obrysie auta, gaśnie na zewnątrz. */
const poswiata = () => swiatlo ??= canvasTex(148, 100, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.filter = 'blur(9px)'; g.fillStyle = '#fff'; g.beginPath(); g.roundRect(32, 27, w - 64, h - 54, 14); g.fill(); g.filter = 'none'; });

let blask = null;
/** Okrągła poświata lampy. */
const halo = () => blask ??= canvasTex(64, 64, (g, w) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(0.25, '#8a8a8a'); r.addColorStop(0.6, '#222'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
/** Blachy auta „Robot”: auto pocięte na płaty, z których każdy ma swoje miejsce na robocie. [płaszczyzny, część robota, położenie, obrót, skala, start ruchu] */
const PLATY = [-1, 1].flatMap(e => [
  { id: 'maska', e, tnij: [[-1, 0, 0, -1.72], [0, 0, -e, 0]], do: 'klata', p: [0.4, 0.68, e * 0.74], r: [0, -e * 0.2, 0.12], s: [0.3, 0.62, 0.52], t: 0.2 }, // przód auta z lampami to klatka piersiowa
  { id: 'drzwi', e, tnij: [[-1, 0, 0, 1.75], [1, 0, 0, 1.72], [0, 0, -e, 0], [0, 1, 0, 1.72]], do: 'klata', p: [-0.8, 1.0, e * 0.95], r: [0, -e * 1.15, 0.75], s: 0.42, t: 0.32 }, // drzwi: skrzydła na plecach
  { id: 'dach', e, tnij: [[-1, 0, 0, 1.75], [1, 0, 0, 1.72], [0, 0, -e, 0], [0, -1, 0, -1.72]], do: 'klata', p: [-0.72, 0.62, e * 0.26], r: [0, 0, Math.PI / 2 + 0.06], s: [0.3, 0.3, 0.36], t: 0.12 },
  { id: 'tyl', e, tnij: [[1, 0, 0, -1.75], [0, 0, -e, 0]], do: 'kolano', p: [-0.2, -0.66, e * 0.1], r: [0, 0, Math.PI / 2], s: [0.36, 0.34, 0.33], t: 0.05 }, // tył auta to łydki
]);
/** Gdzie na robocie siadają koła: przednie za barkami, tylne na łydkach. Kolejność jak w nadwozie().wheels: strona lewa ma nieparzysty numer. */
const KOLA_ROBOTA = [0, 1, 2, 3].map(i => { const e = i % 2 ? -1 : 1, przod = i < 2 ? false : true; return { e, p: przod ? [-0.36, 0.02, e * 0.26] : [-0.42, -0.5, e * 0.36], r: [0, 0, 0], s: przod ? 0.4 : 0.38, t: przod ? 0.24 : 0.1 }; });
const odwrot = new THREE.Matrix4(), doAuta = new THREE.Matrix4(), zAuta = new THREE.Matrix4(), mA = new THREE.Matrix4(), mB = new THREE.Matrix4(), p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), s0 = new THREE.Vector3(), s1 = new THREE.Vector3(), kat = new THREE.Euler(), GORA = new THREE.Vector3(0, 1, 0);
/** Ustawia blachę `o` między miejscem na aucie (z) a miejscem na części robota; T: postęp przemiany. */
function blacha(o, z, czesc, P, T) {
  const u = Math.max(0, Math.min(1, (T - P.t) / 0.58)), k = u * u * (3 - 2 * u), luk = Math.sin(k * Math.PI); z.decompose(p0, q0, s0); if (typeof P.s === 'number') s1.setScalar(P.s); else s1.set(...P.s);
  mB.multiplyMatrices(odwrot, czesc.matrixWorld).multiply(mA.compose(p1.set(...P.p), q1.setFromEuler(kat.set(...P.r)), s1)).decompose(p1, q1, s1); p0.lerp(p1, k); p0.y += luk * 0.45; p0.z += luk * 0.7 * P.e; q0.slerp(q1, k); s0.lerp(s1, k); o.matrix.compose(p0, q0, s0); o.matrixWorldNeedsUpdate = true;
}
const platy = new Map();
function potnij(id) {
  if (platy.has(id)) return platy.get(id); const geo = wholeCar(id, false, false), out = PLATY.map(P => { const q = wytnij(geo, () => true, P.tnij).w; q.computeBoundingBox(); const c = q.boundingBox.getCenter(new THREE.Vector3()); return { ...P, geo: q.translate(-c.x, -c.y, -c.z), c }; }); platy.set(id, out); return out;
}

const std = o => new THREE.MeshStandardMaterial(o), siatka = (g, m, parent, cast) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o; };
/** Belka świetlna: czarna podstawa, dwa niebieskie klosze i jasny środek. mruga zbiera materiały kloszy. */
function belka(m, x, y, z, l, mruga) {
  const ciemny = std({ color: '#15171a', roughness: 0.5 }), jasny = std({ color: '#dfe6ea', roughness: 0.2 }), klosz = (a, b) => new THREE.CapsuleGeometry(0.15, b - a - 0.3, 4, 12).rotateX(Math.PI / 2).scale(1.25, 1, 1).translate(x, y + 0.17, z + (a + b) / 2), h = l / 2;
  siatka(new THREE.BoxGeometry(0.36, 0.09, l * 0.98).translate(x, y + 0.07, z), ciemny, m, false); for (const e of [-1, 1]) { siatka(new THREE.BoxGeometry(0.2, 0.12, 0.12).translate(x, y - 0.01, z + e * h * 0.72), ciemny, m, false); const q = std({ color: '#1540d8', emissive: '#1238ff', emissiveIntensity: 1.5, roughness: 0.2 }); mruga.push(q); siatka(klosz(e > 0 ? 0.24 : -h, e > 0 ? h : -0.24), q, m, false); } siatka(new THREE.BoxGeometry(0.34, 0.2, 0.44).translate(x, y + 0.17, z), jasny, m, false);
}
/** Obrazek do naklejek: rysuje f(g, szerokość, wysokość). */
const naklej = (w, h, f) => { const map = canvasTex(w, h, g => f(g, w, h)); map.anisotropy = 8; return new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.42, polygonOffset: true, polygonOffsetFactor: -2 }); };
const litery = (g, t, x, y, px, kolor, odstep = '0px') => { g.font = `900 ${px}px Arial, sans-serif`; g.letterSpacing = odstep; g.fillStyle = kolor; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y); };
/** Napis na płaskiej ścianie. strona: 'przod', 'tyl', 'dach' albo 'boki' (wtedy po obu stronach). */
function napisz(m, { tekst, strona, x, y, z = 0, wys, kolor }) {
  const w = Math.ceil(tekst.length * 92 + 40), mat = naklej(w, 128, (g, a, h) => litery(g, tekst, a / 2, h / 2 + 4, 116, kolor, '6px')), geo = () => new THREE.PlaneGeometry(wys * w / 128, wys);
  if (strona === 'boki') for (const e of [1, -1]) siatka(geo().rotateY(e > 0 ? 0 : Math.PI).translate(x, y, e * z), mat, m, false); else siatka((strona === 'dach' ? geo().rotateX(-Math.PI / 2).rotateY(Math.PI / 2) : geo().rotateY(strona === 'przod' ? Math.PI / 2 : -Math.PI / 2)).translate(x, y, z), mat, m, false);
}
/** Oznakowanie policji, taksówki i karetki: paski z napisem na bokach i masce, belka albo kogut na dachu. */
function oznakuj(id, { S, top, m, color, zawiasy, mruga }) {
  const pas = (mat, a, b, y0, y1) => { for (const { geo, e, drzwi: d } of naklejka(id === 'karetka' ? 'van' : id === 'taxi' ? 'sedan' : 'kombi', a, b, y0, y1)) { const h = d && zawiasy[e > 0 ? 1 : 0]; if (h) geo.translate(-h.position.x, 0, -h.position.z); siatka(geo, mat, h || m, false); } }, plyta = (mat, w, h, x, y, kat, z = 0) => { const q = siatka(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), mat, m, false); q.position.set(x, y, z); q.rotation.z = kat; };
  const H = S.len / 2, sr = (S.wheels[0] + S.wheels[1]) / 2, wytnijKola = (g, w, h, dl, y0, y1) => { g.globalCompositeOperation = 'destination-out'; for (const x of S.wheels) { g.beginPath(); g.ellipse(((x - sr) / dl + 0.5) * w, h * (y1 - S.r) / (y1 - y0), (S.r + 0.13) * w / dl, (S.r + 0.13) * h / (y1 - y0), 0, 0, 7); g.fill(); } }, kwadrat = x => siatka(new THREE.BoxGeometry(0.7, 0.03, 0.7).translate(x, top + 0.03, 0), std({ color }), m, false); // kwadrat na dachu ma kolor gracza
  if (id === 'policja') { // srebrny z niebieskim pasem, białą kreską i fluorescencyjnymi segmentami na dole; na dachu numer z literą C (garnizon bydgoski)
    pas(naklej(2048, 140, (g, w, h) => { g.fillStyle = '#1547b0'; g.fillRect(0, 0, w, h * 0.7); g.fillStyle = '#f2f5f8'; g.fillRect(0, h * 0.72, w, h * 0.05); g.fillStyle = '#d6f020'; for (let i = 0; i < 40; i += 2) g.fillRect(i * w / 40, h * 0.82, w / 40, h * 0.18); litery(g, 'POLICJA', w * 0.5, h * 0.36, 88, '#fff', '14px'); wytnijKola(g, w, h, 7.4, 1.14, 1.6); }), sr - 3.7, sr + 3.7, 1.14, 1.6);
    plyta(naklej(512, 128, (g, w, h) => litery(g, 'POLICJA', w / 2, h / 2, 100, '#1547b0', '6px')), 1.9, 0.475, 3.1, 1.94, -0.13); belka(m, -0.2, top, 0, 2.5, mruga); kwadrat(-1.2); plyta(naklej(256, 100, (g, w, h) => litery(g, 'C 101', w / 2, h / 2 + 4, 84, '#1547b0', '4px')), 1.5, 0.586, -2.2, top + 0.015, 0);
  } else if (id === 'karetka') { // żółta z czerwonymi pasami, lustrzany napis z przodu, litera zespołu w kole i kryptonim (Dz.U. 2025 poz. 1768)
    const czerw = '#d3121b'; pas(naklej(2048, 180, (g, w, h) => { g.fillStyle = czerw; g.fillRect(0, h * 0.4, w, h * 0.6); g.fillRect(0, 0, w, h * 0.3); wytnijKola(g, w, h, 8.4, 1.32, 1.9); }), sr - 4.2, sr + 4.2, 1.32, 1.9); siatka(opaska('van', 0.865, 0.915), std({ color: czerw, roughness: 0.45, side: THREE.DoubleSide }), m, false);
    const bok = naklej(1024, 256, (g, w, h) => { litery(g, 'POGOTOWIE', w * 0.36, h * 0.3, 104, czerw, '4px'); litery(g, 'BYDGOSZCZ', w * 0.36, h * 0.74, 104, czerw, '4px'); g.strokeStyle = czerw; g.lineWidth = 13; g.beginPath(); g.arc(w * 0.86, h * 0.36, 82, 0, 7); g.stroke(); litery(g, 'P', w * 0.86, h * 0.38, 122, czerw); litery(g, 'C01 05', w * 0.86, h * 0.86, 56, czerw, '2px'); });
    for (const e of [1, -1]) { const q = siatka(new THREE.PlaneGeometry(4.4, 1.1), bok, m, false); q.position.set(-2.1, 3.1, e * S.w * (S.wb ?? 0.875)); q.rotation.set(-e * 0.04, e > 0 ? 0 : Math.PI, 0); } plyta(naklej(512, 128, (g, w, h) => { g.translate(w, 0); g.scale(-1, 1); litery(g, 'AMBULANS', w / 2, h / 2, 86, czerw, '2px'); }), 1.9, 0.475, 4.45, 2.03, -0.28); belka(m, 1.7, top + 0.02, 0, 2.7, mruga); belka(m, -4.7, top - 0.06, 0, 2.2, mruga); kwadrat(-1.6);
  } else if (id === 'taxi') { // biała, z lampą TAXI, numerem bocznym i herbem Bydgoszczy na drzwiach (czerwona tarcza, biała brama z trzema basztami, niebieskie dachy, złote gałki)
    pas(naklej(1024, 384, (g, w, h) => {
      g.strokeStyle = '#111'; g.lineWidth = 9; g.strokeRect(400, 100, 590, 190); litery(g, '1346', 695, 200, 170, '#111', '10px');
      const tarcza = () => { g.beginPath(); g.moveTo(30, 14); g.lineTo(330, 14); g.lineTo(330, 210); g.quadraticCurveTo(322, 320, 180, 372); g.quadraticCurveTo(38, 320, 30, 210); g.closePath(); }; tarcza(); g.fillStyle = '#d0121b'; g.fill(); g.save(); tarcza(); g.clip();
      g.fillStyle = '#fff'; g.fillRect(66, 208, 228, 104); for (let x = 66; x < 290; x += 38) g.fillRect(x, 194, 20, 16);
      for (const [x, y, b] of [[72, 142, 48], [150, 112, 60], [240, 142, 48]]) { g.fillStyle = '#fff'; g.fillRect(x, y, b, 90); g.fillRect(x - 6, y, b + 12, 14); g.fillStyle = '#1b56b8'; g.beginPath(); g.moveTo(x - 6, y); g.lineTo(x + b / 2, y - 62); g.lineTo(x + b + 6, y); g.fill(); g.fillStyle = '#f2c230'; g.beginPath(); g.arc(x + b / 2, y - 66, 8, 0, 7); g.fill(); g.fillStyle = '#26282c'; g.fillRect(x + b / 2 - 6, y + 30, 12, 26); }
      g.fillStyle = '#26282c'; g.beginPath(); g.moveTo(150, 312); g.lineTo(150, 258); g.arc(180, 258, 30, Math.PI, 0); g.lineTo(210, 312); g.fill(); g.restore(); tarcza(); g.strokeStyle = '#7c0a10'; g.lineWidth = 6; g.stroke();
    }), -0.3, 1.45, 0.86, 1.515); const k = siatka(new THREE.BoxGeometry(0.46, 0.03, 0.8), std({ color }), m, false); k.position.set(-1.08, top - 0.065, 0); k.rotation.z = 0.13;
    const zolty = std({ color: '#ffd23c', emissive: '#c98a10', emissiveIntensity: 0.6, roughness: 0.4 }); const s = siatka(plaska([[-0.24, 0], [0.24, 0], [0.13, 0.36], [-0.13, 0.36]], 1.2, 0.03), zolty, m, false); s.position.set(-0.45, top - 0.01, 0); siatka(new THREE.BoxGeometry(0.62, 0.06, 1.3).translate(-0.45, top - 0.03, 0), std({ color: '#15171a' }), m, false);
    const t = naklej(256, 80, (g, w, h) => litery(g, 'TAXI', w / 2, h / 2 + 3, 82, '#111', '8px')); for (const e of [1, -1]) { const q = siatka(new THREE.PlaneGeometry(0.9, 0.28), t, m, false); q.position.set(-0.45 + e * 0.192, top + 0.17, 0); q.rotation.set(0, e * Math.PI / 2, 0); q.rotateX(-0.3); }
  }
}

/** Klosze w modelach bez własnych lamp: [rodzaj, wysokość, odległość od osi, promień]; p przód, t tył, c cofania, l lampa, m kierunkowskaz. */
const KLOSZE = {
  rc: [['pl', 0.73, 0.56, 0.11], ['pm', 0.6, 0.72, 0.045], ['tl', 0.8, 0.5, 0.08], ['tm', 0.66, 0.68, 0.05], ['cl', 0.66, 0.3, 0.045]],
};
/** Części modelu Szybkie, które się ruszają albo których gra szuka po nazwie. */
const RUCHOME = ['BodyUnderside', 'BodyDoorLColor1', 'BodyDoorRColor1', 'BodyHeadlights', 'BodyTaillights', 'WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR'];
export function makeCar(color, name, number, auto = autoOf('rc')) {
  const P = carParts(), root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const mesh = (g, m, parent = body, cast = true) => siatka(g, m, parent, cast);

  const tailMat = std({ color: '#300', emissive: '#ff1005', emissiveIntensity: 2, roughness: 0.2 });
  const darkMat = std({ color: '#17181c', roughness: 0.55, metalness: 0.1 }), metal = std({ color: '#c3c7cf', roughness: 0.25, metalness: 0.9 });
  const light = new THREE.Color(color).getHSL({}).l > 0.8;
  mesh(P.paint, new THREE.MeshPhysicalMaterial({ color, metalness: 0.25, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.05 }));
  mesh(P.glass, std({ color: '#0b1016', roughness: 0.06, metalness: 0.6 }));
  mesh(P.dark, darkMat);
  mesh(P.trim, std({ color: light ? '#24262d' : '#f4f1e8', roughness: 0.4 }), body, false);
  mesh(P.metal, metal, body, false);
  const headMat = std({ color: '#fff', emissive: '#fff5e6', emissiveIntensity: 3, roughness: 0.1 }); let lampyPliku = null; mesh(P.head, headMat, body, false);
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
  const ogien = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), rdzen = ogien.clone(); rdzen.color.setRGB(4, 4, 4.4); let barwaNitro = '';
  const flames = [0.4, -0.4].map(z => {
    const f = mesh(new THREE.ConeGeometry(0.17, 1.5, 12, 1, true).rotateZ(Math.PI / 2).translate(-0.75, 0, 0),
      ogien, body, false); mesh(new THREE.ConeGeometry(0.075, 0.8, 10, 1, true).rotateZ(Math.PI / 2).translate(-0.4, 0, 0), rdzen, f, false);
    f.position.set(auto.body ? -(nadwozie(auto.body).spec.len / 2 - 0.1) * 0.42 : -1.96, auto.body ? 0.25 : 0.4, z); return f;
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
  let rims = null, gone = false, lakier = null, ster = null, bryla = null, zegar = null, czesci = null; const own = [], skrzydla = [], zawiasy = [], mruga = [], oko = new THREE.Object3D(); oko.position.set(0.5, auto.fly ? 1.1 : 1.8, 0); body.add(oko);
  if (auto.body) { // zwykłe auto z miasta w skali gracza, w jego kolorze
    [...body.children, ...wheels.map(w => w.st)].forEach(o => { if (!flames.includes(o)) o.visible = false; }); const N = nadwozie(auto.body), k = 0.42, M = auto.monster ? 0.62 : 0, m = bryla = new THREE.Group(), white = auto.id === 'policja' || auto.id === 'karetka';
    const bar = auto.id === 'policja' ? '#c9ced4' : auto.id === 'karetka' ? '#f0dc12' : auto.id === 'taxi' ? '#f1f3f4' : color, S = N.spec, Q = drzwi(auto.body, wholeCar(auto.body, false, false), S), W = wnetrze(auto.body, S, white ? '#3a5f9a' : color), okna = carMaterial(bar, 'same', auto.body), srodek = matWnetrza();
    lakier = carMaterial(bar, 'bez', auto.body); mesh(Q.reszta, lakier, m); mesh(samaKabina(Q.reszta, auto.body), okna, m, false).renderOrder = 3; mesh(W.calosc, srodek, m, false); m.scale.setScalar(k); m.position.y = -0.05 + M; body.add(m);
    { const c = document.createElement('canvas'); c.width = 512; c.height = 176; const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; const q = mesh(new THREE.PlaneGeometry(0.72, 0.2475), new THREE.MeshBasicMaterial({ map, toneMapped: false }), m, false); q.position.set(...W.zegary); q.rotation.set(0, -Math.PI / 2, 0); q.rotateX(-0.2); zegar = { g: c.getContext('2d'), map, at: 0 }; }
    ster = new THREE.Group(); ster.position.set(...W.os); ster.rotation.z = -0.38; mesh(W.kierownica, srodek, ster, false); m.add(ster); oko.position.set(...W.oczy); m.add(oko);
    Q.skrzydla.forEach((g, i) => { const e = i ? 1 : -1, h = new THREE.Group(); h.position.set(Q.zawias[0], 0, e * Q.zawias[1]); m.add(h); mesh(g, lakier, h); mesh(samaKabina(g, auto.body), okna, h, false).renderOrder = 3; const b = mesh(W.boczek, srodek, h, false); b.position.z = -e * 0.1; b.scale.z = -e; zawiasy[i] = h; skrzydla.push(q => { h.rotation.y = e * q * 1.1; }); });
    const top = Math.max(...S.roof.map(p => p[1])) + 0.08; oznakuj(auto.id, { S, top, m, color, zawiasy, mruga });
    rims = []; N.wheels.forEach(([x, y, z], i) => { const st = new THREE.Group(), sp = new THREE.Group(); const D = M ? 1.75 : 1; st.position.set(x * k, y * k * D, z * k * (M ? 1.24 : 1)); st.scale.set(k * D, k * D, k * D * (M ? 1.35 : 1)); st.add(sp); root.add(st); mesh(N.tyre, rubber, sp); mesh(N.hub, N.felga ? std({ color: N.felga, roughness: 0.35, metalness: 0.6 }) : metal, sp, false); mesh(N.disc, metal, st, false); mesh(N.zacisk, caliper, st, false); own.push({ st, sp, front: x > 0, r: S.r * k * D, y: y * k * D, i }); });
    if (M) for (const x of S.wheels) { mesh(new THREE.CylinderGeometry(0.07, 0.07, S.w * 2 * k * 1.1, 8).rotateX(Math.PI / 2).translate(x * k, S.r * k * 1.75, 0), metal, root, false); for (const e of [-1, 1]) mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.8, 8).rotateX(e * 0.25).translate(x * k, 0.9, e * 0.5), caliper, root, false); }
    if (auto.robot) { const blachy = carMaterial(bar, '', auto.body); czesci = potnij(auto.body).map(P => { const o = mesh(P.geo, blachy); o.visible = false; o.matrixAutoUpdate = false; root.add(o); return { ...P, o }; }); }
  }
  let wlasny = null; if (auto.wzor) { // bolid, straż i traktor: własna budowa z specjalne.js
    [...body.children, ...wheels.map(w => w.st)].forEach(o => { if (!flames.includes(o)) o.visible = false; }); const W = wlasny = specjalny(auto.wzor), k = 0.42, m = new THREE.Group(), mat = new Map(), z = n => { if (!mat.has(n)) mat.set(n, n === 'lampa' ? headMat : n === 'stop' ? tailMat : n === 'chrom' ? metal : n === 'guma' ? rubber : n === 'paint' ? new THREE.MeshPhysicalMaterial({ color: auto.id === 'straz' ? '#c8141a' : color, roughness: 0.32, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.3 }) : std(FARBY[n])); return mat.get(n); };
    const dodaj = (l, par) => l.forEach(([n, g]) => { mesh(g, z(n), par, n !== 'szyba').renderOrder = n === 'szyba' ? 3 : 0; }); calm(z('paint')); dodaj(W.bryly, m); m.scale.setScalar(k); m.position.y = -0.05; body.add(m); oko.position.set(...W.oko); m.add(oko);
    for (const [x, y, w, l] of W.belki ?? []) belka(m, x, y, w, l, mruga); if (W.kwadrat) mesh(new THREE.BoxGeometry(1.1, 0.03, 1.1).translate(W.kwadrat[0], W.kwadrat[1], 0), std({ color }), m, false); (W.napisy ?? []).forEach(q => napisz(m, q));
    rims = []; W.kola.forEach(([x, w, r, l], j) => { for (const e of [1, -1]) { const st = new THREE.Group(), sp = new THREE.Group(); st.position.set(x * k, r * k, e * w * k); st.scale.setScalar(k); st.add(sp); root.add(st); dodaj(l, sp); own.push({ st, sp, front: !j, r: r * k, y: r * k, i: j * 2 + (e < 0) }); } }); flames.forEach(f => { f.position.set(W.tyl * k, 0.4, f.position.z * 0.5); });
  }
  const robot = auto.robot ? makeRobot(color) : null; if (robot) { body.add(robot.g); robot.g.visible = false; } const piesc = robot && makePiesc(color, body);
  const promien = robot && (() => { const q = mesh(new THREE.CylinderGeometry(1, 1, 1, 8, 1, true).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 0.5, 0.35), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }), root, false); mesh(new THREE.CylinderGeometry(0.4, 0.4, 1, 6, 1, true).translate(0, 0.5, 0), rdzen, q, false); q.visible = false; return q; })();
  const air = auto.fly ? latacz(color) : null;
  if (air) { [...body.children, ...wheels.map(w => w.st)].forEach(o => { o.visible = false; }); body.add(air.g); }
  if (auto.file) {
    const big = auto.file === 'concept', old = [...body.children, ...wheels.map(w => w.st)].filter(o => !flames.includes(o) && (big || o !== ant)); old.forEach(o => { o.visible = false; });
    model(auto.file).then(src => {
      if (gone) return; const m = (big ? scal(src, RUCHOME) : src).clone(true), own = new Map(); m.rotation.y = Math.PI / 2; m.scale.setScalar(big ? 0.86 : 1.3); m.position.set(big ? -0.2 : 0, big ? 0.02 : -0.03, 0);
      m.traverse(o => { if (!o.isMesh) return; o.receiveShadow = true; o.castShadow = !o.userData.bezCienia; let q = own.get(o.material); if (!q) { q = o.material.clone(); q.userData.shared = true; if (/^Paint 1/.test(q.name)) { q.color.set(color); q.clearcoatRoughness = 0.3; q.roughness = Math.max(q.roughness, 0.4); } if (/Glass/.test(q.name)) { Object.assign(q, { transparent: true, opacity: 0.5, depthWrite: false, roughness: 0.16, metalness: 0, clearcoat: 0, transmission: 0, specularIntensity: 0.25 }); q.color.set('#0c1218'); } if (/light/i.test(q.name)) q.emissiveIntensity = 0.7; if (!big) q.roughness = 0.45; own.set(o.material, q); } o.material = q; });
      own.forEach(calm); body.add(m); if (big) { const q = n => m.getObjectByName(n), k = n => [...own.values()].find(w => w.name === n); lampyPliku = { calosc: m, przod: q('BodyHeadlights'), tyl: q('BodyTaillights'), mPrzod: k('Headlight'), mTyl: k('Brakelight'), mMig: k('Signallight') }; if (!lampyPliku.przod || !lampyPliku.tyl) lampyPliku = null; } if (big) { // to auto ma wymodelowane wnętrze z fotelem kierowcy na środku i drzwi na osobnych zawiasach
        m.getObjectByName('BodyUnderside')?.add(oko); oko.position.set(0, -0.36, 0.98); for (const [n, e] of [['L', -1], ['R', 1]]) { const d = m.getObjectByName(`BodyDoor${n}Color1`); if (d) { d.rotation.order = 'ZYX'; skrzydla.push(q => { d.rotation.set(0, e * q * 0.45, e * q * 0.95); }); } } } rims = big ? ['FrontL', 'FrontR', 'RearL', 'RearR'].map(n => m.getObjectByName('Wheel' + n)).filter(Boolean) : ['front-left', 'front-right', 'back-left', 'back-right'].map(n => m.getObjectByName('wheel-' + n)).filter(Boolean);
      rims.forEach(r => { r.rotation.order = 'YXZ'; r.userData.r = big ? 0.42 : r.position.y * 1.3; r.traverse(o => { o.userData.keep = true; }); });
      if (!big) { ant.position.set(-1.35, 0.9, -0.72); } // kolor gracza widać na antence
    }).catch(e => { console.warn(e); old.forEach(o => { o.visible = true; }); });
  }

  // Kamuflaż: zwykłe auto z ulicy w miejscu własnego; powstaje przy pierwszym użyciu
  let kamuf = 0, udaje = null, przebranie = null;
  function przebierz(n) {
    kamuf = n; if (przebranie) { root.remove(przebranie); udaje.material.dispose(); przebranie = udaje = null; } if (!n) return; const id = KAMUFLAZ[(n - 1) % KAMUFLAZ.length], N = nadwozie(id), g = przebranie = new THREE.Group(); g.scale.setScalar(0.42); root.add(g);
    udaje = mesh(wholeCar(id, false, false), carMaterial(KAMUFLAZ_LAKIER[Math.floor((n - 1) / KAMUFLAZ.length)], '', id), g); g.userData.kola = N.wheels.map(([x, y, z]) => { const st = new THREE.Group(), sp = new THREE.Group(); st.position.set(x, y, z); st.add(sp); g.add(st); mesh(N.tyre, rubber, sp); mesh(N.hub, metal, sp, false); mesh(N.disc, metal, st, false); return { st, sp, front: x > 0, r: N.spec.r }; });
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
  label.scale.set(6.4, 1.2, 1); let skala = 0; label.position.y = 3.1; root.add(label);

  // Światła LED pod autem: poświata na jezdni i listwy pod progami
  const ledMat = new THREE.MeshBasicMaterial({ map: poswiata(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }), ledPas = new THREE.MeshBasicMaterial({ vertexColors: true }), led = new THREE.Group(); ledMat.vertexColors = true; led.visible = false; root.add(led);
  const kolory = g => { g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)); return g; }, plama = mesh(kolory(new THREE.PlaneGeometry(7.4, 5, 10, 2).rotateX(-Math.PI / 2)), ledMat, led, false); plama.position.y = 0.09;
  const pasy = mesh(kolory(merge([...[0.87, -0.87].flatMap(z => Array.from({ length: 12 }, (_, i) => box(0.185, 0.03, 0.025, -1.02 + i * 0.186, 0.2, z))), ...[1.86, -1.86].flatMap(x => Array.from({ length: 6 }, (_, i) => box(0.025, 0.03, 0.2, x, 0.22, -0.52 + i * 0.208)))])), ledPas, led, false);
  const pokoloruj = (o, moc, c, t) => { const p = o.geometry.attributes.position, q = o.geometry.attributes.color; for (let i = 0; i < p.count; i++) { const f = ledKolor(c.efekt, c.ledKolor ?? '#1f7dff', t, Math.max(-1, Math.min(1, p.getX(i) / 1.9)), p.getZ(i) < 0 ? -1 : 1, c.speed); q.setXYZ(i, f[0] * moc, f[1] * moc, f[2] * moc); } q.needsUpdate = true; }; let uchyl = 0; if (auto.body) led.scale.set(nadwozie(auto.body).spec.len / 9.2, 1, nadwozie(auto.body).spec.w * 0.42 / 0.88);

  // Kierunkowskazy: w zwykłych autach świecą same lampy (nadwozia.js), tu dochodzi poświata, a w modelach bez lamp wąska listwa w narożniku. Zapalają się i gasną płynnie, jak żarówka.
  const orange = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1.5, 0.08) }), flara = new THREE.SpriteMaterial({ map: halo(), color: new THREE.Color(2.2, 0.85, 0.08), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }), jasno = [0, 0]; let amber = [-1, 1].map(() => { const g = new THREE.Group(); g.visible = false; root.add(g); return g; }); let fitted = '';
  const skrzydlo = o => { for (; o && o !== root; o = o.parent) if (o === wings) return true; return false; };
  const fit = () => {
    const key = body.children.filter(o => o.visible).length + '|' + (rims?.length ?? 0); if (key === fitted) return; fitted = key; root.updateMatrixWorld(true); amber.forEach(g => g.clear()); for (const g of [przodG, tylG, cofG, oprawy]) g.clear();
    const inv = root.matrixWorld.clone().invert(), blyszcz = (g, m, x, y, z, r) => { const s = new THREE.Sprite(m); s.position.set(x, y, z); s.scale.setScalar(r); s.userData.r = r; g.add(s); };
    if (lakier || wlasny) { // klosze są na nadwoziu, tu tylko poświata przy każdym z nich
      const L = wlasny ? { ...wlasny.lampy, blask: wlasny.blask } : lampyNadwozia(auto.body), k = 0.42, M = auto.monster ? 0.62 : 0; for (const e of [-1, 1]) { const A = amber[e > 0 ? 1 : 0], P = ([x, y, z], g, m, r) => blyszcz(g, m, x * k + Math.sign(x) * 0.03, y * k + M, e * (z * k + 0.01), r); P(L.przod, przodG, swiat.przod, L.blask ?? 0.5); P(L.tyl, tylG, swiat.tyl, 0.34); P(L.cof, cofG, swiat.cof, 0.3); P(L.migP, A, flara, 0.3); P(L.migT, A, flara, 0.34); } return;
    }
    if (lampyPliku) { // lampy z modelu
      const box = o => { const b = new THREE.Box3(), c = new THREE.Box3(); o.traverse(w => { if (w.isMesh) { w.geometry.boundingBox ?? w.geometry.computeBoundingBox(); b.union(c.copy(w.geometry.boundingBox).applyMatrix4(inv.clone().multiply(w.matrixWorld))); } }); return b; }, p = box(lampyPliku.przod), t = box(lampyPliku.tyl);
      const py = (p.min.y + p.max.y) / 2, ty = (t.min.y + t.max.y) / 2; for (const e of [-1, 1]) { const A = amber[e > 0 ? 1 : 0]; const na = (y, z) => { const r = new THREE.Raycaster(root.localToWorld(new THREE.Vector3(9, y, z)), new THREE.Vector3(-1, 0, 0).transformDirection(root.matrixWorld)), h = r.intersectObject(m0, true)[0]; return h ? root.worldToLocal(h.point.clone()).x : p.max.x; }, m0 = lampyPliku.calosc; blyszcz(przodG, swiat.przod, na(py, e * p.max.z * 0.72) + 0.05, py, e * p.max.z * 0.72, 0.5); blyszcz(tylG, swiat.tyl, t.min.x - 0.03, ty, e * t.max.z * 0.62, 0.4); blyszcz(cofG, swiat.cof, t.min.x - 0.04, ty, e * t.max.z * 0.35, 0.3); blyszcz(A, flara, na(py + 0.02, e * p.max.z * 0.93) + 0.04, py + 0.02, e * p.max.z * 0.93, 0.3); blyszcz(A, flara, t.min.x - 0.02, ty, e * t.max.z * 0.9, 0.34); } return;
    }
    // Modele bez własnych lamp: klosze o wielkości i miejscu dobranym do pojazdu; promień szuka blachy, na której mają usiąść
    const siatki = [], ray = new THREE.Raycaster(); body.traverseVisible(o => { if (o.isMesh && !flames.includes(o) && !flames.includes(o.parent) && o.parent !== ant && !skrzydlo(o)) siatki.push(o); }); if (!siatki.length) return;
    const naBlasze = (dir, y, z) => { ray.set(root.localToWorld(new THREE.Vector3(dir * 9, y, z)), new THREE.Vector3(-dir, 0, 0).transformDirection(root.matrixWorld)); const h = ray.intersectObjects(siatki, false)[0]; return h ? root.worldToLocal(h.point.clone()).x : null; };
    for (const [typ, y, z, r] of KLOSZE[auto.file] ?? KLOSZE.rc) for (const e of [-1, 1]) { const dir = typ[0] === 'p' ? 1 : -1, x = naBlasze(dir, y, e * z); if (x === null) continue; const A = amber[e > 0 ? 1 : 0], mig = typ[1] === 'm', [g, m, kl] = mig ? [A, flara, orange] : typ === 'pl' ? [przodG, swiat.przod, headMat] : typ === 'tl' ? [tylG, swiat.tyl, tailMat] : [cofG, swiat.cof, kloszB], X = x + dir * 0.012, wlasny = !auto.file && (typ === 'pl' || typ === 'tl'); // RC ma już własne klosze z przodu i z tyłu
      if (!wlasny) { const dysk = (mat, par, s, dx) => mesh(new THREE.CylinderGeometry(r * s, r * s, 0.03, 18).rotateZ(Math.PI / 2).translate(X + dx, y, e * z), mat, par, false); if (typ !== 'cl') { const o = dysk(darkMat, oprawy, 1.25, -dir * 0.008); o.receiveShadow = false; if (mig) dysk(zgaszony, oprawy, 1, 0.004 * dir); } dysk(kl, typ === 'pl' || typ === 'tl' ? oprawy : g, 1, dir * 0.008); }
      blyszcz(g, m, X + dir * 0.05, y, e * z, mig ? Math.max(0.24, r * 3.4) : r * (typ === 'pl' ? 5 : 4)); }
  };

  // Lampy przednie, tylne, stop i cofania: poświata przed kloszem, wspólna dla wszystkich modeli. Miejsca wylicza fit().
  const lampa = r => new THREE.SpriteMaterial({ map: halo(), color: r, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }), BIEL = new THREE.Color(1.5, 1.42, 1.2), CZERW = new THREE.Color(1.5, 0.05, 0.03), COF = new THREE.Color(1.7, 1.7, 1.75);
  const swiat = { przod: lampa(BIEL), tyl: lampa(CZERW), cof: lampa(COF) }, kloszB = new THREE.MeshBasicMaterial({ color: COF }), lampyG = new THREE.Group(), cofG = new THREE.Group(), przodG = new THREE.Group(), tylG = new THREE.Group(); lampyG.add(przodG, tylG, cofG); root.add(lampyG);
  const oprawy = new THREE.Group(), zgaszony = std({ color: '#7a3c0c', roughness: 0.3 }); root.add(oprawy);

  // Suspension state tracking for smooth animation
  const suspState = [0, 0, 0, 0];
  let bounce = 0, bv = 0, wasVy = 0, spin = 0, lean = 0, last = null;
  return {
    root, label, beam, fly: auto.fly,
    /** Zegary w kabinie: obroty, prędkość, bieg, kierunkowskazy i podpowiedź nawigacji. */
    kokpit(c, t, nav) {
      if (!zegar || t - zegar.at < 0.06) return; zegar.at = t; const g = zegar.g, kmh = Math.abs(c.speed) * 1.8, W = 512, H = 176; g.fillStyle = '#06080c'; g.fillRect(0, 0, W, H);
      const tarcza = (x, v, max, krok, kol) => { g.lineWidth = 5; g.strokeStyle = '#2a3340'; g.beginPath(); g.arc(x, 96, 68, 2.36, 7.07); g.stroke(); g.strokeStyle = kol; g.beginPath(); g.arc(x, 96, 68, 2.36, 2.36 + 4.71 * Math.min(1, v / max)); g.stroke(); g.fillStyle = '#c9d4e0'; g.font = `600 13px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i <= max; i += krok) { const a = 2.36 + 4.71 * i / max; g.fillText(i, x + Math.cos(a) * 50, 96 + Math.sin(a) * 50); } const a = 2.36 + 4.71 * Math.min(1, v / max); g.strokeStyle = '#ff4a2a'; g.lineWidth = 4; g.beginPath(); g.moveTo(x, 96); g.lineTo(x + Math.cos(a) * 60, 96 + Math.sin(a) * 60); g.stroke(); g.fillStyle = '#20262e'; g.beginPath(); g.arc(x, 96, 9, 0, 7); g.fill(); };
      const max = auto.kmh > 200 ? 280 : 200, bieg = c.speed < -1 ? 'R' : c.bieg || Math.max(1, [30, 50, 80, 120, 170].findIndex(k => kmh < k) + 1 || 6), dol = [0, 0, 30, 50, 80, 120, 170][bieg] ?? 0, gora = [30, 30, 50, 80, 120, 170, max][bieg] ?? 30, obr = 0.9 + Math.min(1, Math.max(0, (kmh - dol * 0.7) / (gora - dol * 0.7))) * 5.4; tarcza(86, obr, 8, 1, obr > 5.8 ? '#ff4a2a' : '#3fa8ff'); tarcza(W - 86, kmh, max, max === 280 ? 40 : 20, '#3fa8ff');
      g.fillStyle = '#fff'; g.font = `700 50px ${FONT}`; g.fillText(Math.round(kmh), W / 2, 74); g.font = `600 15px ${FONT}`; g.fillStyle = '#8fa0b2'; g.fillText('km/h', W / 2, 104); g.fillStyle = '#ffd23a'; g.font = `700 30px ${FONT}`; g.fillText(bieg, W / 2, 26); g.font = `600 17px ${FONT}`; g.fillStyle = '#dfe8f2'; if (nav) g.fillText(nav, W / 2, 150, 200);
      for (const e of [-1, 1]) { const on = jasno[e > 0 ? 1 : 0] > 0.4; g.fillStyle = on ? '#2dff5a' : '#152018'; const x = W / 2 + e * 62; g.beginPath(); g.moveTo(x + e * 16, 26); g.lineTo(x, 12); g.lineTo(x, 20); g.lineTo(x - e * 14, 20); g.lineTo(x - e * 14, 32); g.lineTo(x, 32); g.lineTo(x, 40); g.fill(); } zegar.map.needsUpdate = true;
    }, drzwi: () => skrzydla.length > 0, oko, robot: !!robot,
    pose(c, a, dt, t) {
      root.position.set(c.x, c.y, c.z); const cel = c.skala ?? 1, sk = !skala || Math.abs(cel - skala) < 0.01 ? cel : skala + (cel - skala) * Math.min(1, dt * 4); /* robot rośnie płynnie */ if (sk !== skala) { skala = sk; root.scale.setScalar(sk); const q = sk > 1 ? 1.55 / sk : 1; label.scale.set(6.4 * q, 1.2 * q, 1); beam.scale.setScalar(sk > 1 ? 0.62 : 1); beam.position.x = sk > 1 ? 7.6 : 10.5; }
      if ((c.nitro ?? '#1f9dff') !== barwaNitro) { barwaNitro = c.nitro ?? '#1f9dff'; ogien.color.set(barwaNitro).multiplyScalar(5); robot?.nitro(barwaNitro); }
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
      spin -= (c.speed / 0.42 / sk) * dt;

      if (rims?.length) rims.forEach((r, i) => { r.rotation.set((-spin * 0.42 / r.userData.r) % 6.283, i < 2 ? -c.steer * 0.5 : 0, 0); });
      if (mruga.length) { const f = Math.floor(performance.now() / 140) % 8; mruga.forEach((q, i) => { q.emissiveIntensity = i % 2 === (f < 4 ? 0 : 1) && f % 2 === 0 ? 4 : 0.35; }); }
      for (const w of own) { w.st.rotation.y = w.front ? -c.steer * 0.5 : 0; w.sp.rotation.z = (spin * 0.42 / w.r) % 6.283; w.st.position.y = w.y - (c.air ? 0.06 : 0) * (auto.monster ? 4 : 1); }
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
      if (robot) {
        robot.step(dt, c); const T = robot.stan(); body.position.y = 0.05 + bounce * (1 - T); if (T > 0) { body.rotation.x *= 1 - T; body.rotation.z = 0; } robot.g.visible = T > 0; bryla.visible = T === 0; for (const w of own) w.st.matrixAutoUpdate = T === 0;
        for (const P of czesci) P.o.visible = T > 0;
        if (T > 0) { // blachy odrywają się od auta, lecą łukiem i siadają na robocie
          root.updateMatrixWorld(true); odwrot.copy(root.matrixWorld).invert(); bryla.updateMatrix(); doAuta.makeTranslation(0, body.position.y, 0).multiply(bryla.matrix);
          for (const P of czesci) blacha(P.o, zAuta.copy(doAuta).multiply(mA.makeTranslation(P.c.x, P.c.y, P.c.z)), robot.czesc(P.do, P.e), P, T);
          for (const w of own) blacha(w.st, zAuta.makeScale(0.42, 0.42, 0.42).setPosition(w.st.position), robot.czesc(w.front ? 'bark' : 'kolano', w.i % 2 ? -1 : 1), KOLA_ROBOTA[w.i], T);
        }
        const L = c.promien ?? (c.laser > 0 ? [c.x + Math.cos(c.a) * 110, c.y + 2, c.z + Math.sin(c.a) * 110] : null); promien.visible = !!L && T > 0.9;
        if (promien.visible) { robot.lufa.getWorldPosition(p0); root.worldToLocal(p0); root.worldToLocal(p1.set(...L)).sub(p0); const d = p1.length(), r = 0.085 + Math.random() * 0.04; promien.position.copy(p0); promien.quaternion.setFromUnitVectors(GORA, p1.divideScalar(d)); promien.scale.set(r, d, r); }
      }
      if (robot) { // pięść z maski i kamuflaż
        piesc(dt, c); const n = c.robot ? 0 : c.kamuf ?? 0; if (n !== kamuf) przebierz(n); const T = robot.stan(); if (n && T === 0) bryla.visible = false; for (const w of own) w.st.visible = !(n && T === 0);
        if (przebranie) { przebranie.visible = T === 0; przebranie.position.y = body.position.y - 0.05; przebranie.rotation.x = lean; for (const k of przebranie.userData.kola) { k.st.rotation.y = k.front ? -c.steer * 0.5 : 0; k.sp.rotation.z = spin / k.r % 6.283; } }
      }
      if (ster) ster.children[0].rotation.x = -c.steer * 1.9;
      if (Math.abs(uchyl - (c.drzwi ? 1 : 0)) > 0.002) { uchyl = lerp(uchyl, c.drzwi ? 1 : 0, Math.min(1, dt * 5)); if (uchyl < 0.004) uchyl = 0; skrzydla.forEach(f => f(uchyl)); }
      led.visible = c.efekt > 0 && !air && !kamuf && !(robot?.stan() > 0); if (led.visible) { plama.visible = !c.air; if (plama.visible) pokoloruj(plama, 1.9, c, t); pokoloruj(pasy, 3.2, c, t); pasy.position.y = bounce; }
      open = lerp(open, c.wings ? 1 : 0, Math.min(1, dt * 9)); wings.visible = open > 0.03 && !air; if (wings.visible) { wings.position.y = bounce; wings.rotation.x = lean; halves.forEach((h, i) => { h.scale.z = Math.max(0.05, open); h.rotation.x = (i ? 1 : -1) * (1 - open) * 0.9; }); }
      // Turbo flames
      const boosting = c.boost > 0 && !air && !(robot?.stan() > 0);
      for (const f of flames) { f.visible = boosting; f.scale.set(0.8 + Math.random() * 0.6, 1, 1); }

      // Światła: jasność liczy swiatla.js, tu tylko świecą
      const LP = lampy(c, c.braking, c.noc ?? 1, c.gaz), wid = !air && !(robot?.stan() > 0);
      headMat.emissiveIntensity = LP.przod * 3 + LP.dlugie * 2 + 0.05; if (lampyPliku) { const { mPrzod, mTyl, mMig } = lampyPliku; if (mPrzod) mPrzod.emissiveIntensity = 0.04 + LP.przod * 1.6 + LP.dlugie * 1.4; if (mTyl) mTyl.emissiveIntensity = 0.05 + LP.tyl * 0.7 + LP.stop * 3; if (mMig) mMig.emissiveIntensity = 0.1 + Math.max(...jasno) * 3; } tailMat.emissiveIntensity = LP.stop * 6 + LP.tyl * 2 + 0.05; if (lakier) { lakier.userData.lampy.set(0.15 + LP.przod * 3.2 + LP.dlugie * 1.6, LP.stop * 4.6 + LP.tyl * 1.4 + 0.08); czesci?.[0].o.material.userData.lampy.set(2.4, 1.6); udaje?.material.userData.lampy.set(0.15 + LP.przod * 3.2 + LP.dlugie * 1.6, LP.stop * 4.6 + LP.tyl * 1.4 + 0.08); }

      lampyG.visible = oprawy.visible = wid && !kamuf; lampyG.position.y = oprawy.position.y = bounce; for (const g of amber) g.position.y = bounce; if (wid) { fit(); const n = c.noc ?? 1, jas = 0.35 + 0.65 * n; swiat.przod.color.copy(BIEL).multiplyScalar((LP.przod + LP.dlugie * 0.8) * jas); swiat.tyl.color.copy(CZERW).multiplyScalar(LP.stop * 1.5 + LP.tyl * 0.45 * jas); swiat.cof.color.copy(COF).multiplyScalar(jas); przodG.visible = LP.przod > 0; tylG.visible = LP.tyl + LP.stop > 0; cofG.visible = LP.cofania > 0; for (const s of tylG.children) s.scale.setScalar(s.userData.r * (LP.stop ? 1.35 : 1)); for (const s of przodG.children) s.scale.setScalar(s.userData.r * (LP.dlugie ? 1.6 : 1)); }
      const lit = c.turn && !air && !(robot?.stan() > 0) && t % 0.74 < 0.4; if (lit) fit(); amber.forEach((g, i) => { const on = !!lit && (c.turn === 2 || c.turn === (i ? 1 : -1)); jasno[i] += ((on ? 1 : 0) - jasno[i]) * Math.min(1, dt * (on ? 32 : 15)); g.visible = jasno[i] > 0.03 && !kamuf; }); { const m = Math.max(...jasno); orange.color.setRGB(4 * m, 1.5 * m, 0.08); flara.color.setRGB(2.2 * m, 0.85 * m, 0.08 * m); lakier?.userData.migacze.set(jasno[0], jasno[1]); udaje?.material.userData.migacze.set(jasno[0], jasno[1]); }

      // Shield
      shield.visible = c.shield > 0; shield.material.uniforms.t.value = t; shield.material.uniforms.k.value = Math.min(1, c.shield);

      // Blink when respawning
      root.visible = !(c.safe > 0 && c.spin <= 0 && c.shield <= 0 && !air && Math.sin(t * 34) > 0.86);
      beam.visible = LP.plama > 0 && !c.air && !(robot?.stan() > 0.4); if (beam.visible) { const d = LP.dlugie ? 1.75 : 1, k = skala > 1 ? 0.62 : 1; beam.scale.set(k * d, k, k * (LP.dlugie ? 1.15 : 1)); beam.position.x = (skala > 1 ? 7.6 : 10.5) + 10 * k * (d - 1); beam.material.color.setRGB(0.54 * LP.plama, 0.48 * LP.plama, 0.35 * LP.plama); }
    },
    /** Wgniata blachę od strony (dx, dz) w układzie auta. */
    dent: (dx, dz, power) => dentBody(body, dx, dz, power),
    dispose() { gone = true; root.traverse(o => { if (!o.material) return; if (!o.material.userData.shared && o.material.map !== swiatlo && o.material.map !== blask) o.material.map?.dispose(); o.material.dispose(); if (o.userData.bent) o.geometry.dispose(); }); },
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
    const sk = c.skala ?? 1; for (const s of [-0.84 * sk, 0.84 * sk]) {
      const cs = Math.cos(c.a), sn = Math.sin(c.a);
      o.position.set(c.x - cs * 1.08 * sk - sn * s, c.y + 0.05 + s * Math.tan(c.roll) * -1, c.z - sn * 1.08 * sk + cs * s); o.scale.set(sk > 1 ? 1.5 : 1, 1, sk > 1 ? 1.9 : 1); o.rotation.set(c.roll, -c.a, c.pitch); o.updateMatrix(); m.setMatrixAt(i = (i + 1) % max, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  };
}
