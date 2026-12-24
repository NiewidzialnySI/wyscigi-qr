// Witryny sklepów: kolory, układ okien i drzwi oraz wnętrza narysowane od zera według prawdziwych frontów (zdjęcia tylko jako wzór).
// Wszystkie mieszczą się na jednym obrazku wspólnym dla całego miasta, więc nie kosztują pamięci w każdym kaflu.
/**
 * n: nazwa sklepu; r: kolor ram; m: ściana i słupki; u: układ (srodek, lewo, prawo, market, luk, drobne, folia, bank); f: kolor folii lub plakatów; w: wnętrze; d: kolor drzwi;
 * markiza: kolor albo false (bez markizy); foto: witryna konkretnego sklepu odtworzona ze zdjęcia.
 */
export const WITRYNY = [
  // Śródmieście, według zdjęć ulic Batorego, Mostowej i Długiej
  { n: /stara mydlarnia/i, r: '#2e2018', m: '#c9ccb4', u: 'drobne', w: 'polki', markiza: false, foto: 1 },
  { n: /katarynka/i, r: '#24262a', m: '#5f6068', u: 'prawo', w: 'ciasta', markiza: '#8d8f99', foto: 1 },
  { n: /sweet factory/i, r: '#4a5152', m: '#d9b3a0', u: 'prawo', f: '#e0378c', w: 'polki', markiza: false, foto: 1 },
  { n: /folkstar/i, r: '#3b3f42', m: '#d9b3a0', u: 'prawo', f: '#d9476b', w: 'polki', markiza: false, foto: 1 },
  { n: /muzeum mydła/i, r: '#3a1f16', m: '#a8764a', u: 'srodek', w: 'polki', markiza: false, foto: 1 },
  // Sieci: układ i barwy typowego frontu
  { n: /żabka/i, r: '#1d2421', m: '#d8d6cf', u: 'folia', f: '#3fbf2a', w: 'polki', markiza: false },
  { n: /biedronka/i, r: '#3b3f44', m: '#e9e7e1', u: 'market', f: '#8f1a1d', w: 'market', d: '#e3df1c' },
  { n: /^lidl/i, r: '#4a5056', m: '#e6e7e8', u: 'market', f: '#0050aa', w: 'market' }, { n: /^aldi/i, r: '#2f3a4c', m: '#dfe2e6', u: 'market', f: '#00205c', w: 'market' },
  { n: /^nett[oó]/i, r: '#2a2b2d', m: '#ecebe4', u: 'market', f: '#ffd800', w: 'market' }, { n: /^dino/i, r: '#3a3d40', m: '#b5533a', u: 'market', f: '#d3131c', w: 'market' },
  { n: /polomarket/i, r: '#3a3d40', m: '#e8e4dc', u: 'market', f: '#d8141c', w: 'market' }, { n: /stokrotka/i, r: '#35503c', m: '#e8e8df', u: 'market', f: '#0c7d3e', w: 'market' },
  { n: /carrefour/i, r: '#3d434a', m: '#e6e8ea', u: 'market', f: '#1e5bb0', w: 'market' }, { n: /lewiatan|groszek|^abc$|odido|freshmarket|delikatesy|społem/i, r: '#565b5e', m: '#ded9cc', u: 'folia', f: '#d2232a', w: 'polki', markiza: false },
  { n: /rossmann/i, r: '#8d9296', m: '#efeeea', u: 'market', f: '#c3002d', w: 'polki' }, { n: /hebe/i, r: '#2b2b2e', m: '#f1eeee', u: 'market', f: '#e6007e', w: 'polki' }, { n: /super-?pharm/i, r: '#7d868d', m: '#eef0f2', u: 'market', f: '#0067b1', w: 'polki' },
  { n: /pepco/i, r: '#5f666d', m: '#e8eaee', u: 'market', f: '#1450a3', w: 'ciuchy' }, { n: /^(kik|tedi|action|ccc|deichmann|sinsay|reserved)/i, r: '#50555a', m: '#ebebe8', u: 'market', w: 'ciuchy' },
  { n: /cortez/i, r: '#20272b', m: '#cfc9bd', u: 'lewo', w: 'polki', markiza: false },
  { n: /sowa/i, r: '#4a2519', m: '#6a3626', u: 'srodek', w: 'ciasta', markiza: false }, { n: /staropolska/i, r: '#5a2a1a', m: '#d8c39a', u: 'lewo', w: 'ciasta', markiza: '#7a1420' },
  { n: /^pko/i, r: '#33507c', m: '#e4e6ea', u: 'bank', f: '#003574', w: 'biuro' }, { n: /pekao/i, r: '#55585c', m: '#e4e2de', u: 'bank', f: '#d6001c', w: 'biuro' }, { n: /santander/i, r: '#5a5d60', m: '#efefed', u: 'bank', f: '#ec0000', w: 'biuro' }, { n: /^ing( |$)/i, r: '#5c6064', m: '#efece6', u: 'bank', f: '#ff6200', w: 'biuro' },
  { n: /millennium/i, r: '#55525a', m: '#ece8ea', u: 'bank', f: '#bd004f', w: 'biuro' }, { n: /mbank|velobank/i, r: '#2a2a2c', m: '#e5e5e3', u: 'bank', f: '#d5232e', w: 'biuro' }, { n: /alior/i, r: '#3a2a30', m: '#e3ddd8', u: 'bank', f: '#6d1332', w: 'biuro' }, { n: /bnp|credit agricole/i, r: '#3c5a50', m: '#e5e9e6', u: 'bank', f: '#00915a', w: 'biuro' },
  { n: /poczta polska/i, r: '#5b6065', m: '#e6e2d8', u: 'lewo', f: '#e30613', w: 'biuro' }, { n: /^play$/i, r: '#3a2560', m: '#ecebf0', u: 'lewo', f: '#5c2d91', w: 'biuro' }, { n: /^orange|^plus$|t-mobile/i, r: '#222427', m: '#ececea', u: 'lewo', w: 'biuro' }, { n: /itaka|rainbow|^tui|biuro podróży|travel/i, r: '#4c6270', m: '#eceae4', u: 'lewo', f: '#2f8fc4', w: 'biuro' },
  { n: /empik|księgarnia|antykwariat|tak czytam/i, r: '#26282b', m: '#d9cfbe', u: 'srodek', w: 'ksiazki', markiza: false }, { n: /inmedio|kolporter|relay/i, r: '#3a3d40', m: '#e2ded6', u: 'folia', f: '#d3131c', w: 'ksiazki', markiza: false },
  { n: /vision express|optyk|okular/i, r: '#3d4449', m: '#eceff0', u: 'lewo', w: 'polki', markiza: false }, { n: /manekin/i, r: '#3a2417', m: '#c79a5c', u: 'srodek', w: 'stoliki', markiza: '#6b2a1e' },
];
/** Fronty według branży, po dwa warianty; wybór zależy od miejsca, więc sąsiedzi się różnią. */
const BRANZE = {
  A: [{ r: '#e9ecea', m: '#dfe8df', u: 'lewo', f: '#0f8a4b', w: 'leki', markiza: false }, { r: '#4f6a5a', m: '#e6e2d4', u: 'srodek', f: '#0f8a4b', w: 'leki', markiza: false }],
  F: [{ r: '#23252a', m: '#d8cfc6', u: 'lewo', w: 'fotele', markiza: false }, { r: '#e6e3de', m: '#c9b4b0', u: 'prawo', w: 'fotele', markiza: false }],
  W: [{ r: '#6b4326', m: '#dcc59b', u: 'lewo', w: 'ciasta' }, { r: '#3f2c20', m: '#cdb99a', u: 'drobne', w: 'ciasta' }], C: [{ r: '#2d2621', m: '#bfae98', u: 'srodek', w: 'stoliki' }, { r: '#3f5148', m: '#d8d0c0', u: 'drobne', w: 'ciasta' }],
  R: [{ r: '#3a2618', m: '#b99a78', u: 'drobne', w: 'stoliki' }, { r: '#26282b', m: '#d0c7b8', u: 'luk', w: 'stoliki' }], U: [{ r: '#1f1813', m: '#59422f', u: 'drobne', w: 'stoliki' }, { r: '#23352b', m: '#38493d', u: 'luk', w: 'stoliki' }],
  K: [{ r: '#d8d9d8', m: '#e6ded0', u: 'folia', f: '#c22a1c', w: 'bar' }, { r: '#3a3c3f', m: '#d6cfc2', u: 'lewo', f: '#e3a21a', w: 'bar' }], P: [{ r: '#7a2a1c', m: '#dccdb0', u: 'lewo', f: '#1f7a3b', w: 'stoliki' }, { r: '#2c2e31', m: '#cfc6b8', u: 'srodek', w: 'bar' }],
  B: [{ r: '#1e1f21', m: '#57504a', u: 'lewo', f: '#e0a21c', w: 'bar' }], S: [{ r: '#141416', m: '#33363a', u: 'prawo', f: '#c8342a', w: 'stoliki' }], L: [{ r: '#f3f1ee', m: '#f0d3dc', u: 'lewo', f: '#e88fb0', w: 'bar' }, { r: '#7cc2c0', m: '#f2ead6', u: 'srodek', w: 'bar' }],
  Q: [{ r: '#36503c', m: '#d9dcc9', u: 'srodek', w: 'kwiaty', markiza: false }, { r: '#efeeea', m: '#cfd6bf', u: 'prawo', w: 'kwiaty', markiza: false }],
  '': [{ r: '#2c3a36', m: '#cbc5bb', u: 'srodek', w: 'polki' }, { r: '#4a2a28', m: '#d6c8b2', u: 'lewo', w: 'polki' }, { r: '#26303c', m: '#d3d6d8', u: 'prawo', w: 'ciuchy' }, { r: '#e8e6e1', m: '#c4b8a8', u: 'drobne', w: 'polki' }, { r: '#5a5d61', m: '#dedbd2', u: 'folia', f: '#3c6e9a', w: 'biuro' }],
};
const LISTA = [...WITRYNY, ...Object.values(BRANZE).flat()];
export const KOL = 8, RZ = Math.ceil(LISTA.length / KOL), CW = 256, CH = 168;
if (LISTA.length > 96) throw new Error('Za dużo wzorów witryn na jeden obrazek');
/** Bankomaty i skrytki wiszą na ścianie, więc nie dostają witryny. */
const BEZ = /euronet|planet cash|bankomat|paczkomat|inpost|^dpd|dhl|orlen paczka|lotto/i;
/** Wzór dla sklepu: najpierw nazwa, potem branża. Zwraca null, gdy pod szyldem ma nie być witryny. */
export function wzorWitryny(nazwa, front, litera, ziarno) {
  if (BEZ.test(nazwa)) return null; const w = WITRYNY.find(q => q.n.test(nazwa)); if (w) return { ...w, nr: LISTA.indexOf(w) };
  if (!front) return null; const b = BRANZE[litera] ?? BRANZE[''], q = b[ziarno % b.length]; return { ...q, nr: LISTA.indexOf(q) };
}
/** Położenie wzoru na obrazku: [u0, v0, u1, v1]. */
export const uvWitryny = nr => { const c = nr % KOL, r = Math.floor(nr / KOL), e = 0.6 / CW; return [c / KOL + e / KOL, 1 - (r + 1) / RZ + e / RZ, (c + 1) / KOL - e / KOL, 1 - r / RZ - e / RZ]; };

