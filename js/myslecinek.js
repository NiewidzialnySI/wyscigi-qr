// Myślęcinek: zoo ze zwierzętami, Różopole ze sceną i tężnią, plaża z wakeparkiem, Zaginiony Świat, park linowy i alpinarium.
// Wygląd według zdjęć i opisów LPKiW (myslecinek.pl) jako wzoru; dane miejsc: js/myslecinek-dane.js.
import * as THREE from 'three';
import { TILE, height } from './miasto.js';
import { FONT, box, canvasTex, merge } from './models.js';
import { WYBIEGI, ZWIERZETA, pozycjaZwierzecia } from './myslecinek-dane.js';

const C = new THREE.Color();
/** Geometria pomalowana jednym kolorem (kolory wierzchołków), gotowa do sklejenia z innymi. */
const maluj = (g, c) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); C.set(c); const n = q.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([C.r, C.g, C.b], i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); return q; };
const cyl = (r0, r1, h, x, y, z, n = 8) => new THREE.CylinderGeometry(r1, r0, h, n).translate(x, y + h / 2, z);
const kula = (r, x, y, z, sy = 1) => new THREE.SphereGeometry(r, 10, 8).scale(1, sy, 1).translate(x, y, z);
const stozek = (r, h, x, y, z, n = 8) => new THREE.ConeGeometry(r, h, n).translate(x, y + h / 2, z);
/** Rura między punktami (liny, poręcze, tyrolki). */
const rura = (a, b, r) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A); return new THREE.CylinderGeometry(r, r, d.length(), 6).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); };

/* ---------- zwierzęta: proste bryły w skali świata (1 m = 2 jednostki), głowa w stronę +x ---------- */
const GATUNKI = {
  // [długość tułowia, wysokość w kłębie, kolor, kolor ciemniejszy, cechy]
  zubr: [6.4, 3.8, '#5a4030', '#3e2c20', 'garb'], jelen: [4.6, 3.4, '#8a5f3a', '#6d4a2c', 'poroze'], sarna: [3.2, 2.6, '#a06a3c', '#7d5230', ''],
  los: [5.6, 4.4, '#6b4a33', '#4e3626', 'lopaty'], niedzwiedz: [4.8, 3.0, '#4a3423', '#33241a', 'uszy'], wilk: [3.4, 2.2, '#7a7d80', '#56595c', 'uszy'],
  rys: [2.6, 1.9, '#b08a5a', '#8a6a42', 'uszy'], dzik: [3.6, 2.2, '#4c3a2e', '#362a21', 'ryj'], koza: [2.6, 2.0, '#d8d2c4', '#a89f8c', 'rogi'], owca: [2.8, 2.0, '#e6e0d0', '#b8b09c', 'welna'],
};
function zwierze(gatunek) {
  const [L, H, kolor, ciemny, cecha] = GATUNKI[gatunek], o = [], dodaj = (g, c = kolor) => o.push(maluj(g, c));
  dodaj(kula(L / 2, 0, H * 0.72, 0, 0.78).scale(1, 1, 0.62)); // tułów
  if (cecha === 'garb') dodaj(kula(L * 0.3, L * 0.22, H * 0.92, 0, 0.9).scale(1, 1, 0.7), ciemny);
  if (cecha === 'welna') for (let i = 0; i < 7; i++) dodaj(kula(L * 0.17, -L * 0.36 + i * L * 0.12, H * (0.82 + (i % 2) * 0.12), (i % 3 - 1) * L * 0.1));
  const szyja = gatunek === 'los' ? 0.5 : 0.34;
  dodaj(rura([L * 0.38, H * 0.78, 0], [L * (0.38 + szyja * 0.5), H * (0.78 + szyja * 0.55), 0], L * 0.11));
  const hx = L * (0.44 + szyja * 0.5), hy = H * (0.86 + szyja * 0.55);
  dodaj(box(L * 0.34, L * 0.2, L * 0.18, hx, hy, 0)); // głowa
  dodaj(box(L * 0.2, L * 0.13, L * 0.13, hx + L * 0.24, hy - L * 0.05, 0), ciemny); // pysk
  for (const e of [-1, 1]) {
    if (cecha === 'poroze') { dodaj(rura([hx - L * 0.05, hy + L * 0.1, e * L * 0.07], [hx - L * 0.3, hy + L * 0.62, e * L * 0.24], 0.07), '#c9b48f'); for (let i = 1; i < 4; i++) dodaj(rura([hx - L * (0.05 + i * 0.07), hy + L * (0.1 + i * 0.15), e * L * (0.07 + i * 0.05)], [hx - L * (0.02 + i * 0.07), hy + L * (0.34 + i * 0.15), e * L * (0.1 + i * 0.05)], 0.045), '#c9b48f'); }
    if (cecha === 'lopaty') dodaj(kula(L * 0.16, hx - L * 0.08, hy + L * 0.3, e * L * 0.2, 1.3).scale(0.5, 1, 1), '#c9b48f');
    if (cecha === 'rogi') dodaj(rura([hx - L * 0.04, hy + L * 0.1, e * L * 0.06], [hx - L * 0.24, hy + L * 0.3, e * L * 0.1], 0.06), '#8a7a5f');
    if (cecha === 'uszy') dodaj(stozek(L * 0.055, L * 0.16, hx - L * 0.08, hy + L * 0.08, e * L * 0.08, 5), ciemny);
    if (cecha === 'ryj') dodaj(stozek(L * 0.05, L * 0.16, hx + L * 0.36, hy - L * 0.1, e * L * 0.05, 5).rotateZ(1.2), '#e8e2d2');
  }
  for (const [x, z] of [[L * 0.32, L * 0.13], [L * 0.32, -L * 0.13], [-L * 0.34, L * 0.13], [-L * 0.34, -L * 0.13]]) dodaj(cyl(L * 0.045, L * 0.06, H * 0.62, x, 0, z, 6), ciemny);
  dodaj(rura([-L * 0.48, H * 0.8, 0], [-L * 0.62, H * (gatunek === 'wilk' ? 0.72 : 0.42), 0], L * 0.035), ciemny); // ogon
  return merge(o);
}
const ptak = (kolor) => merge([maluj(kula(0.85, 0, 0, 0, 0.8).scale(1, 1, 0.55), kolor), maluj(box(2.6, 0.12, 0.85, 0, 0.25, 0), kolor), maluj(stozek(0.22, 0.8, 1.05, -0.1, 0, 5).rotateZ(-1.35), '#e8a33a')]);

