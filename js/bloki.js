// Bloki mieszkalne z własną elewacją: Gdańska 208–234 i Nowodworska 25. Obrys, wysokość i dach z GUGiK, podział na klatki z adresów. Rysuje Murarz z rynek.js. Bez DOM i three.js. 1 m = 2.
// Od ulicy według zdjęcia: Gdańska 218, 220, brama przy 222 i dwie klatki dalej (226). Reszta domów w rzędzie, podwórza i Nowodworska 25 mają kolory, balkony i wejścia przyjęte według sąsiadów i typowych bloków.
/* Karta bloku: kol, dol, pas – tynk, parter i pas pod dachem; akc[] – kolory pionów klatek; bal[] – kolory osłon balkonów; pietro – wysokość kondygnacji; okno – rozstaw okien;
   klatka – odstęp wejść na ścianie; wejscia(n) i balkony(n) – czy ściana o normalnej n = [x, z] je ma; sekcja(x, z, n) – zmiany karty dla ściany o środku (x, z), rys – jej własny rysunek, pomin – ściana należy do innego domu */
const UX = -0.5187, UZ = 0.8549, wzdluz = (x, z) => (x - 3076) * UX + (z + 4936.8) * UZ; // odległość wzdłuż ulicy Gdańskiej od północnego rogu nr 220; każdy dom ma tu 40
const BIALY = { kol: '#e8e4de', dol: '#9b958f', pas: '#e8e4de', akc: ['#8d8883'], bal: ['#e8e4de'], pion: '#8d8883', krata: '#2f3337' }, ZOLTY = { kol: '#dbd6b6', dol: '#7c473b', pas: '#dbd6b6', akc: ['#e9e5c6'], bal: ['#e9e5c6'], pion: '#e9e5c6', krata: '#e8e8e2' }, SZARY = { ...BIALY, kol: '#ddd8cc', pas: '#ddd8cc', bal: ['#ddd8cc'] };
const OCHRA = { kol: '#e6d3b6', dol: '#d3b080', pas: '#d6bc92', akc: ['#d3b080'], bal: ['#e6d3b6'], okna: [0.17, 0.42], plyty: [[0.17, 0.42]] }, PISTACJA = { kol: '#e4dcd6', dol: '#cdccb8', pas: '#d0d0be', akc: ['#cdccb8'], bal: ['#cdccb8'], okna: [0.06, 0.18, 0.31, 0.44, 0.75, 0.9], plyty: [[0.75, 0.9]], schody: 0.595 }, ROZ = { ...PISTACJA, kol: '#e6dfd8', dol: '#d8cac2', pas: '#d8cdc0' };
const GD = { kol: '#e8e4de', dol: '#9b958f', pas: '#ddd8cc', akc: ['#8d8883'], bal: ['#ddd8cc'], pietro: 7, okno: 5.7, klatka: 99, wejscia: () => false, balkony: n => n[0] > 0.5 };
const ulica = n => n[0] < -0.5, poludnie = [BIALY, ZOLTY, SZARY, ZOLTY, SZARY, ZOLTY, SZARY];
export const BLOKI = [
  { nazwa: 'Gdańska 220', kafel: '3_-5', punkt: [3075, -4909], karta: { ...GD, sekcja: (x, z, n) => ({ ...poludnie[Math.max(0, Math.min(6, Math.floor((wzdluz(x, z) - 0.7) / 39.9)))], rys: ulica(n) && domGdanska }) } },
  { nazwa: 'Gdańska 222', kafel: '3_-5', punkt: [3093, -4937], karta: { ...GD, ...OCHRA, sekcja: (x, z, n) => ({ rys: ulica(n) && (wzdluz(x, z) > -17.8 ? brama : domParami) }) } },
  { nazwa: 'Gdańska 224', kafel: '3_-6', punkt: [3121, -4979], karta: { ...GD, sekcja: (x, z, n) => { const u = wzdluz(x, z); return u > -39 ? { ...OCHRA, pomin: true } : { ...(Math.floor((u + 39.2) / 40) % 2 ? PISTACJA : ROZ), rys: ulica(n) && domParami }; } } },
  { nazwa: 'Nowodworska 25', kafel: '-1_0', punkt: [-225, 815], karta: { kol: '#ece2c8', dol: '#a8745a', pas: '#c3c9ad', akc: ['#d79a6c', '#c98260'], bal: ['#e3b98f', '#f0e8d4', '#c3c9ad'], pietro: 5.7, okno: 6, klatka: 34, wejscia: n => n[1] > 0.6 || n[0] < -0.6, balkony: () => true } },
];
const wielo = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > z !== r[j + 1] > z && x < (r[j] - r[i]) * (z - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
/** Zaznacza bloki z kartą w danych kafla. */
export function znajdzBloki(t) { for (const q of BLOKI) if (q.kafel === t.key) { const b = t.builds.find(b => wielo(b.r, ...q.punkt)); if (b) { b.blok = q.karta; b.tynk = q.karta.kol; } } }
/** Ściana bloku jako front dla murarza: a i b to lewy i prawy koniec widziany z zewnątrz, dach[] – połacie domu, żeby niższa część zasłoniła dół wyższej. */
export function scianaBloku(k, ax, az, bx, bz, h, dach) {
  const L = Math.hypot(bx - ax, bz - az), rx = (bx - ax) / L, rz = (bz - az) / L, nx = -rz, nz = rx, x = (ax + bx) / 2 + nx * 1.2, z = (az + bz) / 2 + nz * 1.2; let y0 = 0;
  for (const p of dach) if (wielo(p.flatMap(a => [a[0], a[1]]), x, z)) y0 = Math.max(y0, p.reduce((s, a) => s + a[2], 0) / p.length);
  const q = k.sekcja ? { ...k, ...k.sekcja((ax + bx) / 2, (az + bz) / 2, [nx, nz]) } : k;
  return { s: 'blok', ax, az, bx, bz, h, L, rx, rz, nx, nz, k: q, y0: y0 > h - 2 || q.pomin ? h : y0, kolor: q.kol, wneka: q.pomin || q.rys === brama && L > 10 };
}
const RAMA = '#f4f4f1', szybka = (m, u, y, w, h, krzyz, opK, o) => m.okno(u, y, w, h, { ...o, op: 0, wyst: 0.02, gl: 0.3, krzyz, rama: RAMA, parapet: 0, opK, lekko: true }), parapet = (m, u, y, w) => m.box(u - w / 2 - 0.1, u + w / 2 + 0.1, y - 0.16, y, 0.14, '#cfccc6');
/** Dom z rzędu Gdańska 208–220 od ulicy: cztery piętra, wejście pośrodku pod szarym pionem klatki, przy krańcach balkony na 1. i 2. piętrze. */
function domGdanska(m, L, H, k) {
  const C = 2.8, d = 7.3, s = L * 0.497, w = 1.25, y = j => 4.9 + d * j;
  m.mur(0, H, k.kol, { u1: s - w }); m.mur(0, H, k.pion, { u0: s - w, u1: s + w, o: -0.14 }); m.mur(0, H, k.kol, { u0: s + w });
  m.box(0, s - 1.9, m.dol, C, 0.12, k.dol); m.box(s + 1.9, L, m.dol, C, 0.12, k.dol); m.box(-0.1, L + 0.1, H - 0.25, H + 0.15, 0.4, '#5a5652', -0.4);
  for (const u of [0.08, 0.2, 0.3, 0.69, 0.8, 0.91]) { m.box(L * u - 0.75, L * u + 0.75, 0.75, 1.85, 0.15, '#6f6a66'); m.box(L * u - 0.6, L * u + 0.6, 0.88, 1.72, 0.18, '#2c2f33'); } // okienka piwnic
  m.okno(s, 0.1, 2.1, 5.7, { o: -0.14, drzwi: '#3a3532', gl: 0.2, op: 0, opK: k.dol }); for (const e of [-1, 1]) m.box(s + e * 1.58 - 0.32, s + e * 1.58 + 0.32, m.dol, 6, 0.3, k.dol); m.box(s - 2.6, s + 2.6, 6.1, 6.45, 1.9, '#77716c'); m.box(s - 2, s + 2, m.dol, 0.12, 2, '#a9a59b');
  for (let j = 0; j < 3; j++) szybka(m, s, 9.2 + d * j, 1.9, 3.7, 2, k.pion, { o: -0.14 });
  for (let j = 0; j < 4; j++) for (const u of [0.137, 0.3, 0.697, 0.863]) {
    const c = L * u, kraj = u < 0.2 || u > 0.8;
    if (kraj && (j === 1 || j === 2)) { const b = y(j) - 1.75; szybka(m, c - 1.35, b, 1.45, 5.25, 0, k.kol); szybka(m, c + 0.85, y(j), 2.7, 3.5, 2, k.kol); m.box(c - 2.5, c + 2.5, b - 0.75, b - 0.05, 2.1, k.kol); const q = (a, z) => m.quad('krata', [a[0], b, a[1]], [z[0], b, z[1]], [z[0], b + 2.1, z[1]], [a[0], b + 2.1, a[1]], k.krata, [0, 0, 2, 0, 2, 1, 0, 1]); q([c - 2.4, 2], [c + 2.4, 2]); q([c - 2.4, 0.05], [c - 2.4, 2]); q([c + 2.4, 2], [c + 2.4, 0.05]); m.box(c - 2.45, c + 2.45, b + 2.05, b + 2.2, 2.05, k.krata, 1.92); }
    else { const W = kraj ? 4.4 : 3.9; for (const e of [-1, 0, 1]) szybka(m, c + e * W / 3, y(j), W / 3 - 0.02, 3.5, 0, k.kol); parapet(m, c, y(j), W); }
  }
  if (k.kol === BIALY.kol) m.szyld('gd220', L * 0.59, 8, 1.9, 0.9, 0.06);
}
/** Domy na północ od bramy: ciemniejszy parter, okna w parach z kolorową płytą pomiędzy, wystający gzyms. */
function domParami(m, L, H, k) {
  const C = 1.2, d = 6.6, s = (k.schody ?? -1) * L, w = 1.7, P = 7.3, zony = k.schody ? [[0, s - w], [s + w, L]] : [[0, L]];
  for (const [u0, u1] of zony) { m.mur(0, P, k.dol, { u0, u1 }); m.mur(P, H, k.kol, { u0, u1 }); m.box(u0, u1, m.dol, C, 0.1, '#77796c'); } m.box(-0.1, L + 0.1, H - 0.9, H + 0.15, 1.1, k.pas, -0.4);
  for (const u of k.okna) for (let j = 0; j < 4; j++) { szybka(m, u * L, 2.8 + d * j, 1.9, 3.2, 1, k.kol); parapet(m, u * L, 2.8 + d * j, 1.9); }
  for (const [a, b] of k.plyty) for (let j = 1; j < 4; j++) m.box(a * L + 1.05, b * L - 1.05, 2.8 + d * j, 6 + d * j, 0.05, k.dol);
  if (k.schody) { m.mur(0, H, k.dol, { u0: s - w, u1: s + w, o: -0.14 }); m.okno(s, 0.1, 2.3, 4.9, { o: -0.14, drzwi: '#5a5f55', gl: 0.2, op: 0, opK: k.kol }); for (let j = 0; j < 3; j++) szybka(m, s, 7 + d * j, 1.9, 3.2, 1, k.dol, { o: -0.14 }); m.box(s - 2.4, s + 2.4, 5.4, 5.75, 2.2, '#8b8d80'); m.box(s - 2, s + 2, m.dol, 0.12, 2, '#a9a59b'); }
}
/** Łącznik z przejściem na podwórze przy Gdańskiej 222: dwa piętra na okrągłych słupach, pilastry i łuk pośrodku. */
function brama(m, L, H, k) {
  const c = k.dol, G = 6.6, P = 8.8, T = -5.5, a = L * 0.4, b = L * 0.76, luk = Array.from({ length: 9 }, (_, i) => [a + (b - a) * i / 8, G + Math.sin(i / 8 * Math.PI) * 1.1]);
  m.mur(G, P, c, { gr: 0.9, obrys: [[0, G], ...luk, [L, G], [L, P], [0, P]] }); m.mur(P, H, k.kol); m.box(-0.05, L + 0.05, P - 0.3, P + 0.25, 0.4, c); m.box(-0.1, L + 0.1, H - 1.2, H + 0.15, 1, k.pas, -0.4);
  for (const [u0, u1] of [[0, 0.06], [0.24, 0.31], [0.67, 0.75], [0.95, 1]]) m.box(u0 * L, u1 * L, P, H - 1.2, 0.3, c);
  for (const y of [11.3, 18]) { for (const u of [0.15, 0.85]) { szybka(m, u * L, y, 1.2, 3.1, 0, k.kol); parapet(m, u * L, y, 1.2); } szybka(m, L * 0.49, y, 2.9, 3.2, 1, k.kol); parapet(m, L * 0.49, y, 2.9); }
  const q = (...p) => m.quad(m.M, ...p), D = m.dol, S = '#b98f58'; q([0, D, T], [L, D, T], [L, P, T], [0, P, T], '#7d6444'); q([0, D, 0], [0, D, T], [0, P, T], [0, P, 0], S); q([L, D, T], [L, D, 0], [L, P, 0], [L, P, T], S); q([0, P, T], [L, P, T], [L, P, 0], [0, P, 0], '#8f7450'); q([0, 0.06, 0], [L, 0.06, 0], [L, 0.06, T], [0, 0.06, T], '#77736c'); m.box(a + 1, b - 0.6, 0, 6.2, T + 0.1, '#33302b', T); m.box(0, L, D, 0.06, 0.02, '#77736c', -0.3);
  m.box(0.4, 2.4, D, G, 0, c, -1.6); for (const u of [0.36, 0.8]) m.walec(u * L, -0.9, 0.85, 0.85, D, G, k.dol, 10);
}
/** Rysuje jedną ścianę bloku. */
export function blok(m, L, H, f) {
  const { k, y0 } = f; if (H - y0 < 1) return; if (k.rys && !y0 && L > 10) return k.rys(m, L, H, k); const n = [f.nx, f.nz], C = 1.6, G = y0 ? y0 : C, fl = Math.max(1, Math.round((H - G - 0.9) / k.pietro)), d = (H - G - 0.9) / fl, biel = '#f4f4f1', skok = Math.round(Math.abs(f.ax + f.az));
  m.mur(y0, H, k.kol); const cokol = drzwi => { let a = 0; for (const u of [...drzwi, L + 9]) { const b = Math.min(L, u - 1.5); if (b > a) m.box(a, b, m.dol, C, 0.14, k.dol); a = u + 1.5; } }; m.box(0, L, H - 1.5, H - 0.25, 0.1, k.pas); m.box(-0.1, L + 0.1, H - 0.25, H + 0.12, 0.35, '#8d9194', -0.4);
  if (L < 4.4 || H - y0 < 5) { if (!y0) cokol([]); return; }
  const N = Math.max(1, Math.round(L / k.okno)), s = L / N, wej = !y0 && k.wejscia(n), bal = k.balkony(n), ile = Math.max(1, Math.round(L / k.klatka)), klatki = new Set(wej && L > 14 ? Array.from({ length: ile }, (_, i) => Math.floor((i + 0.5) * N / ile)) : []);
  if (!y0) cokol([...klatki].map(i => (i + 0.5) * s));
  const okno = (u, y, w, h, krzyz) => m.okno(u, y, w, h, { op: 0, wyst: 0.02, gl: 0.3, krzyz, rama: biel, parapet: 0, opK: k.kol, lekko: true });
  for (let i = 0; i < N; i++) {
    const u = (i + 0.5) * s;
    if (klatki.has(i)) { // klatka schodowa: kolorowy pion, okna na półpiętrach, wejście z daszkiem
      const c = k.akc[i % k.akc.length]; for (const e of [-1, 1]) m.box(u + e * s * 0.36 - 0.5, u + e * s * 0.36 + 0.5, G, H - 1.5, 0.12, c);
      m.okno(u, 0.15, 2.5, 4.3, { drzwi: '#5b6166', op: 0.15, opK: biel }); m.box(u - 2.3, u + 2.3, 5, 5.35, 2.4, '#e4e1d8'); m.box(u - 2, u + 2, m.dol, 0.12, 2.2, '#a9a59b'); for (let j = 1; j < fl; j++) okno(u, G + d * (j + 0.05), 2.4, 2.3, 2);
      continue;
    }
    const balkon = bal && s > 4.4 && (i + skok) % 3 === 1;
    for (let j = 0; j < fl; j++) {
      const y = G + d * j; if (balkon && (j || y0 > 0)) { // drzwi balkonowe, okno i wystający balkon z pełną osłoną
        okno(u - s * 0.24, y + 0.35, 1.5, 4.1, 1); okno(u + s * 0.16, y + 1.7, 2.4, 2.75, 2); const a = u - s * 0.47, b = u + s * 0.47, O = 2.1, c = k.bal[(j + i) % k.bal.length]; m.box(a, b, y, y + 0.28, O, '#cfccc4'); m.box(a, b, y + 0.5, y + 2, O, c, O - 0.14); m.box(a, a + 0.14, y + 0.28, y + 2, O, c); m.box(b - 0.14, b, y + 0.28, y + 2, O, c); m.box(a, b, y + 2, y + 2.12, O + 0.04, '#777c80', O - 0.2);
      } else { okno(u, y + 1.7, Math.min(3.4, s * 0.62), 2.75, i % 2 ? 2 : 3); const q = (...p) => m.quad(m.M, ...p, biel); q([u - 1.8, y + 1.5, 0.16], [u + 1.8, y + 1.5, 0.16], [u + 1.8, y + 1.68, 0.16], [u - 1.8, y + 1.68, 0.16]); q([u - 1.8, y + 1.68, 0.16], [u + 1.8, y + 1.68, 0.16], [u + 1.8, y + 1.68, 0], [u - 1.8, y + 1.68, 0]); }
    }
  }
}
/** Okolica bloku przy Nowodworskiej 25: szyldy odsuwają się tu przed ocieploną ścianę. */
export const przyBloku = (x, z) => x > -345 && x < -140 && z > 768 && z < 960;
/** Skarpa koło sądu i ulica Terasy: schody z Nowego Rynku na Szwederowo dostają murki i pełne poręcze. */
export const naSkarpie = (x, z) => x > -620 && x < -180 && z > 400 && z < 765;