const jasniej = (c, k) => '#' + [1, 3, 5].map(i => Math.max(0, Math.min(255, Math.round(parseInt(c.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('');
/** Wnętrze widoczne przez szybę: regał, lada z ciastami, stoliki, wieszaki… */
function wnetrze(g, x, y, w, h, co, R, noc) {
  const q = g.createLinearGradient(0, y, 0, y + h), ciep = !/market|leki|biuro/.test(co), [a, b] = noc ? (ciep ? ['#ffd79a', '#a8743a'] : ['#f2f5ff', '#a9b2bd']) : ciep ? ['#8c7554', '#3a2c20'] : ['#98a3aa', '#434c53'];
  q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(x, y, w, h); const P = (c, X, Y, W, H) => { g.fillStyle = c; g.fillRect(X, Y, W, H); }, hsl = (s, l) => `hsl(${Math.round(R() * 360)} ${s}% ${l}%)`;
  for (let u = x + 8; u < x + w - 8; u += 26) P(noc ? '#fffdf0' : '#ffefcf', u, y + 5, 12, 2.5); // lampy pod sufitem
  if (co === 'polki' || co === 'market' || co === 'leki' || co === 'ksiazki') for (let k = 0; k < 4; k++) { const Y = y + h * (0.36 + k * 0.2); for (let u = x + 2; u < x + w - 4;) { const B = co === 'ksiazki' ? 2 + R() * 3 : 4 + R() * 6, H = h * (0.08 + R() * 0.08); P(co === 'leki' ? (R() < 0.7 ? '#eef3f0' : '#3f9a68') : hsl(co === 'market' ? 60 : 40, 42 + R() * 25), u, Y - H, Math.min(B, x + w - 2 - u), H); u += B + 1; } P('#00000066', x, Y, w, 2); }
  if (co === 'ciasta') { for (let k = 0; k < 2; k++) for (let u = x + 4; u < x + w - 9; u += 11) { const Y = y + h * (0.34 + k * 0.17); P(['#c98a45', '#a8642c', '#dcae6a'][Math.floor(R() * 3)], u, Y - 5, 8, 5); P('#5a4028', x + 2, Y, w - 4, 1.6); } P('#e8dfcf', x, y + h * 0.66, w, h * 0.34); P('#fff4dccc', x + 2, y + h * 0.68, w - 4, h * 0.13); for (let u = x + 5; u < x + w - 6; u += 8) P(['#e9b7c0', '#7a3f22', '#f3e3a8', '#c03a3a'][Math.floor(R() * 4)], u, y + h * 0.74, 6, h * 0.06); }
  if (co === 'stoliki') { P('#0000002e', x, y + h * 0.7, w, h * 0.3); for (let u = x + 14; u < x + w - 6; u += 30) { P('#ffdf9e', u - 3, y + h * 0.2, 6, 5); P('#1d1714', u - 0.6, y, 1.2, h * 0.2); P('#5a3a22', u - 9, y + h * 0.68, 18, 3); P('#2d2018', u - 1, y + h * 0.68, 2, h * 0.3); P('#2d2018', u - 13, y + h * 0.58, 2.5, h * 0.4); P('#2d2018', u + 11, y + h * 0.58, 2.5, h * 0.4); } }
  if (co === 'fotele') for (let u = x + 12; u < x + w - 8; u += 34) { P('#dfe9ee', u - 8, y + h * 0.18, 16, h * 0.32); P('#1f2124', u - 8, y + h * 0.56, 16, h * 0.2); P('#8d9296', u - 1.5, y + h * 0.76, 3, h * 0.2); }
  if (co === 'ciuchy') { P('#b9bdc1', x + 3, y + h * 0.34, w - 6, 2); for (let u = x + 5; u < x + w - 9; u += 7) P(hsl(30, 35 + R() * 35), u, y + h * 0.36, 6, h * (0.26 + R() * 0.12)); for (let u = x + w * 0.3; u < x + w - 8; u += w * 0.45) { P('#e8e0d4', u, y + h * 0.42, 5, 6); P(hsl(45, 40), u - 3, y + h * 0.48, 11, h * 0.32); P('#33363a', u, y + h * 0.8, 4, h * 0.18); } }
  if (co === 'kwiaty') for (let i = 0; i < w * 1.1; i++) { const X = x + R() * w, Y = y + h * (0.42 + R() * 0.5); P(R() < 0.45 ? '#3f7a3c' : hsl(70, 62), X, Y, 4, 4); }
  if (co === 'bar') { P('#23262a', x + 3, y + h * 0.14, w - 6, h * 0.18); for (let u = x + 6; u < x + w - 12; u += 16) P(['#e8b04a', '#f0ead8', '#d0573a'][Math.floor(R() * 3)], u, y + h * 0.17, 11, h * 0.11); P('#c3c7ca', x, y + h * 0.62, w, h * 0.38); P('#8d9296', x, y + h * 0.62, w, 3); }
  if (co === 'biuro') { P('#dfe3e6', x, y + h * 0.3, w, 2); for (let u = x + 10; u < x + w - 14; u += 34) { P('#e8e4dc', u, y + h * 0.66, 24, h * 0.3); P('#1f262d', u + 6, y + h * 0.52, 12, h * 0.1); } }
}
/** Rysuje wszystkie wzory; noc: tylko świecące szyby. */
export function rysujWitryny(g, noc = false) {
  LISTA.forEach((s, nr) => {
    const X = nr % KOL * CW, Y = Math.floor(nr / KOL) * CH; let z = nr * 977 + 31; const R = () => (z = (z * 16807) % 2147483647) / 2147483647, P = (c, x, y, w, h) => { g.fillStyle = noc ? '#000' : c; g.fillRect(X + x, Y + y, w, h); };
    g.save(); g.beginPath(); g.rect(X, Y, CW, CH); g.clip(); P(s.m, 0, 0, CW, CH); if (!noc) for (let i = 0; i < 260; i++) { g.fillStyle = i % 2 ? '#ffffff12' : '#00000010'; g.fillRect(X + R() * CW, Y + R() * CH, 2 + R() * 9, 1.5); }
    P(jasniej(s.m, 0.72), 0, CH - 13, CW, 13); P(jasniej(s.m, 1.1), 0, 0, CW, 4); P(jasniej(s.m, 0.8), 0, 4, CW, 2);
    const szyba = (x, y, w, h, folia) => { P(jasniej(s.r, 0.7), x - 5, y - 5, w + 10, h + 10); P(s.r, x - 4, y - 4, w + 8, h + 8); g.save(); g.beginPath(); g.rect(X + x, Y + y, w, h); g.clip(); wnetrze(g, X + x, Y + y, w, h, s.w, R, noc);
      if (folia && s.f) { g.globalAlpha = noc ? 0.75 : 0.92; g.fillStyle = s.f; if (folia === 2) g.fillRect(X + x, Y + y + h * 0.3, w, h * 0.7); else if (folia === 3) { g.fillRect(X + x + w * 0.12, Y + y + h * 0.18, w * 0.55, h * 0.62); g.fillStyle = '#ffffffd0'; g.fillRect(X + x + w * 0.18, Y + y + h * 0.26, w * 0.3, h * 0.07); g.fillRect(X + x + w * 0.18, Y + y + h * 0.4, w * 0.4, h * 0.03); g.fillRect(X + x + w * 0.18, Y + y + h * 0.47, w * 0.34, h * 0.03); } else g.fillRect(X + x, Y + y + h * 0.86, w, h * 0.14); g.globalAlpha = 1; }
      if (!noc) { g.fillStyle = 'rgba(205,225,240,.13)'; g.beginPath(); g.moveTo(X + x + w * 0.25, Y + y); g.lineTo(X + x + w * 0.62, Y + y); g.lineTo(X + x + w * 0.28, Y + y + h); g.lineTo(X + x - w * 0.09, Y + y + h); g.fill(); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(X + x, Y + y, w, 3); g.fillRect(X + x, Y + y, 2, h); } g.restore(); };
    const listwa = (x, y, w, h) => P(s.r, x, y, w, h), drzwi = (x, w, dwa) => { const h = CH - 10 - 26; szyba(x, 26, w, h); listwa(x, 48, w, 4); if (s.d) for (const e of [-6, w]) P(s.d, x + e, 20, 6, h + 6); if (s.d) P(s.d, x - 6, 18, w + 12, 7); if (dwa) listwa(x + w / 2 - 2, 48, 4, h - 22); P(s.r, x, CH - 24, w, 14); P('#d5d8da', x + (dwa ? w / 2 - 7 : w - 8), 98, 2.5, 26); if (dwa) P('#d5d8da', x + w / 2 + 5, 98, 2.5, 26); P('#8f8a82', x - 6, CH - 8, w + 12, 8); };
    const okno = (x, w, f = 1) => szyba(x, 24, w, 118, f);
    if (s.u === 'srodek') { okno(14, 78); drzwi(106, 44); okno(164, 78, 3); }
    if (s.u === 'lewo') { drzwi(16, 44); okno(76, 80, 3); okno(164, 78); }
    if (s.u === 'prawo') { okno(14, 78); okno(100, 80, 3); drzwi(196, 44); }
    if (s.u === 'folia') { okno(14, 76, 2); drzwi(104, 44); okno(162, 80, 2); listwa(202, 24, 3, 118); }
    if (s.u === 'market') { okno(10, 62, 3); drzwi(84, 84, true); okno(180, 66); listwa(212, 24, 3, 118); }
    if (s.u === 'bank') { drzwi(18, 44); okno(78, 92, 3); szyba(180, 24, 62, 118); if (!noc) { P(s.f, 192, 62, 38, 80); P('#1c2126', 197, 72, 28, 20); P('#b9bec2', 199, 98, 24, 12); } else { g.fillStyle = '#9fd0ff'; g.fillRect(X + 197, Y + 72, 28, 20); } }
    if (s.u === 'drobne') { for (const [x, w] of [[16, 76], [164, 76]]) { okno(x, w); listwa(x, 52, w, 4); for (let i = 1; i < 5; i++) listwa(x + w * i / 5 - 1, 24, 2, 28); listwa(x, 38, w, 2); } drzwi(106, 44); for (let i = 1; i < 4; i++) listwa(105 + 11 * i, 26, 2, 22); for (const x of [0, 96, 153, 246]) { P(jasniej(s.m, 1.12), x, 8, 8, CH - 20); P(jasniej(s.m, 0.7), x + 8, 8, 1.5, CH - 20); } }
    if (s.u === 'luk') { for (const [x, w, d] of [[16, 66], [102, 52, 1], [174, 66]]) { const luk = (m, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(X + x - m, Y + (d ? CH - 8 : 142 + m)); g.lineTo(X + x - m, Y + 56); g.ellipse(X + x + w / 2, Y + 56, w / 2 + m, 36 + m, 0, Math.PI, 0); g.lineTo(X + x + w + m, Y + (d ? CH - 8 : 142 + m)); g.closePath(); }; luk(6, noc ? '#000' : jasniej(s.m, 1.18)); g.fill(); luk(3, noc ? '#000' : s.r); g.fill(); g.save(); luk(0, '#000'); g.clip(); wnetrze(g, X + x, Y + 20, w, (d ? CH - 8 : 142) - 20, s.w, R, noc); g.restore(); listwa(x + w / 2 - 1.5, 20, 3, 122); listwa(x, 55, w, 3); if (d) { P(s.r, x, CH - 28, w, 20); P('#d5b36a', x + w / 2 + 5, 98, 2.5, 20); } } }
    g.restore();
  });
}
