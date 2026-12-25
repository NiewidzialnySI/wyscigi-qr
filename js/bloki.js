// Bloki mieszkalne z własną elewacją: Gdańska 210–220 i Nowodworska 25. Obrys, wysokość i dach z GUGiK, podział na klatki z adresów. Kolory, balkony i wejścia są przyjęte według typowych bloków z okolicy (brak wolnych zdjęć). Rysuje Murarz z rynek.js. Bez DOM i three.js. 1 m = 2.
/* Karta bloku: kol, dol, pas – tynk, parter i pas pod dachem; akc[] – kolory pionów klatek; bal[] – kolory osłon balkonów; pietro – wysokość kondygnacji; okno – rozstaw okien;
   klatka – odstęp wejść na ścianie; wejscia(n) i balkony(n) – czy ściana o normalnej n = [x, z] je ma; napis – [szyld, kierunek ściany szczytowej], pomijalne */
export const BLOKI = [
  { nazwa: 'Gdańska 220', kafel: '3_-5', punkt: [3075, -4909], karta: { kol: '#ece4d0', dol: '#b9b2a4', pas: '#d9c39a', akc: ['#d8b27c'], bal: ['#dcc08e', '#f1ede2'], pietro: 5.7, okno: 5.85, klatka: 40.9, wejscia: n => n[0] < -0.5, balkony: n => n[0] > 0.5, napis: ['gd220', [0.5, -0.8]] } },
  { nazwa: 'Nowodworska 25', kafel: '-1_0', punkt: [-225, 815], karta: { kol: '#ece2c8', dol: '#a8745a', pas: '#c3c9ad', akc: ['#d79a6c', '#c98260'], bal: ['#e3b98f', '#f0e8d4', '#c3c9ad'], pietro: 5.7, okno: 6, klatka: 34, wejscia: n => n[1] > 0.6 || n[0] < -0.6, balkony: () => true } },
];
const wielo = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > z !== r[j + 1] > z && x < (r[j] - r[i]) * (z - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
/** Zaznacza bloki z kartą w danych kafla. */
export function znajdzBloki(t) { for (const q of BLOKI) if (q.kafel === t.key) { const b = t.builds.find(b => wielo(b.r, ...q.punkt)); if (b) { b.blok = q.karta; b.tynk = q.karta.kol; } } }
/** Ściana bloku jako front dla murarza: a i b to lewy i prawy koniec widziany z zewnątrz, dach[] – połacie domu, żeby niższa część zasłoniła dół wyższej. */
export function scianaBloku(k, ax, az, bx, bz, h, dach) {
  const L = Math.hypot(bx - ax, bz - az), rx = (bx - ax) / L, rz = (bz - az) / L, nx = -rz, nz = rx, x = (ax + bx) / 2 + nx * 1.2, z = (az + bz) / 2 + nz * 1.2; let y0 = 0;
  for (const p of dach) if (wielo(p.flatMap(a => [a[0], a[1]]), x, z)) y0 = Math.max(y0, p.reduce((s, a) => s + a[2], 0) / p.length);
  return { s: 'blok', ax, az, bx, bz, h, L, rx, rz, nx, nz, k, y0: y0 > h - 2 ? h : y0, kolor: k.kol };
}
/** Rysuje jedną ścianę bloku. */
export function blok(m, L, H, f) {
  const { k, y0 } = f; if (H - y0 < 1) return; const n = [f.nx, f.nz], C = 1.6, G = y0 ? y0 : C, fl = Math.max(1, Math.round((H - G - 0.9) / k.pietro)), d = (H - G - 0.9) / fl, biel = '#f4f4f1', skok = Math.round(Math.abs(f.ax + f.az));
  m.mur(y0, H, k.kol); const cokol = drzwi => { let a = 0; for (const u of [...drzwi, L + 9]) { const b = Math.min(L, u - 1.5); if (b > a) m.box(a, b, m.dol, C, 0.14, k.dol); a = u + 1.5; } }; m.box(0, L, H - 1.5, H - 0.25, 0.1, k.pas); m.box(-0.1, L + 0.1, H - 0.25, H + 0.12, 0.35, '#8d9194', -0.4);
  if (L < 4.4 || H - y0 < 5) { if (!y0) cokol([]); return; }
  const szczyt = L > 18 && L < 30 && k.napis && n[0] * k.napis[1][0] + n[1] * k.napis[1][1] > 0.85;
  if (szczyt) { if (!y0) cokol([]); m.box(L / 2 - 4.6, L / 2 + 4.6, C, H - 4.8, 0.14, k.akc[0]); m.box(L / 2 - 3.8, L / 2 + 3.8, C, H - 5.6, 0.2, k.kol); m.szyld(k.napis[0], L / 2, H - 4.2, 12, 1.5, 0.35); return; }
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
