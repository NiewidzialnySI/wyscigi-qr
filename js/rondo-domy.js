// Domy przy Rondzie Jagiellonów: Bank Pocztowy, Collegium Medicum, Bernardyńska 16, poczta i dwie kamienice z reklamami. Wygląd według zdjęć (tylko jako wzór), obrysy z OpenStreetMap i GUGiK. Rysuje Murarz z rynek.js. Bez DOM i three.js. 1 m = 2.
const os = (n, a, b) => Array.from({ length: n }, (_, i) => a + (b - a) * (i + 0.5) / n);
const JASNY = '#ddd4c5', BRAZ = '#c3a283', PIASEK = '#d6c29c', CZERW = '#85483d', TYNK = '#dfd9ca', BONIE = '#dccdaf', ZOLTY = '#e4bd80', BIEL = '#eeede8', CEGLA = '#7a5a4e', KAM = '#c6b99f', KAMB = '#bdb09a';

/** Ściany z własną elewacją: [wygląd, lewy i prawy koniec ściany widzianej z zewnątrz, wysokość, kolor muru pod spodem], jak FRONTY w rynek-dane.js. */
export const FRONTY_RONDA = [
  // Bank Pocztowy: wieża, potem niskie skrzydło
  ['bpW', 1160.6, -369, 1148.6, -319.4, 76, JASNY], ['bpS', 1148.6, -319.4, 1174, -313.2, 80.4, JASNY], ['bpE', 1174, -313.2, 1186.4, -362.8, 76, JASNY], ['bpN', 1186.4, -362.8, 1160.6, -369, 76, JASNY],
  ['bsW', 1163.6, -397, 1148.4, -332.4, 21, JASNY], ['bsS', 1177.6, -328, 1204.2, -321.6, 19, JASNY], ['bsE', 1204.2, -321.6, 1209.4, -343.4, 19.2, JASNY], ['bsE', 1211.4, -352, 1218, -381.2, 18.8, JASNY], ['bsE', 1218, -381.2, 1186.4, -388.6, 18.8, JASNY],
  // Collegium Medicum: długi front z gankiem, ryzality na rogach, skrzydła i podwórze
  ['cmS', 974.2, -380.4, 1041.2, -364.4, 36, TYNK], ['cmP', 1001.2, -368.8, 1011.8, -366.2, 17.5, BONIE], ['cmB', 1002.4, -373.6, 1001.2, -368.8, 17.5, BONIE], ['cmB', 1011.8, -366.2, 1013, -371.2, 17.5, BONIE],
  ['cmR', 959, -382.8, 973.8, -379.2, 35.4, TYNK], ['cmR', 1040.8, -363.2, 1055.6, -359.6, 35.2, TYNK], ['cmR', 962.8, -397.2, 959, -382.8, 35.4, TYNK], ['cmR', 1055.6, -359.6, 1059, -374.4, 35.2, TYNK],
  ['cm', 973.6, -435, 964, -396.8, 36.4, TYNK], ['cm', 1057.8, -374.6, 1067.6, -412.2, 35.6, TYNK], ['cm', 985.2, -401.6, 992.8, -432.2, 35.4, TYNK], ['cm', 1048.8, -418.2, 1041.6, -390.4, 36, TYNK], ['cm', 1002, -397.6, 985.2, -401.6, 36, TYNK], ['cm', 1038.4, -388.4, 1019.2, -393.4, 36, TYNK], ['cm', 1020.6, -404.2, 1009.6, -406.8, 36, TYNK], ['cm', 1067.4, -417, 1056.8, -419.6, 36, TYNK], ['cm', 1058.2, -424.8, 1050, -426.4, 34.6, TYNK], ['cm', 995.8, -440, 987.6, -442, 32.4, TYNK], ['cm', 986.4, -436.8, 975.6, -439.4, 36.2, TYNK], ['cm', 993.8, -432, 995.8, -440, 32.4, TYNK], ['cm', 987.6, -442, 986.4, -436.8, 32.4, TYNK], ['cm', 975.6, -439.4, 974.4, -434.6, 36.2, TYNK], ['cm', 1050, -426.4, 1048.2, -418.8, 34.6, TYNK], ['cm', 1056.8, -419.6, 1058.2, -424.8, 34.6, TYNK],
 
  // Bernardyńska 16: żółty blok, za nim niższa część
  ['b16W', 1076, -192, 1062.6, -137.6, 36, ZOLTY], ['b16N', 1097.2, -187, 1076, -192, 36, BIEL], ['b16E', 1084.2, -132.6, 1097.2, -187, 39, ZOLTY], ['b16G', 1086.6, -189.6, 1072.8, -135.2, 39.4, '#aba698'],
  ['kamM', 1063, -137.6, 1053.2, -98.8, 23.8, KAM], ['kamS', 1053.2, -98.8, 1056.6, -93.8, 29.4, KAM], ['kamS', 1056.6, -93.8, 1071, -90.6, 29, KAM], ['kamM', 1071, -90.6, 1100, -83.8, 23.8, KAM], ['kamM', 1100, -83.8, 1106, -106.4, 24, KAM],
  // Poczta przy Bernardyńskiej 15
  ['pocE', 854.4, -92, 894.6, -219.6, 27, BIEL], ['pocE', 866.8, -227, 827.2, -100, 27, BIEL], ['pocN', 894.6, -219.6, 866.8, -227, 27, BIEL], ['pocN', 827.2, -100, 854.4, -92, 27, BIEL],
  // Kamienica z ciemną reklamą (na zachód od ronda) i dom z jasną reklamą na szczycie (na wschód)
  ['kaN', 848.2, -285.4, 790, -299, 38.4, KAMB], ['kaS', 784.8, -274.4, 842.6, -261.4, 38.4, KAMB], ['kaE', 842.6, -261.4, 848.2, -285.4, 38.4, '#cbbf9e'],
  ['jaW', 1182.8, -204.4, 1177, -180.8, 26, KAM], ['kamM', 1177, -180.8, 1184.4, -178.8, 28.4, KAM], ['kamM', 1185.2, -176.8, 1204, -171.8, 28.4, KAM], ['kamM', 1203.2, -168, 1215.8, -165.2, 25.2, KAM], ['kamM', 1217, -169.2, 1236, -164.4, 28.4, KAM], ['kamM', 1242.4, -190.8, 1182.8, -204.4, 25.4, KAM],
];
/** Drobne ściany tych domów (uskoki, attyki, nadbudówki): gładki mur w kolorze domu. */
const RESZTA = [[1146, 1219, -404, -312.5, JASNY], [958, 1069, -443, -359, TYNK], [1061, 1098.5, -192.5, -132, '#aba698'], [1052, 1108, -132, -83, KAM], [826, 895.5, -228, -91.5, BIEL]];
export const naRondzie = (x, z) => x > 780 && x < 1246 && z > -444 && z < -80;
/** Gładki mur dla ściany bez własnego rysunku albo undefined, gdy to nie jeden z tych domów. */
export const resztaRonda = (x, z) => { const r = naRondzie(x, z) && RESZTA.find(r => x > r[0] && x < r[1] && z > r[2] && z < r[3]); return r ? { s: 'reszta', kolor: r[4] } : undefined; };
/** Bank ma własny napis na dachu, więc szyld z mapy byłby drugi. */
export const przyBanku = (x, z) => x > 1144 && x < 1220 && z > -405 && z < -310;
const KAFLE = [[866.8, -227], [827.2, -100], [854.4, -92], [894.6, -219.6]];
/** Poprawia bryły na kaflu: dach poczty (brak pomiaru w danych) i niski ganek Collegium Medicum, który pomiar podniósł do okapu. */
export function poprawDomyRonda(t) {
  const dom = (x, z) => t.builds.find(b => Math.abs(b.r[0] - x) < 0.3 && Math.abs(b.r[1] - z) < 0.3);
  if (t.key === '0_-1') { const b = dom(...KAFLE[0]); if (b && !b.parts) { const E = 27, K = 38.5, [A, B, C, D] = KAFLE.map(p => [...p, E]), s = (p, q, e) => { const x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2; return [x + e * -0.298 * 13, z + e * 0.954 * 13, K]; }, n = s(A, D, 1), m = s(B, C, -1); b.parts = [[A, B, m, n], [C, D, n, m], [D, A, n], [B, C, m]]; b.h = K; b.tint = 0x555; } }
  if (t.key === '1_-1') { const b = dom(959, -382.8), p = b?.parts?.find(q => q.some(v => Math.abs(v[0] - 1001.2) < 0.3 && Math.abs(v[1] + 368.8) < 0.3));
    if (p) { b.tint = 0x555; const i = p.findIndex(v => Math.abs(v[0] - 1001.2) < 0.3 && Math.abs(v[1] + 368.8) < 0.3); if (Math.abs(p[i + 1]?.[0] - 1011.8) < 0.3) { const g = [p[i - 1], p[i], p[i + 1], p[i + 2]].map(v => [v[0], v[1], 17.5]); b.parts = b.parts.map(q => q === p ? p.filter((_, j) => j !== i && j !== i + 1) : q); b.parts.push(g); } } }
}

