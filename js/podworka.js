// Modele i rysowanie cmentarzy, placów zabaw, boisk, działek i podwórek.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { height } from './miasto.js';
import { box } from './models.js';
import { podworka } from './podworka-dane.js';

const paint = (g, color) => { const q = g.index ? g.toNonIndexed() : g, c = new THREE.Color(color), a = new Float32Array(q.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) a.set([c.r, c.g, c.b], i); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); return q; };
const model = list => mergeGeometries(list.map(([g, c]) => paint(g, c)));
const cyl = (r0, r1, h, y = 0, n = 10, x = 0, z = 0) => new THREE.CylinderGeometry(r1, r0, h, n).translate(x, y + h / 2, z);
const rod = (a, b, r = 0.07) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), 6).translate(0, d.length() / 2, 0); return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(...a); };
const ball = (r, x, y, z, n = 8) => new THREE.SphereGeometry(r, n, 6).translate(x, y, z);
const W = '#ffffff'; // biały bierze kolor instancji
const znicz = (x, z, c, y = 0.75) => [[cyl(0.12, 0.12, 0.3, y, 6, x, z), c], [new THREE.ConeGeometry(0.13, 0.12, 6).translate(x, y + 0.36, z), '#c9a84a']];
const kwiaty = (x, z, c, y = 0.75) => [[cyl(0.1, 0.16, 0.3, y, 6, x, z), '#3a3a3c'], ...[[0, 0], [0.16, 0.08], [-0.13, 0.12], [0.02, -0.16]].map(([a, b], i) => [new THREE.IcosahedronGeometry(0.15, 0).translate(x + a, y + 0.45 + i * 0.04, z + b), i % 2 ? c : '#f1ece0'])];
// Grób: wzdłuż rzędu 2,3 jednostki, w głąb 4. Tablica stoi na końcu -z.
const plyta = (h = 0.6) => [[box(2.3, h * 0.6, 4.1, 0, h * 0.3, 0), '#9b978f'], [box(2, 0.22, 3.7, 0, h * 0.6 + 0.11, 0), W]];
const hustawka = (n, w) => [...[-w, w].flatMap(x => [[rod([x, 0, -1.4], [x, 4.6, 0], 0.09), '#2f6fb0'], [rod([x, 0, 1.4], [x, 4.6, 0], 0.09), '#2f6fb0']]), [rod([-w, 4.6, 0], [w, 4.6, 0], 0.1), '#d9a92a'], ...Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * 2.2).flatMap(x => [[rod([x - 0.4, 4.6, 0], [x - 0.4, 1, 0.25], 0.03), '#777'], [rod([x + 0.4, 4.6, 0], [x + 0.4, 1, 0.25], 0.03), '#777'], [box(1, 0.1, 0.5, x, 0.98, 0.25), '#1e1e20']])];
const grzadki = (cols, seed) => Array.from({ length: 4 }, (_, i) => [[box(6.4, 0.3, 1.1, 0, 0.12, (i - 1.5) * 1.8), '#5b4531'], ...Array.from({ length: 9 }, (_, j) => [new THREE.IcosahedronGeometry(0.26 + ((i * 7 + j * 3 + seed) % 5) * 0.04, 0).translate((j - 4) * 0.7, 0.42, (i - 1.5) * 1.8), cols[(i + (j % 4 === seed % 4 ? 1 : 0)) % cols.length]])]).flat();

