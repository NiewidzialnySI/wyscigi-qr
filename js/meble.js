// Obiekty przy ulicach w prawdziwych miejscach (OpenStreetMap): wiaty, ławki, płoty, billboardy, szlabany, pomniki, kominy.
import { naRynku } from './rynek-dane.js';
import { KROL } from './blanki-dane.js';
import { parkowaFontanna, parkowyPomnik } from './parki-dane.js';
import * as THREE from 'three';
import { KOMIN } from './muzea-dane.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { here } from './meble-dane.js';
import { height } from './miasto.js';
import { FONT, box, canvasTex } from './models.js';

/* ---------- modele ---------- */
const paint = (g, color) => { const q = g.index ? g.toNonIndexed() : g, c = new THREE.Color(color), a = new Float32Array(q.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) a.set([c.r, c.g, c.b], i); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); return q; };
const model = list => mergeGeometries(list.map(([g, c]) => paint(g, c)));
const cyl = (r0, r1, h, y = 0, n = 12, x = 0, z = 0) => new THREE.CylinderGeometry(r1, r0, h, n).translate(x, y + h / 2, z);
const rod = (a, b, r = 0.05) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), 6).translate(0, d.length() / 2, 0); return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(...a); };
const bike = c => { const w = x => new THREE.TorusGeometry(0.62, 0.05, 5, 16).translate(x, 0.67, 0); return [[w(-0.98), '#17181a'], [w(0.98), '#17181a'], [rod([-0.98, 0.67, 0], [-0.2, 0.62, 0]), c], [rod([-0.2, 0.62, 0], [-0.45, 1.6, 0]), c], [rod([-0.4, 1.4, 0], [0.68, 1.5, 0], 0.06), c], [rod([-0.2, 0.62, 0], [0.7, 1.45, 0], 0.06), c], [rod([0.98, 0.67, 0], [0.62, 1.85, 0]), c], [rod([0.62, 1.85, -0.45], [0.62, 1.85, 0.45], 0.045), '#222'], [box(0.5, 0.1, 0.24, -0.47, 1.68, 0), '#1b1b1d'], [cyl(0.16, 0.16, 0.06, 0.6, 10, -0.2), '#8a8f94']]; };
const statue = () => [[box(3.2, 0.5, 3.2, 0, 0.25, 0), '#a8a298'], [box(2.5, 0.4, 2.5, 0, 0.7, 0), '#9a948a'], [box(1.9, 3, 1.9, 0, 2.4, 0), '#b5aea2'], [box(2.3, 0.35, 2.3, 0, 4.05, 0), '#9a948a'], [box(0.05, 0.9, 1.2, 0.97, 2.6, 0), '#5d4a2c'],
  ...[[cyl(0.5, 0.42, 1.8, 4.2, 10, 0, 0), 0], [new THREE.SphereGeometry(0.62, 12, 8).scale(0.8, 1.2, 1.05).translate(0, 6.5, 0), 0], [new THREE.SphereGeometry(0.36, 12, 10).scale(0.95, 1.15, 0.9).translate(0.04, 7.75, 0), 0], [rod([0, 7, 0.6], [0.35, 5.9, 0.85], 0.17), 0], [rod([0, 7, -0.6], [0.75, 6.4, -0.55], 0.17), 0], [rod([0.35, 5.9, 0.85], [0.6, 5.5, 0.55], 0.14), 0], [new THREE.ConeGeometry(0.72, 2.4, 12, 1, true).translate(-0.05, 5.4, 0), 0]].map(([g]) => [g, '#4d5a48'])];
