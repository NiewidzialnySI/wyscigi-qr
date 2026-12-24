// Proceduralne modele i tekstury. Nic nie jest pobierane z zewnątrz.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const FONT = 'Bahnschrift, "DIN Alternate", "Roboto Condensed", "Arial Narrow", system-ui, sans-serif';

export function rng(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

export function canvasTex(w, h, draw, { repeat, srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  t.anisotropy = 8;
  return t;
}

const szumy = new Map();
/** Bezszwowy szum w odcieniach szarości (kilka oktaw). Ten sam szum idzie na wiele tekstur, więc liczymy go raz; płótna nie wolno zmieniać. */
export function noiseCanvas(size, seed, octaves = 5, contrast = 1) {
  const klucz = [size, seed, octaves, contrast].join(); if (szumy.has(klucz)) return szumy.get(klucz);
  const r = rng(seed), out = new Float32Array(size * size), I = new Int32Array(size), J = new Int32Array(size), U = new Float64Array(size);
  let amp = 1, sum = 0;
  for (let o = 0, cells = 8; o < octaves; o++, cells *= 2, amp *= 0.6) {
    const g = Float32Array.from({ length: cells * cells }, r); sum += amp;
    for (let x = 0; x < size; x++) { const f = (x / size) * cells, i = f | 0, u = f - i; I[x] = i; J[x] = (i + 1) % cells; U[x] = u * u * (3 - 2 * u); }
    for (let y = 0, k = 0; y < size; y++) {
      const v = U[y], w0 = I[y] * cells, w1 = J[y] * cells;
      for (let x = 0; x < size; x++, k++) { const u = U[x], a = g[w0 + I[x]], b = g[w0 + J[x]], c = g[w1 + I[x]], d = g[w1 + J[x]]; out[k] += amp * (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v); }
    }
  }
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const ctx = cv.getContext('2d'), im = ctx.createImageData(size, size);
  for (let i = 0; i < out.length; i++) {
    const v = Math.max(0, Math.min(255, ((out[i] / sum - 0.5) * contrast * 2 + 0.5) * 255));
    im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(im, 0, 0); szumy.set(klucz, cv);
  return cv;
}

const move = (g, x, y, z) => g.translate(x, y, z);
export const box = (w, h, d, x = 0, y = 0, z = 0) => move(new THREE.BoxGeometry(w, h, d), x, y, z);
/** Skleja geometrie w jedną; userData.parts pamięta, które wierzchołki należą do której części. */
export const merge = list => {
  const parts = []; let at = 0;
  const g = mergeGeometries(list.map(src => {
    const n = src.index ? src.toNonIndexed() : src;
    for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k);
    parts.push({ name: src.name, start: at, end: at += n.attributes.position.count });
    return n;
  }));
  g.userData.parts = parts;
  return g;
};

function extrude(shape, width, bevel, lo) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: lo ? 1 : 4, curveSegments: lo ? 5 : 14 });
  return move(g, 0, 0, -(width / 2 - bevel));
}

const tag = (name, ...list) => list.map(g => { g.name = name; return g; });
const both = f => [f(1), f(-1)];
/** Pręt między dwoma punktami. */
function rod(p, q, r, seg = 8) {
  const a = new THREE.Vector3(...p), d = new THREE.Vector3(...q).sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
  return move(g, a.x + d.x / 2, a.y + d.y / 2, a.z + d.z / 2);
}