export function podworkaKit(std) {
  const solid = std({ vertexColors: true, roughness: 0.6, metalness: 0.05, side: THREE.DoubleSide }), granit = std({ vertexColors: true, roughness: 0.22, metalness: 0.1 }), glass = std({ color: '#cfe3e6', transparent: true, opacity: 0.35, roughness: 0.06, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide }), woda = std({ color: '#4fb4d8', roughness: 0.05, metalness: 0.15 });
  const siatka = std({ color: '#e8e8e4', transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide });
  const G = {
    // blisko: cztery rodzaje nagrobków, mogiła wojenna, stary nagrobek
    grob: [
      model([...plyta(), [box(1.7, 1.7, 0.3, 0, 1.4, -1.6), W], [box(1.2, 0.07, 0.02, 0, 1.75, -1.44), '#d8b24a'], [box(1, 0.07, 0.02, 0, 1.5, -1.44), '#d8b24a'], [box(0.7, 0.05, 0.02, 0, 1.25, -1.44), '#d8b24a'], ...kwiaty(-0.55, -1.1, '#c8261d', 0.58), ...znicz(0.5, -1.1, '#b3231b', 0.58), ...znicz(0.75, -0.75, '#e0a030', 0.58)]),
      model([...plyta(), [box(1.1, 0.4, 0.4, 0, 0.75, -1.6), W], [box(0.24, 2.2, 0.22, 0, 1.9, -1.6), W], [box(1.2, 0.24, 0.22, 0, 2.3, -1.6), W], [box(0.8, 0.5, 0.06, 0, 0.75, -1.38), '#e6e2d6'], ...kwiaty(0.55, -1, '#e9b7c6', 0.58), ...znicz(-0.55, -1, '#b3231b', 0.58), ...znicz(0, 0.6, '#f0ede0', 0.58)]),
      model([...plyta(), [box(0.75, 2.1, 0.28, -0.5, 1.6, -1.6), W], [box(0.75, 1.5, 0.28, 0.45, 1.3, -1.6), W], [box(0.5, 0.06, 0.02, -0.5, 1.9, -1.45), '#d9d6cc'], [box(0.5, 0.06, 0.02, 0.45, 1.6, -1.45), '#d9d6cc'], [ball(0.3, 0, 0.75, 0.5, 6), '#4d7a3a'], ...kwiaty(0, -1, '#e0a030', 0.58), ...znicz(0.7, -0.6, '#b3231b', 0.58)]),
      model([[box(2.3, 0.5, 4.1, 0, 0.25, 0), '#a8a399'], [box(1.8, 0.1, 3.4, 0, 0.52, 0), '#4c3b2a'], ...[[-0.5, -0.6], [0.45, -0.2], [-0.3, 0.6], [0.5, 1.1], [0, 0.2], [-0.6, 1.3]].map(([x, z], i) => [ball(0.27, x, 0.66, z, 6), i % 3 === 0 ? '#c86a8a' : i % 3 === 1 ? '#5c8a40' : '#d9b11e']), [box(1.3, 1.4, 0.3, 0, 1.1, -1.7), W], [box(0.16, 0.9, 0.16, 0, 2.2, -1.7), W], [box(0.6, 0.16, 0.16, 0, 2.3, -1.7), W], ...znicz(0.6, -1.2, '#b3231b', 0.56)]),
    ],
    mogila: model([[box(1.7, 0.3, 2.6, 0, 0.15, 0.6), '#8f8b82'], [box(0.3, 2.5, 0.28, 0, 1.25, -0.9), '#d5d1c5'], [box(1.4, 0.3, 0.28, 0, 1.85, -0.9), '#d5d1c5'], [box(0.7, 0.4, 0.05, 0, 0.8, -0.73), '#3a3a3c'], ...znicz(0.45, 0, '#b3231b', 0.3)]),
    stary: model([[box(1.9, 0.35, 3.2, 0, 0.12, 0).rotateZ(0.05), '#7f8373'], [box(1.2, 1.5, 0.4, 0, 0.8, -1.4).rotateX(-0.12), '#878a7b'], [box(0.2, 0.7, 0.18, 0.05, 1.8, -1.5).rotateX(-0.12), '#5d5f55']]),
    // z daleka: sama płyta i tablica
    dal: model([[box(2.2, 0.5, 4, 0, 0.25, 0), '#c4c0b6'], [box(1.6, 1.6, 0.3, 0, 1.3, -1.6), W]]),
    krzyz: model([[box(4.4, 0.5, 4.4, 0, 0.25, 0), '#a8a298'], [box(3, 0.6, 3, 0, 0.8, 0), '#9a948a'], [box(0.75, 11, 0.6, 0, 6.4, 0), '#4b3524'], [box(4.6, 0.75, 0.6, 0, 9, 0), '#4b3524'], ...[[-1, 1.7], [-0.4, 1.9], [0.3, 1.75], [0.9, 1.9], [1.4, 1.6]].flatMap(([x, z], i) => znicz(x, z, i % 2 ? '#e0a030' : '#b3231b', 0.5)), ...kwiaty(0, 1.2, '#c8261d', 1.1)]),
    slupek: model([[box(1.3, 5, 1.3, 0, 2.5, 0), '#b3aca0'], [box(1.7, 0.35, 1.7, 0, 5.1, 0), '#8c867b'], [box(0.14, 1, 0.14, 0, 5.8, 0), '#3a3a3c'], [box(0.6, 0.14, 0.14, 0, 5.95, 0), '#3a3a3c']]),
    trzepak: model([...[-1.7, 1.7].map(x => [cyl(0.1, 0.1, 3.9, 0, 8, x), '#4c7a55']), [rod([-1.7, 3.9, 0], [1.7, 3.9, 0], 0.1), '#4c7a55'], [rod([-1.7, 2.5, 0], [1.7, 2.5, 0], 0.09), '#4c7a55'], [box(2, 1.9, 0.08, 0.3, 3, 0.1), '#8a2f2a'], [box(1.6, 1.5, 0.09, 0.3, 3, 0.1), '#c9a86a'], [box(5, 0.08, 2.6, 0, 0.04, 0), '#a49e92']]),
    smietnik: model([[box(5.6, 0.14, 3.4, 0, 0.07, 0), '#9c978d'], ...[-2.6, 0, 2.6].flatMap(x => [-1.5, 1.5].map(z => [box(0.14, 4, 0.14, x, 2, z), '#4a4e52'])), [box(5.9, 0.16, 3.8, 0, 4.05, 0), '#5a4a3a'], [box(5.3, 2.4, 0.1, 0, 1.5, -1.5), '#8a6a45'], ...[[-1.8, '#2b2e30'], [-0.6, '#d9b11e'], [0.6, '#2c5fa8'], [1.8, '#2f7d45']].flatMap(([x, c]) => [[box(1.05, 1.7, 1.2, x, 1.2, 0), c], [box(1.12, 0.14, 1.3, x, 2.12, 0), '#1c1e20']])]),
    sznury: model([...[-2.6, 2.6].flatMap(x => [[cyl(0.09, 0.09, 3.6, 0, 8, x), '#8f9498'], [rod([x, 3.5, -0.9], [x, 3.5, 0.9]), '#8f9498']]), ...[-0.8, 0, 0.8].map(z => [rod([-2.6, 3.52, z], [2.6, 3.52, z], 0.02), '#ddd']), [box(1.3, 1.5, 0.04, -1.5, 2.75, -0.8), '#f3f1ea'], [box(1, 1.1, 0.04, 0.1, 2.95, -0.8), '#4f7fb5'], [box(0.8, 1.6, 0.04, 1.6, 2.7, -0.8), '#c86a6a'], [box(1.8, 1.7, 0.04, -0.9, 2.65, 0.8), '#e6d9b0'], [box(0.7, 1, 0.04, 1.4, 3, 0.8), '#3c3f45']]),
    lawka: model([[box(0.9, 0.12, 3, 0, 0.9, 0), '#8a5f38'], [box(0.1, 0.7, 3, -0.45, 1.5, 0), '#8a5f38'], [box(0.8, 0.85, 0.3, 0, 0.42, -1.1), '#a49e92'], [box(0.8, 0.85, 0.3, 0, 0.42, 1.1), '#a49e92']]),
    rowery: model([[box(4.4, 0.08, 2.4, 0, 0.04, 0), '#a49e92'], ...[-1.6, -0.8, 0, 0.8, 1.6].map(x => [new THREE.TorusGeometry(0.62, 0.05, 5, 10, Math.PI).rotateY(1.57).translate(x, 0.75, 0), '#b9bec2']), ...[[-1.4, '#c8261d'], [0.3, '#2c5fa8'], [1.3, '#3a3d40']].flatMap(([x, c]) => [[new THREE.TorusGeometry(0.62, 0.06, 5, 14).rotateY(1.57).translate(x, 0.7, -0.95), '#17181a'], [new THREE.TorusGeometry(0.62, 0.06, 5, 14).rotateY(1.57).translate(x, 0.7, 0.95), '#17181a'], [rod([x, 0.7, -0.95], [x, 1.45, -0.3], 0.06), c], [rod([x, 0.7, 0.9], [x, 1.6, 0.6], 0.06), c], [rod([x, 1.45, -0.3], [x, 1.4, 0.65], 0.06), c], [box(0.24, 0.1, 0.5, x, 1.65, -0.35), '#1c1e20']])]),
    komorka: model([[box(4, 4, 3.4, 0, 2, 0), W], [box(4.5, 0.18, 4, 0, 4.15, 0).rotateX(0.07), '#54514c'], [box(1.5, 3, 0.08, -0.6, 1.5, 1.73), '#5a4330'], [box(0.9, 0.8, 0.06, 1.1, 2.4, 1.73), '#26323a']]),
    kwietnik: model([[cyl(0.75, 0.95, 0.8, 0, 12), '#a8a298'], [cyl(0.84, 0.84, 0.05, 0.76, 12), '#4c3b2a'], ...[0, 1, 2, 3, 4, 5].map(i => [ball(0.28, Math.cos(i * 1.05) * 0.5, 1, Math.sin(i * 1.05) * 0.5, 6), ['#c8261d', '#5c8a40', '#e0a030', '#e9b7c6', '#5c8a40', '#8a5fb0'][i]]), [ball(0.38, 0, 1.15, 0, 6), '#4d7a3a']]),
    drewno: model([...[-1.55, 1.55].map(x => [box(0.12, 2.1, 1, x, 1.05, 0), '#5a4330']), ...Array.from({ length: 24 }, (_, i) => [cyl(0.23, 0.23, 1.05, -0.52, 6).rotateX(Math.PI / 2).translate((i % 6 - 2.5) * 0.48, 0.3 + Math.floor(i / 6) * 0.45, 0), i % 3 ? '#b08a58' : '#8f6a40']), [box(3.6, 0.1, 1.5, 0, 2.15, 0), '#54514c']]),
    stol: model([[box(1.7, 0.12, 3, 0, 1.45, 0), '#9a6d42'], ...[-1.35, 1.35].map(x => [box(0.55, 0.1, 3, x, 0.85, 0), '#9a6d42']), ...[-1.1, 1.1].flatMap(z => [[rod([-1.4, 0, z], [0.5, 1.45, z], 0.07), '#6b4a2c'], [rod([1.4, 0, z], [-0.5, 1.45, z], 0.07), '#6b4a2c'], [box(3.1, 0.1, 0.14, 0, 0.78, z), '#6b4a2c']])]),
    hustawka: model(hustawka(2, 2.7)), hustawka2: model(hustawka(1, 1.6)),
    zjezdzalnia: model([[box(1.7, 0.14, 1.7, -1.6, 3, 0), '#d9a92a'], ...[[-2.35, -0.75], [-2.35, 0.75], [-0.85, -0.75], [-0.85, 0.75]].map(([x, z]) => [cyl(0.09, 0.09, 4.4, 0, 6, x, z), '#2f7d45']), [new THREE.ConeGeometry(1.5, 1.1, 4).rotateY(0.785).translate(-1.6, 4.95, 0), '#c8261d'], [new THREE.BoxGeometry(4.6, 0.1, 1.1).rotateZ(-0.68).translate(1, 1.62, 0), '#2c5fa8'], ...[-0.55, 0.55].map(z => [new THREE.BoxGeometry(4.6, 0.4, 0.08).rotateZ(-0.68).translate(1.05, 1.8, z), '#e8c33a']), ...[0.6, 1.2, 1.8, 2.4].map(y => [box(0.1, 0.1, 1.4, -2.5, y, 0), '#d9a92a'])]),
    piaskownica: model([[box(5, 0.5, 0.35, 0, 0.25, -2.35), '#c8261d'], [box(5, 0.5, 0.35, 0, 0.25, 2.35), '#2c5fa8'], [box(0.35, 0.5, 5, -2.35, 0.25, 0), '#e8c33a'], [box(0.35, 0.5, 5, 2.35, 0.25, 0), '#2f7d45'], [box(4.4, 0.24, 4.4, 0, 0.12, 0), '#e2cd97'], [new THREE.ConeGeometry(0.6, 0.5, 8).translate(0.7, 0.45, 0.5), '#d9c38b'], [cyl(0.16, 0.22, 0.36, 0.24, 8, -0.8, -0.4), '#c8261d']]),
    bujak: model([[cyl(0.2, 0.2, 0.9, 0, 8), '#777'], [box(1.7, 0.7, 0.34, 0, 1.2, 0), '#e8c33a'], [box(0.5, 0.8, 0.3, 0.8, 1.75, 0), '#c8261d'], [rod([0.6, 1.8, -0.4], [0.6, 1.8, 0.4], 0.05), '#222']]),
    drabinki: model([...Array.from({ length: 6 }, (_, i) => { const a = i * 1.047, b = a + 1.047, p = (k, y, t) => [Math.cos(t) * k, y, Math.sin(t) * k], c = ['#c8261d', '#2c5fa8', '#e8c33a'][i % 3]; return [[rod(p(2, 0, a), p(1.4, 2.6, a)), c], [rod(p(1.4, 2.6, a), [0, 3.8, 0]), c], [rod(p(1.75, 1.2, a), p(1.75, 1.2, b)), c], [rod(p(1.4, 2.6, a), p(1.4, 2.6, b)), c], [rod(p(2, 0, a), p(1.75, 1.2, b), 0.04), '#999']]; }).flat()]),
    bramka: model([...[-0.5, 0.5].map(z => [box(0.2, 4.4, 0.02, 0, 2.2, z), '#f4f2ea']), [box(0.2, 0.2, 1, 0, 4.4, 0), '#f4f2ea']]), siec: mergeGeometries([new THREE.PlaneGeometry(1, 4.4).rotateY(1.571).translate(-1.6, 2.2, 0), new THREE.PlaneGeometry(1.6, 1).rotateX(1.571).translate(-0.8, 4.4, 0)]),
    kosz: model([[cyl(0.14, 0.14, 6.4, 0, 8), '#4a4e52'], [rod([0, 6.2, 0], [1.9, 6.6, 0], 0.1), '#4a4e52'], [box(0.12, 2.1, 3.4, 2, 7, 0), '#f1efe6'], [box(0.02, 0.8, 1.1, 2.08, 6.8, 0), '#c8261d'], [new THREE.TorusGeometry(0.45, 0.05, 5, 14).rotateX(1.571).translate(2.6, 6.2, 0), '#e0662a']]),
    domek: model([[box(5, 4, 4.6, 0, 2, 0), W], [new THREE.BoxGeometry(5.6, 0.16, 3).rotateX(0.55).translate(0, 4.7, 1.25), '#7a3b2c'], [new THREE.BoxGeometry(5.6, 0.16, 3).rotateX(-0.55).translate(0, 4.7, -1.25), '#7a3b2c'], ...[-2.49, 2.49].map(x => [new THREE.CylinderGeometry(0, 2.3, 1.45, 4, 1).rotateY(0.785).scale(0.02, 1, 1.4).translate(x, 4.7, 0), W]), [box(1.4, 3, 0.08, -1.2, 1.5, 2.33), '#4f3a28'], [box(1.4, 1.2, 0.08, 1.1, 2.3, 2.33), '#26323a'], [box(1.6, 0.12, 0.12, 1.1, 1.65, 2.36), '#f0ede2'], [box(2.6, 0.2, 1.6, -1, 0.1, 3.1), '#a49e92']]),
    szklarnia: model([...[-2.8, 0, 2.8].flatMap(x => [[rod([x, 0, -1.7], [x, 2.6, -1.7]), '#e8e8e4'], [rod([x, 0, 1.7], [x, 2.6, 1.7]), '#e8e8e4'], [rod([x, 2.6, -1.7], [x, 3.9, 0]), '#e8e8e4'], [rod([x, 2.6, 1.7], [x, 3.9, 0]), '#e8e8e4']]), [rod([-2.8, 3.9, 0], [2.8, 3.9, 0]), '#e8e8e4'], [box(5.2, 0.2, 1, 0, 0.1, -1), '#5b4531'], [box(5.2, 0.2, 1, 0, 0.1, 1), '#5b4531'], ...[-2, -1, 0, 1, 2].flatMap(x => [[ball(0.42, x, 1, -1, 6), '#4d7a3a'], [ball(0.12, x + 0.3, 1.2, -0.75, 5), '#c8261d'], [ball(0.42, x, 0.9, 1, 6), '#5c8a40']])]),
    szyby: mergeGeometries([...[-1.7, 1.7].map(z => new THREE.PlaneGeometry(5.6, 2.6).translate(0, 1.3, z)), ...[1, -1].map(s => new THREE.PlaneGeometry(5.6, 2.14).rotateX(-s * 0.918).translate(0, 3.25, s * 0.85))]),
    altana: model([...Array.from({ length: 6 }, (_, i) => [cyl(0.13, 0.13, 3.9, 0, 6, Math.cos(i * 1.047) * 2.9, Math.sin(i * 1.047) * 2.9), '#7a5433']), [cyl(3.1, 3.1, 0.2, 0, 6), '#a07a50'], [new THREE.ConeGeometry(3.9, 1.8, 6).translate(0, 4.75, 0), '#6b3a2c'], [cyl(0.9, 0.9, 0.12, 1.4, 12), '#9a6d42'], [cyl(0.12, 0.12, 1.4, 0, 6), '#6b4a2c'], ...[0, 1, 2, 3].map(i => [cyl(0.4, 0.4, 0.8, 0.2, 8, Math.cos(i * 1.57) * 1.7, Math.sin(i * 1.57) * 1.7), '#9a6d42'])]),
    trampolina: model([[new THREE.TorusGeometry(2.6, 0.22, 6, 22).rotateX(1.571).translate(0, 1.4, 0), '#2c5fa8'], [cyl(2.5, 2.5, 0.04, 1.38, 22), '#17181a'], ...Array.from({ length: 6 }, (_, i) => [cyl(0.07, 0.07, 4.6, 0, 6, Math.cos(i * 1.047) * 2.75, Math.sin(i * 1.047) * 2.75), '#8f9498'])]), oslona: new THREE.CylinderGeometry(2.7, 2.7, 3, 22, 1, true).translate(0, 3, 0),
    basen: model([[new THREE.CylinderGeometry(2.9, 2.9, 1.9, 24, 1, true).translate(0, 0.95, 0), '#4f8fc0'], [new THREE.TorusGeometry(2.9, 0.1, 5, 24).rotateX(1.571).translate(0, 1.9, 0), '#e8ebec'], ...[-0.3, 0.3].map(z => [rod([3.1, 0, z], [2.95, 2.7, z]), '#e8ebec']), ...[0.7, 1.3, 1.9].map(y => [box(0.1, 0.1, 0.6, 3.05, y, 0), '#e8ebec'])]), tafla: new THREE.CircleGeometry(2.85, 24).rotateX(-1.571).translate(0, 1.65, 0),
    grzadki: model(grzadki(['#5c8a40', '#7aa04a', '#3f6e38', '#8a9a3a'], 1)), grzadki2: model(grzadki(['#c8261d', '#e0a030', '#5c8a40', '#c86ab0'], 3)),
  };
  return { G, solid, granit, glass, woda, siatka };
}
const all = k => Object.values(k.G).flat();
export const podworkaShared = all;
export const podworkaBin = k => [k.solid, k.granit, k.glass, k.woda, k.siatka];