export function mebleKit(std) {
  const solid = std({ vertexColors: true, roughness: 0.62, metalness: 0.15 }), glass = std({ color: '#a9c2cc', transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.2, depthWrite: false, side: THREE.DoubleSide });
  const mesh = (f, rep) => { const t = canvasTex(128, 128, f, { repeat: rep }); return t; };
  const alpha = f => std({ map: mesh(f, [1, 1]), alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.3 });
  const steel = '#3c4147', wood = '#8a5f38', ad = i => canvasTex(512, 256, g => {
    const A = [['#0b7a3b', '#fff', 'ZAKUPY POD DOMEM', 'zawsze blisko'], ['#1d3f8f', '#ffd23f', 'BYDGOSZCZ', 'miasto nad Brdą'], ['#c8261d', '#fff', 'GORĄCA PIZZA', 'dowóz 30 minut'], ['#15161c', '#ffc531', 'WYŚCIGI QR', 'zeskanuj i jedź'], ['#e9e2d0', '#22303a', 'MEBLE NA WYMIAR', 'pomiar gratis'], ['#5c2d91', '#fff', 'NOWE OSIEDLE', 'mieszkania od zaraz']][i];
    const r = g.createLinearGradient(0, 0, 512, 256); r.addColorStop(0, A[0]); r.addColorStop(1, '#0003'); g.fillStyle = A[0]; g.fillRect(0, 0, 512, 256); g.fillStyle = r; g.fillRect(0, 0, 512, 256); g.fillStyle = A[1]; g.globalAlpha = 0.16; g.beginPath(); g.arc(440, 210, 150, 0, 7); g.fill(); g.globalAlpha = 1; g.font = `700 62px ${FONT}`; g.textBaseline = 'middle'; g.fillText(A[2], 28, 104, 456); g.font = `400 36px ${FONT}`; g.fillText(A[3], 30, 170, 440);
  });
  const ads = [0, 1, 2, 3, 4, 5].map(i => std({ map: ad(i), roughness: 0.6 }));
  const posters = canvasTex(1024, 256, g => { const c = ['#c8261d', '#1d3f8f', '#e9e2d0', '#ffc531', '#2f7d59', '#5c2d91', '#d8d2c4', '#15161c']; for (let i = 0; i < 16; i++) { const x = i % 8 * 128, y = i > 7 ? 128 : 0; g.fillStyle = c[(i * 5 + (i >> 3)) % 8]; g.fillRect(x + 2, y + 2, 124, 124); g.fillStyle = i % 3 ? '#ffffffcc' : '#000a'; g.fillRect(x + 14, y + 16, 96, 16); g.fillRect(x + 14, y + 42, 60, 8); g.beginPath(); g.arc(x + 74, y + 88, 24, 0, 7); g.fill(); } });
  const water = std({ color: '#5f8f9c', roughness: 0.08, metalness: 0.35 });
  const K = {
    solid, glass, ads, water, poster: std({ map: posters, roughness: 0.8 }),
    bump: std({ roughness: 0.8, map: canvasTex(64, 256, g => { g.fillStyle = '#8f3328'; g.fillRect(0, 0, 64, 256); g.fillStyle = '#efece2'; for (let y = 0; y < 256; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(26, y + 32); g.lineTo(0, y + 64); g.fill(); g.beginPath(); g.moveTo(64, y); g.lineTo(38, y + 32); g.lineTo(64, y + 64); g.fill(); } }, { repeat: [1, 1] }) }),
    // przęsła: siatka, pręty, żywopłot, mur, bariera
    skin: [
      alpha(g => { g.clearRect(0, 0, 128, 128); g.strokeStyle = '#8b9489'; g.lineWidth = 2.4; for (let i = -128; i < 256; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 128, 128); g.moveTo(i + 128, 0); g.lineTo(i, 128); g.stroke(); } g.fillStyle = '#4f6b52'; g.fillRect(0, 0, 128, 5); g.fillRect(0, 0, 5, 128); g.fillRect(0, 122, 128, 6); }),
      alpha(g => { g.clearRect(0, 0, 128, 128); g.fillStyle = '#33373b'; for (let x = 0; x < 128; x += 9) g.fillRect(x, 6, 3.4, 122); g.fillRect(0, 14, 128, 6); g.fillRect(0, 108, 128, 6); g.fillRect(0, 0, 7, 128); }),
      std({ roughness: 1, map: canvasTex(128, 128, g => { g.fillStyle = '#3f5a2a'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 1500; i++) { const v = 0.5 + Math.random() * 0.75; g.fillStyle = `rgb(${78 * v},${112 * v},${48 * v})`; g.beginPath(); g.ellipse(Math.random() * 128, Math.random() * 128, 3.4, 1.8, Math.random() * 6, 0, 7); g.fill(); } }) }),
      std({ roughness: 0.95, map: canvasTex(128, 128, g => { g.fillStyle = '#b3aca0'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 900; i++) { const v = 130 + Math.random() * 70; g.fillStyle = `rgba(${v},${v * 0.97},${v * 0.9},.4)`; g.fillRect(Math.random() * 128, Math.random() * 128, 4, 3); } g.fillStyle = '#8c867b'; g.fillRect(0, 0, 128, 9); g.fillRect(0, 64, 128, 2); g.fillRect(62, 0, 3, 128); }) }),
      std({ color: '#b5babd', metalness: 0.7, roughness: 0.4 }),
    ],
    span: [new THREE.PlaneGeometry(1, 3.4).translate(0, 1.7, 0), new THREE.PlaneGeometry(1, 3).translate(0, 1.5, 0), box(1.02, 2.6, 1.5, 0, 1.2, 0), box(1, 3.4, 0.4, 0, 1.5, 0), box(1, 0.62, 0.14, 0, 1.25, 0)],
    pale: cyl(0.09, 0.09, 3.5, 0, 6),
    geo: {
      stop: model([...[[-1.6, -4], [-1.6, 4], [-1.6, 0], [1, -4], [1, 4]].map(([x, z]) => [box(0.16, 4.9, 0.16, x, 2.45, z), steel]), [box(3.6, 0.14, 8.8, -0.1, 4.98, 0), '#2b2f34'], [box(3.7, 0.3, 0.12, -0.1, 4.86, 4.4), '#d8261c'], [box(3.7, 0.3, 0.12, -0.1, 4.86, -4.4), '#d8261c'], [box(0.12, 0.3, 8.8, 1.72, 4.86, 0), '#d8261c'], ...[-0.95, -0.7, -0.45].map(x => [box(0.2, 0.08, 4.6, x, 1, -0.8), wood]), ...[-2.6, 1].map(z => [box(0.7, 1, 0.12, -0.7, 0.5, z), steel]), [box(0.1, 1.9, 1.3, -1.45, 2.8, 2.6), '#f1efe8'], [box(0.03, 1.3, 1, -1.38, 2.8, 2.6), '#3a6ea8'], [box(4.4, 0.12, 9.6, 0, 0.05, 0), '#9d9a93']]),
      bench: model([...[0, 0.24, 0.48].map(x => [box(0.19, 0.08, 3, x - 0.25, 0.92, 0), wood]), ...[1.25, 1.55].map((y, i) => [box(0.07, 0.2, 3, -0.45 - i * 0.07, y, 0), wood]), ...[-1.15, 1.15].flatMap(z => [[box(0.8, 0.08, 0.1, 0, 0.84, z), '#2a2d30'], [box(0.09, 0.86, 0.1, 0.3, 0.42, z), '#2a2d30'], [rod([-0.3, 0, z], [-0.52, 1.75, z], 0.05), '#2a2d30']])]),
      bin: model([[cyl(0.36, 0.42, 1.5, 0.15, 14), '#33453a'], [cyl(0.46, 0.46, 0.1, 1.62, 14), '#22282a'], [cyl(0.08, 0.08, 0.3, 0, 8), '#22282a'], [cyl(0.3, 0.3, 0.02, 1.72, 14), '#0c0d0e'], [box(0.02, 0.4, 0.34, 0.41, 0.95, 0), '#c9b458']]),
      hoop: model([[new THREE.TorusGeometry(0.75, 0.055, 6, 12, Math.PI).rotateY(0).translate(0, 0.95, 0), '#b9bec2'], [cyl(0.055, 0.055, 1, 0, 6, -0.75), '#b9bec2'], [cyl(0.055, 0.055, 1, 0, 6, 0.75), '#b9bec2']]),
      bike: model(bike('#c8261d')), bells: model([['#2c5fa8', -2.4], ['#d9b11e', 0], ['#2f7d45', 2.4]].flatMap(([c, z]) => [[new THREE.SphereGeometry(1.1, 16, 10, 0, 6.283, 0, 1.75).scale(1, 1.35, 1).translate(0, 1.55, z), c], [cyl(1.02, 1.08, 0.5, 0, 16, 0, z), '#3a3d40'], [cyl(0.32, 0.32, 0.1, 1.9, 12, 0.92, z).rotateZ(0), '#111'], [new THREE.TorusGeometry(0.2, 0.05, 5, 10).translate(0, 3.15, z), '#888']])),
      board: model([...[-3, 3].map(z => [box(0.35, 9, 0.35, -0.1, 4.5, z), '#54595f']), [box(0.4, 5.4, 10.4, 0, 7.2, 0), '#3a3e43'], [box(0.8, 0.12, 10.2, 0.4, 4.4, 0), '#6b7076'], ...[-3, 0, 3].map(z => [box(1.1, 0.1, 0.1, 0.7, 10.1, z), '#6b7076'])]),
      column: model([[cyl(1.35, 1.35, 0.7, 0, 24), '#6b655c'], [cyl(1.5, 1.35, 0.35, 6.2, 24), '#38403c'], [new THREE.SphereGeometry(1.3, 20, 8, 0, 6.283, 0, 1.57).scale(1, 0.75, 1).translate(0, 6.5, 0), '#465249'], [new THREE.SphereGeometry(0.2, 10, 8).translate(0, 7.6, 0), '#c9a84a']]),
      charger: model([[box(0.7, 3.4, 1, 0, 1.7, 0), '#e8ebec'], [box(0.04, 0.8, 0.7, 0.37, 2.7, 0), '#132030'], [box(0.04, 0.24, 1.01, 0.36, 1.9, 0), '#33a852'], [rod([0.3, 1.7, 0.5], [0.6, 0.5, 0.7], 0.05), '#111'], [rod([0.6, 0.5, 0.7], [0.35, 1.3, 0.55], 0.05), '#111'], [box(1.2, 0.12, 1.5, 0, 0.06, 0), '#8c8f91']]),
      vend: model([[box(1.5, 3.7, 2, 0, 1.85, 0), '#b3231b'], [box(0.05, 2.3, 1.3, 0.76, 2.3, -0.25), '#d9e6ea'], ...[1.5, 2, 2.5, 3].map(y => [box(0.06, 0.28, 1.1, 0.78, y, -0.25), '#e0a030']), [box(0.05, 0.4, 1.3, 0.76, 0.7, -0.25), '#1a1a1a'], [box(0.05, 0.7, 0.3, 0.76, 2.5, 0.72), '#24272a']]),
      post: model([[cyl(0.07, 0.07, 1.4, 0, 8), '#444'], [box(0.7, 1.3, 0.9, 0, 2, 0), '#c8102e'], [box(0.03, 0.08, 0.6, 0.36, 2.4, 0), '#111'], [box(0.03, 0.34, 0.6, 0.36, 1.9, 0), '#f3e7c0']]),
      clock: model([[cyl(0.16, 0.12, 7, 0, 10), '#22262a'], [cyl(0.95, 0.95, 0.5, -0.25, 24).rotateZ(Math.PI / 2).translate(0, 7.7, 0), '#22262a'], [cyl(0.82, 0.82, 0.54, -0.27, 24).rotateZ(Math.PI / 2).translate(0, 7.7, 0), '#f6f3ea'], [box(0.58, 0.55, 0.07, 0, 7.95, 0), '#111'], [box(0.58, 0.07, 0.42, 0, 7.7, 0.2), '#111']]),
      bollard: model([[cyl(0.17, 0.15, 1.7, 0, 10), '#26292c'], [cyl(0.18, 0.18, 0.16, 1.25, 10), '#e9e6da'], [new THREE.SphereGeometry(0.17, 10, 6).translate(0, 1.72, 0), '#26292c']]),
      gate: model([[box(0.7, 2.2, 0.7, 0, 1.1, 0), '#e3a51c'], [box(0.74, 0.3, 0.74, 0, 2.3, 0), '#2a2d30']]), arm: model(Array.from({ length: 10 }, (_, i) => [box(0.14, 0.24, 0.1, 0, 1.95, 0.05 + i * 0.1), i % 2 ? '#f3f0e6' : '#c8261d'])),
      memo0: model(statue()), memo1: model([[box(2.4, 0.6, 2.4, 0, 0.3, 0), '#9a948a'], [box(1.6, 0.6, 1.6, 0, 0.9, 0), '#a8a298'], [box(0.4, 7, 0.4, 0, 4.4, 0), '#5a4330'], [box(0.36, 0.4, 3, 0, 6.3, 0), '#5a4330']]),
      memo2: model([[box(2, 0.5, 2, 0, 0.25, 0), '#a8a298'], [box(1.5, 3.4, 1.5, 0, 2.1, 0), '#ece6d8'], [box(0.1, 1.3, 0.8, 0.75, 2.8, 0), '#3f6f9c'], [new THREE.ConeGeometry(1.5, 1.4, 4).rotateY(0.785).translate(0, 4.5, 0), '#8a4030'], [box(0.08, 0.9, 0.08, 0, 5.5, 0), '#c9a84a'], [box(0.08, 0.08, 0.5, 0, 5.6, 0), '#c9a84a']]),
      memo3: model([[box(2.6, 0.4, 3.6, 0, 0.2, 0), '#9a948a'], [new THREE.DodecahedronGeometry(1.35, 1).scale(0.75, 1.35, 1.05).translate(0, 1.9, 0), '#8d8a84'], [box(0.1, 0.9, 1.3, 0.98, 2, 0), '#4a3a22'], ...[-1.2, -0.6, 0.6, 1.2].map((z, i) => [new THREE.SphereGeometry(0.24, 8, 6).translate(1, 0.55, z), ['#c8261d', '#e9e2d0', '#d9b11e', '#c8261d'][i]])]),
      basin: model([[new THREE.LatheGeometry([[0.98, 0], [1, 0.7], [0.9, 0.7], [0.88, 0.25]].map(p => new THREE.Vector2(...p)), 32), '#b0a99d'], [cyl(0.12, 0.09, 1.3, 0, 12), '#a39c90'], [new THREE.LatheGeometry([[0.05, 1.2], [0.36, 1.42], [0.34, 1.46], [0.05, 1.3]].map(p => new THREE.Vector2(...p)), 24), '#b0a99d']]), pond: new THREE.CircleGeometry(0.93, 32).rotateX(-Math.PI / 2).translate(0, 0.52, 0), jet: new THREE.ConeGeometry(0.11, 1.4, 10, 1, true).rotateX(Math.PI).translate(0, 1.9, 0),
      chimney: model(Array.from({ length: 12 }, (_, i) => [new THREE.CylinderGeometry(1 - (i + 1) * 0.035, 1 - i * 0.035, 1 / 12, 20, 1, i < 11).translate(0, (i + 0.5) / 12, 0), i > 6 ? (i % 2 ? '#c23a2c' : '#ece7dc') : '#a39a8e'])),
      tank: model([[cyl(1, 1, 1, 0, 28), '#d9dbd8'], [new THREE.ConeGeometry(1.02, 0.1, 28).translate(0, 1.05, 0), '#b9bdbc'], [box(0.04, 1, 0.08, 1.01, 0.5, 0), '#7a7f82'], ...[0.33, 0.66].map(y => [new THREE.TorusGeometry(1.005, 0.006, 4, 28).rotateX(Math.PI / 2).translate(0, y, 0), '#8c9194'])]),
      silo: model([[cyl(1, 1, 0.78, 0.12, 20), '#c3c8ca'], [new THREE.ConeGeometry(1.02, 0.12, 20).translate(0, 0.96, 0), '#a5abad'], ...[0, 1, 2, 3].map(i => [box(0.08, 0.14, 0.08, Math.cos(i * 1.57 + 0.78) * 0.9, 0.06, Math.sin(i * 1.57 + 0.78) * 0.9), '#6b7074']), ...[0.3, 0.5, 0.7].map(y => [new THREE.TorusGeometry(1.01, 0.012, 4, 20).rotateX(Math.PI / 2).translate(0, y, 0), '#8c9194'])]),
      tower: model([[cyl(0.55, 0.45, 0.68, 0, 20), '#a3503c'], [cyl(0.5, 0.95, 0.08, 0.66, 20), '#8e4534'], [cyl(0.95, 0.95, 0.17, 0.74, 20), '#b0604a'], [new THREE.ConeGeometry(1.02, 0.12, 20).translate(0, 0.97, 0), '#4d4a46']]),
      lattice: model([...[0, 1, 2].map(i => { const a = i * 2.094, f = k => [Math.cos(a) * k, 0, Math.sin(a) * k]; const p = f(1.4), q = f(0.3); return [rod([p[0], 0, p[2]], [q[0], 1, q[2]], 0.09), '#b8bdc0']; }), ...Array.from({ length: 24 }, (_, i) => { const j = Math.floor(i / 3), a = i % 3 * 2.094, b = a + 2.094 * (j % 2 ? 1 : -1), r0 = 1.4 - j * 0.1375, r1 = 1.4 - (j + 1) * 0.1375; return [rod([Math.cos(a) * r0, j / 8, Math.sin(a) * r0], [Math.cos(b) * r1, (j + 1) / 8, Math.sin(b) * r1], 0.05), j % 2 ? '#c23a2c' : '#e4e2db']; }), ...[0.86, 0.93].map(y => [cyl(0.5, 0.5, 0.03, y, 10), '#e8ebec'])]),
      flag: model([[cyl(0.1, 0.06, 1, 0, 8), '#d5d8da'], [box(0.05, 0.075, 2.6, 0, 0.955, 1.35), '#f3f1ea'], [box(0.05, 0.075, 2.6, 0, 0.88, 1.35), '#c8102e']]),
    },
    face: new THREE.PlaneGeometry(10, 5).rotateY(Math.PI / 2).translate(0.22, 7.2, 0), drum: new THREE.CylinderGeometry(1.3, 1.3, 5.6, 24, 1, true).translate(0, 3.5, 0), pane: model([[box(0.05, 3.6, 7.8, -1.6, 2.7, 0), '#fff'], [box(2.4, 3.6, 0.05, -0.3, 2.7, -4), '#fff']]), slab: box(1.5, 0.22, 1, 0, 0.06, 0), table: box(5, 0.24, 1, 0, 0.06, 0),
  };
  return K;
}
export const mebleShared = k => [...Object.values(k.geo), ...k.span, k.pale, k.face, k.drum, k.pane, k.slab, k.table];
export const mebleBin = k => [k.solid, k.glass, k.water, k.poster, k.bump, ...k.ads, ...k.skin];