const cache = {};
/** Geometria auta wspólna dla autek RC i (powiększona) dla zaparkowanych aut. Przód w stronę +x. */
export function carParts(lo = false) { // lo: lekka wersja dla dziesiątek aut w tle
  if (cache[lo]) return cache[lo];
  const X = 1.08, R = 0.42, hi = list => (lo ? [] : list);
  const rbox = (w, h, d, x, y, z, r = 0.02) => move(lo ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 2, r), x, y, z);

  // Karoseria: profil z boku z wyciętymi nadkolami
  const s = new THREE.Shape(), arch = 0.368;
  s.moveTo(-1.74, 0.24); s.lineTo(-1.84, 0.6); s.lineTo(-1.82, 0.94); s.quadraticCurveTo(-1.8, 1.05, -1.62, 1.06);
  s.lineTo(-0.95, 1.08); s.lineTo(0.6, 1.06); s.lineTo(1.3, 0.97); s.quadraticCurveTo(1.74, 0.9, 1.8, 0.62); s.lineTo(1.8, 0.34); s.lineTo(1.72, 0.24);
  s.lineTo(X + 0.4665, 0.24); s.absarc(X, R, 0.5, -arch, Math.PI + arch, false);
  s.lineTo(-X + 0.4665, 0.24); s.absarc(-X, R, 0.5, -arch, Math.PI + arch, false); s.closePath();

  // Szyby zwężają się ku górze
  const cab = new THREE.Shape(); cab.moveTo(-1.12, 1.04); cab.lineTo(-0.66, 1.46); cab.lineTo(0.1, 1.46); cab.lineTo(0.74, 1.03); cab.closePath();
  const glass = extrude(cab, 1.34, 0.03, lo), gp = glass.attributes.position, side = y => 0.67 * (1 - (y - 1.04) * 0.36);
  for (let i = 0; i < gp.count; i++) gp.setZ(i, gp.getZ(i) * side(gp.getY(i)) / 0.67);
  glass.computeVertexNormals();
  const pillar = (x0, x1) => both(z => rod([x0, 1.05, z * (side(1.05) - 0.015)], [x1, 1.455, z * (side(1.455) - 0.015)], 0.034));

  // Poszerzenie nadkola: pasek nad kołem
  const flare = x => both(z => {
    const f = new THREE.Shape(); f.absarc(0, 0, 0.575, -0.3, Math.PI + 0.3, false); f.absarc(0, 0, 0.49, Math.PI + 0.3, -0.3, true); f.closePath();
    return move(new THREE.ExtrudeGeometry(f, { depth: 0.2, bevelEnabled: !lo, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2, curveSegments: lo ? 8 : 24 }), x, R, z * 0.86 - 0.1);
  });

  // Koło: oś wzdłuż z, środek w punkcie 0
  const lathe = pts => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), lo ? 14 : 36).rotateX(Math.PI / 2);
  const around = (n, make) => Array.from({ length: n }, (_, i) => make(i).rotateZ(i / n * Math.PI * 2));
  const tyre = lathe([[0.27, -0.15], [0.35, -0.165], [0.385, -0.145], [0.4, -0.1], [0.4, 0.1], [0.385, 0.145], [0.35, 0.165], [0.27, 0.15]]);
  const knobs = around(20, i => move(new THREE.BoxGeometry(0.045, 0.075, 0.15).rotateX(i % 2 ? 0.35 : -0.35), 0.4, 0, i % 2 ? 0.075 : -0.075));
  const rim = both(z => lathe(z > 0 ? [[0.215, 0.09], [0.235, 0.14], [0.262, 0.165], [0.28, 0.16], [0.28, 0.12]] : [[0.28, -0.12], [0.28, -0.16], [0.262, -0.165], [0.235, -0.14], [0.215, -0.09]]));
  const spokes = both(z => around(lo ? 5 : 10, i => move(new THREE.BoxGeometry(0.2, 0.032, 0.03).rotateZ(lo ? 0 : i % 2 ? 0.16 : -0.16), 0.14, 0, z * 0.125))).flat();
  const nut = both(z => move(new THREE.CylinderGeometry(0.05, 0.06, 0.05, 6).rotateX(Math.PI / 2), 0, 0, z * 0.145));

  const spring = (x, z) => Array.from({ length: 6 }, (_, i) => move(new THREE.TorusGeometry(0.05, 0.011, 6, 14).rotateX(Math.PI / 2), x, 0.5 + i * 0.045, z * 0.53));
  const axle = f => [X, -X].flatMap(x => both(z => f(x, z))).flat();

  return cache[lo] = {
    paint: merge([
      ...tag('karoseria', extrude(s, 1.62, 0.07, lo)),
      ...tag('dach', rbox(0.84, 0.05, 1.12, -0.28, 1.475, 0)),
      ...tag('słupki szyb', ...pillar(0.72, 0.1), ...pillar(-1.1, -0.66), ...hi(pillar(-0.3, -0.3))),
      ...hi(tag('lusterka', ...both(z => rbox(0.1, 0.09, 0.17, 0.52, 1.15, z * 0.76)))),
      ...tag('spojler', rbox(0.36, 0.035, 1.62, -1.66, 1.5, 0)),
    ]),
    glass: merge(tag('szyby', glass)),
    dark: merge([
      ...tag('podwozie', box(3, 0.62, 0.86, 0, 0.55, 0)),
      ...tag('nadkola', ...flare(X), ...flare(-X)),
      ...tag('mocowanie spojlera', ...both(z => box(0.2, 0.44, 0.035, -1.64, 1.27, z * 0.5))),
      ...tag('boki spojlera', ...both(z => rbox(0.44, 0.2, 0.03, -1.66, 1.5, z * 0.82, 0.01))),
      ...tag('przedni zderzak', rbox(0.3, 0.05, 1.6, 1.78, 0.23, 0), rbox(0.08, 0.17, 0.9, 1.79, 0.44, 0)),
      ...tag('progi', ...both(z => rbox(1.14, 0.09, 0.1, 0, 0.25, z * 0.82))),
      ...tag('tylny dyfuzor', rbox(0.2, 0.16, 1.3, -1.79, 0.3, 0)),
      ...hi([
        ...tag('tylny dyfuzor', ...[-0.45, -0.15, 0.15, 0.45].map(z => box(0.22, 0.17, 0.025, -1.88, 0.27, z))),
        ...tag('wlot na masce', rbox(0.34, 0.08, 0.42, 0.98, 1.035, 0)),
        ...tag('linie drzwi', ...both(z => [box(0.014, 0.66, 0.01, 0.46, 0.68, z * 0.808), box(0.014, 0.66, 0.01, -0.44, 0.68, z * 0.808)]).flat()),
        ...tag('klamki', ...both(z => rbox(0.14, 0.03, 0.03, -0.3, 0.9, z * 0.815, 0.01))),
        ...tag('belka świateł', rbox(0.1, 0.1, 0.86, 0.06, 1.55, 0)),
        ...tag('wycieraczka', rod([0.7, 1.09, 0.1], [0.46, 1.25, 0.42], 0.01, 5)),
      ]),
    ]),
    trim: merge([
      ...tag('pasy', ...both(z => box(0.72, 0.012, 0.16, 0, 0, 0).rotateZ(-0.128).translate(0.95, 1.018, z * 0.32)), ...both(z => box(0.62, 0.012, 0.16, -1.3, 1.072, z * 0.32))),
      ...tag('pas boczny', ...both(z => box(1.1, 0.09, 0.008, 0, 0.5, z * 0.811))),
    ]),
    head: merge([
      ...tag('przednie światła', ...both(z => rbox(0.12, 0.12, 0.34, 1.745, 0.73, z * 0.56))),
      ...hi(tag('belka świateł', ...[-0.3, -0.1, 0.1, 0.3].map(z => move(new THREE.CylinderGeometry(0.038, 0.038, 0.02, 14).rotateZ(Math.PI / 2), 0.115, 1.55, z)))),
    ]),
    tail: merge(tag('tylne światła', ...both(z => rbox(0.05, 0.11, 0.46, -1.835, 0.8, z * 0.5)), box(0.03, 0.03, 0.6, -1.84, 0.8, 0))),
    metal: merge([
      ...tag('wydech', ...both(z => move(lathe([[0.045, -0.14], [0.07, -0.14], [0.07, 0.14], [0.045, 0.14]]).rotateY(Math.PI / 2), -1.84, 0.4, z * 0.4))),
      ...tag('wahacze', ...axle((x, z) => [rod([x - 0.14, 0.36, z * 0.42], [x, 0.38, z * 0.7], 0.022), rod([x + 0.14, 0.36, z * 0.42], [x, 0.38, z * 0.7], 0.022)])),
      ...tag('sprężyny', ...axle(spring)),
    ]),
    tyre: merge([...tag('opona', tyre), ...hi(tag('bieżnik', ...knobs)), ...tag('środek felgi', new THREE.CylinderGeometry(0.275, 0.275, 0.03, lo ? 14 : 28).rotateX(Math.PI / 2))]),
    hub: merge([...tag('felga', ...rim, ...spokes), ...tag('nakrętka koła', ...nut), ...hi(tag('tarcza hamulca', ...both(z => move(new THREE.CylinderGeometry(0.18, 0.18, 0.015, 28).rotateX(Math.PI / 2), 0, 0, z * 0.035))))]),
    caliper: merge(tag('zacisk hamulca', ...both(z => rbox(0.08, 0.17, 0.05, -0.17, 0, z * 0.07, 0.015)))),
    wheels: [[X, 0.84], [X, -0.84], [-X, 0.84], [-X, -0.84]],
  };
}

