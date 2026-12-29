// Stadion Zawiszy i okolice: niebieska bieżnia, boisko, trybuny z zadaszeniem od Gdańskiej, maszty, boisko treningowe.
// Wygląd według zdjęć i opisów BCS Bydgoszcz/Wikipedii jako wzoru; dane: js/zawisza-dane.js.
import * as THREE from 'three';
import { TILE, height } from './miasto.js';
import { FONT, box, canvasTex, merge } from './models.js';
import { MASZTY, STADION } from './zawisza-dane.js';

const C = new THREE.Color();
const maluj = (g, c) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); C.set(c); const n = q.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([C.r, C.g, C.b], i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); return q; };
const cyl = (r0, r1, h, x, y, z, n = 8) => new THREE.CylinderGeometry(r1, r0, h, n).translate(x, y + h / 2, z);
const rura = (a, b, r) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A); return new THREE.CylinderGeometry(r, r, d.length(), 6).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); };
/** Punkt obrysu stadionu (zaokrąglony prostokąt): rx, rz to półosie w jednostkach świata. */
const obrys = (rx, rz, a) => { const c = Math.cos(a), s = Math.sin(a), p = 0.62; return [rx * Math.sign(c) * Math.abs(c) ** p, rz * Math.sign(s) * Math.abs(s) ** p]; };
/** Pierścień między dwoma obrysami, opcjonalnie wznoszący się na zewnątrz (trybuny). */
function pierscien(cx, cz, y, rx0, rz0, rx1, rz1, wzniesienie = 0) {
  const N = 72, pos = [], idx = [];
  for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, [x0, z0] = obrys(rx0, rz0, a), [x1, z1] = obrys(rx1, rz1, a); pos.push(cx + x0, y, cz + z0, cx + x1, y + wzniesienie, cz + z1); }
  for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

