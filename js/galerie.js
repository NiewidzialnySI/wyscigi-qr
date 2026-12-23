// Galerie handlowe, McDonald's i KFC: własne elewacje i wejścia narysowane w grze według zdjęć prawdziwych budynków (bez wklejania zdjęć).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FONT, canvasTex, rng } from './models.js';
import { height } from './miasto.js';
import { skoraBudynku } from './galerie-dane.js';
export { skoraBudynku };

const glass = (g, x, y, w, h, noc, nx = 2, ny = 2, a = '#8fb0bd', b = '#33505f') => { const q = g.createLinearGradient(x, y, x + w * 0.4, y + h); if (noc) { q.addColorStop(0, '#ffe2ab'); q.addColorStop(1, '#c08f4e'); } else { q.addColorStop(0, a); q.addColorStop(0.5, b); q.addColorStop(1, '#557886'); } g.fillStyle = q; g.fillRect(x, y, w, h); g.fillStyle = noc ? '#000' : '#2b3034'; for (let i = 0; i <= nx; i++) g.fillRect(x + i * w / nx - 1.5, y, 3, h); for (let i = 0; i <= ny; i++) g.fillRect(x, y + i * h / ny - 1.5, w, 3); };
const fill = (g, c, x, y, w, h, noc) => { g.fillStyle = noc ? '#000' : c; g.fillRect(x, y, w, h); };
const cegla = (g, x, y, w, h, noc, c = [132, 62, 47]) => { fill(g, `rgb(${c})`, x, y, w, h, noc); if (noc) return; const R = rng(5); for (let j = 0; j < h / 8; j++) for (let i = -1; i < w / 24; i++) { const k = 0.82 + R() * 0.34, X = Math.max(x, x + i * 24 + (j % 2) * 12), W = Math.min(x + w, x + i * 24 + (j % 2) * 12 + 22) - X; if (W <= 0) continue; g.fillStyle = `rgb(${c.map(v => v * k | 0)})`; g.fillRect(X, y + j * 8, W, Math.min(6.5, h - j * 8)); } };
const blacha = (g, x, y, w, h, noc, c = 176, pion = false) => { fill(g, `rgb(${c},${c + 4},${c + 8})`, x, y, w, h, noc); if (noc) return; for (let i = 0; i < (pion ? w : h); i += 7) { g.fillStyle = 'rgba(255,255,255,.28)'; pion ? g.fillRect(x + i, y, 2, h) : g.fillRect(x, y + i, w, 2); g.fillStyle = 'rgba(20,28,36,.3)'; pion ? g.fillRect(x + i + 4, y, 2.5, h) : g.fillRect(x, y + i + 4, w, 2.5); } };

