// Scena: niebo, światło, wczytywane na bieżąco miasto oraz oprawa wyścigu (bandy, brama, skrzynki).
import { detaleShared } from './detale.js';
import * as THREE from 'three';
import { SPACING, pointAt, rampHeight } from './tracks.js';
import { makeParking } from './parking-rys.js';
import { makePodziemia } from './podziemia.js';
import { otwor, wlaczTunele } from './tunele.js';
import { TILE, exists, forget, height, loadTile, tafla } from './miasto.js';
import { FONT, box, canvasTex, merge } from './models.js';
import { buildTile, cityKit } from './city.js';
import { airport } from './ruch.js';
import { blink, makeRuch, signBin, signKit, signShared } from './pojazdy.js';
import { makeProps, makeTraffic } from './graty.js';
import { makeGrass } from './trawa.js';
import { mebleBin, mebleShared } from './meble.js';
import { rynekBin, rynekShared } from './rynek.js';
import { parkiBin } from './parki.js';
import { DONICE, OGRODKI } from './rynek-dane.js';
import { OGRODKI_DLUGA } from './blanki-dane.js';
import { podworkaBin, podworkaShared } from './podworka.js';
import { TELEFON } from './telefon.js';
import { carMaterial, farCar, wholeCar } from './nadwozia.js';
import { LAKIERY, RODZAJE, parkedKind } from './ulica.js';
import { STAN, makeOpad } from './pogoda.js';
import { POGODY, THEMES, oGodzinie, zPogoda } from './warunki.js';
import { ZNAKI, drawPin } from './znaki.js';
import { makeZawal } from './zawal.js';
import { NAD_WODA, makeZanurzenie, podwodaBin, podwodaShared } from './podwoda.js';
import { makeZwierzeta } from './myslecinek.js';

const VIEW = TELEFON ? 560 : 1080, SHADOW = TELEFON ? 80 : 120; // zasięg wczytywania miasta i połowa boku mapy cieni

const std = o => new THREE.MeshStandardMaterial({ roughness: 0.85, alphaToCoverage: !!o.alphaTest, ...o }); // liście i siatki mają miękkie krawędzie
/** Materiały i kształty miasta powstają raz i służą wszystkim trasom: zmiana trasy nie rysuje ich od nowa. Wyjątkiem są znaki drogowe, bo ich wspólny obrazek ma ograniczoną liczbę miejsc. */
let zestaw = null;
const materialyKitu = kit => [...Object.values(kit.mats), ...Object.values(kit.flat), kit.water, kit.quay, kit.road, kit.ramp, kit.stone, kit.most, kit.kerb, kit.leaf, kit.bark, kit.needle, kit.farLeaf, kit.farPine, kit.farSpruce, kit.birch, kit.pole, kit.fence, kit.glow, kit.pool, ...kit.shops.bin(), ...mebleBin(kit.meble), ...rynekBin(kit.rynek), ...podworkaBin(kit.podworka), ...podwodaBin(kit.podwoda), ...parkiBin(kit.parki)].filter(Boolean);