/** Zwierzęta zoo i mewy nad Ptasią Wyspą: osobna grupa, widoczna tylko w okolicy parku, animowana co klatkę. */
export function makeZwierzeta(scene, std) {
  const grupa = new THREE.Group(), mat = std({ vertexColors: true, roughness: 0.95, flatShading: true }), geo = {}, lista = [];
  for (const z of ZWIERZETA) { const m = new THREE.Mesh(geo[z[0]] ??= zwierze(z[0]), mat); m.castShadow = true; grupa.add(m); lista.push([m, z]); }
  const mewy = []; for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(ptak('#f2f4f4'), mat); grupa.add(m); mewy.push([m, i]); }
  grupa.visible = false; scene.add(grupa);
  return {
    update(t, pts) {
      const blisko = pts.some(p => Math.hypot(p[0] - 4300, p[1] + 9100) < 1500);
      grupa.visible = blisko; if (!blisko) return;
      for (const [m, z] of lista) { const [x, zz, a] = pozycjaZwierzecia(z, t); m.position.set(x, height(x, zz) + Math.abs(Math.sin(t * 2.2 + z[2])) * 0.12, zz); m.rotation.y = -a; }
      for (const [m, i] of mewy) { const a = t * 0.14 + i * 0.7, r = 150 + (i % 3) * 55, x = 4650 + Math.cos(a) * r, z = -9450 + Math.sin(a) * r * 0.6; m.position.set(x, height(4650, -9450) + 64 + Math.sin(t * 0.9 + i) * 7, z); m.rotation.y = -a - Math.PI / 2; m.rotation.z = Math.sin(t * 3 + i * 2) * 0.25; }
    },
    dispose() { scene.remove(grupa); for (const g of Object.values(geo)) g.dispose(); mat.dispose(); },
  };
}

