// Parki rysowane według zdjęć: fontanna Potop, Łuczniczka i pomniki, kwietniki, krzewy, głazy nad stawem i latarnie. Dane: js/parki-dane.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { height } from './miasto.js';
import { AQUANUTKA, BASEN_POTOPU, KWIETNIKI, PARKI, POMNIKI, POTOP, najblizszaAleja, parkPomnika, wParkowym, zPotopu } from './parki-dane.js';
import * as R from './rzezby.js';
import { box } from './models.js';
import { TELEFON } from './telefon.js';

const TILE = 1000, KOLOR = { braz: '#4a4f46', granit: '#b9b0a4', czarny: '#1d1e20' }, los = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const C = new THREE.Color(), maluj = (g, c) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); C.set(c); const n = q.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([C.r, C.g, C.b], i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); return q; };
const rura = (p, r, n = 24) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(q => new THREE.Vector3(...q))), n, r, 6);
const cyl = (r0, r1, h, y = 0, n = 10, x = 0, z = 0) => new THREE.CylinderGeometry(r1, r0, h, n).translate(x, y + h / 2, z);

export function parkiKit(std) {
  // Krzew: kępa gałązek przy samej ziemi; liście mają te same co drzewa
  const karty = Array.from({ length: 16 }, (_, i) => { const a = i * 2.4, y = los(i, 3), d = 0.75 * Math.sqrt(1 - y * y * 0.7), k = 1.15 + los(i, 5) * 0.5; return new THREE.PlaneGeometry(k, k).rotateZ(i).rotateX((los(i, 7) - 0.5) * 1.6).rotateY(i * 1.9).translate(Math.cos(a) * d, 0.4 + y * 0.95, Math.sin(a) * d); });
  const krzew = mergeGeometries(karty), p = krzew.attributes.position, n = krzew.attributes.normal, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3(p.getX(i), p.getY(i) - 0.3, p.getZ(i)), s = Math.min(1, 0.5 + v.length() * 0.35); v.normalize(); n.setXYZ(i, v.x * 0.8, v.y * 0.6 + 0.5, v.z * 0.8); c.set([s, s, s], i * 3); } krzew.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return { krzew, kwiat: new THREE.OctahedronGeometry(0.34).scale(1, 0.7, 1), kwiatM: std({ roughness: 0.95 }), glaz: new THREE.IcosahedronGeometry(1, 1).scale(1, 0.62, 0.8), glazM: std({ color: '#77736b', roughness: 0.95, flatShading: true }), piana: std({ color: '#f4fafc', transparent: true, opacity: 0.55, roughness: 0.3, depthWrite: false }),
    slup: mergeGeometries([cyl(0.34, 0.3, 1.6), cyl(0.16, 0.11, 8.4, 1.6)]), slupM: std({ color: '#a9a69f', roughness: 0.9 }), klosz: mergeGeometries([cyl(0.2, 0.62, 0.5, 10, 12), cyl(0.7, 0.62, 0.16, 10.5, 12)]) };
}
export const parkiBin = k => [k.kwiatM, k.glazM, k.piana, k.slupM];

const RZEZBY = { potop: ['POTOP', TELEFON ? 0.32 : 0.22, -0.3], luczniczka: ['LUCZNICZKA', TELEFON ? 0.13 : 0.1], stojacy: ['STOJACY', TELEFON ? 0.26 : 0.21], oparty: ['OPARTY', TELEFON ? 0.26 : 0.21], popiersie: ['POPIERSIE', TELEFON ? 0.16 : 0.13], kopernik: ['KOPERNIK', TELEFON ? 0.18 : 0.13], siedzacy: ['SIEDZACY', TELEFON ? 0.2 : 0.14] }, gotowe = new Map();
/** Ulepiona rzeźba; powstaje raz, przy pierwszym spotkaniu. */
function* rzezba(k) { if (!gotowe.has(k)) { const [n, oczko, dno] = RZEZBY[k]; gotowe.set(k, yield* R.ulep(R[n](), oczko, dno)); } return gotowe.get(k); }

