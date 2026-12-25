// Park Handlowy Batory i Galeria Miedzyń: wszystko, co wystaje przed ściany, według zdjęć (zdjęcia nie są częścią gry).
import * as THREE from 'three';
import { canvasTex } from './models.js';
import { height } from './miasto.js';
import { SLUP_BATORY, WIEZE_BATORY } from './galerie-dane.js';
import { pisz, szyldy, warsztat } from './warsztat.js';

const tlo = (tlo, ...q) => Object.assign(q, { tlo });
const NAZWY = [tlo('#2b2f33', 'SPORTS |DIRECT', '#e8322c', '#f4f4f4'), tlo('#c8102e', 'JULA', '#ffffff'), tlo('#1f2123', 'KLER', '#f4f4f4'), tlo('#24272a', 'media|expert', '#ffe100', '#f4f4f4'), tlo('#c4122f', 'T·K·maxx', '#ffffff'), tlo('#f2f1ec', 'BATORY', '#3d3a8c'), ['GALERIA MIEDZYŃ', '#c2264f']];
const slup = (g, nazwa) => { g.fillStyle = '#f2f1ec'; g.fillRect(768, 0, 256, 300); g.strokeStyle = '#8c3a4a'; g.lineWidth = 20; g.beginPath(); g.arc(896, 150, 100, 0.5, 2.7); g.stroke(); g.beginPath(); g.arc(896, 150, 100, 3.6, 5.8); g.stroke(); pisz(g, ['BATORY', '#3d3a8c'], 776, 104, 240, 70); pisz(g, ['PARK HANDLOWY', '#3d3a8c'], 800, 172, 192, 32);
  ['T·K·maxx', 'mediaexpert', 'SPORTS DIRECT', 'JULA', 'KLER'].forEach((s, i) => { g.fillStyle = nazwa(s).tlo; g.fillRect(768, 330 + i * 140, 256, 120); pisz(g, nazwa(s), 776, 345 + i * 140, 240, 90); }); };
let znaki = null, listwy = null;
/** Ażurowa wieża z brązowych listew: cztery ściany z prześwitami. */
const wieza = (w, { daj }, cx, cz, s, o, sz, y0, y1) => { const [x, z] = w.at(s, o), a = Math.atan2(w.uz, w.ux); for (let i = 0; i < 4; i++) { const g = new THREE.PlaneGeometry(sz, y1 - y0).translate(0, 0, sz / 2).rotateY(i * Math.PI / 2 - a), uv = g.attributes.uv; for (let k = 0; k < 4; k++) uv.setXY(k, uv.getX(k), uv.getY(k) * (y1 - y0) / 8); daj('l', g.translate(x - cx, (y0 + y1) / 2, z - cz)); } };
const materialy = std => { znaki ??= szyldy(std, NAZWY, slup); listwy ??= std({ map: canvasTex(256, 256, g => { g.clearRect(0, 0, 256, 256); for (let y = 0; y < 256; y += 16) { g.fillStyle = y % 32 ? '#8a5a34' : '#7a4c2a'; g.fillRect(0, y, 256, 10); } g.fillStyle = '#5c3a22'; for (const x of [0, 120, 240]) g.fillRect(x, 0, 16, 256); }, { repeat: [1, 1] }), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8 }); };