const GRANIT = ['#2a2a2d', '#3b3a3d', '#6d6a69', '#8c8a86', '#5a2f2c', '#b7b1a6', '#1d2024', '#77706a', '#434b45'], SCIANA = ['#8a6a45', '#a07a50', '#6f7a68', '#b5a98f', '#7a5a4a', '#8f9a9f'];
const pick = (l, p) => l[Math.floor(Math.abs(Math.sin(p[0] * 3.7 + p[1] * 9.1)) * 997) % l.length];
export function* podworkaTile(t, root, cx, cz, k, { many, mat4, clear, props }, cells) {
  const d = podworka(t.key); if (!d) return; const G = k.G; if (props) for (const l of Object.values(d.obj)) for (const p of l) props.forget(p);
  const at = p => mat4(p[0], height(p[0], p[1]), p[1], -p[2]);
  // Groby w kratkach 62 m: blisko całe nagrobki, dalej płyta z tablicą, a z bardzo daleka nic
  const B = 125, bins = new Map(); for (const p of d.groby) { if (!clear(p[0], p[1])) continue; const i = Math.floor(p[0] / B), j = Math.floor(p[1] / B), n = i + '_' + j; if (!bins.has(n)) bins.set(n, { i, j, l: [] }); bins.get(n).l.push(p); }
  let c = 0; for (const { i, j, l } of bins.values()) {
    const near = new THREE.Group(), far = new THREE.Group(), g = new THREE.Group(); g.add(near, far); g.position.set(-cx, 0, -cz); near.visible = false; g.userData = { at: [(i + 0.5) * B, (j + 0.5) * B, B / 2], near, far, close: 30, lim: 300 };
    const war = l.filter(p => p[3] === 1), old = l.filter(p => p[3] === 2), std = l.filter(p => p[3] === 0), col = q => q.map(p => GRANIT[Math.floor(p[4] * 997) % GRANIT.length]);
    G.grob.forEach((q, n) => { const o = std.filter(p => Math.floor(p[4] * 4) === n); many(q, k.granit, o.map(at), { parent: near, colors: o.length ? col(o) : undefined }); }); many(G.mogila, k.solid, war.map(at), { parent: near }); many(G.stary, k.solid, old.map(at), { parent: near });
    many(G.dal, k.granit, std.map(at), { parent: far, colors: std.length ? col(std) : undefined, cast: false }); many(G.mogila, k.solid, war.map(at), { parent: far, cast: false }); many(G.stary, k.solid, old.map(at), { parent: far, cast: false });
    root.add(g); cells.push(g); if (++c % 6 === 0) yield;
  }
  yield;
  const S = 500; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const x0 = t.ox + a * S, z0 = t.oz + b * S, inn = p => p[0] >= x0 && p[0] < x0 + S && p[1] >= z0 && p[1] < z0 + S && clear(p[0], p[1]), g = new THREE.Group(); g.position.set(-cx, 0, -cz); g.userData = { at: [x0 + S / 2, z0 + S / 2, S / 2], lim: 230 };
    const put = (geo, mat, list, mk = at, o = {}) => { if (list.length) props?.inst(many(geo, mat, list.map(mk), { parent: g, ...o }), list); };
    for (const [n, list] of Object.entries(d.obj)) {
      const l = list.filter(inn); if (!l.length || n === 'linie') continue;
      if (n === 'bramka') { const m = p => mat4(p[0], height(p[0], p[1]), p[1], -p[2], [1, 1, p[3]]); put(G.bramka, k.solid, l, m); put(G.siec, k.siatka, l, m, { cast: false }); continue; }
      if (n === 'brama') { for (const s of [-1, 1]) many(G.slupek, k.solid, l.map(p => { const w = s * (p[3] / 2 + 0.7), x = p[0] + Math.cos(p[2]) * w, z = p[1] + Math.sin(p[2]) * w; return mat4(x, height(x, z), z, -p[2]); }), { parent: g }); continue; }
      put(G[n], k.solid, l, at, n === 'komorka' || n === 'domek' ? { colors: l.map(p => pick(SCIANA, p)) } : {});
      if (n === 'szklarnia') put(G.szyby, k.glass, l, at, { cast: false }); if (n === 'basen') put(G.tafla, k.woda, l, at, { cast: false }); if (n === 'trampolina') put(G.oslona, k.siatka, l, at, { cast: false });
    }
    if (g.children.length) { root.add(g); cells.push(g); } yield;
  }
}
/** Linie boiska jako czworokąty na ziemi. */
export function linieBoisk(key) {
  const out = []; for (const [x, z, a, L, D, kind] of podworka(key)?.obj.linie ?? []) {
    const c = Math.cos(a), s = Math.sin(a), P = (u, v) => [x + c * u - s * v, z + s * u + c * v], W2 = 0.12, bar = (u0, v0, u1, v1) => { const l = Math.hypot(u1 - u0, v1 - v0), nu = -(v1 - v0) / l * W2, nv = (u1 - u0) / l * W2; out.push([P(u0 + nu, v0 + nv), P(u1 + nu, v1 + nv), P(u1 - nu, v1 - nv), P(u0 - nu, v0 - nv)]); };
    const rect = (u, v, w, h) => { bar(u - w, v - h, u + w, v - h); bar(u + w, v - h, u + w, v + h); bar(u + w, v + h, u - w, v + h); bar(u - w, v + h, u - w, v - h); }, arc = (u, v, r, a0 = 0, a1 = 6.283, n = 24) => { for (let i = 0; i < n; i++) { const p = a0 + (a1 - a0) * i / n, q = a0 + (a1 - a0) * (i + 1) / n; bar(u + Math.cos(p) * r, v + Math.sin(p) * r, u + Math.cos(q) * r, v + Math.sin(q) * r); } };
    rect(0, 0, L / 2, D / 2); bar(0, -D / 2, 0, D / 2); if (kind === 2) { bar(-L / 4, 0, L / 4, 0); bar(-L / 4, -D / 2, -L / 4, D / 2); bar(L / 4, -D / 2, L / 4, D / 2); continue; }
    arc(0, 0, Math.min(18.3, D * 0.16)); for (const f of [1, -1]) if (kind === 1) { rect(f * (L / 2 - 5.8), 0, 5.8, 4.9); arc(f * (L / 2 - 3), 0, Math.min(13, D / 2 - 1), f > 0 ? 1.571 : -1.571, f > 0 ? 4.712 : 1.571, 16); } else { const w = Math.min(16.5, L * 0.08), h = Math.min(40, D * 0.29); rect(f * (L / 2 - w), 0, w, h); rect(f * (L / 2 - w / 3), 0, w / 3, h * 0.45); }
  }
  return out;
}