/* ---------- rysunek ---------- */
/** Okno z `n` skrzydłami obok siebie, białą ramą i cienkim parapetem. */
const okno = (m, u, y, w, h, n, { rama = '#f3f2ed', par = '#c4beb2', o = 0, ...x } = {}) => { m.okno(u, y, w, h, { op: 0, krzyz: 0, parapet: 0, rama, o, ...x }); const G = o - 0.38; for (let i = 1; i < n; i++) { const s = u - w / 2 + w * i / n; m.box(s - 0.08, s + 0.08, y, y + h, G + 0.13, rama, G); } if (par) m.box(u - w / 2 - 0.18, u + w / 2 + 0.18, y - 0.24, y, o + 0.24, par, o); };
/** Przeszklony pas: szyby na piętro, gęste niebieskie szprosy. */
const szklo = (m, u0, u1, y0, y1, kol, rz = 2.05, rama = '#4b7396', o = 0) => { const P = Math.round((y1 - y0) / 6.2), d = (y1 - y0) / P, n = Math.round((y1 - y0) / rz); m.box(u0 - 0.25, u1 + 0.25, y0, y1 + 0.25, o + 0.2, rama, o);
  for (let i = 0; i < P; i++) { const c = i % 3 === 1 ? [0.51, 0.01, 0.74, 0.01, 0.74, 0.49, 0.51, 0.49] : [0.51, 0.51, 0.74, 0.51, 0.74, 0.99, 0.51, 0.99]; m.quad('szyba', [u0, y0 + i * d, o + 0.24], [u1, y0 + i * d, o + 0.24], [u1, y0 + (i + 1) * d, o + 0.24], [u0, y0 + (i + 1) * d, o + 0.24], '#fff', c); }
  for (let i = 0; i <= kol; i++) { const u = u0 + (u1 - u0) * i / kol; m.box(u - 0.09, u + 0.09, y0, y1, o + 0.36, rama, o + 0.24); } for (let i = 0; i <= n; i++) { const y = y0 + (y1 - y0) * i / n; m.box(u0, u1, y - 0.08, y + 0.08, o + 0.34, rama, o + 0.24); } };