export function palmGeometry(seed = 3) {
  const r = rng(seed), pts = [], H = 74;
  for (let i = 0; i <= 6; i++) pts.push(new THREE.Vector3(Math.sin((i / 6) * 1.3) * 7, (i / 6) * H, 0));
  const curve = new THREE.CatmullRomCurve3(pts);
  const trunk = new THREE.TubeGeometry(curve, 16, 1.5, 7);
  const pos = trunk.attributes.position;
  for (let i = 0; i < pos.count; i++) { // grubszy pień u dołu
    const c = curve.getPoint(Math.min(1, Math.max(0, pos.getY(i) / H))), k = 1.6 - pos.getY(i) / H * 0.85;
    pos.setX(i, c.x + (pos.getX(i) - c.x) * k); pos.setZ(i, pos.getZ(i) * k);
  }
  trunk.computeVertexNormals();
  const top = pts[6], leaves = [];
  for (let i = 0; i < 17; i++) {
    const len = 26 + r() * 7, w = 8, seg = 6, v = [], uv = [], idx = [], up = 0.2 + r() * 0.85, az = (i / 17) * Math.PI * 2 + r() * 0.3;
    for (let k = 0; k <= seg; k++) {
      const t = k / seg, x = t * len * 0.88, y = Math.sin(t * 1.5) * up * 11 - t * t * (15 + 8 * (1 - up));
      for (const [q, vv] of [[-1, 0], [0, 0.5], [1, 1]]) { v.push(x, y - Math.abs(q) * 1.6, q * w * 0.5); uv.push(t, vv); }
      if (k < seg) for (const q of [0, 1]) { const a = k * 3 + q; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    g.rotateY(az); g.translate(top.x, top.y, top.z); g.computeVertexNormals(); leaves.push(g);
  }
  return { trunk, leaves: merge(leaves) };
}

export const palmLeafTex = () => canvasTex(256, 128, (g, w, h) => {
  g.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const x = (i / 46) * w, l = Math.sin(Math.min(1, i / 46 + 0.16) * Math.PI) * 60 + 6;
    for (const s of [-1, 1]) {
      g.strokeStyle = `hsl(${92 + (i % 5) * 4} 42% ${24 + (i % 4) * 4}%)`; g.lineWidth = 4.2;
      g.beginPath(); g.moveTo(x, h / 2); g.quadraticCurveTo(x + 14, h / 2 + s * l * 0.5, x + 24, h / 2 + s * l); g.stroke();
    }
  }
  g.strokeStyle = '#8a8a4a'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w - 6, h / 2); g.stroke();
});