export function* zawiszaTile(t, root, cx, cz, std) {
  const here = (x, z) => x >= t.ox && x < t.ox + TILE && z >= t.oz && z < t.oz + TILE;
  if (!here(STADION.x, STADION.z)) return;
  const g = new THREE.Group(); g.position.set(-cx, 0, -cz); root.add(g);
  const bryly = [], dodaj = (geo, c) => bryly.push(maluj(geo, c)), Y = (x, z) => height(x, z);
  const { x: sx, z: sz } = STADION, y = Y(sx, sz);
  const tablica = (x, z, a, tekst, kolor = '#14457e', w = 30) => {
    dodaj(cyl(0.22, 0.22, 7, x, Y(x, z), z, 6), '#3c4043');
    const tex = canvasTex(1024, 160, (c, ww, h) => { c.fillStyle = kolor; c.fillRect(0, 0, ww, h); c.fillStyle = '#fff'; c.font = `700 76px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(tekst, ww / 2, h / 2 + 3, ww - 40); }, { repeat: [1, 1] });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.156).rotateY(a).translate(x, Y(x, z) + 8.6, z), std({ map: tex, side: THREE.DoubleSide, roughness: 0.7 })); m.userData.own = true; g.add(m);
  };
  // Boisko 105 x 68 m w pasy, linie i bramki; oś długa północ-południe jak w rzeczywistości
  for (let i = 0; i < 10; i++) dodaj(box(136, 0.35, 21, sx, y + 0.55, sz - 94.5 + i * 21), i % 2 ? '#4d8a38' : '#579c40');
  const linia = (w, d, dx, dz) => dodaj(box(w, 0.22, d, sx + dx, y + 0.82, sz + dz), '#f4f6f2');
  linia(136, 0.7, 0, -105); linia(136, 0.7, 0, 105); linia(0.7, 210, -68, 0); linia(0.7, 210, 68, 0); linia(136, 0.7, 0, 0);
  for (const e of [-1, 1]) { linia(80, 0.7, 0, e * 72); linia(0.7, 33, -40, e * 88.5); linia(0.7, 33, 40, e * 88.5); // pola karne
    for (const s of [-1, 1]) dodaj(cyl(0.28, 0.28, 4.9, sx + s * 14.6, y + 0.7, sz + e * 105, 7), '#f4f6f2');
    dodaj(rura([sx - 14.6, y + 5.6, sz + e * 105], [sx + 14.6, y + 5.6, sz + e * 105], 0.28), '#f4f6f2'); }
  dodaj(new THREE.RingGeometry(17.8, 18.5, 40).rotateX(-Math.PI / 2).translate(sx, y + 0.85, sz), '#f4f6f2'); // koło środkowe
  // Niebieska 9-torowa bieżnia Conipur wokół boiska, z liniami torów i zielonym poboczem
  dodaj(pierscien(sx, sz, y + 0.45, 74, 112, 112, 152), '#2f6fb4');
  for (let i = 1; i < 9; i++) { const r = i / 9; dodaj(pierscien(sx, sz, y + 0.58, 74 + 38 * r, 112 + 40 * r, 74.5 + 38 * r, 112.5 + 40 * r), '#dfe9f2'); }
  dodaj(pierscien(sx, sz, y + 0.4, 112, 152, 120, 160), '#5d8a44');
  // Trybuny: nachylony pierścień siedzisk w pasy błękitu i bieli nad generyczną misą z danych miasta
  const pasy = ['#2b5ea8', '#3a74c4', '#e8edf2', '#2b5ea8', '#3a74c4', '#274f8c'];
  for (let i = 0; i < pasy.length; i++) { const r0 = i / pasy.length, r1 = (i + 1) / pasy.length;
    dodaj(pierscien(sx, sz, y + 2 + 24 * r0, 120 + 52 * r0, 160 + 52 * r0, 120 + 52 * r1, 160 + 52 * r1, 24 / pasy.length), pasy[i]); }
  dodaj(pierscien(sx, sz, y + 26, 172, 212, 182, 222), '#9aa0a3'); // korona misy
  // Zadaszenie trybuny głównej od strony ul. Gdańskiej (wschód) na słupach, z napisem klubu
  const dach = box(86, 1.6, 320, 0, 0, 0).rotateZ(0.16).translate(sx + 148, y + 40, sz); dodaj(dach, '#c8ccd0');
  for (let i = -3; i <= 3; i++) dodaj(cyl(0.7, 0.9, 30, sx + 184, y + 12, sz + i * 46, 8), '#6a6e73');
  tablica(sx + 196, sz, Math.PI / 2, 'ZAWISZA BYDGOSZCZ', '#14457e', 64);
  // Cztery 50-metrowe maszty oświetleniowe 1600 lx w narożnikach
  for (const [mx, mz] of MASZTY) { const my = Y(mx, mz);
    dodaj(cyl(0.9, 1.7, 100, mx, my, mz, 9), '#8a8f94');
    const a = Math.atan2(sz - mz, sx - mx);
    dodaj(box(17, 9, 1.4, 0, 0, 0).rotateY(-a + Math.PI / 2).translate(mx, my + 103, mz), '#3c4043');
    for (let r = 0; r < 3; r++) for (let c = -3; c <= 3; c++) { const px = mx + Math.cos(a + Math.PI / 2) * c * 2.3 + Math.cos(a) * 0.9, pz = mz + Math.sin(a + Math.PI / 2) * c * 2.3 + Math.sin(a) * 0.9;
      dodaj(box(1.7, 1.7, 0.5, 0, 0, 0).rotateY(-a + Math.PI / 2).translate(px, my + 100.6 + r * 2.4, pz), '#f6f2d8'); } }
  // Tablica wyników za północną trybuną
  dodaj(box(34, 17, 1.6, sx, y + 24, sz - 232), '#22262c'); tablica(sx, sz - 230, 0, 'ZAWISZA', '#22262c', 30);
  yield;
  // Boisko treningowe ze sztuczną nawierzchnią na południowy wschód od misy, z liniami i małym oświetleniem
  const tx = 2904, tz = -5552, ty = Y(tx, tz);
  dodaj(box(190, 0.35, 260, tx, ty + 0.5, tz), '#4f9440');
  const tlinia = (w, d, dx, dz) => dodaj(box(w, 0.22, d, tx + dx, ty + 0.78, tz + dz), '#f4f6f2');
  tlinia(136, 0.7, 0, -105); tlinia(136, 0.7, 0, 105); tlinia(0.7, 210, -68, 0); tlinia(0.7, 210, 68, 0); tlinia(136, 0.7, 0, 0);
  for (const [mx, mz] of [[tx - 105, tz - 125], [tx + 105, tz - 125], [tx - 105, tz + 125], [tx + 105, tz + 125]]) {
    dodaj(cyl(0.5, 0.8, 34, mx, Y(mx, mz), mz, 8), '#8a8f94'); dodaj(box(7, 3.4, 1, mx, Y(mx, mz) + 35, mz), '#f6f2d8'); }
  tablica(tx - 112, tz + 140, 0.5, 'Boisko treningowe', '#2e6b34', 34);
  // Parking na północ od stadionu: rzędy miejsc na istniejącym asfalcie
  for (let r = 0; r < 3; r++) for (let i = 0; i < 26; i++) dodaj(box(0.45, 0.18, 11, 2440 + i * 17, Y(2440 + i * 17, -4740 - r * 34) + 0.5, -4740 - r * 34), '#dfe3e6');
  // Wejście główne od Gdańskiej, hotel i przystanek tramwajowy Stadion Zawisza
  tablica(2945, sz, Math.PI / 2, 'Stadion Zawiszy · Gdańska 163', '#14457e', 52);
  tablica(2173, -5360, 0, 'Hotel Zawisza', '#5a4632', 36);
  tablica(3030, -5000, Math.PI / 2, 'Stadion Zawisza', '#b03a2e', 30);
  if (bryly.length) { const m = new THREE.Mesh(merge(bryly), std({ vertexColors: true, roughness: 0.92, flatShading: true, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; g.add(m); }
  yield;
}