const elipsa = (u, y, a, b, n = 18) => Array.from({ length: n }, (_, i) => [u + Math.cos(i / n * 6.2832) * a, y + Math.sin(i / n * 6.2832) * b]);
/** Wymyślona reklama: wieczór albo dzień nad rzeką. Każda warstwa trochę bliżej, żeby z daleka nie migotały. */
const plakat = (m, u0, u1, y0, y1, n, o = 0.25) => { const W = u1 - u0, H = y1 - y0, X = f => u0 + W * f, Y = f => y0 + H * f, k = { nadbrda: ['#1b2340', '#e9b13c', '#2b3f6b', '#3a6a8a', '#8fc0cf'], dzien: ['#f1ede4', '#d9577a', '#c9d6b4', '#7fae9a', '#4f8fa8'], rejsy: ['#e8a94a', '#f6e3b0', '#8a4b3a', '#2f3f5c', '#dfe6ea'] }[n];
  m.box(u0 - 0.35, u1 + 0.35, y0 - 0.35, y1 + 0.35, o, '#e8e6e0', 0); m.box(u0, u1, y0, y1, o + 0.1, k[0], o); m.prism(elipsa(X(0.62), Y(0.5), W * 0.17, W * 0.17), o + 0.2, k[1], o);
  m.prism([[X(0), Y(0.06)], [X(1), Y(0.06)], [X(1), Y(0.38)], [X(0.8), Y(0.46)], [X(0.55), Y(0.33)], [X(0.3), Y(0.43)], [X(0), Y(0.3)]], o + 0.3, k[2], o); m.prism([[X(0), Y(0)], [X(1), Y(0)], [X(1), Y(0.2)], [X(0.7), Y(0.26)], [X(0.35), Y(0.17)], [X(0), Y(0.24)]], o + 0.4, k[3], o); m.prism([[X(0.1), Y(0.09)], [X(0.5), Y(0.06)], [X(0.9), Y(0.11)], [X(0.5), Y(0.085)]], o + 0.48, k[4], o);
  m.szyld(n, X(0.5), Y(0.8), W * 0.86, H * 0.12, o + 0.2); };
