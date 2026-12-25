// Muzea Bydgoszczy rysowane według zdjęć: elewacje (obrazki przęseł) i bryły przy ścianach: szczyty, lukarny, portale, daszki, napisy.
import * as THREE from 'three';
import { FONT, canvasTex, rng } from './models.js';
import { height } from './miasto.js';
import { warsztat } from './warsztat.js';
import { KOMIN, MLYN } from './muzea-dane.js';

const P = 16; // pikseli na jednostkę
const fill = (g, c, x, y, w, h, n) => { g.fillStyle = n ? '#000' : c; g.fillRect(x, y, w, h); };
/** Mur z cegieł na całym obrazku. */
function mur(g, w, h, n, c) {
  fill(g, `rgb(${c.map(v => v * 0.84 | 0)})`, 0, 0, w, h, n); if (n) return; const R = rng(7);
  for (let j = 0; j < h / 5; j++) for (let i = 0; i < w / 16; i++) { const k = 0.88 + R() * 0.22; g.fillStyle = `rgb(${c.map(v => Math.min(255, v * k) | 0)})`; const x = i * 16 + (j % 2) * 8; g.fillRect(x, j * 5, 15, 4.2); if (x + 15 > w) g.fillRect(x - w, j * 5, 15, 4.2); }
}
/** Tynk z lekkimi przebarwieniami. */
function tynk(g, w, h, n, c) { fill(g, c, 0, 0, w, h, n); if (n) return; const R = rng(11); for (let i = 0; i < 90; i++) { g.fillStyle = R() < 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(60,45,30,.035)'; g.fillRect(R() * w - 30, R() * h, 60 + R() * 90, 3 + R() * 40); } }
const gzyms = (g, w, h, n, y, gr, c) => { fill(g, c, 0, h - (y + gr) * P, w, gr * P, n); if (!n) { fill(g, 'rgba(40,25,15,.35)', 0, h - y * P, w, 4); fill(g, 'rgba(255,255,255,.25)', 0, h - (y + gr) * P, w, 2); } };
/** Fryz z cegieł ustawionych w ząbki. */
const zabki = (g, w, h, n, y, c) => { if (!n) for (let x = 0; x < w; x += 16) { fill(g, c, x, h - y * P, 8, 14); fill(g, 'rgba(30,10,5,.45)', x + 8, h - y * P, 8, 14); } };
/** Okno: środek `cx` (px), dół `y` i wymiary w jednostkach; `luk` = strzałka łuku jako część szerokości. */
function okno(g, h, n, cx, y, sz, wy, { luk = 0, rama = '#f3f1ea', szpros = 2, pop = 1, swiatlo = false, wneka = true } = {}) {
  const W = sz * P, H = wy * P, x = cx - W / 2, dol = h - y * P, L = luk * W, sciezka = d => { g.beginPath(); g.moveTo(x - d, dol + d); g.lineTo(x - d, dol - H + L); L ? g.quadraticCurveTo(x - d, dol - H - d, cx, dol - H - d) : g.lineTo(x - d, dol - H - d); L ? g.quadraticCurveTo(x + W + d, dol - H - d, x + W + d, dol - H + L) : g.lineTo(x + W + d, dol - H - d); g.lineTo(x + W + d, dol + d); g.closePath(); };
  if (n) { if (!swiatlo) return; sciezka(-3); g.fillStyle = '#e9b866'; g.fill(); return; }
  if (wneka) { sciezka(3); g.fillStyle = 'rgba(35,22,14,.55)'; g.fill(); }
  sciezka(0); g.fillStyle = rama; g.fill(); g.save(); sciezka(-3); g.clip(); const q = g.createLinearGradient(0, dol - H, 0, dol); q.addColorStop(0, '#7f97a6'); q.addColorStop(0.5, '#3f525f'); q.addColorStop(1, '#26333b'); g.fillStyle = q; g.fillRect(x, dol - H, W, H);
  g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.moveTo(x, dol - H * 0.35); g.lineTo(x + W, dol - H); g.lineTo(x + W, dol - H * 0.75); g.lineTo(x, dol - H * 0.1); g.fill();
  g.fillStyle = rama; for (let i = 1; i < szpros; i++) g.fillRect(x + W * i / szpros - 2, dol - H, 4, H); for (let i = 1; i <= pop; i++) g.fillRect(x, dol - H + H * i / (pop + 1) * (pop === 1 ? 0.7 : 1) - 1.5, W, 3.4); g.restore();
  fill(g, 'rgba(255,255,255,.5)', x - 4, dol + 1, W + 8, 3);
}
/** Belki muru pruskiego: linie w jednostkach [x0, y0, x1, y1]. */
const belki = (g, h, n, c, gr, l) => { if (n) return; g.strokeStyle = c; g.lineWidth = gr; for (const [a, b, d, e] of l) { g.beginPath(); g.moveTo(a * P, h - b * P); g.lineTo(d * P, h - e * P); g.stroke(); } };
const dachowki = (g, w, h, n, y) => { fill(g, '#94503c', 0, 0, w, h - y * P, n); if (!n) for (let r = 0; r < h - y * P; r += 6) for (let x = 0; x < w; x += 8) { g.fillStyle = (x / 8 + r / 6) % 3 ? 'rgba(255,170,120,.10)' : 'rgba(40,10,0,.12)'; g.fillRect(x, r, 7, 5); g.fillStyle = 'rgba(40,10,0,.35)'; g.fillRect(x, r + 4.6, 8, 1.4); } };

/** Skóry w tym samym zapisie co w galerie.js: [szerokość, wysokość, kolor cokołu, kolor dachu, rysunek]. */
export const SKORY_MUZEOW = {
  mgdanska: [11.4, 34, '#b9a67c', '#b4553a', (g, w, h, n) => { // Gdańska 4: żółty tynk w boniach, kremowe obramienia
    tynk(g, w, h, n, '#d0a354'); if (!n) for (let y = 1.6; y < 8.6; y += 0.9) fill(g, 'rgba(110,70,20,.28)', 0, h - y * P, w, 2); fill(g, '#cbb78c', 0, h - 1.4 * P, w, 1.4 * P, n);
    gzyms(g, w, h, n, 8.6, 0.7, '#e2d3ac'); gzyms(g, w, h, n, 10, 0.3, '#e2d3ac'); gzyms(g, w, h, n, 17.9, 1.3, '#e6d9b6');
    for (const i of [0, 1]) { const x = (i + 0.5) * w / 2; fill(g, '#e2d3ac', x - 21, h - 7.7 * P, 42, 4.7 * P, n); okno(g, h, n, x, 3.3, 1.9, 3.9, { swiatlo: !i }); fill(g, '#e2d3ac', x - 23, h - 15.9 * P, 46, 5.4 * P, n); okno(g, h, n, x, 11.1, 1.9, 4.2, { swiatlo: !!i }); if (!n) { g.fillStyle = '#ead9b0'; g.beginPath(); g.moveTo(x - 30, h - 16.1 * P); g.quadraticCurveTo(x, h - 18.3 * P, x + 30, h - 16.1 * P); g.fill(); fill(g, 'rgba(70,45,15,.4)', x - 30, h - 16.1 * P, 60, 3); } } }],
  mpieniadz: [12, 34, '#8fa09c', '#b4553a', (g, w, h, n) => { // Centrum Pieniądza: biały tynk, brązowe okna, stromy czerwony dach od gzymsu
    tynk(g, w, h, n, '#d9d6cb'); fill(g, '#a3b5b0', 0, h - 3.4 * P, w, 3.4 * P, n); dachowki(g, w, h, n, 21.6); gzyms(g, w, h, n, 20.9, 0.8, '#e9e6dc');
    for (const i of [0, 1]) for (const y of [5.2, 13.8]) okno(g, h, n, (i + 0.5) * w / 2, y, 2.1, 4.2, { rama: '#3b2b22', swiatlo: (y > 9) === !i }); }],
  mczerwony: [12.4, 47, '#6b625a', '#5a4038', (g, w, h, n) => { // Czerwony Spichlerz: pięć kondygnacji, małe okna parami w łukach
    mur(g, w, h, n, [140, 72, 54]); for (const y of [7.6, 15.2, 22.8, 30.4]) { gzyms(g, w, h, n, y, 0.4, '#8c3a27'); } zabki(g, w, h, n, 39.4, '#a84a33'); gzyms(g, w, h, n, 39.4, 0.7, '#9a432d');
    for (const i of [0, 1]) for (let k = 0; k < 5; k++) for (const e of [-1, 1]) { const x = (i + 0.5) * w / 2 + e * 14, y = 2.4 + k * 7.6; if (!n) { g.strokeStyle = '#7c3020'; g.lineWidth = 4; g.beginPath(); g.arc(x, h - (y + (k === 4 ? 2.6 : 3.3)) * P, 12, Math.PI, 0); g.stroke(); } okno(g, h, n, x, y, 1.1, k === 4 ? 3 : 3.8, { luk: 0.5, rama: '#cfd3d2', szpros: 1, swiatlo: (k + i * 2) % 5 === 1 }); } }],
  mwyczol: [12, 27, '#7d5a48', '#b4553a', (g, w, h, n) => { // Dom Wyczółkowskiego: ochra, okna w ceglanych obramieniach, czarne belki w szczytach
    tynk(g, w, h, n, '#bd9550'); const c = n ? '#000' : '#8c4632'; if (!n) for (let x = 0; x < w; x += 12) { fill(g, c, x, h - 1.8 * P, 11, 1.8 * P); fill(g, c, x, h - 9 * P, 11, 9); }
    for (const i of [0, 1]) for (const y of [2.8, 10.6]) { const x = (i + 0.5) * w / 2; if (!n) { g.fillStyle = c; g.beginPath(); g.moveTo(x - 27, h - (y - 0.6) * P); g.lineTo(x - 27, h - (y + 4) * P); g.quadraticCurveTo(x, h - (y + 6.6) * P, x + 27, h - (y + 4) * P); g.lineTo(x + 27, h - (y - 0.6) * P); g.fill(); g.fillStyle = 'rgba(50,15,8,.4)'; for (let q = 0; q < 5; q += 1) { g.fillRect(x - 27, h - (y + q) * P, 9, 3); g.fillRect(x + 18, h - (y + q) * P, 9, 3); } } okno(g, h, n, x, y, 2.2, 4.4, { luk: 0.3, swiatlo: (y > 5) === !!i }); }
    belki(g, h, n, '#2a211c', 8, [[0, 17.2, 12, 17.2], [0, 21.4, 12, 21.4], ...[0, 3, 6, 9, 12].map(x => [x, 17.2, x, 27]), [0, 17.2, 3, 21.4], [6, 17.2, 3, 21.4], [6, 17.2, 9, 21.4], [12, 17.2, 9, 21.4]]); }],
  mkanal: [12, 27, '#77706a', '#98563f', (g, w, h, n) => { // Muzeum Kanału: brązowa cegła, białe okna w odcinkowych łukach
    mur(g, w, h, n, [116, 78, 66]); fill(g, '#7d766e', 0, h - 1 * P, w, P, n); zabki(g, w, h, n, 8.4, '#8a5040'); gzyms(g, w, h, n, 8.4, 0.35, '#6d3b2d'); zabki(g, w, h, n, 15.6, '#8a5040'); gzyms(g, w, h, n, 15.7, 0.5, '#6d3b2d');
    for (const i of [0, 1]) for (const y of [2.6, 9.9]) { const x = (i + 0.5) * w / 2; if (!n) { g.strokeStyle = '#6d3626'; g.lineWidth = 7; g.beginPath(); g.moveTo(x - 23, h - (y + 3.9) * P); g.quadraticCurveTo(x, h - (y + 5.4) * P, x + 23, h - (y + 3.9) * P); g.stroke(); } okno(g, h, n, x, y, 2, 4.3, { luk: 0.25, swiatlo: (y > 5) === !i }); } }],
  mwojsko: [32, 27, '#8d8a80', '#77797a', (g, w, h, n) => { // Muzeum Wojsk Lądowych: szklany parter, pas kolorowej ceramiki, gładki kremowy blok
    tynk(g, w, h, n, '#d3c8a4'); fill(g, '#a9a08a', 0, h - 9 * P, w, 9 * P, n); for (let i = 0; i < 8; i++) { const x = i * 4 * P; fill(g, '#dcdad0', x + 2, h - 7.8 * P, 60, 6.8 * P, n); if (n) { if (i % 3 === 0) fill(g, '#d9b26a', x + 5, h - 7.6 * P, 54, 6.4 * P); } else { const q = g.createLinearGradient(0, h - 7.6 * P, 0, h - P); q.addColorStop(0, '#8ba0a5'); q.addColorStop(1, '#4b5a5c'); g.fillStyle = q; g.fillRect(x + 5, h - 7.6 * P, 54, 6.4 * P); fill(g, '#dcdad0', x + 30, h - 7.6 * P, 3, 6.4 * P); } }
    gzyms(g, w, h, n, 8.6, 0.6, '#c3b792'); if (!n) { const R = rng(9), K = ['#274b7c', '#3a6a8a', '#7a3f28', '#a35a35', '#2f5a4c', '#4a2f2a', '#5d86a0']; fill(g, '#2c2a2c', 0, h - 13.8 * P, w, 3.6 * P); for (let x = 0; x < w; x += 8) for (let y = 0; y < 4; y++) { g.fillStyle = K[R() * K.length | 0]; g.fillRect(x + 0.7, h - 13.8 * P + y * 14.4 + 1, 6.6, 12.6); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(x + 1, h - 13.8 * P + y * 14.4 + 1, 2, 12); } } gzyms(g, w, h, n, 26, 0.5, '#8f8a78'); }],
  mrother: [20, 36, '#7e776d', '#3f3b38', (g, w, h, n) => { // Młyny Rothera, spichrze: cegła w ciemnym pruskim murze, małe okna
    mur(g, w, h, n, [138, 84, 64]); fill(g, '#857d72', 0, h - 1.6 * P, w, 1.6 * P, n); const l = []; for (let k = 0; k < 7; k++) { const y = 1.6 + k * 5.4; l.push([0, y, 20, y], [0, y + 1.7, 20, y + 1.7], [0, y + 3.9, 20, y + 3.9]); } for (let x = 0; x <= 20; x += 5) l.push([x, 1.6, x, 36], [x + 1.6, 1.6, x + 1.6, 36], [x + 3.4, 1.6, x + 3.4, 36]); belki(g, h, n, '#33241c', 5, l);
    for (let i = 0; i < 4; i++) for (let k = 0; k < 5; k++) okno(g, h, n, (i * 5 + 2.5) * P, 3.4 + k * 5.4, 1.5, 2, { rama: '#2f3334', swiatlo: (i * 3 + k * 2) % 7 === 1, wneka: false }); }],
  mrotherc: [18, 37, '#857d72', '#4a4541', (g, w, h, n) => { // Młyny Rothera, młyn główny: cztery kondygnacje z gzymsami, okna parami w łukach
    mur(g, w, h, n, [134, 78, 60]); fill(g, '#857d72', 0, h - 2 * P, w, 2 * P, n); for (const y of [10, 18.6, 27.2]) gzyms(g, w, h, n, y, 0.5, '#8a4430'); zabki(g, w, h, n, 35.4, '#a8573c'); gzyms(g, w, h, n, 35.4, 0.9, '#8a4430');
    for (const i of [0, 1]) for (let k = 0; k < 4; k++) for (const e of [-1, 1]) { const x = (i + 0.5) * w / 2 + e * 20; if (!n) { g.strokeStyle = '#7c3a27'; g.lineWidth = 6; g.beginPath(); g.moveTo(x - 17, h - (6.2 + k * 8.6) * P); g.quadraticCurveTo(x, h - (8.4 + k * 8.6) * P, x + 17, h - (6.2 + k * 8.6) * P); g.stroke(); } okno(g, h, n, x, 3 + k * 8.6, 1.6, 4.4, { luk: 0.4, rama: '#3b3a38', swiatlo: (k + i) % 3 === 1 }); } }],
  mwieza: [16, 64, '#5b4a42', '#5d8f7a', (g, w, h, n) => { // Wieża ciśnień: osiem powtórzeń dookoła; dół ceglany, biały kielich z żebrami, głowica z wąskimi oknami
    mur(g, w, h, n, [136, 62, 48]); const c = w / 2; for (const y of [13.5, 33]) gzyms(g, w, h, n, y, 0.7, '#3f4b44'); zabki(g, w, h, n, 32.6, '#b0503a'); zabki(g, w, h, n, 37.4, '#b0503a');
    okno(g, h, n, c, 3.5, 2, 5.4, { luk: 0.6, rama: '#2f3a36' }); for (const e of [-1, 1]) { okno(g, h, n, c + e * 18, 19, 1.3, 6.4, { luk: 0.6, rama: '#eceae2', swiatlo: e > 0 }); } for (let i = 0; i < 6; i++) okno(g, h, n, (i + 0.5) * w / 6, 34.4, 1.1, 2, { luk: 0.6, rama: '#eceae2', szpros: 1 });
    fill(g, '#ddd8ca', 0, h - 45 * P, w, 6.6 * P, n); if (!n) for (let i = 0; i < 6; i++) { fill(g, '#8f3a28', i * w / 6, h - 45 * P, 9, 6.6 * P); g.fillStyle = '#7a3526'; g.beginPath(); const x = (i + 0.6) * w / 6, y = h - 42 * P; g.moveTo(x, y - 12); g.lineTo(x + 5, y); g.lineTo(x, y + 12); g.lineTo(x - 5, y); g.fill(); }
    for (const y of [45, 56.4]) { gzyms(g, w, h, n, y, 0.5, '#8f3a28'); if (!n) for (let x = 0; x < w; x += 16) { g.fillStyle = '#e6e2d6'; g.beginPath(); g.moveTo(x, h - (y + 0.8) * P); g.lineTo(x + 8, h - (y + 1.7) * P); g.lineTo(x + 16, h - (y + 0.8) * P); g.fill(); g.fillStyle = '#2f5a4c'; g.beginPath(); g.moveTo(x + 8, h - (y + 0.7) * P); g.lineTo(x + 16, h - (y + 1.6) * P); g.lineTo(x + 16, h - (y + 0.7) * P); g.fill(); } }
    for (let i = 0; i < 6; i++) okno(g, h, n, (i + 0.5) * w / 6, 48, 1.2, 6.6, { luk: 0.6, rama: '#eceae2', szpros: 1, swiatlo: i === 2 }); if (!n) for (let i = 0; i < 6; i++) { g.strokeStyle = '#7a2c1d'; g.lineWidth = 4; g.beginPath(); g.arc((i + 0.5) * w / 6, h - 59.4 * P, 13, Math.PI, 0); g.stroke(); } gzyms(g, w, h, n, 62.4, 0.9, '#8f3a28'); }],
};
const SZEW = /^m(gdanska|pieniadz|wyczol|kanal)$/;
/** Czy dach muzeum jest z czerwonej dachówki. */
export const dachowkaMuzeum = s => SZEW.test(s ?? '');

const TEKSTY = [['MUZEUM', '#6a4a20'], ['MUZEUM OKRĘGOWE', '#f1ece2'], ['MUZEUM OKRĘGOWE ', '#77797a'], ['CENTRUM EDUKACYJNO-SPOŁECZNE', '#1c1a19'], ['MUZEUM KANAŁU BYDGOSKIEGO', '#1c1a19'], ['MUZEUM WOJSK LĄDOWYCH', '#17181a']];
/** Mozaika z pięcioma głowami żołnierzy, każda w innym nakryciu głowy. */
function glowy(g, X, Y, W, H) {
  const R = rng(21); for (let i = 0; i < 5; i++) { const x = X + i * W / 5 + 4, w = W / 5 - 8, c = x + w / 2, s = H / 200; g.fillStyle = '#b9bab2'; g.fillRect(x, Y, w, H); g.save(); g.beginPath(); g.rect(x, Y, w, H); g.clip();
    const e = (dx, dy, rx, ry, k) => { g.fillStyle = k; g.beginPath(); g.ellipse(c + dx * s, Y + dy * s, rx * s, ry * s, 0, 0, 7); g.fill(); };
    e(0, 215, 84, 46, '#5c5048'); e(0, 160, 25, 40, '#a08b76'); e(0, 108, 40, 56, '#b7a48e'); e(20, 112, 20, 50, '#8f7a67'); // barki, szyja, twarz, cień
    if (i === 0) { e(0, 58, 52, 26, '#4c4540'); g.fillStyle = '#4c4540'; g.fillRect(c - 44 * s, Y + 28 * s, 88 * s, 28 * s); } else if (i === 1) e(-10, 56, 58, 28, '#6d6258'); else if (i === 2) { e(0, 62, 50, 48, '#3f3a37'); for (const d of [-44, 44]) e(d, 104, 12, 26, '#3f3a37'); } else if (i === 3) e(0, 58, 56, 42, '#5a564c'); else { e(0, 58, 54, 40, '#4c4540'); g.fillStyle = '#3a3532'; g.fillRect(c - 58 * s, Y + 74 * s, 116 * s, 8 * s); }
    g.fillStyle = '#3a302a'; for (const d of [-17, 17]) { g.fillRect(c + (d - 11) * s, Y + 90 * s, 22 * s, 5 * s); g.fillRect(c + (d - 6) * s, Y + 100 * s, 12 * s, 5 * s); } g.fillRect(c - 2 * s, Y + 100 * s, 5 * s, 26 * s); g.fillRect(c - 14 * s, Y + 140 * s, 28 * s, 5 * s);
    for (let q = 0; q < 900; q++) { g.fillStyle = R() < 0.5 ? 'rgba(255,255,255,.22)' : 'rgba(30,24,20,.2)'; g.fillRect(x + (R() * w / 5 | 0) * 5, Y + (R() * H / 5 | 0) * 5, 4, 4); } g.restore(); }
}
let znaki = null;
const zrobZnaki = std => { const map = canvasTex(1024, 1024, g => { g.clearRect(0, 0, 1024, 1024); g.textAlign = 'center'; g.textBaseline = 'middle'; TEKSTY.forEach(([t, c], i) => { g.fillStyle = c; g.font = `700 92px ${FONT}`; const k = Math.min(1, 1000 / g.measureText(t).width); g.save(); g.translate(512, i * 128 + 66); g.scale(k, 1); g.fillText(t, 0, 0); g.restore(); }); glowy(g, 0, 780, 1024, 232); }, { repeat: [1, 1] }); return std({ map, alphaTest: 0.4, roughness: 0.6 }); };
const pole = i => [0, 1 - (i + 1) / 8, 1, 1 - i / 8], GLOWY = [0, 1 - 1012 / 1024, 1, 1 - 780 / 1024];

/** Bryły przy ścianach jednego muzeum. */
export function muzeum(b, base, root, cx, cz, std, szyba, mats) {
  const T = warsztat(b, cx, cz), { box, napis, daj, uklad, n } = T, r = b.r; let A = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; A += r[i * 2] * r[j * 2 + 1] - r[j * 2] * r[i * 2 + 1]; }
  /** Ściana między narożnikami `i` a `i + 1`, zawsze od lewej do prawej patrząc z zewnątrz. */
  const W = i => { if (A > 0) return odwroc(i); return T.sciana(i); };
  const odwroc = i => { const j = (i + 1) % n, x = r[j * 2], z = r[j * 2 + 1], L = Math.hypot(r[i * 2] - x, r[i * 2 + 1] - z); return { L, ...uklad(x, z, (r[i * 2] - x) / L, (r[i * 2 + 1] - z) / L) }; };
  /** Płaski wielokąt [s, o, y, u, v] przy ścianie `w`, widoczny z zewnątrz. */
  const poly = (k, w, P, c) => { const g = new THREE.BufferGeometry(), v = [], uv = []; for (let i = 1; i < P.length - 1; i++) for (const q of [P[0], P[i], P[i + 1]]) { const [x, z] = w.at(q[0], q[1]); v.push(x - cx, q[2], z - cz); uv.push(q[3] ?? 0.5, q[4] ?? 0.5); } g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); daj(k, g, c); };
  /** Tarcza o kształcie `K` ([s, y] od lewego dołu w prawo, potem górą w lewo), grubości `gr`, licem w odległości `o`. */
  const tarcza = (w, s, y, K, o, gr, c) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(K.map(([a, e]) => new THREE.Vector2(a, e))), { depth: gr, bevelEnabled: false, curveSegments: 6 }), [x, z] = w.at(s, o - gr); daj('g', g.rotateY(-Math.atan2(w.uz, w.ux)).translate(x - cx, base + y, z - cz), c); };
  /** Dwuspadowy daszek: kalenica prostopadła do ściany. */
  const daszek = (k, w, s, sz, o0, o1, y, up, c) => { for (const e of [-1, 1]) { const a = [s, o1, y + up], d = [s, o0, y + up], f = [s + e * sz / 2, o1, y], q = [s + e * sz / 2, o0, y], U = sz / 8; poly(k, w, e > 0 ? [[...f, 0, 0], [...q, 1, 0], [...d, 1, U], [...a, 0, U]] : [[...q, 0, 0], [...f, 1, 0], [...a, 1, U], [...d, 0, U]], c); } };
  const okienko = (w, s, o, y, sz, h, rama) => { box('g', w, s - sz / 2 - 0.25, s + sz / 2 + 0.25, o - 0.2, o, base + y - 0.25, base + y + h + 0.25, rama); for (const e of [-1, 1]) box('szyba', w, s + e * sz / 4 - sz / 4 + 0.1, s + e * sz / 4 + sz / 4 - 0.1, o - 0.1, o + 0.08, base + y, base + y + h); };
  const sztuki = {
    mgdanska() { // dwa schodkowe szczyty na końcach, dwie lukarny w środku i portal z kolumnami
      const w = W(9), K = '#e3d5b0', C = '#cdbb8e', szczyt = [[-8.8, 0], [8.8, 0], [8.8, 1.6], [7.6, 2.2], [6.6, 4], [6.2, 5.2], [4.6, 5.6], [4.6, 9.4], [3.6, 9.8], [2.6, 10.4], [0, 12.2], [-2.6, 10.4], [-3.6, 9.8], [-4.6, 9.4], [-4.6, 5.6], [-6.2, 5.2], [-6.6, 4], [-7.6, 2.2], [-8.8, 1.6]];
      for (const s of [9.3, w.L - 9.3]) { tarcza(w, s, 19.2, szczyt, 1.3, 2.2, K); for (const [y, sz] of [[19.1, 18.2], [24.5, 13], [28.5, 9.8]]) box('g', w, s - sz / 2, s + sz / 2, -0.9, 1.75, base + y, base + y + 0.45, C); for (const e of [-1.35, 1.35]) okienko(w, s + e, 1.45, 20.4, 1.7, 3.3, C); for (const [e, y] of [[-8.3, 20.8], [8.3, 20.8], [-6.2, 24.9], [6.2, 24.9], [-4.4, 29], [4.4, 29], [0, 31.4]]) { box('g', w, s + e - 0.35, s + e + 0.35, 0.1, 0.8, base + y, base + y + 1.2, C); const [x, z] = w.at(s + e, 0.45); daj('g', new THREE.SphereGeometry(0.5, 8, 6).translate(x - cx, base + y + 1.6, z - cz), K); } for (const e of [-3.7, 3.7]) box('g', w, s + e - 0.35, s + e + 0.35, 1.2, 1.55, base + 25, base + 28.5, C); }
      for (const s of [w.L / 2 - 3.2, w.L / 2 + 2.6]) { tarcza(w, s, 19.2, [[-2.1, 0], [2.1, 0], [2.1, 4], [1.5, 4.4], [1.1, 5.4], [0, 6.2], [-1.1, 5.4], [-1.5, 4.4], [-2.1, 4]], 0.4, 1, K); okienko(w, s, 0.55, 20.1, 1.4, 2.9, C); box('g', w, s - 2.4, s + 2.4, -0.6, 0.7, base + 23.1, base + 23.4, C); daszek('dachowka', w, s, 4.4, -7, -0.4, base + 22.6, 1.8, '#c25f42'); }
      const p = w.L * 0.63; box('g', w, p - 1.5, p + 1.5, 0, 0.35, base, base + 5.6, '#4a2c18'); box('g', w, p - 0.05, p + 0.05, 0.3, 0.42, base, base + 5.6, '#20130a'); for (const e of [-2.3, 2.3]) { box('g', w, p + e - 0.7, p + e + 0.7, 0, 1.8, base - 0.6, base + 1.2, C); const [x, z] = w.at(p + e, 1.1); daj('g', new THREE.CylinderGeometry(0.42, 0.5, 6, 12).translate(x - cx, base + 4.1, z - cz), K); box('g', w, p + e - 0.65, p + e + 0.65, 0.4, 1.8, base + 7, base + 7.4, C); }
      box('g', w, p - 3.2, p + 3.2, 0, 2, base + 7.4, base + 9, K); box('g', w, p - 3.5, p + 3.5, 0, 2.3, base + 9, base + 9.4, C); napis(w, p, 2.05, base + 8.2, 3.4, 0.85, [0.27, 0.875, 0.73, 1]); tarcza(w, p, 9.4, [[-2.6, 0], [2.6, 0], [1.6, 1], [0.6, 1.3], [0, 2], [-0.6, 1.3], [-1.6, 1]], 1.6, 0.6, K); box('g', w, p - 2, p + 2, 0, 2.6, base - 0.8, base + 0.15, '#8b8378');
    },
    mpieniadz() { // schody z daszkiem od parku, lukarny, długi czerwony daszek na słupkach od wody
      const w = W(0), v = W(3), m = w.L / 2, C = '#efece2';
      for (const [q, s] of [[w, m], [w, m - 8], [w, m + 8], [v, v.L / 2], [v, v.L / 2 - 8], [v, v.L / 2 + 8]]) { box('g', q, s - 1.7, s + 1.7, -3, 0.9, base + 22.2, base + 27.2, C); okienko(q, s, 1.05, 22.9, 2, 3.5, '#3b2b22'); daszek('g', q, s, 4.2, -3, 1.3, base + 27.2, 1, '#d8d4c8'); poly('g', q, [[s - 2.1, 1.25, base + 27.2], [s + 2.1, 1.25, base + 27.2], [s, 1.25, base + 28.2]], C); }
      for (const q of [w, W(1), v, W(4)]) box('g', q, -0.4, q.L + 0.4, -0.2, 0.8, base + 20.8, base + 21.7, '#e6e2d6');
      for (let i = 0; i < 7; i++) box('g', w, m - 3, m + 3, 0, 8 - i, base - 1 + i * 0.6, base - 0.4 + i * 0.6, '#8f8b84'); for (const e of [-3.3, 3.3]) { const G = [[0, 0], [8.6, 0], [8.6, 1], [2.4, 6], [0, 6]]; for (const f of [-1, 1]) poly('g', w, (f > 0 ? G : [...G].reverse()).map(([o, y]) => [m + e + f * 0.35, o, base - 1 + y]), C); for (const [a, c] of [[1, 2], [2, 3], [3, 4]]) poly('g', w, [[m + e - 0.35, G[a][0], base - 1 + G[a][1]], [m + e + 0.35, G[a][0], base - 1 + G[a][1]], [m + e + 0.35, G[c][0], base - 1 + G[c][1]], [m + e - 0.35, G[c][0], base - 1 + G[c][1]]], C); }
      box('g', w, m - 1.7, m + 1.7, 0, 0.3, base + 3.2, base + 9, '#2e3233'); for (const e of [-3.9, 3.9]) box('g', w, m + e - 0.2, m + e + 0.2, 2.6, 3, base + 4, base + 11.2, '#33291f'); poly('dachowka', w, [[m - 5, 3.8, base + 10.8, 0, 0], [m + 5, 3.8, base + 10.8, 2, 0], [m + 4.4, 0, base + 12.8, 2, 1], [m - 4.4, 0, base + 12.8, 0, 1]], '#8c5a48'); box('g', w, m - 5, m + 5, 3.5, 3.8, base + 10.4, base + 10.9, '#33291f'); napis(w, m - 9.8, 0.12, base + 11.6, 9, 1.3, pole(2));
      poly('dachowka', v, [[-0.6, 6, base + 7.6, 0, 0], [v.L + 0.6, 6, base + 7.6, 6, 0], [v.L + 0.6, 0, base + 11.6, 6, 1.4], [-0.6, 0, base + 11.6, 0, 1.4]], '#c25f42'); box('g', v, -0.6, v.L + 0.6, 5.7, 6, base + 7.1, base + 7.7, '#33291f'); for (let i = 0; i < 7; i++) { const s = 0.4 + i * (v.L - 0.8) / 6; box('g', v, s - 0.2, s + 0.2, 5.1, 5.5, base - 2.5, base + 7.3, '#33291f'); } napis(v, v.L - 6.5, 0.12, base + 19.3, 10, 1.4, pole(2));
    },
    mczerwony() { // szklana klatka schodowa od dziedzińca, wystające gzymsy i napis przy narożniku
      for (const i of [2, 3, 4]) { const w = W(i); box('szyba', w, -0.2, w.L + 0.2, 0, 0.35, base, base + 30.4); for (let y = 0; y <= 30; y += 5) box('g', w, -0.3, w.L + 0.3, 0.3, 0.5, base + y, base + y + 0.25, '#59646a'); for (let k = 0; k <= 4; k++) { const s = w.L * k / 4; box('g', w, s - 0.12, s + 0.12, 0.3, 0.5, base, base + 30.4, '#59646a'); } }
      for (const i of [0, 1, 5, 6, 7]) { const w = W(i); for (const [y, o, g] of [[38.9, 0.8, 0.9], [30.4, 0.35, 0.5], [22.8, 0.35, 0.5], [15.2, 0.35, 0.5], [7.6, 0.35, 0.5]]) if (i !== 1 && i !== 5 || y !== 38.9) box('g', w, -o, w.L + o, -0.1, o, base + y, base + y + g, '#8c3a27'); }
      const w = W(5); napis(w, w.L - 5, 0.4, base + 14.6, 9.4, 1.5, pole(1)); const d = W(6); box('g', d, d.L / 2 - 1.6, d.L / 2 + 1.6, 0, 0.3, base - 0.5, base + 5.6, '#3a2a22');
    },
    mwyczol() { // belki pod okapem i jasne kominy
      for (let i = 0; i < n; i++) { const w = W(i); if (w.L < 6) continue; box('g', w, 0, w.L, -0.1, 0.35, base + 16.9, base + 17.6, '#2a211c'); for (let k = 0, m = Math.round(w.L / 3); k <= m; k++) { const s = Math.min(w.L - 0.2, Math.max(0.2, w.L * k / m)); box('g', w, s - 0.2, s + 0.2, 0, 1, base + 16.2, base + 16.9, '#2a211c'); } }
      const x = b.box ? (b.box[0] + b.box[1]) / 2 : r[0], z = b.box ? (b.box[2] + b.box[3]) / 2 : r[1], k = uklad(x, z, 0.64, 0.77); for (const [s, o] of [[-4, 3], [7, -2]]) box('g', k, s - 1.6, s + 1.6, o - 0.8, o + 0.8, base + 20, base + 28.6, '#d8b96a');
    },
    mkanal() { // drzwi ze schodkiem i napisy od ulicy Staroszkolnej
      const L = 35.4, m = L / 2, w = { L, ...uklad(-3381.35, -1547.8, 0.501, -0.865) }; // zmierzona ściana stoi do 1,4 jednostki przed obrysem
      box('g', w, m - 1.4, m + 1.4, 0, 0.3, base, base + 6.4, '#4b2a1c'); box('g', w, m - 1.7, m + 1.7, 0, 1.6, base - 1, base + 0.4, '#8d8a85'); box('g', w, m - 1.7, m + 1.7, 0, 0.36, base + 6.4, base + 6.9, '#6d3626');
      napis(w, m, 0.42, base + 9, 17, 1.4, pole(3)); napis(w, m + 7.6, 0.42, base + 7.5, 10, 1, pole(4)); for (const i of [0, 1, 2, 3]) { const q = i ? W(i) : w; box('g', q, -0.3, q.L + 0.3, 0, 0.35, base + 8.05, base + 8.5, '#6d3b2d'); if (!(i % 2)) box('g', q, -0.3, q.L + 0.3, 0, 0.6, base + 15.5, base + 16.1, '#6d3b2d'); }
    },
    mwojsko() { // wysunięty blok z pasem ceramiki, mozaika i napis od ulicy
      for (let i = 0; i < n; i++) { const w = W(i); if (w.L < 12) continue; box('g', w, -0.2, w.L + 0.2, 0, 0.9, base + 8.6, base + 9.3, '#c3b792'); box('g', w, -0.2, w.L + 0.2, 0, 0.6, base + b.h - 0.5, base + b.h + 0.4, '#8f8a78'); }
      const w = W(0), s = A > 0 ? w.L * 0.62 : w.L * 0.38; box('g', w, s - 12.4, s + 12.4, 0, 0.3, base + 18.4, base + 24.4, '#8d8d88'); napis(w, s, 0.36, base + 21.4, 24, 5.4, GLOWY); napis(w, s, 0.2, base + 16, 22, 2.5, pole(5));
    },
    mrother() { // wyższy młyn w narożniku i niskie dwuspadowe dachy obu spichrzów
      const a = W(0), c = W(7), { h } = MLYN, y0 = base + b.h, d = 35.4, e = 33, pas = (w, s0, s1, o) => napis(w, (s0 + s1) / 2, o, (y0 + base + h) / 2, s1 - s0, h - b.h, [0, b.h / 37, Math.round((s1 - s0) / 9) / 2, 1], 'g_mrotherc');
      pas(a, 0, MLYN.a, 0.02); pas(c, c.L - MLYN.b, c.L, 0.02); const tylA = uklad(...a.at(MLYN.a, -MLYN.b), -a.ux, -a.uz), tylC = uklad(...c.at(c.L - MLYN.b, -MLYN.a), -c.ux, -c.uz); pas(tylA, 0, MLYN.a, 0.02); pas(tylC, -MLYN.b, 0, 0.02);
      for (const [w, s0, s1] of [[a, 0, MLYN.a], [c, c.L - MLYN.b, c.L], [tylA, 0, MLYN.a], [tylC, -MLYN.b, 0]]) box('g', w, s0 - 0.7, s1 + 0.7, -1, 0.8, base + h - 1.1, base + h, '#8a4430');
      const t = [[0, 0], [MLYN.a, 0], [MLYN.a, -MLYN.b], [0, -MLYN.b]], S = [MLYN.a / 2, -MLYN.b / 2, base + h + 4]; t.forEach((q, i) => { const p = t[(i + 1) % 4]; poly('papa', a, [[...q, base + h, q[0] / 24, q[1] / 24], [...p, base + h, p[0] / 24, p[1] / 24], [...S, S[0] / 24, S[1] / 24]], '#5a5450'); });
      const skrzydlo = (w, s0, s1, g, koniec) => { const u = y0 + 6.5, o = 1; for (const [o0, o1, p] of [[o, -g / 2, [s0, s1]], [-g - o, -g / 2, [s1, s0]]]) poly('papa', w, [[p[0], o0, y0 - 0.3, p[0] / 24, 0], [p[1], o0, y0 - 0.3, p[1] / 24, 0], [p[1], o1, u, p[1] / 24, 0.8], [p[0], o1, u, p[0] / 24, 0.8]], '#5a5450'); const v = [b.h / 36, (b.h + 6.3) / 36], k = koniec === 1; poly('g_mrother', w, k ? [[s1 - 0.6, 0, y0, 0, v[0]], [s1 - 0.6, -g, y0, 1.75, v[0]], [s1 - 0.6, -g / 2, u - 0.2, 0.875, v[1]]] : [[s0 + 0.6, -g, y0, 0, v[0]], [s0 + 0.6, 0, y0, 1.75, v[0]], [s0 + 0.6, -g / 2, u - 0.2, 0.875, v[1]]]); };
      const y1 = height(KOMIN.x, KOMIN.z), k = uklad(KOMIN.x, KOMIN.z, a.ux, a.uz); for (const [ra, rb, ya, yb] of [[1.5, 1.4, 0, 5], [1.05, 0.8, 5, KOMIN.h - 2], [0.95, 0.95, KOMIN.h - 2, KOMIN.h]]) for (let i = 0; i < 4; i++) { const f = i * Math.PI / 2, w = uklad(k.x, k.z, k.ux * Math.cos(f) - k.uz * Math.sin(f), k.uz * Math.cos(f) + k.ux * Math.sin(f)), A1 = ra * KOMIN.r, B1 = rb * KOMIN.r; poly('cegla', w, [[-A1, A1, y1 + ya - (ya ? 0 : 2), 0, ya / 24], [A1, A1, y1 + ya - (ya ? 0 : 2), A1 / 12, ya / 24], [B1, B1, y1 + yb, A1 / 12, yb / 24], [-B1, B1, y1 + yb, 0, yb / 24]]); poly('g', w, [[-B1, B1, y1 + yb], [B1, B1, y1 + yb], [0, 0, y1 + yb]], '#4a3a34'); }
      skrzydlo(a, MLYN.a, a.L + 0.8, d, 1); skrzydlo(c, -0.8, c.L - MLYN.b, e, 0);
    },
    mwieza() { // bryła obrotowa: ceglany trzon, biały kielich, głowica z attyką, zielony dach z latarnią i iglicą
      let x = 0, z = 0; for (let i = 0; i < n; i++) { x += r[i * 2] / n; z += r[i * 2 + 1] / n; }
      const lathe = (k, P, u, c) => { const g = new THREE.LatheGeometry(P.map(([a, y]) => new THREE.Vector2(a, y)), 40), q = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < q.count; i++) q.setXY(i, q.getX(i) * u, p.getY(i) / 64); daj(k, g.translate(x - cx, base, z - cz), c); };
      lathe('g_mwieza', [[18.4, -2], [17.6, 13.4], [18, 13.5], [18, 14.2], [17.2, 14.3], [16.6, 33], [17.1, 33.1], [17.1, 38.4], [17.4, 39.6], [18.6, 42.6], [20.4, 44.8], [20.9, 45], [20.9, 46], [20.4, 46.1], [20.4, 56.3], [20.9, 56.5], [20.9, 63.6], [19.9, 63.6], [19.9, 61]], 8);
      lathe('g', [[20, 61], [15.5, 66], [9, 70.4], [5.4, 71.6]], 1, '#6f9a84'); lathe('g', [[5.2, 71.4], [5.2, 74], [6.6, 74.2], [6.6, 76], [6.2, 76], [6.2, 74.8], [4, 74.8], [4, 80], [6, 80.2]], 1, '#3a332e'); lathe('g', [[6, 80], [3.4, 82.4], [1.4, 88], [0.3, 97], [0, 97]], 1, '#6f9a84');
      for (let i = 0; i < 4; i++) { const f = i * Math.PI / 2 + 0.3, w = uklad(x + Math.cos(f) * 20.6, z + Math.sin(f) * 20.6, -Math.sin(f), Math.cos(f)), k = -1; tarcza({ ...w, at: (s, o) => w.at(s, o * k) }, 0, 46, [[-2.6, 0], [2.6, 0], [2.6, 17], [1.6, 17], [1.6, 19], [0.6, 19], [0.6, 20.8], [-0.6, 20.8], [-0.6, 19], [-1.6, 19], [-1.6, 17], [-2.6, 17]], 0.5, 1.4, '#96402c'); }
    },
  };
  sztuki[b.skora]?.(); znaki ??= zrobZnaki(std);
  T.koniec(root, { ...mats, g: mats.gladki, szyba, t: znaki });
}