const TALL = ['chimney', 'tank', 'silo', 'tower', 'lattice', 'flag'];
/** Dokłada obiekty kafla w czterech ćwiartkach; zwraca grupy do ukrywania z daleka. */
export function* mebleTile(key, t, root, cx, cz, k, { many, mat4, clear, props }, cells) {
  const d = here(key); if (!d) return; const S = 1000, G = k.geo;
  if (props) for (const l of Object.values(d)) for (const p of l) props.forget(p);
  const at = (p, s = 1, up = 0) => mat4(p[0], height(p[0], p[1]) + up, p[1], -p[2], s);
  { // wysokie rzeczy widać z daleka
    const g = new THREE.Group(); g.position.set(-cx, 0, -cz); root.add(g);
    TALL.forEach((n, i) => many(G[n], k.solid, (d.tall ?? []).filter(p => p[2] === i && p[0] !== KOMIN.x).map(p => mat4(p[0], height(p[0], p[1]) - 0.3, p[1], 0, i === 4 || i === 5 ? [1, p[3], 1] : [p[4], p[3], p[4]])), { parent: g }));
  }
  for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const x0 = t.ox + a * S / 2, z0 = t.oz + b * S / 2, inn = p => p[0] >= x0 && p[0] < x0 + S / 2 && p[1] >= z0 && p[1] < z0 + S / 2 && clear(p[0], p[1]), here2 = n => (d[n] ?? []).filter(inn);
    const near = new THREE.Group(), far = new THREE.Group(); for (const [g, lim] of [[near, 260], [far, 480]]) { g.position.set(-cx, 0, -cz); g.userData.at = [x0 + S / 4, z0 + S / 4, S / 4]; g.userData.lim = lim; }
    const put = (geo, mat, list, g = near, mk = p => at(p), o = {}) => { const m = many(geo, mat, list.map(mk), { parent: g, ...o }); if (m) props?.inst(m, list); return m; };
    for (const n of ['bench', 'bin', 'bells', 'charger', 'vend', 'post', 'bollard']) put(G[n], k.solid, here2(n)); for (const n of ['clock', 'column', 'board', 'stop']) put(G[n], k.solid, here2(n), far);
    put(k.pane, k.glass, here2('stop'), near, undefined, { cast: false }); put(k.drum, k.poster, here2('column'), far); { const l = here2('board'); k.ads.forEach((m, i) => put(k.face, m, l.filter(p => Math.abs(Math.round(p[0] + p[1])) % 6 === i), far, undefined, { cast: false })); }
    for (let i = 0; i < 4; i++) put(G['memo' + i], k.solid, here2('memo').filter(p => p[3] === i && !naRynku(p[0], p[1]) && !parkowyPomnik(p[0], p[1]) && Math.hypot(p[0] - KROL[0], p[1] - KROL[1]) > 6), far); // pomnik i studzienkę na Starym Rynku rysuje rynek.js
    { const f = here2('fountain').filter(p => !naRynku(p[0], p[1]) && !parkowaFontanna(p[0], p[1])), s = p => mat4(p[0], height(p[0], p[1]), p[1], 0, [p[2], Math.min(2.2, p[2] * 0.5), p[2]]); put(G.basin, k.solid, f, far, s); put(G.pond, k.water, f, far, s, { cast: false }); put(G.jet, k.glass, f, near, s, { cast: false }); }
    for (const n of ['rack', 'bikes']) { const l = here2(n), m = [], own = []; for (const p of l) for (let i = 0; i < p[3]; i++) { const v = (i - (p[3] - 1) / 2) * 1.4; m.push(mat4(p[0] - Math.sin(p[2]) * v, height(p[0], p[1]), p[1] + Math.cos(p[2]) * v, -p[2])); own.push(p); } props?.inst(many(G.hoop, k.solid, m, { parent: near }), own); const has = m.map((_, i) => n === 'bikes' || i * 7 % 5 < 2); props?.inst(many(G.bike, k.solid, m.filter((_, i) => has[i]), { parent: near, colors: n === 'bikes' ? undefined : ['#fff', '#9fb6d8', '#7a7a80', '#a8d0a0'] }), own.filter((_, i) => has[i])); if (!props) many(G.bike, k.solid, m.filter((_, i) => has[i]), { parent: near }); }
    { const l = here2('gate'); put(G.gate, k.solid, l, near, p => mat4(p[0] + Math.sin(p[2]) * p[3] / 2, height(p[0], p[1]), p[1] - Math.cos(p[2]) * p[3] / 2, -p[2])); put(G.arm, k.solid, l, near, p => mat4(p[0] + Math.sin(p[2]) * p[3] / 2, height(p[0], p[1]), p[1] - Math.cos(p[2]) * p[3] / 2, -p[2], [1, 1, p[3]])); }
    { const l = here2('bump'); for (const w of [0, 1]) many(w ? k.table : k.slab, k.bump, l.filter(p => p[4] === w).map(p => at(p, [1, 1, p[3] - 1])), { parent: near, cast: false }); }
    yield;
    const pan = d.panels.filter(inn), tilt = p => { const c = Math.cos(p[2]) * p[3] / 2, s = Math.sin(p[2]) * p[3] / 2; return Math.atan2(height(p[0] + c, p[1] + s) - height(p[0] - c, p[1] - s), p[3]); };
    for (let i = 0; i < 5; i++) { const l = pan.filter(p => p[4] === i); put(k.span[i], k.skin[i], l, far, p => mat4(p[0], height(p[0], p[1]) - 0.05, p[1], -p[2], [p[3], 1, 1], 0, tilt(p)), { cast: i > 1 }); }
    for (const g of [near, far]) if (g.children.length) { root.add(g); cells.push(g); }
    yield;
  }
}