/** Kamienica: `p` pięter nad parterem, okna w równych osiach, gzymsy między piętrami. */
const kamienica = (m, L, H, p, krok, kol, dol, { w = 1.9, h = 0.6, par = 0.24 } = {}) => { const G = H * par, d = (H - G - 1.2) / p, U = os(Math.max(1, Math.round(L / krok)), 0.7, L - 0.7); m.mur(0, G, dol); m.mur(G, H, kol); if (L > 5) { for (const u of U) { okno(m, u, G * 0.3, w * 1.15, G * 0.52, 2, { rama: '#e9e5da' }); for (let i = 0; i < p; i++) okno(m, u, G + d * i + d * 0.22, w, d * h, 2, { par: '#d8cfba' }); } for (let i = 0; i < p; i++) m.box(0, L, G + d * i - 0.2, G + d * i + 0.25, 0.3, '#d6ccb6', 0); } m.gzyms(H - 0.9, 0.9, '#d6ccb6', { h: 0.9 }); };
const bankOkna = (m, U, y0, w = 4.1) => { for (let y = 70.9; y > y0; y -= 6.16) for (const u of U) okno(m, u, y, w, 3, 4); };
const skrzydlo = (m, L, H, n) => { const U = os(n, 0.8, L - 0.8), d = (L - 1.6) / n; m.mur(0, 8.6, CZERW); m.mur(8.6, H, JASNY); U.forEach((u, i) => { okno(m, u, H - 7.8, 3.5, 4.5, 3); if (i) m.box(u - d + 1.9, u - 1.9, H - 8, H - 3.1, 0.1, BRAZ, 0); okno(m, u, 1.6, 4, 5.6, 3, { rama: '#35455a', par: 0, typ: 6 }); }); m.box(-0.1, L + 0.1, 8.3, 8.8, 0.5, '#c9c3b7', 0); m.box(-0.1, L + 0.1, H - 0.5, H + 0.4, 0.4, '#b9b4aa', -0.6); };
/** Tynk, cztery piętra szerokich okien w białych ramach, ceglany cokół. `omin(u, piętro)` zostawia mur bez okna. */
const collegium = (m, L, H, omin) => { m.mur(0, 3, CZERW); m.mur(3, H, TYNK); const n = Math.round(L / 9.6); if (L > 8) for (const u of os(Math.max(1, n), 0.6, L - 0.6)) for (let i = 0; i < 4; i++) if (!omin?.(u, i)) { const y = 4.6 + i * 7.9; okno(m, u, y, 4.3, 4.4, 3, { par: '#c9c4b6' }); m.box(u - 2.15, u + 2.15, y + 2.55, y + 2.75, -0.24, '#f3f2ed', -0.38); } m.gzyms(H - 1.3, 1.3, '#e6dcc4', { h: 1.3 }); };
const ganek = (m, L, H) => { m.mur(0, 1.4, CZERW); m.mur(1.4, H, BONIE); m.gzyms(H - 0.8, 0.5, '#d2b98c', { h: 0.8 }); m.balustrada(0, L, H, -0.1, '#d8c49c', 2); };