function skyMaterial(t) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: new THREE.Color(t.top) }, mid: { value: new THREE.Color(t.mid) }, low: { value: new THREE.Color(t.low) }, ground: { value: new THREE.Color(t.ground) },
      sun: { value: new THREE.Color(t.sun) }, dir: { value: new THREE.Vector3(...t.sunDir).normalize() }, clouds: { value: t.clouds }, stars: { value: t.stars }, time: { value: 0 }, pod: { value: new THREE.Vector4() },
    },
    vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 d; uniform vec3 top, mid, low, ground, sun, dir; uniform float clouds, stars, time; uniform vec4 pod;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.03+7.; a*=.5; } return s; }
      void main(){
        vec3 v = normalize(d); float y = max(v.y, 0.);
        vec3 c = mix(low, mid, smoothstep(0., .16, y)); c = mix(c, top, smoothstep(.1, .62, y));
        float s = max(dot(v, dir), 0.);
        c += sun * (pow(s, 6.) * .22 + pow(s, 60.) * .5) * (1. - stars * .7);
        c += sun * smoothstep(.9988, .9993, s) * (stars > .5 ? 2.5 : 14.);
        if (v.y > .02) {
          vec2 p = v.xz / (v.y + .12) * 1.6 + time * .004;
          float k = smoothstep(.48, .82, fbm(p)) * smoothstep(.02, .2, v.y) * clouds;
          float lit = fbm(p + dir.xz * .35);
          vec3 cc = mix(mix(low, sun, .5) * 1.15, mix(mid, top, .45), smoothstep(.3, .75, lit));
          c = mix(c, cc, k);
          vec2 g = v.xz / (v.y + .4) * 130.; float st = step(.9965, h(floor(g))) * smoothstep(.5, .1, length(fract(g) - .5));
          c += st * stars * (1. - k) * smoothstep(.08, .4, v.y) * 1.6;
        }
        c = mix(c, ground, smoothstep(0., -.05, v.y));
        gl_FragColor = vec4(mix(c, pod.rgb, pod.a), 1.);
      }`,
  });
}

export function buildWorld(track, renderer, { pora = track.sky, pogoda = 'sucho' } = {}) {
  let warunki = POGODY[pogoda], opis = pogoda, godzina = 8, krok = -1; const niebo = () => zPogoda(pora === 'zmienna' ? oGodzinie(godzina) : THEMES[pora], opis), T = { ...niebo() }, scene = new THREE.Scene(), H = track.half, updates = [], garbage = [];
  wlaczTunele(!!track.free); if (track.free) scene.add(makePodziemia(height));
  scene.fog = new THREE.Fog(...T.fog); if (TELEFON) { scene.fog.far = Math.min(scene.fog.far, 640); scene.fog.near = Math.min(scene.fog.near, 260); }

  /* ---------- niebo i światło ---------- */
  const skyMat = skyMaterial(T), sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), skyMat);
  const pm = new THREE.PMREMGenerator(renderer), envScene = new THREE.Scene(); envScene.add(new THREE.Mesh(sky.geometry, skyMat)); let env = pm.fromScene(envScene, 0.02); garbage.push(pm, { dispose: () => env.dispose() });
  sky.scale.setScalar(2500); sky.frustumCulled = false; sky.renderOrder = 10; // na końcu, tylko tam, gdzie widać niebo
  scene.add(sky);
  scene.environment = env.texture; scene.environmentIntensity = T.env;
  updates.push(t => { skyMat.uniforms.time.value = t; });
  const sun = new THREE.DirectionalLight(T.sun, T.sunPower), dir = new THREE.Vector3(...T.sunDir).normalize(), side = new THREE.Vector3(0, 1, 0).cross(dir).normalize(), top = dir.clone().cross(side);
  sun.castShadow = true; sun.shadow.mapSize.set(renderer.shadowSize, renderer.shadowSize); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.12; const hemi = new THREE.HemisphereLight(...T.hemi);
  sun.userData.miejsce = ''; sun.userData.zmiana = 0; Object.assign(sun.shadow.camera, { near: 10, far: 900 }); scene.add(sun, sun.target, hemi);
  /** Przestawia niebo, słońce, mgłę i światła miasta bez budowania świata od nowa. */
  const nastaw = (odbicia = true) => {
    Object.assign(T, niebo()); const U = skyMat.uniforms; for (const k of ['top', 'mid', 'low', 'ground', 'sun']) U[k].value.set(T[k]); U.clouds.value = T.clouds; U.stars.value = T.stars; dir.set(...T.sunDir).normalize(); U.dir.value.copy(dir); side.set(0, 1, 0).cross(dir).normalize(); top.copy(dir).cross(side);
    sun.color.set(T.sun); sun.intensity = T.sunPower; hemi.color.set(T.hemi[0]); hemi.groundColor.set(T.hemi[1]); hemi.intensity = T.hemi[2]; const mgla = zanurzenie.mgla; mgla.color.set(T.fog[0]); mgla.near = Math.min(T.fog[1], TELEFON ? 260 : 1e9); mgla.far = Math.min(T.fog[2], TELEFON ? 640 : 1e9);
    if (odbicia) { const was = env; env = pm.fromScene(envScene, 0.02); scene.environment = env.texture; was.dispose(); } scene.environmentIntensity = T.env; sun.userData.zmiana++; kit.noc(T.noc);
  };
  const opad = makeOpad(scene), zanurzenie = makeZanurzenie(scene, skyMat.uniforms, opad); garbage.push(opad); STAN.set([warunki.mokro, warunki.snieg, warunki.lod, T.noc]);
  updates.push((t, dt) => {
    ['mokro', 'snieg', 'lod'].forEach((k, i) => { const d = warunki[k] - STAN[i]; STAN[i] += Math.sign(d) * Math.min(Math.abs(d), dt * (k === 'snieg' ? 0.14 : 0.3)); }); STAN[3] = T.noc; // śnieg przybywa i topnieje stopniowo
    opad.update(t, opis === 'deszcz' ? 1 : 0, opis === 'snieg' ? 1 : 0, T.noc);
    if (pora === 'zmienna') { godzina = (godzina + dt / 30) % 24; const k = Math.floor(godzina * 15); if (k !== krok) { krok = k; nastaw(k % 5 === 0); } } // doba trwa 12 minut
  });

  /* ---------- pomocnicze ---------- */
  const add = (geo, mat, { cast = true, receive = true, at } = {}) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive; if (at) m.position.set(...at); scene.add(m); return m; };
  const Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), M = new THREE.Matrix4();
  const mat4 = (x, y, z, ry = 0, s = 1, rx = 0, rz = 0) => { S.set(...(Array.isArray(s) ? s : [s, s, s])); return new THREE.Matrix4().compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S); };
  const many = (geo, mat, list, { cast = true, receive = true, colors, parent = scene } = {}) => {
    if (!list.length) return null;
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((x, i) => { m.setMatrixAt(i, x); if (colors) m.setColorAt(i, new THREE.Color(colors[i % colors.length])); });
    m.castShadow = cast; m.receiveShadow = receive; m.computeBoundingSphere(); parent.add(m); return m;
  };
  const carMat = carMaterial(), grass = makeGrass(scene, std); const parkingPB = track.free ? makeParking(carMat) : null; if (parkingPB) scene.add(parkingPB);
  const props = track.free ? makeProps(scene) : null, street = track.free ? makeTraffic(scene, carMat) : null;
  /** Pochylenie gruntu w kierunku a, jako kąt. */
  const slope = (x, z, a, d = 3) => Math.atan((height(x + Math.cos(a) * d, z + Math.sin(a) * d) - height(x - Math.cos(a) * d, z - Math.sin(a) * d)) / (2 * d));
  /** Zaparkowane auta w grupach ok. 60 m: blisko dokładne, dalej uproszczone, a najdalej wcale. */
  const parked = (list, o) => {
    const bins = new Map(), out = []; for (const p of list) { const k = Math.floor(p[0] / 125) + '_' + Math.floor(p[1] / 125); if (!bins.has(k)) bins.set(k, []); bins.get(k).push(p); }
    for (const own of bins.values()) {
      const near = new THREE.Group(), far = new THREE.Group(), cell = new THREE.Group(), [x, z] = [Math.floor(own[0][0] / 125), Math.floor(own[0][1] / 125)]; cell.add(near, far); cell.position.copy(o.parent.position); cell.userData = { at: [x * 125 + 62.5, z * 125 + 62.5, 62.5], near, far, close: 45, lim: 520 }; near.visible = false;
      for (const kind of new Set(own.map(parkedKind))) {
        const mine = own.filter(p => parkedKind(p) === kind), ms = mine.map(p => { const a = p[2] + (p[3] > 0.6 ? Math.PI : 0); return mat4(p[0], height(p[0], p[1]), p[1], -a, 1, 0, slope(p[0], p[1], a)); }), colors = mine.map(p => LAKIERY[Math.floor(p[3] * 7919) % 8]);
        props?.inst(many(wholeCar(kind.body), carMat, ms, { parent: near, colors }), mine); props?.inst(many(farCar(kind.body), carMat, ms, { parent: far, colors, cast: false }), mine);
      }
      out.push(cell);
    }
    return out;
  };
  const dist = (x, z) => { let d = 1e9; for (let i = 0; i < track.pts.length; i += 2) d = Math.min(d, (track.pts[i].x - x) ** 2 + (track.pts[i].z - z) ** 2); return Math.sqrt(d); };
  /** To samo co dist(x, z) <= H + 4, ale sprawdza tylko punkty toru z okolicy. */
  const R = H + 4, okolica = new Map(); if (!track.free) for (let i = 0; i < track.pts.length; i += 2) { const p = track.pts[i], k = Math.floor(p.x / R) * 65536 + Math.floor(p.z / R); okolica.has(k) ? okolica.get(k).push(p) : okolica.set(k, [p]); }
  const przyTorze = (x, z) => { const i = Math.floor(x / R), j = Math.floor(z / R); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const p of okolica.get((i + a) * 65536 + j + b) ?? []) if (Math.sqrt((p.x - x) ** 2 + (p.z - z) ** 2) <= R) return true; return false; };

  /* ---------- miasto w kaflach ---------- */
  const kit = zestaw = zestaw ? { ...zestaw, signs: signKit(std) } : cityKit(std), shown = new Map(), tools = { many, mat4, parked, props, clear: (x, z) => track.free ? !otwor(x, z) : !przyTorze(x, z) };
  const shared = new Set([...RODZAJE.filter(k => k.body).map(k => wholeCar(k.body)), kit.crown, kit.trunk, kit.spruce, kit.pine, kit.mast, kit.cross, kit.lamp, kit.head, kit.poolGeo, kit.tread, kit.pillar, ...signShared(kit.signs), ...kit.shops.shared(), ...detaleShared(kit.det), ...mebleShared(kit.meble), ...rynekShared(kit.rynek), ...podworkaShared(kit.podworka), ...podwodaShared(kit.podwoda)]);
  kit.noc(T.noc); updates.push(t => zanurzenie.krok(t)); updates.push(t => kit.water.bumpMap.offset.set(t * 0.03, t * 0.02));
  updates.push(t => blink(kit.signs, t)); const ruch = track.free && airport() ? makeRuch(scene, std, { many, mat4, grass: kit.flat.lawn }) : null; let traffic = null, was = 0;
  const zwierzeta = track.free ? makeZwierzeta(scene, std) : null; if (zwierzeta) garbage.push(zwierzeta); // zwierzęta zoo w Myślęcinku, tylko w jeździe swobodnej
  const trawaPkt = [], trawaObj = []; // te same obiekty co klatkę, bez alokacji dla trawy
  const away = (t, p) => Math.hypot(Math.max(0, Math.abs(t.x - p[0]) - TILE / 2), Math.max(0, Math.abs(t.z - p[1]) - TILE / 2));
  const drop = (k, t) => { shown.delete(k); drobneLista = null; t.gone = true; const stary = t.root ?? t.nowy; t.steps = null; if (stary) { scene.remove(stary); scene.userData.kafle = (scene.userData.kafle ?? []).filter(o => o !== stary); stary.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.userData.own) { o.material.map?.dispose(); o.material.dispose(); } if (o.geometry && !shared.has(o.geometry)) o.geometry.dispose(); }); } forget(k); };
  const want = (pts, reach) => {
    for (const p of pts) for (let i = Math.floor((p[0] - reach) / TILE); i <= Math.floor((p[0] + reach) / TILE); i++) for (let j = Math.floor((p[1] - reach) / TILE); j <= Math.floor((p[1] + reach) / TILE); j++) {
      const k = `${i}_${j}`, t = { i, j, x: (i + 0.5) * TILE, z: (j + 0.5) * TILE };
      if (shown.has(k) || !exists(i, j) || away(t, p) > reach) continue;
      shown.set(k, t); t.load = loadTile(i, j).then(d => { if (!t.gone) t.steps = buildTile(d, kit, tools); }, e => { console.warn(e); setTimeout(() => shown.delete(k), 3000); });
    }
  };
  const ruiny = track.free ? makeZawal(scene, shown, shared, std, () => { sun.userData.zmiana++; }) : null;
  let eyes = [[0, 0]]; // warstwa 1: nieruchome rzeczy, których cień można zapamiętać
  /** Małe przedmioty kafla: z daleka mają kilka pikseli, więc wtedy ich nie rysujemy. */
  const drobne = root => { const L = [], c = new THREE.Vector3(); root.traverse(o => { if (!o.isMesh || o.userData.own) return; const g = o.isInstancedMesh ? o : o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const s = g.boundingSphere; if (!s || !(s.radius < 14)) return; c.copy(s.center).applyMatrix4(o.matrixWorld); L.push({ o, x: c.x, z: c.z, d: s.radius * (TELEFON ? 75 : 125), m: o.layers.mask }); }); return L; };
  let kolej = 0, drobneLista = null; const przesiej = pts => { drobneLista ??= [...shown.values()].filter(t => t.drobne); if (!drobneLista.length) return; for (const q of drobneLista[kolej++ % drobneLista.length].drobne) { const jest = pts.some(p => Math.hypot(p[0] - q.x, p[1] - q.z) < q.d); q.o.layers.mask = jest ? q.m : 0; } };
  const advance = (t, zaraz) => { const r = t.steps.next(); if (r.done) { t.steps = null; t.nowy = r.value; t.nowy.traverse(o => { if (o.isMesh && o.castShadow) o.layers.set(1); }); if (zaraz || !renderer.przygotuj) pokaz(t); else t.gotow = renderer.przygotuj(t.nowy, scene); } };
  const pokaz = t => { { t.root = t.nowy; t.nowy = t.gotow = null; t.root.userData.pudlo = new THREE.Box3().setFromObject(t.root).expandByScalar(4); scene.add(t.root); (scene.userData.kafle ??= []).push(t.root); t.root.updateMatrixWorld(true); t.drobne = drobne(t.root); drobneLista = null; komorkiBrudne = true; ruiny?.kafel(t); t.root.updateMatrixWorld = () => {}; if (Math.min(...eyes.map(p => away(t, p))) < 260) sun.userData.zmiana++; } };
  let komorkiBrudne = true, komorkiPkt = null;
  function stream(pts) {
    want(pts, VIEW); eyes = pts;
    // Widoczność komórek przeliczamy tylko po wyraźnym ruchu albo pokazaniu nowego kafla, nie co klatkę
    const ruch = komorkiBrudne || !komorkiPkt || pts.length !== komorkiPkt.length || pts.some((p, i) => Math.hypot(p[0] - komorkiPkt[i][0], p[1] - komorkiPkt[i][1]) > 6);
    if (ruch) { komorkiBrudne = false; komorkiPkt = pts.map(p => [p[0], p[1]]); }
    let next = null, near = 1e9, pokazany = false;
    for (const [k, t] of shown) {
      let d = 1e9; for (const p of pts) d = Math.min(d, away(t, p));
      if (d > VIEW + 400) { drop(k, t); continue; }
      if (t.gotow && !pokazany) { pokazany = true; if (t.gotow()) pokaz(t); }
      if (t.steps && d < near) { near = d; next = t; }
      if (!ruch) continue;
      for (const c of t.root?.userData.cells ?? []) {
        const [x, z, r] = c.userData.at; let e = 1e9; for (const p of pts) e = Math.min(e, Math.hypot(Math.max(0, Math.abs(x - p[0]) - r), Math.max(0, Math.abs(z - p[1]) - r)));
        c.visible = e < (c.userData.lim ?? 700) * (TELEFON ? 0.6 : 1) + (c.visible ? 15 : 0); // zapas, żeby na granicy nic nie migało
        const n = c.userData.near, f = c.userData.far; if (n) { n.visible = e < (c.userData.close ?? 100) * (TELEFON ? 0.45 : 1) + (n.visible ? 8 : 0); f.visible = !n.visible; } // z daleka drzewo to dwie skrzyżowane plansze
      }
    }
    if (next) for (let end = performance.now() + (near < 200 ? 6 : 3); next.steps && performance.now() < end;) advance(next);
  }

  /* ---------- podpisy prawdziwych miejsc ---------- */
  { const t = canvasTex(2, 2, () => {}), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, sizeAttenuation: false, depthTest: false, depthWrite: false, fog: false, toneMapped: false, transparent: true })); s.visible = false; scene.add(s); } // wzór podpisu, żeby jego program powstał jeszcze na ekranie ładowania
  const pins = ZNAKI.map(m => ({ ...m, s: null }));
  const pin = m => {
    const tex = canvasTex(512, 256, (g, w, h) => {
      g.clearRect(0, 0, w, h); drawPin(g, w / 2, h - 6, 56, m); g.font = `700 46px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      g.strokeStyle = '#15161c'; g.lineWidth = 12; g.strokeText(m.name, w / 2, 44, w - 24); g.fillStyle = '#fff'; g.fillText(m.name, w / 2, 44, w - 24);
    });
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, sizeAttenuation: false, depthTest: false, depthWrite: false, fog: false, toneMapped: false, transparent: true }));
    s.scale.set(0.3, 0.15, 1); s.center.set(0.5, 0); s.renderOrder = 50; s.position.set(m.x, height(m.x, m.z) + 34, m.z); s.layers.set(NAD_WODA); scene.add(s); return s;
  };
  let labelKlatka = 0;
  const label = pts => { if (labelKlatka++ % 4) return; for (const m of pins) { let d = 1e9; for (const p of pts) d = Math.min(d, Math.hypot(m.x - p[0], m.z - p[1])); const on = d < 520 && d > 40; if (on) (m.s ??= pin(m)).material.opacity = Math.min(1, (520 - d) / 120, (d - 40) / 30); if (m.s) m.s.visible = on; } };

  /* ---------- oprawa wyścigu ---------- */
  const N = track.N;
  if (!track.free) {
    const A = [], B = [];
    for (let i = 0; i < N; i += 2) for (const s of [-1, 1]) { const p = track.pts[i], l = s * (H + 0.5); (((i / 2) | 0) % 2 ? A : B).push(mat4(p.x - p.s * l, height(p.x - p.s * l, p.z + p.c * l) - 0.1, p.z + p.c * l, -p.a, [1 + Math.abs(p.curv) * 9, 1, 1], 0, slope(p.x - p.s * l, p.z + p.c * l, p.a, 2))); }
    const sh = new THREE.Shape(); sh.moveTo(-0.6, 0); sh.lineTo(-0.55, 0.3); sh.lineTo(-0.26, 0.6); sh.lineTo(-0.2, 1.5); sh.lineTo(0.2, 1.5); sh.lineTo(0.26, 0.6); sh.lineTo(0.55, 0.3); sh.lineTo(0.6, 0); sh.closePath();
    const block = new THREE.ExtrudeGeometry(sh, { depth: 4.04, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-2.02, 0, 0);
    many(block, std({ color: '#b5342c', roughness: 0.6 }), A); many(block, std({ color: '#e6e2d8', roughness: 0.6 }), B);
    const chevron = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#20222b'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffc531';
      for (const y of [-128, 0, 128, 256]) { g.beginPath(); g.moveTo(0, y + 90); g.lineTo(w / 2, y); g.lineTo(w, y + 90); g.lineTo(w, y + 150); g.lineTo(w / 2, y + 60); g.lineTo(0, y + 150); g.fill(); }
    }, { repeat: [1, 1] });
    const rampMat = std({ map: chevron, roughness: 0.6 }), sideMat = std({ color: '#c9c4ba', side: THREE.DoubleSide });
    for (const r of track.ramps) {
      const n = 14, top = [], uv = [], ti = [], sd = [], si = [];
      for (let k = 0; k <= n; k++) {
        const d = (k / n) * r.len, h = rampHeight(r, d);
        for (const e of [-1, 1]) {
          const p = pointAt(track, r.s0 + d / SPACING, r.lat + e * r.half);
          top.push(p.x, p.y + h + 0.04, p.z); uv.push(((e + 1) / 2) * Math.max(1, Math.round(r.half / 4.5)), (k / n) * 1.4); sd.push(p.x, p.y + h, p.z, p.x, p.y - 0.4, p.z);
        }
        if (k < n) { const a = k * 2; ti.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); const b = k * 4; si.push(b, b + 1, b + 4, b + 1, b + 5, b + 4, b + 2, b + 6, b + 3, b + 3, b + 6, b + 7); }
      }
      si.push(n * 4, n * 4 + 1, n * 4 + 2, n * 4 + 1, n * 4 + 3, n * 4 + 2);
      const g = (v, i, u) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); if (u) q.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); q.setIndex(i); q.computeVertexNormals(); return q; };
      add(g(top, ti, uv), rampMat); add(g(sd, si), sideMat);
    }
    const padTex = canvasTex(128, 256, (g, w, h) => { g.fillStyle = '#06222b'; g.fillRect(0, 0, w, h); g.fillStyle = '#3df0ff'; for (let y = 0; y < h; y += 64) { g.beginPath(); g.moveTo(8, y + 44); g.lineTo(w / 2, y + 4); g.lineTo(w - 8, y + 44); g.lineTo(w - 8, y + 62); g.lineTo(w / 2, y + 22); g.lineTo(8, y + 62); g.fill(); } }, { repeat: [1, 1] });
    const padMat = new THREE.MeshBasicMaterial({ map: padTex, color: new THREE.Color(2, 2, 2) });
    updates.push(t => { padTex.offset.y = -t * 1.6; });
    for (const b of track.boosts) {
      const p = pointAt(track, b.s, b.lat);
      const m = add(new THREE.PlaneGeometry(5.6, 9).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2), padMat, { cast: false, at: [p.x, p.y + 0.09, p.z] }); m.rotation.set(0, -p.a, slope(p.x, p.z, p.a), 'YZX');
    }
    {
      const p = track.pts[0], g = new THREE.Group(); g.position.set(p.x, p.y, p.z); g.rotation.set(0, -p.a, slope(p.x, p.z, p.a), 'YZX'); scene.add(g);
      const put = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
      const steel = std({ color: '#d5d7de', metalness: 0.7, roughness: 0.35 });
      for (const s of [-1, 1]) for (const o of [-0.8, 0.8]) put(new THREE.CylinderGeometry(0.28, 0.28, 13, 10), steel, o, 6, s * (H + 2));
      const sign = canvasTex(1024, 160, (c, w, h) => { c.fillStyle = '#14151c'; c.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) for (let j = 0; j < 5; j++) if ((i + j) % 2) { c.fillStyle = '#fff'; c.fillRect(i * 16, j * 32, 16, 32); c.fillRect(w - 256 + i * 16, j * 32, 16, 32); } c.fillStyle = '#ffc531'; c.font = `700 104px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('WYŚCIGI QR', w / 2, h / 2 + 6, 480); });
      const face = std({ map: sign, emissiveMap: sign, emissive: '#fff', emissiveIntensity: 0.55 }), W2 = track.width + 4;
      put(box(1.8, 3.6, W2 + 1), steel, 0, 12, 0).scale.x = 0.9;
      put(new THREE.PlaneGeometry(W2, 3.2), face, -0.95, 12, 0).rotation.y = -Math.PI / 2;
      put(new THREE.PlaneGeometry(W2, 3.2), face, 0.95, 12, 0).rotation.y = Math.PI / 2;
      const check = canvasTex(320, 64, (c) => { for (let i = 0; i < 20; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 2 ? '#f4f4f0' : '#15161c'; c.fillRect(i * 16, j * 16, 16, 16); } });
      const line = put(new THREE.PlaneGeometry(track.width - 0.5, 3.6).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), std({ map: check }), 0, 0.07, 0); line.castShadow = false; line.receiveShadow = true;
    }
  }
  const boxTex = canvasTex(128, 128, (g, w) => { g.fillStyle = '#102a4a'; g.fillRect(0, 0, w, w); g.strokeStyle = '#7ff4ff'; g.lineWidth = 12; g.strokeRect(6, 6, w - 12, w - 12); g.fillStyle = '#fff'; g.font = `700 92px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', w / 2, w / 2 + 6); });
  const boxes = track.items.length ? many(box(1.9, 1.9, 1.9), std({ map: boxTex, emissiveMap: boxTex, emissive: '#fff', emissiveIntensity: 1.1, roughness: 0.25 }), track.items.map(() => mat4(0, 0, 0))) : null, zero = new THREE.Matrix4().makeScale(0, 0, 0);
  if (boxes) boxes.frustumCulled = false;

  /* ---------- znaki szczególne ---------- */
  if (Math.hypot((track.pts[0]?.x ?? 0), (track.pts[0]?.z ?? 0)) < 3000) {
    // "Przechodzący przez rzekę": linoskoczek nad Brdą przy ul. Mostowej
    const A = new THREE.Vector3(180, height(180, -196) + 17, -196), B = new THREE.Vector3(215, height(180, -196) + 17, -326), mid = A.clone().lerp(B, 0.5);
    const wire = add(new THREE.CylinderGeometry(0.07, 0.07, A.distanceTo(B), 5).rotateX(Math.PI / 2), std({ color: '#444' })); wire.position.copy(mid); wire.lookAt(B);
    const man = add(merge([new THREE.CapsuleGeometry(0.8, 2.6, 4, 10).translate(0, 5.6, 0), new THREE.SphereGeometry(0.75, 12, 10).translate(0, 8.6, 0), new THREE.CapsuleGeometry(0.34, 3.2, 4, 8).rotateX(0.35).translate(0, 2, 0.8), new THREE.CapsuleGeometry(0.34, 3.2, 4, 8).rotateX(-0.35).translate(0, 2, -0.8), new THREE.CylinderGeometry(0.1, 0.1, 17, 6).rotateZ(Math.PI / 2).translate(0, 6, 0.9)]).scale(0.5, 0.5, 0.5), std({ color: '#7a5a34', metalness: 0.75, roughness: 0.4 })); man.position.copy(mid); man.lookAt(B.x, mid.y, B.z);
    // Ogródki kawiarniane na Starym Rynku
    const spots = [...OGRODKI, ...OGRODKI_DLUGA].filter(([x, z]) => track.free || dist(x, z) > H + 4).map(([x, z, a]) => mat4(x, height(x, z), z, -a));
    many(new THREE.ConeGeometry(4.1, 1, 4).rotateY(Math.PI / 4).translate(0, 5.7, 0), std({ side: THREE.DoubleSide, flatShading: true }), spots, { colors: ['#f4f1ea'] });
    many(merge([new THREE.CylinderGeometry(0.09, 0.09, 5.8, 6).translate(0, 2.9, 0), box(1, 0.2, 1, 0, 0.1, 0), ...[-1.35, 1.35].flatMap(z => [box(1.5, 0.1, 1.5, 0, 1.5, z), box(0.14, 1.5, 0.14, 0, 0.75, z), ...[-1, 1].flatMap(e => [box(0.8, 0.08, 0.9, e * 1.5, 0.92, z), box(0.08, 0.9, 0.9, e * 1.9, 1.5, z), ...[-0.36, 0.36].map(q => box(0.6, 0.9, 0.07, e * 1.5, 0.45, z + q))])])]), std({ color: '#5a4030' }), spots);
    { const d = DONICE.filter(([x, z]) => track.free || dist(x, z) > H + 3).map(([x, z, a]) => mat4(x, height(x, z), z, -a)); many(merge([box(2.6, 1.5, 0.12, 0, 0.75, 1.24), box(2.6, 1.5, 0.12, 0, 0.75, -1.24), box(0.12, 1.5, 2.6, 1.24, 0.75, 0), box(0.12, 1.5, 2.6, -1.24, 0.75, 0)]), std({ color: '#8a4a2a', roughness: 0.95 }), d); many(merge([box(2.4, 1.3, 2.4, 0, 0.65, 0), ...[0, 1, 2, 3, 4, 5].map(i => new THREE.IcosahedronGeometry(0.55, 0).translate(Math.cos(i) * 0.75, 1.5, Math.sin(i * 1.9) * 0.75))]), std({ color: '#4d6b35', roughness: 1 }), d); }
    many(box(0.7, 17, 0.7, 0, 8.5, 0), std({ color: '#555' }), [mat4(A.x, A.y - 17, A.z), mat4(B.x, B.y - 17, B.z)]);
  }
  scene.updateMatrixWorld(true);

  return {
    scene, theme: T, terrain: height,
    /** Zmiana pogody i pory dnia w trakcie jazdy. */
    ustaw(o) { if (o.pogoda) { opis = o.pogoda; warunki = POGODY[opis]; } if (o.pora) { pora = o.pora; if (pora === 'zmienna') krok = -1; } nastaw(); }, godzina: () => pora === 'zmienna' ? godzina : null,
    /** Czeka, aż okolica podanych miejsc będzie gotowa; postep({etap, zrobione, razem}) raportuje pobieranie i budowanie kafli. */
    async ready(pts, reach = 520, postep = null) {
      want(pts, reach);
      const kafle = [...shown.values()].filter(t => !t.root), razem = kafle.length; let zrobione = 0;
      postep?.({ etap: 'pobieranie', zrobione, razem });
      await Promise.all(kafle.map(t => Promise.resolve(t.load).catch(() => {}).then(() => postep?.({ etap: 'pobieranie', zrobione: ++zrobione, razem }))));
      zrobione = 0; postep?.({ etap: 'budowanie', zrobione, razem });
      for (const t of kafle) { while (t.steps) advance(t, true); if (t.nowy) pokaz(t); postep?.({ etap: 'budowanie', zrobione: ++zrobione, razem }); if (postep) await new Promise(r => setTimeout(r, 0)); } // oddech dla paska postępu między kaflami
    },
    /** Ustawia słońce i cienie dla jednej kamery; daleka kamera dostaje większy obszar. */
    focus(cam) {
      const c = sun.shadow.camera, floor = height(cam.position.x, cam.position.z), want = Math.min(420, SHADOW + Math.max(0, cam.position.y - floor - 12) * 1.6), half = Math.min(420, SHADOW * 1.25 ** Math.ceil(Math.log(want / SHADOW) / Math.log(1.25) - 1e-6)), d = cam.getWorldDirection(new THREE.Vector3()), k = half * 0.62, u = half * 2 / renderer.shadowSize;
      // Cień przesuwa się o całe piksele swojej siatki, więc jego krawędzie nie drgają podczas jazdy
      const p = new THREE.Vector3(Math.round((cam.position.x + d.x * k) / 14) * 14, 0, Math.round((cam.position.z + d.z * k) / 14) * 14); sun.userData.miejsce = `${p.x},${p.z},${half}`; p.y = height(p.x, p.z); const a = p.dot(side), b = p.dot(top); p.addScaledVector(side, Math.round(a / u) * u - a).addScaledVector(top, Math.round(b / u) * u - b);
      sun.target.position.copy(p); sun.position.copy(p).addScaledVector(dir, 420); sun.target.updateMatrixWorld(); sun.updateMatrixWorld();
      if (c.right !== half) { Object.assign(c, { left: -half, right: half, top: half, bottom: -half }); c.updateProjectionMatrix(); }
      sky.position.copy(cam.position); sky.updateMatrixWorld();
    },
    /** Czy kamera jest pod wodą; przełącza wtedy mgłę, niebo i światło. */
    zanurz(cam) { const p = cam.position, l = tafla(p.x, p.z, p.y), pod = l !== null && p.y < l; zanurzenie.ustaw(cam, pod); return pod; },
    update(t, w, pts) {
      updates.forEach(f => f(t, Math.min(0.1, Math.max(0, t - was)))); stream(pts); przesiej(pts); parkingPB?.userData.oko(pts); label(pts); zwierzeta?.update(t, pts);
      if (ruch) traffic = ruch.update(pts, w.now ?? w.time, [...(w.traffic?.cars ?? []).map(c => ({ x: c.x, y: c.y, z: c.z, a: c.a, v: c.v, len: c.kind.len, wreck: c.wreck })), ...w.cars.map(c => ({ x: c.x, y: c.y, z: c.z, a: c.a, v: c.speed ?? 0, len: 4 * (c.skala ?? 1), player: true }))]);
      if (w.traffic) street?.update(w.traffic.cars, t, T.noc > 0.3, pts);
      trawaPkt.length = 0; for (let i = 0; i < Math.min(2, pts.length); i++) trawaPkt.push(trawaObj[i] ??= { x: 0, z: 0 }), trawaPkt[i].x = pts[i][0], trawaPkt[i].z = pts[i][1];
      grass.step(trawaPkt); props?.update(Math.min(0.1, Math.max(0, t - was))); was = t;
      if (boxes) { w.boxes.forEach((b, i) => boxes.setMatrixAt(i, b.wait > 0 ? zero : mat4(b.x, b.y + 1.9 + Math.sin(t * 2.4 + i) * 0.25, b.z, t * 1.7 + i, 1, 0.5, 0))); boxes.instanceMatrix.needsUpdate = true; }
    },
    kafle: shown, zwolnij: drop, kit, // dla patrolu (tools/patrol)
    props, zawal: e => ruiny?.zawal(e), ruiny, traffic: () => traffic, info: () => ({ ...ruch?.info(), ...props?.info(), kafle: shown.size, gotowe: [...shown.values()].filter(t => t.root).length }),
    dispose() {
      ruiny?.dispose(); grass.dispose(); ruch?.dispose(); props?.dispose(); street?.dispose();
      for (const [k, t] of [...shown]) drop(k, t);
      const zostaja = new Set(materialyKitu(kit)), obrazki = new Set([kit.detail]), bin = [carMat, ...signBin(kit.signs)]; for (const m of zostaja) for (const v of Object.values(m)) if (v?.isTexture) obrazki.add(v);
      scene.traverse(o => { if (o.geometry && !shared.has(o.geometry)) o.geometry.dispose(); bin.push(...[o.material].flat().filter(Boolean)); });
      for (const m of new Set(bin)) if (!zostaja.has(m)) { for (const v of Object.values(m)) if (v?.isTexture && !obrazki.has(v)) v.dispose(); m.dispose(); }
      garbage.forEach(g => g.dispose()); sun.shadow.map?.dispose();
    },
  };
}
