// Comfy Park na Glinkach (dawna galeria z Carrefourem, przebudowana w 2026 roku): daszki, witryny, napisy i słup z szyldami według zdjęcia z drona.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FONT, canvasTex } from './models.js';
import { height } from './miasto.js';
import { SLUP } from './galerie-dane.js';

const DACH = 7.6, WYSIEG = 5.5; // spód daszku nad chodnikiem i jak daleko wystaje
/** Napisy: [tekst, kolory kolejnych części]; miejsce na liście to pole na wspólnym obrazku. */
const NAZWY = [['COMFY |PARK', '#2fae5d', '#f0562b'], ['TEDi', '#ffe100'], ['pepco', '#f4f4f4'], ['ROSSMANN', '#e8322c'], ['Carrefour', '#4b86e6'], ['media|expert', '#ffe100', '#f4f4f4'], ['sinsay', '#f4f4f4'], ['WOOLWORTH', '#ee2b2b'],
  ['JYSK', '#f4f4f4'], ['Maxi Zoo', '#f2b61d'], ['Centrum|Rowerowe', '#3f6fe0', '#f0562b'], ['Dr Materac', '#f4f4f4'], ['ŁAP CIUSZEK', '#f4f4f4'], ['Xtreme Fitness', '#f4f4f4']];
const nr = s => NAZWY.findIndex(q => q[0].replace('|', '') === s);
/**
 * Ściany z daszkiem: [numer narożnika, początek i koniec daszku (0-1 od lewej, patrząc z zewnątrz), napisy nad daszkiem [nazwa, miejsce 0-1]].
 * TEDi, Pepco, Rossmann, Centrum Rowerowe i duże COMFY PARK widać na zdjęciu; miejsca pozostałych sklepów są przyjęte.
 */
const PLAN = {
  duzy: { daszki: [[0, 0, 1, []], [1, 0, 1, [['TEDi', 0.17], ['pepco', 0.62], ['ROSSMANN', 0.86]]], [4, 0, 1, [['Carrefour', 0.5]]], [5, 0, 1, []], [6, 0, 1, [['Maxi Zoo', 0.5]]], [7, 0, 1, [['JYSK', 0.12], ['WOOLWORTH', 0.36], ['sinsay', 0.6], ['mediaexpert', 0.84]]], [8, 0, 0.58, [['Xtreme Fitness', 0.3]]]],
    dach: [8, 0.72, 0.98], tablica: [8, [['mediaexpert', 0.86, 11.6, 13], ['TEDi', 0.78, 8.6, 6], ['sinsay', 0.8, 6, 8], ['WOOLWORTH', 0.92, 7.2, 10], ['pepco', 0.93, 4.4, 7]]],
    klimatyzacja: [[1902, 3200], [1910, 3245], [1665, 3262], [1690, 3300], [1735, 3440], [1790, 3425], [1850, 3390], [1915, 3370], [1880, 3420]] },
  maly: { daszki: [[0, 0.24, 1, []], [1, 0, 1, [['CentrumRowerowe', 0.55]]], [2, 0, 1, [['Dr Materac', 0.8], ['ŁAP CIUSZEK', 0.35]]]], dach: [0, 0.02, 0.5], tablica: [0, [['CentrumRowerowe', 0.13, 11, 11]]], klimatyzacja: [[1735, 3012], [1790, 2998], [1840, 2985]] }
};

const obrazek = () => canvasTex(1024, 1024, g => {
  g.clearRect(0, 0, 1024, 1024); g.textBaseline = 'middle';
  const pisz = ([s, ...k], x, y, w, h) => { const p = s.split('|'); g.font = `900 ${h * 0.72}px "Arial Rounded MT Bold", "Segoe UI Black", ${FONT}`; const W = p.map(t => g.measureText(t).width), S = W.reduce((a, b) => a + b), q = Math.min(1, w * 0.96 / S); g.save(); g.translate(x + (w - S * q) / 2, y + h / 2); g.scale(q, 1); let u = 0; p.forEach((t, i) => { g.fillStyle = k[i % k.length]; g.fillText(t, u, h * 0.04); u += W[i]; }); g.restore(); };
  NAZWY.forEach((q, i) => pisz(q, i % 2 * 384 + 4, (i >> 1) * 128 + 8, 376, 112));
  g.fillStyle = '#4a4f54'; g.fillRect(768, 0, 256, 1024); g.fillStyle = '#33373b'; for (let y = 0; y < 1024; y += 92) g.fillRect(768, y, 256, 3);
  pisz(['COMFY', '#2fae5d'], 776, 14, 240, 92); pisz(['PARK', '#f0562b'], 776, 100, 240, 92);
  ['Carrefour', 'JYSK', 'TEDi', 'mediaexpert', 'sinsay', 'Maxi Zoo', 'ROSSMANN', 'WOOLWORTH', 'pepco'].forEach((s, i) => pisz(NAZWY[nr(s)], 780, 196 + i * 91, 232, 84));
});
let mat = null;