/** Bryły jednego pomnika w jego układzie (front w stronę +z). */
function* pomnik(rodzaj, kolor) {
  const o = [], k = KOLOR[kolor], dodaj = (g, c) => o.push(maluj(g, c)), figura = function* (n, y, s = 1) { const g = (yield* rzezba(n)).clone(); if (s !== 1) g.scale(s, s, s); dodaj(g.translate(0, y, 0), k); };
  if (rodzaj === 'luczniczka') { dodaj(box(3, 0.4, 3, 0, 0.1, 0), '#8d7f77'); dodaj(box(2.3, 2.5, 2.3, 0, 1.5, 0), '#94776a'); yield* figura('luczniczka', 2.8); dodaj(rura(R.LUK, 0.07).translate(0, 2.8, 0), k); dodaj(rura(R.STRZALA, 0.035, 2).translate(0, 2.8, 0), k); }
  else if (rodzaj === 'witos') { dodaj(box(2.6, 0.4, 2.6, 0, 0.1, 0), '#a39d92'); dodaj(box(1.7, 5.6, 1.4, 0, 3, 0), '#a8a298'); for (const [y, w] of [[4.7, 1.1], [4.3, 0.8], [3.9, 0.9], [3.4, 0.6]]) dodaj(box(w, 0.16, 0.04, 0, y, 0.71), '#5d5850'); yield* figura('popiersie', 5.8, 0.85); }
  else if (rodzaj === 'popiersie') { dodaj(box(1.9, 2.9, 1.5, 0, 1.3, 0), '#aaa49a'); yield* figura('popiersie', 2.85, 0.95); }
  else if (rodzaj === 'kopernik') { dodaj(box(4.4, 0.5, 4.2, 0, 0.1, 0), '#96908a'); yield* figura('kopernik', 0.4); }
  else if (rodzaj === 'stela') { dodaj(box(3.4, 0.4, 1.8, 0, 0.1, 0), '#5a5a5c'); dodaj(box(2.4, 3.4, 0.5, 0, 1.9, 0), k); for (let i = 0; i < 4; i++) dodaj(box(1.6 - i % 2 * 0.4, 0.12, 0.03, 0, 2.8 - i * 0.35, 0.26), '#c9b98a'); }
  else if (rodzaj === 'mapa') { dodaj(box(2.4, 1.5, 1.4, 0, 0.6, -0.1), '#a49d92'); dodaj(new THREE.BoxGeometry(2.9, 0.16, 2).rotateX(0.35).translate(0, 1.6, 0), '#4d5650'); dodaj(new THREE.BoxGeometry(2.5, 0.05, 1.6).rotateX(0.35).translate(0, 1.7, 0.03), '#7f9a6c'); }
  else if (rodzaj === 'laweczka') { for (let i = 0; i < 3; i++) { dodaj(box(4.4, 0.12, 0.34, 0, 1, -0.45 + i * 0.4), '#6d4b30'); if (i) dodaj(box(4.4, 0.32, 0.1, 0, 1.2 + i * 0.42, -0.72), '#6d4b30'); } for (const x of [-1.9, 1.9]) dodaj(box(0.14, 1, 1.1, x, 0.5, -0.1), '#26282a'); yield* figura('siedzacy', 0, 1); }
  else { dodaj(box(2.8, 0.7, 2.6, 0, 0.2, 0), '#97918a'); dodaj(box(2.2, 0.8, 2, 0, 0.9, 0), kolor === 'granit' ? k : '#a39c92'); if (rodzaj === 'oparty') dodaj(box(0.9, 2.6, 0.9, -0.75, 2.55, -0.1), k); if (rodzaj === 'oparty') dodaj(box(0.8, 1, 0.9, 0.12, 1.75, 0.95), k); yield* figura(rodzaj, 1.28); }
  return o;
}