export const DOMY_RONDA = {
  /** Wieża banku od zachodu: sześć osi okien z brązowymi pasami, dalej ślepy mur z małymi okienkami, na górze napis. */
  bpW(m, L, H) { const U = [4.2, 10.5, 16.9, 23.2, 29.6, 35.8]; m.mur(0, 8.6, CZERW, { u0: 38 }); m.mur(8.6, H, JASNY); for (let i = 1; i < 6; i++) { const u = (U[i] + U[i - 1]) / 2; m.box(u - 0.98, u + 0.98, 20, H - 1.6, 0.09, BRAZ, 0); } bankOkna(m, U, 21);
    for (let y = 72.4; y > 10; y -= 6.16) for (const u of [40.2, 48.9]) okno(m, u, y, 1.7, 1.1, 1, { typ: 6 }); m.box(-0.2, L + 0.1, H - 0.3, H + 0.2, 0.35, '#8f8a80', 0); m.box(0, L, H + 0.2, H + 5.2, 0.1, '#ecebe6', -1.2);
    m.szyld('bank', 31.8, H + 0.4, 38, 4.7, 0.45); m.prism(elipsa(9.6, H + 2.4, 5.2, 1.9), 0.5, '#c4122f', 0); m.prism(elipsa(11, H + 2.9, 2.3, 1.5), 0.6, '#ecebe6', 0); m.prism(elipsa(11.4, H + 2.8, 1.1, 0.9), 0.7, '#c4122f', 0); },
  /** Od południa: jasny narożnik, piaskowe pole i dwa pionowe pasy szkła od ziemi prawie po dach. */
  bpS(m, L, H) { m.mur(0, 8.6, CZERW); m.mur(8.6, 76, JASNY); m.mur(76, H, JASNY, { u1: 20.2 }); m.box(7.6, 11, 56, H - 0.2, 0.09, PIASEK, 0); m.box(17.8, 20.5, 56, H - 0.2, 0.09, PIASEK, 0); m.box(8.8, 11, 45, 56, 0.09, PIASEK, 0); m.box(17.8, 19.4, 45, 56, 0.09, PIASEK, 0); m.box(10, 11, 8.6, 45, 0.09, PIASEK, 0); m.box(11, 17.8, 76, H - 0.2, 0.09, PIASEK, 0);
    szklo(m, 11.2, 17.6, 0.2, 74.8, 4); m.prism([[11, 75], [17.8, 75], [16.4, 76.9], [12.4, 76.9]], 0.34, '#4b7396', 0); szklo(m, 20.9, 23, 8.8, 74, 2); m.box(0, 20.2, H, H + 0.4, 0.3, '#8f8a80', -0.6); },
  bpE(m, L, H) { m.mur(0, 8.6, CZERW); m.mur(8.6, H, JASNY); const U = [17.2, 23.5, 29.9, 36.2, 42.6, 48]; for (let i = 1; i < 6; i++) { const u = (U[i] + U[i - 1]) / 2; m.box(u - 0.9, u + 0.9, 23, H - 1.6, 0.09, BRAZ, 0); } bankOkna(m, U, 24, 3.9); for (let y = 72.4; y > 24; y -= 6.16) okno(m, 6, y, 1.7, 1.1, 1, { typ: 6 }); m.box(0, L, H, H + 4.6, 0.1, '#ecebe6', -0.8); },
  bpN(m, L, H) { m.mur(0, H, JASNY); bankOkna(m, [L / 2], 24, 3.4); m.box(0, L, H, H + 4.6, 0.1, '#ecebe6', -0.8); },
  /** Niskie skrzydło banku: jasne piętro, czerwony parter z ciemnymi witrynami i szary portal. */
  bsW(m, L, H) { m.mur(0, 8.6, CZERW); m.mur(8.6, H, JASNY); const U = os(8, 15, L - 3); U.forEach((u, i) => { okno(m, u, H - 7.8, 3.7, 4.5, 3); if (i) m.box(u - 4.1, u - 2.2, H - 8, H - 3.1, 0.1, BRAZ, 0); if (i !== 2) okno(m, u, 1.2, 4.6, 6.2, 3, { rama: '#35455a', par: 0, typ: 6 }); }); okno(m, 6.5, 1.2, 5, 6.2, 3, { rama: '#35455a', par: 0, typ: 6 });
    const p = U[2]; m.box(p - 3.6, p + 3.6, 7, 9.4, 2.6, '#8b8a86', 0); for (const s of [p - 3.6, p + 2.6]) m.box(s, s + 1, -1, 7, 2.6, '#8b8a86', 0); m.okno(p, 0.1, 4.6, 6.4, { op: 0, parapet: 0, krzyz: 2, rama: '#a3262a', typ: 6 }); m.box(1.5, 11.5, H - 9, H - 1.6, 0.3, '#6fb0d2', 0); m.prism([[1.5, H - 9], [11.5, H - 9], [11.5, H - 7], [6, H - 5.4], [1.5, H - 7.4]], 0.42, '#eef3f4', 0); m.box(-0.1, L + 0.1, 8.3, 8.8, 0.5, '#c9c3b7', 0); m.box(-0.1, L + 0.1, H - 0.5, H + 0.4, 0.4, '#b9b4aa', -0.6); },
  bsS(m, L, H) { skrzydlo(m, L, H, 4); }, bsE(m, L, H) { skrzydlo(m, L, H, Math.max(2, Math.round(L / 6.4))); },
  cm(m, L, H) { collegium(m, L, H, (u, i) => i > 2 && H < 35); },
  cmS(m, L, H) { collegium(m, L, H, (u, i) => i < 2 && Math.abs(u - L / 2) < 5); for (const [u, o, w] of [[8, 9, 1.6], [24, 13, 2], [33, 13, 2], [52, 12, 1.6], [61, 8, 1.6]]) m.box(u, u + w, 38, 46.6, -o, '#c9c5bc', -o - 1.6); for (const u of [16, 44]) { m.box(u, u + 3.4, 39.4, 41.4, -5.2, '#2b2c2e', -10); m.box(u + 0.4, u + 3, 39.7, 41.1, -5.1, '#77848c', -5.3); } },
  /** Ryzalit na rogu: boniowane naroża i złoty gzyms pod ostatnim piętrem. */
  cmR(m, L, H) { m.mur(0, 3, CZERW); m.mur(3, H, TYNK); for (const [a, b] of [[0.05, 1.7], [L - 1.7, L - 0.05]]) m.bonie(a, b, 3, 26.6, BONIE, 1.05, 0.16); for (let i = 0; i < 4; i++) { const y = 4.6 + i * 7.9; okno(m, L / 2, y, 4.3, 4.4, 3, { par: '#c9c4b6' }); m.box(L / 2 - 2.15, L / 2 + 2.15, y + 2.55, y + 2.75, -0.24, '#f3f2ed', -0.38); } m.box(-0.2, L + 0.2, 26.6, 27.3, 0.45, BONIE, 0); m.gzyms(H - 1.3, 1.3, '#e6dcc4', { h: 1.3 }); },
  cmP(m, L, H) { ganek(m, L, H); for (const [a, b] of [[0, 1.6], [L - 1.6, L]]) m.bonie(a, b, 1.4, 16.4, '#dcc598', 1.05, 0.14); for (const [a, b, y] of [[1.7, L / 2 - 2.3, -1], [L / 2 + 2.3, L - 1.7, -1], [L / 2 - 2.3, L / 2 + 2.3, 7.2]]) m.box(a, b, y, 8.6, 0.12, '#6e4439', 0); m.box(L / 2 - 2.3, L / 2 + 2.3, -1, 7.2, 0.04, '#2e211c', 0); for (const e of [-1.1, 1.1]) m.box(L / 2 + e - 0.8, L / 2 + e + 0.8, 0.8, 6.4, 0.09, '#4a352c', 0); okno(m, L / 2, 10.2, 4, 4, 3); },
  cmB(m, L, H) { ganek(m, L, H); m.bonie(0, L, 1.4, 16.4, '#dcc598', 1.05, 0.12); },
  /** Bernardyńska 16 od ronda: żółty tynk, biały parter, dwa piony loggii z kolorowymi osłonami. */
  b16W(m, L, H) { const P = 8.4, d = 6.6, r = '#efede6'; m.mur(0, P, '#e6e3da'); m.mur(P, H, ZOLTY); const kol = ['#d8b43a', '#b9a793', '#a68a74', '#c7a63c', '#cfcabd', '#b7bdb6', '#b3a48c', '#d3d0c6'];
    for (const u of [5.6, 24.2, 31.7, 50]) for (let i = 0; i < 4; i++) okno(m, u, P + i * d + 1.7, 4.7, 3.6, 3, { rama: r, par: '#a9855a' }); [[4, 5], [24, 4.4], [31.5, 4.4], [51.5, 3.4]].forEach(([u, w]) => okno(m, u, 2.6, w, 3.8, 3, { rama: r }));
    [[12, 20], [37.4, 45.4]].forEach(([a, b], q) => { okno(m, (a + b) / 2, 1.2, 6.4, 6, 4, { rama: '#7f8f99', par: 0, typ: 4 }); for (const s of [a - 0.35, b]) m.box(s, s + 0.35, P, H - 0.8, 1.5, '#c8c2b4', 0); for (let i = 0; i < 4; i++) { const y = P + i * d; const w = (a + b) / 2 - 0.9, t = i % 2 === q ? '#d6a75c' : '#b5a892'; okno(m, w, y + 0.5, 4.6, 4.9, 3, { rama: r, par: 0 }); m.box(a, w - 2.3, y, y + d, 0.05, t, 0); m.box(w + 2.3, b, y, y + d, 0.05, t, 0); m.box(w - 2.3, w + 2.3, y + 5.4, y + d, 0.05, t, 0); m.box(a, b, y - 0.3, y + 0.15, 1.6, '#b9b3a5', 0); m.box(a, b, y + 0.35, y + 2.15, 1.62, kol[q * 4 + i], 1.46); m.box(a, b, y + 2.2, y + 2.34, 1.66, '#6f6b63', 1.44); } m.box(a - 0.35, b + 0.35, H - 1, H - 0.5, 1.6, '#b9b3a5', 0); });
    m.box(0, L, P - 0.2, P + 0.1, 0.2, '#cfcabd', 0); m.box(-0.3, L + 0.3, H - 0.5, H + 0.5, 0.9, '#5d6166', -0.6); },
  /** Szczyt od północy: biała ściana, wielka płachta z reklamą. */
  b16N(m, L, H) { m.mur(0, H, BIEL); plakat(m, 2, L - 2, 9.4, H - 1.4, 'rejsy'); m.box(-0.2, L + 0.2, H - 0.2, H + 0.4, 0.4, '#5d6166', -0.5); },
  b16E(m, L, H) { m.mur(0, 8.4, '#e6e3da'); m.mur(8.4, H, ZOLTY); for (const u of os(9, 0.8, L - 0.8)) for (let i = 0; i < 5; i++) okno(m, u, i ? 3.5 + i * 6.6 : 2.6, 3.6, 3.5, 2, { par: '#a9855a' }); m.box(-0.2, L + 0.2, H - 0.2, H + 0.4, 0.6, '#5d6166', -0.5); },
  b16G(m, L, H) { m.mur(35.6, H, '#aba698'); for (const u of os(9, 1, L - 1)) m.prism(elipsa(u, 37.8, 0.55, 0.55, 10), 0.08, '#4d4a45', 0); },
  kamM(m, L, H) { kamienica(m, L, H, 3, 5.6, KAM, '#a99e88', { w: 2.2, h: 0.56, par: 0.27 }); },
  /** Wyższy szczyt tej kamienicy: piętra równo z sąsiednią ścianą, nad gzymsem gładki mur. */
  kamS(m, L, H) { DOMY_RONDA.kamM(m, L, 23.8); m.mur(23.8, H, KAM); },
  /** Poczta: biały tynk, cztery rzędy wąskich okien, w środku ceglany ryzalit, w ciemnym dachu lukarny. */
  pocE(m, L, H) { const M = L / 2, d = 6.5; m.mur(0, 6.8, '#dbd2bd'); m.mur(6.8, H, BIEL); for (const U of [os(9, 1.5, M - 7), os(9, M + 7, L - 1.5)]) { for (const u of U) for (let i = 0; i < 4; i++) okno(m, u, 1.6 + i * d + (i ? 0.5 : 0), 2.2, 3.7, 2, { rama: '#5a5148', par: '#cfccc4' }); for (const j of [1, 3, 5, 7]) m.lukarna(U[j], H + 0.5, 3.1, 4, { col: '#e9e8e3', dach: '#4d4e50', gl: 5 }); for (const j of [2, 4, 6]) m.quad('szyba', [U[j] - 0.9, H + 2.1, -1.9], [U[j] + 0.9, H + 2.1, -1.9], [U[j] + 0.9, H + 4.6, -5.1], [U[j] - 0.9, H + 4.6, -5.1], '#fff', [0.51, 0.51, 0.74, 0.51, 0.74, 0.99, 0.51, 0.99]); }
    m.box(M - 6, M + 6, -1, H - 0.4, 0.55, CEGLA, 0); for (const e of [-3.9, 3.9]) for (let i = 0; i < 4; i++) { m.quad('szyba', [M + e - 1.1, 2 + i * d, 0.62], [M + e + 1.1, 2 + i * d, 0.62], [M + e + 1.1, 5.7 + i * d, 0.62], [M + e - 1.1, 5.7 + i * d, 0.62], '#fff', [0.51, 0.51, 0.74, 0.51, 0.74, 0.99, 0.51, 0.99]); m.box(M + e - 0.08, M + e + 0.08, 2 + i * d, 5.7 + i * d, 0.72, '#3a302a', 0.6); }
    szklo(m, M - 1.3, M + 1.3, 0.2, H - 1.4, 2, 2.2, '#55483f', 0.55); m.gzyms(H - 0.9, 1, '#f3f2ee', { h: 1 }); m.lukarna(M, H + 0.1, 8.6, 5.4, { o: 0.3, col: '#e9e8e3', dach: '#4d4e50', gl: 9, luk: 0.6 }); },
  pocN(m, L, H) { const M = L / 2; m.mur(0, 6.8, '#dbd2bd'); m.mur(6.8, H, BIEL); m.box(M - 3.4, M + 3.4, -1, H + 0.4, 0.55, CEGLA, 0); szklo(m, M - 1.1, M + 1.1, 0.4, H - 1.6, 2, 2.2, '#55483f', 0.55); m.gzyms(H - 0.9, 1, '#f3f2ee', { h: 1 }); m.lukarna(M, H + 0.1, 5.4, 4.4, { o: 0.3, col: '#e9e8e3', dach: '#4d4e50', gl: 7 }); },
  kaN(m, L, H) { kamienica(m, L, H, 4, 3.9, KAMB, '#9b7f70', { par: 0.21, h: 0.58 }); }, kaS(m, L, H) { kamienica(m, L, H, 4, 5.4, KAMB, '#9b7f70', { par: 0.21 }); },
  /** Szczyt kamienicy z ciemną płachtą. */
  kaE(m, L, H) { m.mur(0, H, '#cbbf9e'); plakat(m, 1.8, L - 3, 7.6, H - 1.2, 'nadbrda'); },
  /** Beżowy szczyt przy Jagiellońskiej: dwuspadowy, z jasną reklamą i małymi okienkami. */
  jaW(m, L, H) { const S = 12.6, T = 35.8; m.mur(0, T, KAM, { obrys: [[0, m.dol], [L, m.dol], [L, 29.6], [S, T], [0, H]] }); plakat(m, 3.2, L - 2.6, 4, 24.4, 'dzien'); okno(m, 6.6, 25.4, 1.6, 2, 2); okno(m, S, 29.6, 1.8, 2.4, 2); },
  reszta() {},
};