/** Skóry ścian: [szerokość, wysokość w jednostkach gry, cokół, dach, rysunek]. 16 punktów na jednostkę, y w dół. */
const SKORY = {
  focus: [48, 32, '#6b625a', '#8b8f92', (g, w, h, n) => { cegla(g, 0, 240, w, h - 240, n); blacha(g, 0, 0, w, 205, n, 150, true); fill(g, '#2c3135', 0, 205, w, 35, n); for (let i = 0; i < 6; i++) fill(g, '#8d9499', i * 128 + 60, 205, 6, 35, n); for (const x of [70, 454]) { fill(g, '#e8e9e8', x, 270, 74, 120, n); glass(g, x + 120, 270, 150, 100, n, 3, 2); } }],
  arkady: [64, 36, '#77736c', '#a9aaa6', (g, w, h, n) => {
    fill(g, '#d3cfc7', 0, 0, w, h, n); if (!n) { const R = rng(12), P = []; for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) P.push([(i + 0.5 + (R() - 0.5) * 0.9) * w / 6, j === 0 ? 0 : j === 3 ? h : (j + (R() - 0.5) * 0.8) * h / 3]);
      for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) { const at = (a, b) => { const p = P[b * 6 + a % 6]; return [p[0] + (a > 5 ? w : 0), p[1]]; }, A = at(i, j), B = at(i + 1, j), C = at(i + 1, j + 1), D = at(i, j + 1); for (const t of R() < 0.5 ? [[A, B, C], [A, C, D]] : [[A, B, D], [B, C, D]]) { const v = [238, 226, 205, 188, 168][R() * 5 | 0]; for (const o of [0, -w]) { g.beginPath(); t.forEach((p, k) => (k ? g.lineTo : g.moveTo).call(g, p[0] + o, p[1])); g.closePath(); g.fillStyle = `rgb(${v},${v - 4},${v - 11})`; g.fill(); g.strokeStyle = '#6a665f'; g.lineWidth = 3; g.stroke(); } } } }
    fill(g, '#efeeea', 0, 0, w, 14, n); for (const x of [90, 610]) { fill(g, '#24292d', x - 10, 150, 230, 410, n); glass(g, x, 165, 210, 170, n, 2, 1, '#8fc0d4', '#1f4256'); glass(g, x, 365, 210, 195, n, 3, 1, '#8fc0d4', '#1f4256'); } }],
  pomorska: [48, 24, '#8d9092', '#b4b7b9', (g, w, h, n) => { blacha(g, 0, 0, w, h, n, 184); fill(g, '#d5d8da', 0, 0, w, 14, n); blacha(g, 0, 250, w, 134, n, 202); fill(g, '#4b5257', 0, 246, w, 4, n); for (let x = 0; x < w; x += 192) fill(g, '#777d82', x, 0, 3, h, n); for (let i = 0; i < 4; i++) glass(g, 60 + i * 192, 285, 90, 80, n, 2, 1); }],
  rondo: [40, 28, '#6d5a52', '#6f7072', (g, w, h, n) => { glass(g, 0, 0, w, h, n, 8, 4, '#54636c', '#20282e'); for (let y = 0; y < h - 110; y += 17) { fill(g, ['#a5523c', '#95462f', '#b36048'][y / 17 % 3], 0, y, w, 11, n); if (!n) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, y + 11, w, 2); } } fill(g, '#3a3d40', 0, h - 112, w, 8, n); }],
  fordon: [40, 28, '#70706c', '#a5a8aa', (g, w, h, n) => { glass(g, 0, 20, w, h - 20, n, 10, 7, '#a9c3cf', '#5d7f8f'); fill(g, '#dfe2e4', 0, 0, w, 26, n); cegla(g, 400, 26, 150, h - 26, n, [150, 60, 44]); glass(g, 415, 250, 120, 60, n, 4, 1); }],
  auchan: [40, 20, '#9a8f82', '#b5b3ac', (g, w, h, n) => { fill(g, '#e2a270', 0, 0, w, h, n); for (let x = 0; x < w; x += 80) fill(g, '#c98757', x, 0, 3, h, n); for (let y = 0; y < h; y += 64) fill(g, '#cf8e5e', 0, y, w, 2, n); fill(g, '#b5392b', 0, 0, w, 26, n); fill(g, '#8f8a83', 0, h - 40, w, 40, n); }],
  rywal: [40, 22, '#6b6a66', '#8f9693', (g, w, h, n) => { fill(g, '#5fa394', 0, 0, w, h, n); if (!n) { const R = rng(8); for (let y = 0; y < 200; y += 25) for (let x = 0; x < w; x += 40) { const k = R() * 26 | 0; g.fillStyle = `rgb(${82 + k},${148 + k},${134 + k})`; g.fillRect(x + 1, y + 1, 38, 23); } } glass(g, 0, 105, w, 28, n, 16, 1); fill(g, '#e58a1f', 0, 200, w, 34, n); glass(g, 0, 234, w, h - 234, n, 10, 1); }],
  jedynak: [24, 40, '#6f6a62', '#7d7a74', (g, w, h, n) => { fill(g, '#ddd8cc', 0, 0, w, h, n); for (let i = 0; i < 4; i++) { const x = i * 96; fill(g, '#ece8dd', x, 26, 22, h - 150, n); fill(g, '#b7b1a3', x + 22, 26, 4, h - 150, n); for (let j = 0; j < 3; j++) { fill(g, '#c5bfb0', x + 30, 48 + j * 110, 60, 94, n); glass(g, x + 35, 52 + j * 110, 50, 84, n, 2, 3, '#8d9ca3', '#39444a'); } fill(g, '#5a3a31', x + 30, 405, 60, 80, n); g.save(); g.beginPath(); g.arc(x + 60, 415, 26, Math.PI, 0); g.rect(x + 34, 415, 52, 66); g.clip(); glass(g, x + 34, 388, 52, 94, n, 2, 2); g.restore(); fill(g, '#4b3a30', x + 14, 515, 78, 125, n); glass(g, x + 18, 520, 70, 108, n, 2, 1); } fill(g, '#c9c3b5', 0, 0, w, 24, n); fill(g, '#bdb6a7', 0, 495, w, 12, n); }],
  mcdonalds: [24, 9, '#4a4744', '#55585a', (g, w, h, n) => { fill(g, '#3b3d3f', 0, 0, w, h, n); for (let x = 0; x < w; x += 9) fill(g, x % 27 ? '#8a5c3a' : '#a06c45', x, 0, 7.5, 50, n); fill(g, '#ffc72c', 0, 50, w, 6, n); glass(g, 20, 64, 220, 80, n, 4, 1); for (let y = 60; y < h; y += 14) fill(g, '#505355', 256, y, 128, 2, n); }],
  kfc: [24, 10, '#5a5654', '#77797b', (g, w, h, n) => { fill(g, '#f1efea', 0, 0, w, h, n); for (let i = 0; i < 6; i++) fill(g, '#d5001f', 256 + i * 22, 0, 11, h, n); fill(g, '#d5001f', 0, 0, w, 24, n); glass(g, 16, 48, 224, 112, n, 4, 1); }],
};
export const skoraDane = s => SKORY[s];
/** Materiały ścian, wspólne dla kafli; okna świecą po zmroku. */
export const galerieMats = (std, noca, z) => Object.fromEntries(Object.entries(SKORY).map(([k, [w, h, , , f]]) => { const map = (n, q) => canvasTex(w * 16 * q, h * 16 * q, g => { g.scale(q, q); f(g, w * 16, h * 16, n); }, { repeat: [1, 1] }); return ['g_' + k, noca(std({ map: map(false, z), vertexColors: true, emissiveMap: map(true, z / 2), emissive: '#fff', emissiveIntensity: 0, roughness: 0.6 }), 0.8)]; }));