/** Front od Fabrycznej: witryny pod daszkiem, pięć wież z listew z szyldami sklepów i wysoki słup przy ulicy. Kolejność sklepów jest przyjęta. */
export function batory(b, base, root, cx, cz, std, szyba, gladki) {
  materialy(std); const T = warsztat(b, cx, cz), { sciana, uklad, box, napis, koniec } = T, w = sciana(2), sklepy = ['SPORTS DIRECT', 'JULA', 'KLER', 'mediaexpert', 'T·K·maxx'];
  const dol = Math.min(base, height(...w.at(w.L / 2, 4)), height(...w.at(20, 4)), height(...w.at(w.L - 20, 4))) - 0.3;
  WIEZE_BATORY.forEach((u, i) => {
    const s = u * w.L, a = s - 21, e = s + 21; box('s', w, a, e, 0, 0.25, dol, base + 7); box('g', w, a, e, 0, 0.45, base + 5.2, base + 7, '#2b2e31');
    for (let k = 0; k <= 10; k++) { const x = a + 42 * k / 10; box('g', w, x - 0.12, x + 0.12, 0, 0.5, dol, base + 5.2, '#c5c9cb'); }
    box('g', w, a - 1, e + 1, 0, 6, base + 7.2, base + 7.8, '#9a9fa3');
    wieza(w, T, cx, cz, s, 6.5, 8, dol, base + 27); napis(w, s, 10.7, base + 22, 6.6, 6.6, znaki.pole(sklepy[i])); const l = uklad(...w.at(s, 6.5), w.uz, -w.ux), p = uklad(...w.at(s, 6.5), -w.uz, w.ux); for (const v of [l, p]) napis(v, 0, 4.2, base + 22, 6.6, 6.6, znaki.pole(sklepy[i]));
    napis(w, s - 12.5, 0.6, base + 6.1, 9, 1.7, znaki.pole(sklepy[i])); napis(w, s + 12.5, 0.6, base + 6.1, 9, 1.7, znaki.pole(sklepy[i]));
  });
  box('g', w, -0.4, w.L + 0.4, 0, 1.6, base + 15.4, base + b.h + 0.3, '#c3c7ca');
  const y = height(SLUP_BATORY.x, SLUP_BATORY.z), v = uklad(SLUP_BATORY.x, SLUP_BATORY.z, 1, 0); wieza(v, T, cx, cz, 0, 0, 8, y - 0.5, y + 32); for (let k = 0; k < 4; k++) napis(uklad(SLUP_BATORY.x, SLUP_BATORY.z, Math.cos(k * Math.PI / 2), Math.sin(k * Math.PI / 2)), 0, 4.2, y + 18, 7, 26, [0.75, 0, 1, 1]);
  koniec(root, { g: gladki, s: szyba, t: znaki.mat, l: listwy });
}

/** Gzymsy i lukarny kremowych domów, ścięty narożnik z wykuszem i czerwony napis na dachu. Strona od Nakielskiej jest przyjęta tak samo jak od stawu. */
export function miedzyn(b, base, root, cx, cz, std, szyba, gladki) {
  materialy(std); const T = warsztat(b, cx, cz), { sciana, uklad, box, napis, koniec } = T;
  for (const [i, a, e] of [[0, 0, 1], [4, 0.35, 1], [5, 0, 1], [6, 0, 0.6], [10, 0, 1], [11, 0, 1]]) {
    const w = sciana(i), s0 = a * w.L, s1 = e * w.L, n = Math.max(1, Math.round((s1 - s0) / 17.5)), m = (s1 - s0) / n; box('g', w, s0, s1, 0, 0.7, base + 16, base + 16.7, '#f4e4cb'); box('g', w, s0, s1, 0, 0.45, base + 6.9, base + 7.3, '#f4e4cb');
    for (let k = 0; k < n * 3; k++) { const c = s0 + Math.floor(k / 3) * m + (47 + k % 3 * 93) / 280 * m; box('g', w, c - 1.7, c + 1.7, 0, 0.9, base + 20.2, base + 20.7, '#f1e2c9'); }
    box('g', w, s0, s1, -0.6, 0.35, base + b.h - 0.3, base + b.h + 0.5, '#7a2825');
  }
  { const w = sciana(0), y = base, [x, z] = w.at(0, 0), a = Math.atan2(w.uz, w.ux) + Math.PI / 4, v = uklad(x, z, Math.cos(a), Math.sin(a)); // wykusz na ściętym rogu
    box('g', v, -3.4, 3.4, -3, 1.6, y - 0.6, y + 22.6, '#ecd0ab'); box('g', v, -3.8, 3.8, -3.2, 2, y + 22.6, y + 23.3, '#f4e4cb'); for (const h of [8, 13.6]) { box('g', v, -2.4, 2.4, 1.6, 1.85, y + h - 0.3, y + h + 4.1, '#f7f1e6'); box('s', v, -2, 2, 1.7, 1.95, y + h, y + h + 3.8); } }
  for (const [i, u] of [[2, 0.72]]) { const w = sciana(i), s = u * w.L; napis(w, s, 0.2, base + b.h + 2.6, 40, 5.6, znaki.pole('GALERIA MIEDZYŃ')); for (const k of [-12, 0, 12]) box('g', w, s + k - 0.12, s + k + 0.12, -0.2, 0, base + b.h - 0.4, base + b.h + 2.4, '#5a5d60'); }
  koniec(root, { g: gladki, s: szyba, t: znaki.mat });
}