export function rockGeometry(seed, detail = 3, flat = 0.75) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, r = rng(seed);
  const waves = Array.from({ length: 7 }, () => [r() * 4 - 2, r() * 4 - 2, r() * 4 - 2, r() * 6, 0.04 + r() * 0.1]);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    let k = 1; for (const [a, b, c, d, e] of waves) k += Math.sin(a * x * 2 + b * y * 2 + c * z * 2 + d) * e;
    p.setXYZ(i, x * k, y * k * flat, z * k);
  }
  g.computeVertexNormals();
  return g;
}

export function mesaGeometry(seed) {
  const g = new THREE.CylinderGeometry(0.62, 1, 1, 56, 22, false), p = g.attributes.position, col = [], r = rng(seed);
  const ph = Array.from({ length: 6 }, () => r() * 6.28), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i) + 0.5, z = p.getZ(i), a = Math.atan2(z, x), rad = Math.hypot(x, z);
    const wob = 1 + 0.14 * Math.sin(a * 2 + ph[0]) + 0.09 * Math.sin(a * 5 + ph[1]) + 0.05 * Math.sin(a * 11 + ph[2] + y * 2) + 0.03 * Math.sin(a * 23 + ph[3]);
    const ledge = 1 - 0.07 * Math.floor(y * 5) / 5 + 0.03 * Math.sin(y * 40);
    const talus = y < 0.3 ? 1 + (0.3 - y) * 1.6 : 1;
    if (rad > 0.02) { p.setX(i, Math.cos(a) * rad * wob * ledge * talus); p.setZ(i, Math.sin(a) * rad * wob * ledge * talus); }
    const band = Math.sin(y * 34 + ph[4]) * 0.5 + Math.sin(y * 13 + ph[5]) * 0.5;
    c.setHSL(0.052 + band * 0.012, 0.52, 0.4 + band * 0.09); col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.translate(0, 0.5, 0); g.computeVertexNormals();
  return g;
}