/** Dokłada do budynku `b` wszystko, co wystaje poza ściany. `szyba` i `gladki` to materiały wspólne z innymi galeriami. */
export function comfyPark(b, base, root, cx, cz, std, szyba, gladki) {
  mat ??= (tex => std({ map: tex, emissiveMap: tex, emissive: '#fff', emissiveIntensity: 0.35, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.5 }))(obrazek());
  const duzy = b.r.length > 20, plan = PLAN[duzy ? 'duzy' : 'maly'], n = b.r.length / 2, G = { g: [], s: [], t: [] }, C = new THREE.Color();
  const sciana = i => { const j = (i + 1) % n, x = b.r[i * 2], z = b.r[i * 2 + 1], L = Math.hypot(b.r[j * 2] - x, b.r[j * 2 + 1] - z), ux = (b.r[j * 2] - x) / L, uz = (b.r[j * 2 + 1] - z) / L; return { x, z, L, ux, uz, at: (s, o) => [x + ux * s - uz * o, z + uz * s + ux * o] }; };
  const daj = (k, g, c = '#fff') => { C.set(c); const m = g.attributes.position.count, q = new Float32Array(m * 3); for (let i = 0; i < m; i++) q.set([C.r, C.g, C.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(q, 3)); G[k].push(g); };
  /** Skrzynka przy ścianie `w`: od `s0` do `s1` wzdłuż, od `o0` do `o1` przed ścianą. */
  const box = (k, w, s0, s1, o0, o1, y0, y1, c) => { const [x, z] = w.at((s0 + s1) / 2, (o0 + o1) / 2); daj(k, new THREE.BoxGeometry(s1 - s0, y1 - y0, o1 - o0).rotateY(-Math.atan2(w.uz, w.ux)).translate(x - cx, (y0 + y1) / 2, z - cz), c); };
  const napis = (w, s, o, y, sz, wy, [u0, v0, u1, v1]) => { const g = new THREE.PlaneGeometry(sz, wy), [x, z] = w.at(s, o), uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) ? u1 : u0, uv.getY(i) ? v1 : v0); daj('t', g.rotateY(-Math.atan2(w.uz, w.ux)).translate(x - cx, y, z - cz)); };
  const pole = s => { const i = nr(s), x = i % 2 * 384, y = (i >> 1) * 128; return [x / 1024, 1 - (y + 128) / 1024, (x + 384) / 1024, 1 - y / 1024]; };

  for (const [i, a, e, nap] of plan.daszki) {
    const w = sciana(i), s0 = a * w.L, s1 = e * w.L, obok = (k, poczatek) => { // daszek zachodzi na róg tam, gdzie po drugiej stronie też jest daszek
      const d = plan.daszki.find(q => q[0] === (k + n) % n); if (!d || (poczatek ? d[2] < 1 : d[1] > 0)) return 0; const v = sciana((k + n) % n), kr = poczatek ? v.ux * w.uz - v.uz * w.ux : w.ux * v.uz - w.uz * v.ux, co = v.ux * w.ux + v.uz * w.uz; return -WYSIEG * kr / (1 + co); };
    const e0 = a ? 0 : obok(i - 1, true), e1 = e < 1 ? 0 : obok(i + 1, false), y = base + DACH, P = [w.at(s0, 0), w.at(s1, 0), w.at(s1 + e1, WYSIEG), w.at(s0 - e0, WYSIEG)];
    const g = new THREE.BufferGeometry(), V = P.flatMap(p => [p[0] - cx, y + 0.95, p[1] - cz]).concat(P.flatMap(p => [p[0] - cx, y, p[1] - cz])); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(16), 2)); g.setIndex([0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7]);
    const q = g.toNonIndexed(); q.computeVertexNormals(); daj('g', q, '#c3c7ca');
    box('g', w, s0 - e0, s1 + e1, WYSIEG - 0.1, WYSIEG + 0.25, y - 0.15, y + 1.1, '#e8571f'); if (a) box('g', w, s0 - 0.25, s0, 0, WYSIEG + 0.25, y - 0.15, y + 1.1, '#e8571f'); if (e < 1) box('g', w, s1, s1 + 0.25, 0, WYSIEG + 0.25, y - 0.15, y + 1.1, '#e8571f');
    const m = w.at((s0 + s1) / 2, 3), dol = Math.min(base, height(...m)) - 0.4; box('s', w, s0 + 1, s1 - 1, 0, 0.25, dol, y); // witryny: co trzecie pole jasny filar, między nimi cienkie słupki
    for (let k = 0, l = Math.max(2, Math.round((s1 - s0) / 4)); k <= l; k++) { const s = s0 + 1 + (s1 - s0 - 2) * k / l, f = k % 6 === 0 ? 0.8 : 0.12; box('g', w, s - f, s + f, 0, 0.5, dol, y, k % 6 === 0 ? '#e3e5e6' : '#2a2d30'); }
    box('g', w, s0 + 1, s1 - 1, 0, 0.45, base + 5.4, base + 5.65, '#2a2d30');
    for (const [s, u] of nap) napis(w, u * w.L, 0.3, base + 12.1, 21, 6.6, pole(s));
  }
  { const [i, a, e] = plan.dach, w = sciana(i), l = (e - a) * w.L, s = (a + e) / 2 * w.L; napis(w, s, 0.4, base + b.h + 1.9, l, Math.min(5.2, l / 4), pole('COMFY PARK')); for (let k = 0; k < 5; k++) { const x = a * w.L + l * (0.06 + k * 0.22); box('g', w, x - 0.12, x + 0.12, 0, 0.25, base + b.h - 0.5, base + b.h + 2.4, '#4a4f54'); } }
  for (const [s, u, y, sz] of plan.tablica[1]) { const w = sciana(plan.tablica[0]); napis(w, u * w.L, 0.3, base + y, sz, sz * 0.3, pole(s)); }
  for (const [x, z] of plan.klimatyzacja) daj('g', new THREE.BoxGeometry(5, 2.6, 3.6).rotateY(0.23).translate(x - cx, base + b.h + 1.6, z - cz), '#eceeef');
  if (!duzy) { // słup z szyldami przy rondzie
    const { x, z, r, a, h } = SLUP, y = height(x, z), D = h * 0.4, w = { ux: Math.cos(a), uz: Math.sin(a), at: (s, o) => [x + Math.cos(a) * s - Math.sin(a) * o, z + Math.sin(a) * s + Math.cos(a) * o] };
    daj('g', new THREE.CylinderGeometry(1.3, 1.3, D + 1, 12).translate(x - cx, y + D / 2, z - cz), '#34383c'); box('g', w, -r, r, -r * 0.7, r * 0.7, y + D, y + h, '#3b4044');
    for (const [t, d] of [[0, r * 0.7], [Math.PI, r * 0.7], [Math.PI / 2, r], [-Math.PI / 2, r]]) { const v = { ux: Math.cos(a + t), uz: Math.sin(a + t) }; v.at = (s, o) => [x + v.ux * s - v.uz * o, z + v.uz * s + v.ux * o]; napis(v, 0, d + 0.1, y + (D + h) / 2, (d === r ? 1.4 : 2) * r, h - D - 0.6, [0.75, 0, 1, 1]); }
  }
  for (const [k, m] of [['g', gladki], ['s', szyba], ['t', mat]]) { const q = new THREE.Mesh(mergeGeometries(G[k].map(g => (g.index ? g.toNonIndexed() : g))), m); q.castShadow = q.receiveShadow = k !== 't'; root.add(q); }
}