/** Murowany basen: obrys (x, z), profil ściany [odsunięcie na zewnątrz, wysokość] od ziemi po środek. */
function basen(p, profil, kolor) {
  let A = 0; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; A += a[0] * b[1] - b[0] * a[1]; }); const s = A > 0 ? 1 : -1, n = p.length;
  const N = p.map((a, i) => { const e = p[(i + n - 1) % n], f = p[(i + 1) % n], k = (q, r) => { const l = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1; return [(r[1] - q[1]) / l * s, -(r[0] - q[0]) / l * s]; }, u = k(e, a), w = k(a, f), d = Math.max(0.45, 1 + u[0] * w[0] + u[1] * w[1]); return [(u[0] + w[0]) / d, (u[1] + w[1]) / d]; });
  const v = []; for (let j = 0; j + 1 < profil.length; j++) for (let i = 0; i < n; i++) { const k = (i + 1) % n, P = (q, [o, y]) => [p[q][0] + N[q][0] * o, y, p[q][1] + N[q][1] * o], a = P(i, profil[j]), b = P(k, profil[j]), c = P(k, profil[j + 1]), d = P(i, profil[j + 1]); s > 0 ? v.push(...a, ...c, ...b, ...a, ...d, ...c) : v.push(...a, ...b, ...c, ...a, ...c, ...d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return maluj(g, kolor);
}
const tafla = (p, y) => new THREE.ShapeGeometry(new THREE.Shape(p.map(q => new THREE.Vector2(q[0], -q[1])))).rotateX(-Math.PI / 2).translate(0, y, 0);
/** Struga wody: łuk od `a` do `b` o wysokości `h`. */
const struga = (a, b, h, r = 0.09) => rura([0, 0.25, 0.5, 0.75, 1].map(t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + h * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]), r, 10);
const pary = l => Array.from({ length: l.length / 2 }, (_, i) => [l[i * 2], l[i * 2 + 1]]);