let kit = null;
const napis = (s, kolor, font = `900 150px "Arial Rounded MT Bold", "Segoe UI Black", ${FONT}`) => canvasTex(1024, 200, (g, w, h) => { g.clearRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = font; g.lineWidth = 10; g.strokeStyle = '#1b1d20'; const k = Array.isArray(kolor) ? kolor : [kolor]; const p = Array.isArray(s) ? s : [s], W = p.map(t => g.measureText(t).width), S = W.reduce((a, b) => a + b, 0), q = Math.min(1, 990 / S); let x = w / 2 - S * q / 2; g.textAlign = 'left'; g.setTransform(q, 0, 0, 1, x, 0); x = 0; p.forEach((t, i) => { g.fillStyle = k[i % k.length]; g.fillText(t, x, h / 2 + 8); x += W[i]; }); });
/** Elementy przy ścianie: x w przód od ściany, y w górę, z wzdłuż ściany. */
function* galerie(t) {
  for (const b of t.builds) {
    if (!b.skora) continue; let base = 0; const n = b.r.length / 2; for (let i = 0; i < n; i++) base += height(b.r[i * 2], b.r[i * 2 + 1]) / n;
    const at = (x, z, a) => { // punkt na najbliższej ścianie i kierunek na zewnątrz
      let best = null, bd = 1e9, A = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; A += b.r[i * 2] * b.r[j * 2 + 1] - b.r[j * 2] * b.r[i * 2 + 1]; }
      for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = b.r[i * 2], az = b.r[i * 2 + 1], dx = b.r[j * 2] - ax, dz = b.r[j * 2 + 1] - az, L = Math.hypot(dx, dz); if (L < 6) continue; const u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L / L)), px = ax + dx * u, pz = az + dz * u, d = Math.hypot(px - x, pz - z); if (d < bd) { bd = d; const s = Math.sign(A); best = [px, pz, a ?? Math.atan2(-dx * s, dz * s)]; } } return best; };
    yield { b, base, at };
  }
}
const WEJSCIA = {
  focus: [[2438, -317, undefined, (o, p) => { // brama z cegły, szklany łącznik i srebrna wieża z żaluzji
    p('cegla', 1.2, 0, 24.5, -4, 27, '#fff'); p('szyba', 1.45, 13, 9.5, -4, 21); p('g', 1.45, 10.2, 2.8, -4, 21, '#9aa0a4'); p('g', 1.4, 0, 9.6, -4, 21, '#1c1f22'); for (let i = -4; i < 5; i++) p('g', 1.5, 7.2, 0.5, -4 + i * 2.2, 1.1, '#f0c419'); for (let y = 0; y < 26; y += 0.9) p('g', y % 1.8 < 0.9 ? 1.6 : 1.35, y, 0.7, 15.5, 11, '#a9b5b2'); p('g', 2, 25.5, 0.7, 1, 41, '#c3c8ca'); o.napis(['FOCUS', ' MALL'], ['#58c322', '#e9edeb'], 1.6, 30.2, 0, 36, 7); }]],
  arkady: [[1134, 1426, Math.PI, (o, p) => { // szklany szczyt między pochyłymi belkami
    o.trojkat(0.9, 12.5, 40); for (const [z0, z1, y1, x] of [[-15, 0.8, 45, 2.2], [15, -0.8, 45, 2.2], [-19, -3, 39, 1.5], [19, 3, 38, 1.5], [-11, 2, 37, 2.8], [11, -2.5, 36, 2.8], [-23, -8, 32, 1.1], [23, 8, 31, 1.1], [-17, -9.5, 28, 2.6], [17, 9, 27, 2.6]]) o.belka(x, z0, z1, y1, '#dcd9d2'); p('g', 1.7, 7, 4.6, 0, 15, '#f2f3f1'); o.napis(['zielone', ' arkady'], ['#2b3134', '#2b3134'], 1.98, 9.3, 0, 14, 2.8); p('g', 1.3, 0, 7, 0, 8, '#20262a'); }],
    [1378, 1531, Math.PI / 2, (o, p) => { o.walec(-8.5, 16.5, 38); p('g', 7.6, 0, 26, 0, 16, '#2a2422'); p('szyba', 7.75, 7, 18.5, 0, 14.6); p('g', 7.8, 0, 6.6, 0, 9, '#16191b'); o.napis(['zielone', ' arkady'], ['#35b04a', '#f2f3f1'], 8.02, 8.6, 0, 13, 2.6); }]],
  pomorska: [[8762, -602.5, Math.PI, (o, p) => { p('szyba', 1, 4.8, 17, 0, 17); p('g', 1.1, 21.8, 2.4, 0, 18.4, '#c5cacd'); p('g', 1.2, 3.8, 1.6, 0, 11, '#22282b'); p('szyba', 1.1, 0, 3.8, 0, 8); o.napis('WITAMY', '#fff', 1.4, 4.6, 0, 7, 1.4); o.napis(['Galeria ', 'Pomorska'], ['#d3122a', '#b30d22'], 1.6, 15, 2, 21, 4.2); o.spirala(1.6, 15.6, -10.6, '#c8102e'); }]],
  rondo: [[-1968, -465, undefined, (o, p) => { p('g', 0.7, 9, 18, 0, 25, '#2a3035'); p('szyba', 0.9, 10, 9.5, 0, 22); p('g', 1.1, 27, 1.4, 0, 27, '#aeb5b9'); for (const z of [-12.5, 12.5]) p('g', 1.2, 0, 27, z, 1.8, '#aeb5b9'); o.napis('Rondo', '#4f7dff', 1.3, 23, 0, 18, 4.6); }]],
  fordon: [[20638, -7911, undefined, (o, p) => { p('cegla', 0.7, 0, 22.8, 0, 14); p('szyba', 0.85, 13, 5, 0, 12); p('g', 0.9, 0, 5, 0, 8, '#1d2225'); p('g', 2, 22.8, 1.6, 0, 38, '#e3e6e8'); o.napis('GALERIA FORDON', '#d3165e', 1.2, 20.7, 0, 13.4, 2.4); }]],
  auchan: [[15508, -3111, undefined, (o, p) => { p('g', 1, 0, 23, 0, 34, '#c23b2c'); p('szyba', 1.2, 0, 12, 0, 28); o.napis('Auchan', '#fff', 1.4, 17.5, 0, 24, 5.5); }]],
  rywal: [[792, -1518, undefined, (o, p) => { p('szyba', 1.4, 0, 25, 33, 9, '#fff', 9); p('g', 3, 25, 1.4, 33, 13, '#f2b91d', 13); p('g', 1.6, 21, 1.6, 33, 9.4, '#f2b91d', 9.4); }], [794, -1564, undefined, (o, p) => o.napis('RYWAL', '#1c4fae', 0.3, 18.3, 0, 24, 4.6)]],
  jedynak: [], mcdonalds: [], kfc: [],
};
export function* galerieTile(t, root, cx, cz, std, mats, lekko) {
  for (const { b, base, at } of galerie(t)) {
    kit ??= { szyba: std({ color: '#6d8b9a', roughness: 0.07, metalness: 0.55 }), cegla: std({ map: canvasTex(384, 384, g => cegla(g, 0, 0, 384, 384, false), { repeat: [1, 1] }), roughness: 0.9 }), miedz: std({ map: canvasTex(512, 512, g => { const R = rng(3); for (let x = 0; x < 512; x += 11) for (let y = -R() * 90; y < 512;) { const h = 50 + R() * 110, c = ['#a4532c', '#7c3a21', '#c46f3a', '#5b2a1b', '#b5622f'][R() * 5 | 0]; g.fillStyle = c; g.fillRect(x, y, 10, h - 2); g.fillStyle = '#2b1510'; g.fillRect(x + 10, y, 1, h); y += h; } }, { repeat: [6, 1] }), roughness: 0.5, metalness: 0.35 }) };
    const list = WEJSCIA[b.skora].slice();
    if (b.skora === 'mcdonalds' || b.skora === 'kfc') { // wolno stojący bar: gzyms dookoła i znak na dachu nad najdłuższą ścianą
      const n = b.r.length / 2; let L = 0, m = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n, l = Math.hypot(b.r[j * 2] - b.r[i * 2], b.r[j * 2 + 1] - b.r[i * 2 + 1]); if (l > L) { L = l; m = i; } } const j = (m + 1) % n;
      list.push([(b.r[m * 2] + b.r[j * 2]) / 2, (b.r[m * 2 + 1] + b.r[j * 2 + 1]) / 2, undefined, b.skora === 'kfc' ? (o, p) => { p('g', 0.8, 0, b.h + 5, 0, 10, '#d5001f'); o.napis('KFC', '#fff', 1.1, b.h + 2, 0, 9, 3.6); } : (o, p) => { p('g', 0.6, 0, b.h + 3.2, 0, 11, '#2d2f31'); o.luki(1.1, b.h - 3.4, 5.6); }]);
    }
    for (const [x, z, a, f] of list) {
      const w = at(x, z, a); if (!w) continue; const G = {}, place = g => g.rotateY(-w[2]).translate(w[0] - cx, 0, w[1] - cz), low = Math.min(base, height(w[0] + Math.cos(w[2]) * 3, w[1] + Math.sin(w[2]) * 3)), C = new THREE.Color();
      const add = (k, g, c = '#fff') => { C.set(c); const m = g.attributes.position.count, q = new Float32Array(m * 3); for (let i = 0; i < m; i++) q.set([C.r, C.g, C.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(q, 3)); (G[k] ??= []).push(place(g)); };
      const p = (k, out, y, h, al, wd, c, gr = out + 1) => { const g = new THREE.BoxGeometry(gr, h, wd); if (k === 'cegla') { const u = g.attributes.uv, P = g.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, (P.getZ(i) + P.getX(i)) / 24, P.getY(i) / 24); } add(k, g.translate(out - gr / 2, low + y + h / 2, al), c); };
      const o = {
        napis(s, c, out, y, al, wd, h) { const tex = napis(s, c), q = new THREE.Mesh(place(new THREE.PlaneGeometry(wd, h).rotateY(Math.PI / 2).translate(out + 0.12, low + y, -al)), std({ map: tex, emissiveMap: tex, emissive: '#fff', emissiveIntensity: 0.35, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.5 })); q.userData.own = true; root.add(q); },
        belka(out, z0, z1, y1, c) { const L = Math.hypot(z1 - z0, y1); add('g', new THREE.BoxGeometry(1, L, 1.5).rotateX(Math.atan2(z1 - z0, y1)).translate(out, low + y1 / 2, (z0 + z1) / 2), c); },
        trojkat(out, r, h) { const s = new THREE.Shape([new THREE.Vector2(-r, 0), new THREE.Vector2(r, 0), new THREE.Vector2(0, h)]); add('szyba', new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).rotateY(Math.PI / 2).translate(out - 1, low, 0)); for (let y = 6; y < h - 4; y += 6) add('g', new THREE.BoxGeometry(0.3, 0.3, 2 * r * (1 - y / h)).translate(out + 0.1, low + y, 0), '#dfe2e0'); },
        walec(off, r, h) { add('miedz', new THREE.CylinderGeometry(r, r, h, 40, 1).translate(off, low + h / 2, 0)); add('g', new THREE.CylinderGeometry(r + 0.4, r + 0.4, 0.8, 40).translate(off, low + h, 0), '#3a302b'); },
        luki(out, y, h) { for (const e of [-1, 1]) add('g', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-1, 0], [-0.88, 0.55], [-0.5, 1], [-0.12, 0.55], [0, 0.05]].map(([u, v]) => new THREE.Vector3(out, low + y + v * h, e * -u * h * 0.55))), 20, h * 0.075, 7), '#ffc72c'); },
        spirala(out, y, al, c) { const P = []; for (let i = 0; i < 40; i++) { const u = i / 39, r = 0.5 + u * 2.6, q = u * 15; P.push(new THREE.Vector3(out, low + y + Math.sin(q) * r, -al + Math.cos(q) * r)); } add('g', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), lekko ? 50 : 100, 0.32, 6), c); },
      };
      f(o, p); for (const [k, l] of Object.entries(G)) { const m = new THREE.Mesh(mergeGeometries(l.map(g => (g.index ? g.toNonIndexed() : g))), k === 'g' ? mats.gladki : kit[k]); m.castShadow = m.receiveShadow = true; root.add(m); } yield;
    }
  }
}