export function cactusGeometry() {
  const cyl = (r, h, x, y, z) => { const g = new THREE.CapsuleGeometry(r, h, 5, 14); return g.translate(x, y, z); };
  const elbow = (x, y, s) => new THREE.TorusGeometry(4.2, 1.8, 8, 8, Math.PI / 2).rotateZ(s > 0 ? -Math.PI / 2 : Math.PI).translate(x, y, 0);
  return merge([cyl(2.9, 36, 0, 19, 0), elbow(4, 22, 1), cyl(1.8, 11, 8.2, 28, 0), elbow(-4, 16, -1), cyl(1.8, 8, -8.2, 21, 0)]);
}

/** Elewacja budynku: mapa koloru i świecących okien. */
export function facade(seed, base, { floors = 4, cols = 6, lit = 0.35, shop = true } = {}) {
  const r = rng(seed), W = 512, H = 512, cells = [];
  for (let f = 0; f < floors; f++) for (let c = 0; c < cols; c++) cells.push([c, f, r() < lit, r()]);
  const fh = H / (floors + (shop ? 1 : 0.2)), cw = W / cols;
  const names = ['KEBAB U ZDZICHA', 'LOMBARD FART', 'PĄCZKI 24H', 'AUTO-MYJNIA', 'SIŁOWNIA BYK', 'NITRO COLA', 'WULKANIZACJA'];
  const name = names[seed % names.length], neon = ['#ff4fa0', '#35e0ff', '#ffc531', '#7dff6a'][seed % 4];
  const paint = glow => (g) => {
    g.fillStyle = glow ? '#000' : base; g.fillRect(0, 0, W, H);
    if (!glow) {
      for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.05})`; g.fillRect(r() * W, r() * H, 3 + r() * 20, 2 + r() * 50); }
      g.fillStyle = 'rgba(255,255,255,.14)'; for (let f = 0; f <= floors; f++) g.fillRect(0, f * fh, W, 6);
    }
    for (const [c, f, on, v] of cells) {
      const x = c * cw + cw * 0.2, y = f * fh + fh * 0.24, w = cw * 0.6, h = fh * 0.55;
      if (glow) { if (on) { g.fillStyle = `hsl(${32 + v * 16} 85% ${42 + v * 22}%)`; g.fillRect(x, y, w, h); } continue; }
      g.fillStyle = '#ffffff50'; g.fillRect(x - 4, y - 4, w + 8, h + 8);
      const gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, on ? '#ffd9a0' : '#5d7487'); gr.addColorStop(1, on ? '#c98b4a' : '#202a36');
      g.fillStyle = gr; g.fillRect(x, y, w, h);
      g.fillStyle = '#00000055'; g.fillRect(x + w / 2 - 1.5, y, 3, h);
    }
    if (shop) {
      const y = floors * fh;
      if (!glow) { g.fillStyle = '#1d1f27'; g.fillRect(0, y, W, fh); }
      g.fillStyle = glow ? '#a8703a' : '#e9c28a'; for (let i = 0; i < 4; i++) g.fillRect(16 + i * 124, y + fh * 0.46, 108, fh * 0.44);
      g.font = `700 ${fh * 0.34}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = neon; g.fillText(name, W / 2, y + fh * 0.25, W - 30);
    }
  };
  return { map: canvasTex(W, H, paint(false)), emissiveMap: canvasTex(W, H, paint(true)) };
}

export const billboardTex = i => canvasTex(1024, 512, (g, w, h) => {
  const ads = [
    ['#e8412f', '#ffd23e', 'NITRO COLA', 'Kopie mocniej niż wtyczka'],
    ['#101a3a', '#38e1ff', 'RADIO GLEBA 98.7', 'Gramy, aż padnie bateria'],
    ['#f2b632', '#1f1a12', 'U ZDZICHA', 'Opony, kebab, porady życiowe'],
    ['#1d6b4f', '#f5efd8', 'BANK SŁOIK', 'Twoje oszczędności pod zakrętką'],
  ];
  const [bg, fg, a, b] = ads[i % ads.length];
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = fg; g.globalAlpha = 0.16; g.beginPath(); g.moveTo(w * 0.62, 0); g.lineTo(w, 0); g.lineTo(w, h); g.lineTo(w * 0.4, h); g.fill(); g.globalAlpha = 1;
  g.textBaseline = 'middle'; g.font = `700 150px ${FONT}`; g.fillText(a, 50, h * 0.42, w - 100);
  g.font = `400 62px ${FONT}`; g.fillText(b, 54, h * 0.7, w - 108);
});