export function* parkiTile(t, root, cx, cz, kit, { many, mat4, clear, props, ground, wstega }, cells) {
  const moje = (x, z) => x >= t.ox && x < t.ox + TILE && z >= t.oz && z < t.oz + TILE, tu = (x, z) => moje(x, z) && clear(x, z), K = kit.parki;
  for (const [nazwa, park] of Object.entries(PARKI)) {
    const o = park.obrys, X = o.filter((_, i) => !(i % 2)), Z = o.filter((_, i) => i % 2), B = [Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z)]; if (B[1] < t.ox || B[0] > t.ox + TILE || B[3] < t.oz || B[2] > t.oz + TILE) continue;
    const at = [(B[0] + B[1]) / 2, (B[2] + B[3]) / 2, Math.max(B[1] - B[0], B[3] - B[2]) / 2], grupa = (lim, a = at) => { const g = new THREE.Group(); g.position.set(-cx, 0, -cz); g.userData = { at: a, lim }; return g; }, koniec = g => { if (g.children.length) { root.add(g); cells.push(g); } };
    // Alejki: żwir z kamiennym obrzeżem albo betonowe płytki, z okrągłymi łatami na zakrętach
    for (const [r, wierzch, brzeg] of [[1, 'pZwir', 7], [2, 'pPlytki', 7.2]]) {
      const l = park.aleje.filter(q => q[0] === r).map(q => q.slice(1)); if (!l.length) continue; const w = brzeg - 0.9;
      const kola = q => l.flatMap(a => pary(a).map(([x, z]) => Array.from({ length: 10 }, (_, i) => [x + Math.cos(i * 0.6283) * q / 2, z + Math.sin(i * 0.6283) * q / 2]))), swoje = q => q.filter(p => moje((p[0][0] + p[2][0]) / 2, (p[0][1] + p[2][1]) / 2));
      yield* ground(swoje([...wstega(l, 0, brzeg), ...kola(brzeg)]), kit.flat.pObrzeze, -12.9, 5); yield* ground(swoje([...wstega(l, 0, w), ...kola(w)]), kit.flat[wierzch], -12.85, 5);
    }
    // Krzewy w zaroślach i na rabatach, w kratkach, żeby dalekie znikały
    const kratki = new Map(); for (const [nr, r] of park.krzewy.entries()) { const q = pary(r), x0 = Math.min(...q.map(a => a[0])), x1 = Math.max(...q.map(a => a[0])), z0 = Math.min(...q.map(a => a[1])), z1 = Math.max(...q.map(a => a[1])), S = 6.5;
      for (let x = x0; x < x1; x += S) for (let z = z0; z < z1; z += S) { const a = x + los(x, z) * S, b = z + los(z, x) * S; if (los(x + 3, z) > 0.62 || !wParkowym(r, a, b) || !tu(a, b) || najblizszaAleja(a, b).d < 5.4 || t.water.some(p => wParkowym(p[0], a, b)) || t.builds.some(p => wParkowym(p.r, a, b))) continue; const k = `${Math.floor(a / 125)}_${Math.floor(b / 125)}`, m = kratki.get(k) ?? []; m.push([a, b, 0.9 + los(a, b) * 1.1, nr]); kratki.set(k, m); } }
    yield; for (const [k, l] of kratki) { const [i, j] = k.split('_').map(Number), g = grupa(150, [i * 125 + 62, j * 125 + 62, 62]); const m = l.map((p, i) => mat4(p[0], height(p[0], p[1]) - 0.1, p[1], i * 1.3, [p[2], p[2] * (0.75 + los(i, 2) * 0.5), p[2]])); props?.inst(many(K.krzew, kit.leaf, m, { parent: g, cast: false, colors: l.map(p => ['#5f8a3c', '#4d7836', '#7da04a', '#55803c', p[3] % 5 === 2 ? '#a8483a' : '#6b9440'][Math.floor(los(p[0], 9) * 5)]) }), l); koniec(g); } yield;
    // Pomniki parku, blisko stojące w jednej bryle; dalekie znikają
    const bryly = [], okolice = new Map(), wsk = POMNIKI.filter(p => parkPomnika(p[0], p[1]) === nazwa && tu(p[0], p[1]));
    for (const [x, z, rodzaj, kolor, kat] of wsk) { const c = najblizszaAleja(x, z), a = kat ?? Math.atan2(c.z - z, c.x - x), y = height(x, z), k = `${Math.floor(x / 160)}_${Math.floor(z / 160)}`, l = okolice.get(k) ?? []; okolice.set(k, l); for (const g of yield* pomnik(rodzaj, kolor)) l.push(g.rotateY(Math.PI / 2 - a).translate(x, y, z)); yield; }
    const woda = [], strugi = [];
    if (nazwa === 'kazimierza' && tu(POTOP.x, POTOP.z)) {
      const y = height(POTOP.x, POTOP.z), P = BASEN_POTOPU.map(([u, w]) => zPotopu(u, w)), kat = Math.atan2(POTOP.uz, POTOP.ux), front = -1; // front rzeźby patrzy na północ, więc jej prawa strona to zachód
      yield* ground([Array.from({ length: 32 }, (_, i) => { const a = i / 32 * 6.2832; return zPotopu(Math.cos(a) * 27, Math.sin(a) * 19); })], kit.flat.pPlac, -12.8, 5);
      const kolka = []; for (let i = 0; i < 26; i++) { const a = i / 26 * 6.2832, [x, z] = zPotopu(Math.cos(a) * 24.4, Math.sin(a) * 16.4); for (let k = 0; k < 9; k++) { const q = j => [x + Math.cos(j * 0.698) * 1.1, z + Math.sin(j * 0.698) * 1.1], w = j => [x + Math.cos(j * 0.698) * 0.8, z + Math.sin(j * 0.698) * 0.8]; kolka.push([q(k), q(k + 1), w(k + 1), w(k)]); } } yield* ground(kolka, kit.flat.pKolo, -12.75); // mozaika w koła
      bryly.push(basen(P, [[2.7, -0.6], [2.7, 0.3], [1.9, 0.3], [1.9, 0.6], [1.1, 0.6], [1.1, 0.9], [0.5, 0.9]], '#a89186').translate(0, y, 0), basen(P, [[0.5, 0.9], [0.35, 1.2], [0.1, 1.4], [0.15, 2], [0.5, 2.3], [0.55, 2.6], [-0.55, 2.6], [-0.55, 1.2]], '#96695c').translate(0, y, 0));
      woda.push(tafla(P, y + 1.9)); const g = (yield* rzezba('potop')).clone(); bryly.push(maluj(g.rotateY(Math.PI - kat).translate(POTOP.x, y + 1.85, POTOP.z), '#565d57')); yield;
      const W = (u, h, w) => { const [x, z] = zPotopu(u, w); return [x, y + 1.9 + h, z]; }; for (const e of [-1, 1]) { for (const [u, w] of [[14.6, 0], [13.4, 4.2], [13.4, -4.2], [10.4, 5.8], [10.4, -5.8]]) strugi.push(struga(W(e * u, 0, w), W(e * (u - 5), 0.2, w * 0.35), 3)); for (const u of [3.4, 7]) for (const w of [-7.4, 7.4]) strugi.push(struga(W(e * u, 0, w * front), W(e * u * 0.7, 0.4, w * front * 0.5), 3.6)); }
    }
    if (nazwa === 'kochanowskiego' && tu(1244, -1600)) {
      const y = height(1244, -1600), P = pary(AQUANUTKA); yield* ground([Array.from({ length: 24 }, (_, i) => [1244 + Math.cos(i * 0.2618) * 31, -1600 + Math.sin(i * 0.2618) * 31])], kit.flat.pPlac, -12.8, 5);
      bryly.push(basen(P, [[0.3, -0.6], [0.3, 0.9], [-0.9, 0.9], [-0.9, 0]], '#8b8d8e').translate(0, y, 0)); woda.push(tafla(P, y + 0.6));
      for (let i = 0; i < 9; i++) { const u = (i - 4) * 3.6, x = 1244 + 0.84 * u * 0.62, z = -1600 - 0.54 * u * 0.62, h = 3 + 4 * Math.cos(i * 0.785 - 3.14) ** 2; strugi.push(cyl(0.13, 0.05, h, y + 0.6, 6, x, z)); for (const e of [-1, 1]) strugi.push(struga([x + 0.54 * e * 9, y + 0.6, z + 0.84 * e * 9], [x + 0.54 * e, y + 0.6, z + 0.84 * e], 3.2)); }
      // Muzyczny plac zabaw: dzwony rurowe, piszczałki i ksylofon
      const g = (x, z) => height(x, z), stal = '#c3c8cc', drewno = '#b98a4e'; for (let i = 0; i < 6; i++) { const x = 1477 + i * 0.9, z = -1816 - i * 1.5; bryly.push(maluj(cyl(0.16, 0.16, 3.4 + i * 0.7, 0, 8).translate(x, g(x, z), z), stal)); }
      for (let i = 0; i < 7; i++) { const x = 1496 + i * 0.62, z = -1835.4, h = 2.4 + i * 0.55; bryly.push(maluj(rura([[0, 0, 0], [0, h, 0], [0, h + 0.5, 0.25], [0, h + 0.55, 0.7]], 0.17, 8).translate(x, g(x, z), z), stal)); } { const x = 1503, z = -1806, y1 = g(x, z); for (const e of [-1.6, 1.6]) bryly.push(maluj(box(0.3, 1.7, 1, e, 0.8, 0).translate(x, y1, z), drewno)); for (let i = 0; i < 9; i++) bryly.push(maluj(box(0.28, 0.1, 1.5 - i * 0.09, -1.4 + i * 0.35, 1.7, 0).translate(x, y1, z), i % 2 ? '#c9402f' : '#d8b04a')); }
    }
    for (const [k, l] of okolice) { const [i, j] = k.split('_').map(Number), g = grupa(230, [i * 160 + 80, j * 160 + 80, 80]), m = new THREE.Mesh(mergeGeometries(l), kit.meble.solid); m.castShadow = m.receiveShadow = true; g.add(m); koniec(g); }
    { const g = grupa(480); if (bryly.length) { const m = new THREE.Mesh(mergeGeometries(bryly), kit.meble.solid); m.castShadow = m.receiveShadow = true; g.add(m); } if (woda.length) { const m = new THREE.Mesh(mergeGeometries(woda), kit.meble.water); m.receiveShadow = true; g.add(m); } if (strugi.length) g.add(new THREE.Mesh(mergeGeometries(strugi.map(q => { const w = q.toNonIndexed(); w.deleteAttribute('uv'); return w; })), K.piana)); koniec(g); } yield;
    // Kwietniki: pas bratków, żywopłot i niskie krzewy w środku
    for (const [nr, [r, kol]] of KWIETNIKI.entries()) {
      const q = r.length === 3 ? Array.from({ length: 28 }, (_, i) => [r[0] + Math.cos(i * 0.2244) * r[2], r[1] + Math.sin(i * 0.2244) * r[2]]) : pary(r), s = q.reduce((a, p) => [a[0] + p[0] / q.length, a[1] + p[1] / q.length], [0, 0]); if (!wParkowym(o, s[0], s[1]) && !(nazwa === 'kochanowskiego' && nr === 1) || !tu(...s)) continue;
      const pas = (f, co) => { const l = []; let run = 0; q.forEach((a, i) => { const b = q[(i + 1) % q.length], P = p => [s[0] + (p[0] - s[0]) * f, s[1] + (p[1] - s[1]) * f], A = P(a), D = P(b), d = Math.hypot(D[0] - A[0], D[1] - A[1]); for (; run < d; run += co) l.push([A[0] + (D[0] - A[0]) * run / d, A[1] + (D[1] - A[1]) * run / d]); run -= d; }); return l.filter(p => t.trees.every(d => Math.hypot(d[0] - p[0], d[1] - p[1]) > 1)); };
      const g = grupa(210, [s[0], s[1], 30]), kw = [0.94, 0.91, 0.88].flatMap((f, i) => pas(f, TELEFON ? 0.95 : 0.62).map(p => [...p, i])), zy = [...pas(0.8, 1.3), ...pas(0.52, 1.3)], sr = [...pas(0.38, 2), ...pas(0.18, 2)];
      many(K.kwiat, K.kwiatM, kw.map((p, i) => mat4(p[0], height(p[0], p[1]) + 0.18, p[1], i, 0.9 + los(i) * 0.5)), { parent: g, cast: false, colors: kw.map((p, i) => kol[(p[2] + (los(i, 4) > 0.8 ? 1 : 0)) % 3]) });
      many(K.krzew, kit.leaf, zy.map((p, i) => mat4(p[0], height(p[0], p[1]) - 0.1, p[1], i * 1.7, [0.62, 0.72, 0.62])), { parent: g, cast: false, colors: ['#4a7434', '#557f3a'] }); many(K.krzew, kit.leaf, sr.map((p, i) => mat4(p[0], height(p[0], p[1]) - 0.1, p[1], i * 2.1, 0.8 + los(i, 8) * 0.4)), { parent: g, cast: false, colors: nr === 2 ? ['#a63a34', '#8e2f30', '#b54a3a'] : ['#7f9c4c', '#c9b04a', '#6c8f42'] }); koniec(g); yield;
    }
    if (nazwa === 'kazimierza') { // głazy na brzegach stawów i wyspy, domek dla kaczek
      const l = []; for (const p of t.water) for (const r of p) { const q = pary(r); if (!q.some(a => wParkowym(o, ...a))) continue; q.forEach((a, i) => { const b = q[(i + 1) % q.length], d = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let u = 0; u < d; u += 2.1) if (los(a[0] + u, i) < 0.8) l.push([a[0] + (b[0] - a[0]) * u / d + (los(u, i) - 0.5) * 1.2, a[1] + (b[1] - a[1]) * u / d + (los(i, u) - 0.5) * 1.2]); }); }
      const g = grupa(260), w = l.filter(p => tu(...p)); many(K.glaz, K.glazM, w.map((p, i) => mat4(p[0], height(p[0], p[1]) + 0.05, p[1], los(i) * 6, 0.5 + los(i, 6) ** 2 * 0.9)), { parent: g, colors: ['#fff', '#e4ddd2', '#d5d3d0', '#f2e6d8'] });
      if (tu(622, -626)) { const y = height(622, -626), d = mergeGeometries([maluj(box(2, 1.5, 1.7, 0, 0.9, 0), '#eceae2'), maluj(box(0.6, 0.8, 0.1, 0, 0.7, 0.86), '#2b2b2b'), maluj(new THREE.ConeGeometry(1.75, 1.1, 4).rotateY(0.785).translate(0, 2.2, 0), '#c1602f')].map(q => q.translate(616, y, -628))), m = new THREE.Mesh(d, kit.meble.solid); m.castShadow = true; g.add(m); } koniec(g); yield;
    }
  }
  const l = t.lamps.filter(p => p.parkowa && clear(p[0], p[1])); if (l.length) { const g = new THREE.Group(); g.position.set(-cx, 0, -cz); root.add(g); const M = l.map(p => mat4(p[0], height(p[0], p[1]), p[1], -p[2])); props?.inst(many(K.slup, K.slupM, M, { parent: g }), l); props?.inst(many(K.klosz, kit.glow, M, { parent: g, cast: false }), l); if (kit.pool) props?.inst(many(kit.poolGeo, kit.pool, M, { parent: g, cast: false, receive: false }), l, 1, true); }
}