/* ---------- obiekty parku w kaflach ---------- */
export function* myslecinekTile(t, root, cx, cz, std) {
  const here = (x, z) => x >= t.ox && x < t.ox + TILE && z >= t.oz && z < t.oz + TILE;
  if (!here(4562, -8881) && !here(3547, -8661) && !here(3831, -9069) && !here(3730, -7050) && !here(4871, -10844) && !here(4300, -9100)) return;
  const g = new THREE.Group(); g.position.set(-cx, 0, -cz); root.add(g);
  const bryly = [], dodaj = (geo, c) => bryly.push(maluj(geo, c)), Y = (x, z) => height(x, z);
  const plot = (cx0, cz0, hw, hd, rodzaj) => { // ogrodzenie wybiegu: słupki i żerdzie albo siatka na słupkach
    const y = Y(cx0, cz0), slupC = rodzaj === 'siatka' ? '#3c4043' : '#6d4b30', wys = rodzaj === 'siatka' ? 5.4 : 3.2;
    for (const [ax, az, bx, bz] of [[-hw, -hd, hw, -hd], [hw, -hd, hw, hd], [hw, hd, -hw, hd], [-hw, hd, -hw, -hd]]) {
      const L = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.round(L / 14));
      for (let i = 0; i <= n; i++) { const x = cx0 + ax + (bx - ax) * i / n, z = cz0 + az + (bz - az) * i / n; dodaj(cyl(0.16, 0.16, wys, x, Y(x, z), z, 6), slupC); }
      for (const e of rodzaj === 'siatka' ? [0.98] : [0.45, 0.8]) dodaj(rura([cx0 + ax, y + wys * e, cz0 + az], [cx0 + bx, y + wys * e, cz0 + bz], 0.11), slupC);
      if (rodzaj === 'siatka') { const siatka = new THREE.PlaneGeometry(L, wys * 0.92).rotateY(-Math.atan2(bz - az, bx - ax)).translate(cx0 + (ax + bx) / 2, y + wys * 0.5, cz0 + (az + bz) / 2); dodaj(siatka, '#9aa0a3'); }
    }
    dodaj(box(16, 5.5, 11, cx0 - hw + 13, y + 2.6, cz0 - hd + 10), '#7a5c3e'); // schronienie
    dodaj(box(17.5, 0.5, 12.5, cx0 - hw + 13, y + 5.6, cz0 - hd + 10), '#4c3a2a');
  };
  const tablica = (x, z, a, tekst, kolor = '#2e6b34') => {
    dodaj(cyl(0.14, 0.14, 4.6, x, Y(x, z), z, 6), '#5a4632');
    const tex = canvasTex(512, 128, (c, w, h) => { c.fillStyle = kolor; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = `700 54px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(tekst, w / 2, h / 2 + 2, w - 30); }, { repeat: [1, 1] });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(11, 2.75).rotateY(a).translate(x, Y(x, z) + 5.4, z), std({ map: tex, side: THREE.DoubleSide, roughness: 0.7 })); m.userData.own = true; g.add(m);
  };
  // Zoo: wybiegi, brama z pawilonem Akwarium-Terrarium, woliery, bocianie gniazdo, lokomotywa-pomnik
  if (here(4300, -9100)) {
    for (const [, x, z, hw, hd, rodzaj] of WYBIEGI) if (here(x, z) || Math.hypot(x - (t.ox + TILE / 2), z - (t.oz + TILE / 2)) < TILE) plot(x, z, hw, hd, rodzaj);
    if (here(4562, -8881)) {
      const x = 4562, z = -8620, y = Y(x, z); // pawilon przy wejściu od południa
      dodaj(box(46, 11, 20, x, y + 5.5, z), '#e8e0cc'); dodaj(box(49, 1.2, 23, x, y + 11.4, z), '#3e5a44');
      for (let i = -3; i <= 3; i++) dodaj(box(4.6, 7, 0.4, x + i * 6.2, y + 4.6, z + 10.2), '#7fb6c9');
      tablica(x, z + 26, 0, 'Ogród Zoologiczny');
      for (const [wx, wz] of [[4280, -8850], [4840, -8850]]) { const wy = Y(wx, wz); for (const [dx, dz] of [[-16, -12], [16, -12], [16, 12], [-16, 12]]) dodaj(cyl(0.18, 0.18, 13, wx + dx, Y(wx + dx, wz + dz), wz + dz, 6), '#3c4043'); dodaj(box(33, 0.4, 25, wx, wy + 13, wz), '#9aa0a3'); dodaj(box(6, 0.5, 0.5, wx, wy + 8, wz), '#6d4b30'); } // woliery ptaków drapieżnych
      const bx = 4450, bz = -8920, by = Y(bx, bz); dodaj(cyl(0.35, 0.5, 17, bx, by, bz, 7), '#7a6a55'); dodaj(cyl(3.4, 2.2, 1.6, bx, by + 17, bz, 9), '#6d5233'); // gniazdo bociana
      const bocian = new THREE.Mesh(merge([maluj(kula(1.5, 0, 2.6, 0, 0.85).scale(1, 1, 0.6), '#f4f4f0'), maluj(rura([1.1, 3.2, 0], [2.2, 5.2, 0], 0.32), '#f4f4f0'), maluj(stozek(0.3, 2.4, 3.4, 4.6, 0, 6).rotateZ(1.25), '#d43a2a'), maluj(cyl(0.12, 0.12, 2.2, 0.3, 0, 0.4, 5), '#d43a2a'), maluj(cyl(0.12, 0.12, 2.2, 0.3, 0, -0.4, 5), '#d43a2a')]), std({ vertexColors: true, roughness: 0.9, flatShading: true }));
      bocian.position.set(bx, by + 18.4, bz); bocian.castShadow = true; g.add(bocian);
      const lx = 4380, lz = -8520, ly = Y(lx, lz); // lokomotywa dawnej kolejki parkowej jako pomnik
      dodaj(box(15, 2.2, 5.4, lx, ly + 1.6, lz), '#2e4a34'); dodaj(cyl(2.1, 2.1, 9, lx + 2.4, ly + 2.6, lz, 12).rotateZ(Math.PI / 2), '#24382a');
      dodaj(box(4.6, 6.4, 5.6, lx - 4.6, ly + 5.4, lz), '#2e4a34'); dodaj(box(5.4, 0.6, 6.4, lx - 4.6, ly + 8.8, lz), '#1d2c21');
      dodaj(cyl(0.7, 0.45, 3.2, lx + 6.2, ly + 6.4, lz, 8), '#1d2c21');
      for (const dx of [-5.4, -1.8, 2.6, 6]) for (const e of [-2.5, 2.5]) dodaj(cyl(1.15, 1.15, 0.5, lx + dx, ly + 0.15, lz + e, 12).rotateX(Math.PI / 2), '#8a2f28');
      dodaj(box(13, 1.8, 5.2, lx - 17, ly + 1.5, lz), '#7a4a2e'); for (let i = 0; i < 5; i++) dodaj(box(0.5, 4.4, 5.2, lx - 22.6 + i * 2.9, ly + 4.2, lz), '#8a5a36'); dodaj(box(13.6, 0.5, 5.8, lx - 17, ly + 6.6, lz), '#4c3a2a'); // wagonik
      tablica(lx + 4, lz + 14, 0.4, 'Kolejka parkowa');
    }
    yield;
  }
  // Różopole: scena plenerowa, tężnia solankowa, stoły piknikowe
  if (here(3547, -8661)) {
    const x = 3480, z = -8480, y = Y(x, z);
    dodaj(box(52, 2.6, 30, x, y + 1.3, z), '#8a7a66'); dodaj(box(46, 16, 2, x, y + 10, z - 13), '#3a3f4a');
    for (const e of [-24, 24]) dodaj(cyl(0.5, 0.5, 19, x + e, y, z + 12, 8), '#6a6e73');
    dodaj(box(56, 1, 34, x, y + 19.4, z), '#2e6b34'); tablica(x + 34, z + 22, -0.5, 'Polana Różopole');
    const tx = 3680, tz = -8780, ty = Y(tx, tz); // tężnia: drewniana ściana chrustu pod ciemnym daszkiem na okrągłym placu
    dodaj(cyl(17, 17, 0.5, tx, ty, tz, 24), '#c9b48f');
    dodaj(box(24, 11, 5, tx, ty + 5.5, tz), '#8a6a44'); for (let i = 0; i < 9; i++) dodaj(box(0.8, 11.4, 5.6, tx - 10.4 + i * 2.6, ty + 5.5, tz), '#6d5233');
    dodaj(box(27, 1, 9, tx, ty + 11.6, tz), '#33383e'); tablica(tx + 20, tz + 14, -0.7, 'Tężnia solankowa');
    for (let i = 0; i < 8; i++) { const px = 3380 + (i % 4) * 62, pz = -8780 + Math.floor(i / 4) * 90, py = Y(px, pz); dodaj(box(7, 0.5, 3, px, py + 2.2, pz), '#8a6a44'); for (const e of [-2.6, 2.6]) dodaj(box(7, 0.4, 1.1, px, py + 1.3, pz + e), '#7a5c3e'); }
    yield;
  }
  // Plaża i wakepark nad jeziorem: molo, maszty wyciągu z liną, przeszkody, siatkówka, parasole
  if (here(3831, -9069)) {
    const x = 3831, z = -9069, y = Y(x, z);
    for (let i = 0; i < 9; i++) dodaj(box(7, 0.5, 4.4, x + 60, y + 1.1, z - 14 - i * 4.6), '#9a7c58'); // molo w głąb jeziora (na północ)
    for (const e of [-3.2, 3.2]) for (let i = 0; i < 5; i++) dodaj(cyl(0.3, 0.3, 3.4, x + 60 + e, y - 1.6, z - 16 - i * 9, 6), '#6d5233');
    for (const [mx, mz] of [[3660, -9180], [4020, -9180]]) { const my = Y(mx, mz); dodaj(cyl(0.45, 0.7, 26, mx, my, mz, 8), '#c8ccd0'); dodaj(box(7, 0.6, 0.6, mx, my + 25.6, mz), '#c8ccd0'); }
    dodaj(rura([3660, Y(3660, -9180) + 25.4, -9180], [4020, Y(4020, -9180) + 25.4, -9180], 0.09), '#3c4043');
    for (const [ox, oz, a] of [[3760, -9200, 0.3], [3920, -9150, -0.2]]) dodaj(box(17, 1.6, 4.6, ox, Y(ox, oz) + 0.7, oz).rotateY(a), '#e8e4da'); // przeszkody wakeparku
    tablica(x - 30, z + 18, 0.3, 'Wakepark');
    for (const e of [-13, 13]) dodaj(cyl(0.22, 0.22, 6.4, x - 90 + e, Y(x - 90 + e, z + 30), z + 30, 6), '#e8e4da');
    dodaj(box(26, 2.6, 0.15, x - 90, Y(x - 90, z + 30) + 4.6, z + 30), '#f0f0ea'); // siatka do siatkówki plażowej
    for (let i = 0; i < 6; i++) { const px = x - 140 + i * 34, pz = z + 52 + (i % 2) * 16, py = Y(px, pz); dodaj(cyl(0.14, 0.14, 6, px, py, pz, 6), '#8a7a66'); dodaj(stozek(5.6, 2.2, px, py + 5.6, pz, 10), ['#e2662a', '#2e8ab8', '#e8c53a'][i % 3]); }
    yield;
  }
  // Zaginiony Świat i park linowy przy Rekreacyjnej: brama jurajska, dinozaury, platformy i mosty między drzewami
  if (here(3730, -7050)) {
    const x = 3730, z = -7050, y = Y(x, z);
    for (const e of [-17, 17]) { dodaj(cyl(2.6, 3.4, 21, x + e, y, z, 9), '#6d5233'); dodaj(kula(4.4, x + e, y + 21.5, z, 0.8), '#4f7a34'); }
    dodaj(box(38, 4.6, 3, x, y + 19, z), '#7a5c3e'); tablica(x, z + 24, 0, 'Zaginiony Świat', '#5a4632');
    const dino = (dx, dz, a, s, kolor, szyja) => { const dy = Y(dx, dz), o = [];
      const put = (geo, c) => o.push(maluj(geo.rotateY(a).translate(dx, dy, dz), c));
      put(kula(6.4 * s, 0, 5.4 * s, 0, 0.82).scale(1, 1, 0.6), kolor);
      put(rura([4.6 * s, 6.4 * s, 0], [(4.6 + szyja * 5.4) * s, (6.4 + szyja * 6.8) * s, 0], 1.15 * s), kolor);
      put(box(3.4 * s, 1.9 * s, 1.7 * s, (5.6 + szyja * 5.4) * s, (6.9 + szyja * 6.8) * s, 0), kolor);
      put(rura([-5.6 * s, 5.8 * s, 0], [-12.5 * s, 3.4 * s, 0], 0.95 * s), kolor);
      for (const [lx, lz] of [[3.6, 2.1], [3.6, -2.1], [-3.8, 2.1], [-3.8, -2.1]]) put(cyl(0.95 * s, 1.25 * s, 4.8 * s, lx * s, 0, lz * s, 7), kolor);
      if (!szyja) put(kula(2.5 * s, 6.8 * s, 7.6 * s, 0, 1.15).scale(0.45, 1, 1), '#d8cfb8'); // kryza triceratopsa
      bryly.push(...o); };
    dino(x - 90, z - 70, 0.7, 1.5, '#7a8a5a', 1); dino(x + 95, z - 55, -2.2, 1.05, '#8a6a4a', 0); dino(x + 30, z - 150, 2.6, 0.9, '#6a7a6a', 0.35);
    const platformy = [[-150, -30], [-95, -95], [-30, -140], [45, -120], [110, -160]];
    for (let i = 0; i < platformy.length; i++) { const [px, pz] = [x + platformy[i][0], z + platformy[i][1]], py = Y(px, pz);
      dodaj(cyl(1.1, 1.5, 17, px, py, pz, 8), '#6d5233'); dodaj(box(8.5, 0.6, 8.5, px, py + 14.5, pz), '#8a6a44'); dodaj(kula(6.4, px, py + 21, pz, 0.85), '#557f3a');
      if (i) { const [qx, qz] = [x + platformy[i - 1][0], z + platformy[i - 1][1]]; dodaj(rura([qx, Y(qx, qz) + 17.6, qz], [px, py + 17.6, pz], 0.09), '#3c4043'); dodaj(rura([qx, Y(qx, qz) + 14.9, qz], [px, py + 14.9, pz], 0.16), '#8a6a44'); } }
    tablica(x - 150, z + 6, 0.5, 'Park linowy', '#5a4632');
    yield;
  }
  // Alpinarium i kamienny krąg w Ogrodzie Botanicznym
  if (here(4871, -10844)) {
    const x = 4871, z = -10844, y = Y(x, z);
    for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 12 + (i % 4) * 9, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r * 0.7; dodaj(new THREE.IcosahedronGeometry(3.4 + (i % 3) * 1.7, 0).scale(1, 1.25, 0.85).rotateY(a).translate(px, Y(px, pz) + 2.2, pz), i % 2 ? '#b8b2a4' : '#8f8a7e'); }
    tablica(x + 34, z + 26, -0.6, 'Alpinarium');
    const kx = 4720, kz = -10700, ky = Y(kx, kz);
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, px = kx + Math.cos(a) * 15, pz = kz + Math.sin(a) * 15; dodaj(new THREE.IcosahedronGeometry(2.1, 0).scale(1, 1.35, 0.9).translate(px, Y(px, pz) + 1.7, pz), '#97907f'); }
    dodaj(new THREE.IcosahedronGeometry(2.7, 0).scale(1, 1.4, 0.95).translate(kx, ky + 2.2, kz), '#8a8474');
    tablica(kx + 24, kz + 18, -0.4, 'Kamienny krąg');
    yield;
  }
  if (bryly.length) { const m = new THREE.Mesh(merge(bryly), std({ vertexColors: true, roughness: 0.92, flatShading: true, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; g.add(m); }
  yield;
}
