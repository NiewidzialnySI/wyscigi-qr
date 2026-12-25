// Karty wyglądu: krótki opis kamienicy zamienia na elewację (okna, gzymsy, wykusze, balkony, szczyty). Rysuje Murarz z rynek.js. Bez DOM i three.js. 1 m = 2.
/* Pola karty (wszystkie poza `kol` można pominąć); położenie na szerokości ściany to ułamek od 0 (lewa strona) do 1:
   kol, dol, det, cok, rama – kolory: tynk pięter, parter, sztukateria, cokół, ramy okien
   p – piętra nad parterem; os – liczba osi albo ich położenia; par – jaka część wysokości to parter; w – szerokość okna
   okna – dla każdej kondygnacji od dołu { luk, nad, w, h, krzyz }; bez[] – [oś, kondygnacja] bez okna; brama – numer osi z bramą albo położenie
   bonie – 1: parter w poziome pasy; boki – boniowane krawędzie; pil – pilastry na piętrach; pas – kolor płycin pod oknami
   wyk[] – wykusz { u, w, od, do, gl, kol, okna, luk, dach: 'taras' | 'helm' | 'daszek', kd, wys, mur }; balk[] – { u, p, w, typ: 'k' | 'b' | 'p', gl }
   log[] – loggie { u, w, p, n, typ: 'drew' }; inne – { 'oś,kondygnacja': zmiany okna }; wyz przy wykuszu – o ile wieża wyrasta nad gzyms
   szczyt[] – { u, w, h, typ: 'troj' | 'wol' | 'luk' | 'schod', kol, okno, pin }; lukarny[] – położenia; dach – kolor daszków; mur – kolor belek muru pruskiego na ostatnim piętrze */
const ciemniej = c => '#' + [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * 0.62).toString(16).padStart(2, '0')).join('');
const os = (n, a, b) => Array.from({ length: n }, (_, i) => a + (b - a) * (i + 0.5) / n);
/** Obrys szczytu nad gzymsem. */
export function obrysSzczytu(typ, a, b, y, h) {
  const u = (a + b) / 2, w = (b - a) / 2, P = [[a, y], [b, y]];
  if (typ === 'troj') return [...P, [u, y + h]];
  if (typ === 'luk') { for (let i = 0; i <= 10; i++) { const t = i / 10 * Math.PI; P.push([u + Math.cos(t) * w, y + h * 0.25 + Math.sin(t) * h * 0.75]); } return P; }
  if (typ === 'schod') return [...P, [b, y + h * 0.3], [u + w * 0.66, y + h * 0.3], [u + w * 0.66, y + h * 0.62], [u + w * 0.3, y + h * 0.62], [u + w * 0.3, y + h], [u - w * 0.3, y + h], [u - w * 0.3, y + h * 0.62], [u - w * 0.66, y + h * 0.62], [u - w * 0.66, y + h * 0.3], [a, y + h * 0.3]];
  // wolutowy: wklęsłe boki i okrągły wierzchołek
  const bok = Array.from({ length: 6 }, (_, i) => { const t = (i + 1) / 6 * Math.PI / 2; return [w * (1 - 0.58 * Math.sin(t)), h * (0.16 + 0.54 * (1 - Math.cos(t)))]; }), gora = Array.from({ length: 7 }, (_, i) => { const t = (i + 1) / 8 * Math.PI; return [Math.cos(t) * w * 0.42, h * (0.7 + 0.3 * Math.sin(t))]; });
  return [...P, [b, y + h * 0.16], ...bok.map(([d, e]) => [u + d, y + e]), ...gora.map(([d, e]) => [u + d, y + e]), ...bok.reverse().map(([d, e]) => [u - d, y + e]), [a, y + h * 0.16]];
}
/** Ukośne i pionowe belki na jasnym tynku. */
function szachulec(m, a, b, y0, y1, o, kol, okna = [], w = 2.2) { const wolne = (u, z) => okna.every(v => Math.abs(u - v) > w / 2 + z);
  const n = Math.max(1, Math.round((b - a) / 3)), s = (b - a) / n, t = 0.16; for (const y of okna.length ? [y0, y1 - t * 2] : [y0, (y0 + y1) / 2, y1 - t * 2]) m.box(a, b, y, y + t * 2, o + 0.1, kol, o);
  for (let i = 0; i <= n; i++) { const u = Math.min(b - t, Math.max(a + t, a + i * s)); if (wolne(u, 0.5)) m.box(u - t, u + t, y0, y1, o + 0.1, kol, o); }
  for (let i = 0; i < n; i++) { const e = i % 2 ? 1 : -1, c = a + (i + 0.5) * s; if (!wolne(c, s * 0.42 + 0.4)) continue; const u0 = c - e * s * 0.42, u1 = c + e * s * 0.42, z = (y0 + y1) / 2; m.prism([[u0 - t, y0], [u0 + t, y0], [u1 + t, z], [u1 - t, z]], o + 0.08, kol, o); }
}
export function karta(m, L, H, k) {
  const { kol, dol = kol, det = '#f1ece0', cok = '#8f887c', rama = '#f3f1ea', p = 3, par = 0.27, w = 2.2, dach = '#6d6964', okna = [], bez = [], wyk = [], balk = [], szczyt = [], lukarny = [], log = [], inne = {} } = k;
  const G = H * par, d = (H - G - 1.4) / p, U = Array.isArray(k.os) ? k.os.map(f => f * L) : os(k.os ?? Math.max(1, Math.round(L / 6)), 0.8, L - 0.8), Y = i => i ? G + d * (i - 1) : 0;
  const zakryte = (u, i) => bez.some(([a, b]) => U[a] === u && (b === undefined || b === i)) || wyk.some(q => i >= q.od && i <= q.do && Math.abs(u - q.u * L) < q.w * L / 2 + 0.4) || log.some(q => q.p === i && Math.abs(u - q.u * L) < q.w * L / 2 + 0.4);
  const brama = k.brama === undefined ? undefined : Number.isInteger(k.brama) ? U[k.brama] : k.brama * L;
  m.mur(0, G, dol); m.mur(G, H, kol); m.box(0, L, m.dol, Math.min(1.5, G * 0.18), 0.22, cok);
  const okno = (u, i, o = 0, x = {}) => { const q = { ...okna[Math.min(i, okna.length - 1)], ...x }, W = q.w ?? (i ? w : w * 1.1), hh = q.h ?? (i ? (i === p ? 0.56 : 0.6) * d : G * 0.55), y = i ? Y(i) + d * 0.2 : G * 0.27; m.okno(u, y, W, hh, { o, luk: q.luk ?? 0, nad: q.nad ?? 0, opK: q.kol ?? det, krzyz: q.krzyz ?? 1, rama, op: q.op ?? 0.3, parapet: i ? 1 : 0 }); if (k.pas && i > 0 && !o) m.box(u - W / 2, u + W / 2, Y(i) - d * 0.12 + 0.35, Y(i) + d * 0.1, 0.1, k.pas); };
  for (let i = 0; i <= p; i++) for (const u of U) if (!zakryte(u, i) && !(i === 0 && brama !== undefined && Math.abs(u - brama) < 2.6)) okno(u, i, 0, inne[U.indexOf(u) + ',' + i]);
  if (brama !== undefined) { m.okno(brama, 0.05, 3, G * 0.8, { drzwi: k.drzwi ?? '#4a2f20', luk: k.bramaLuk ?? 0.8, opK: det, op: 0.5 }); m.box(brama - 2.2, brama + 2.2, m.dol, 0.08, 0.95, cok); }
  if (k.bonie) { const wolne = [...U.filter(u => !zakryte(u, 0)), ...(brama === undefined ? [] : [brama])].sort((a, b) => a - b); let a = 0; for (const u of [...wolne, L + 9]) { const b = Math.min(L, u - 2); if (b - a > 0.5) m.bonie(a, b, G * 0.2, G - 0.6, dol, 1.3, 0.12); a = u + 2; } }
  if (k.boki) for (const [a, b] of [[0, 1.1], [L - 1.1, L]]) m.bonie(a, b, G + 0.6, H - 1.6, det, 1.4, 0.14);
  if (k.pil) for (const f of k.pil === 1 ? [0.012, 0.988] : k.pil) m.pilaster(f * L, 0.8, G + 0.5, H - 1.5, det, { d: 0.22 });
  m.gzyms(G - 0.5, 0.45, det, { h: 0.6 }); if (k.gz !== 0) for (let i = 2; i <= p; i++) if (k.gz === undefined || k.gz === i) m.box(0, L, Y(i) - 0.15, Y(i) + 0.2, 0.18, det);
  if (k.mur) szachulec(m, 0.1, L - 0.1, Y(p) + 0.2, H - 1.2, 0, k.mur, U, w);
  m.gzyms(H - 1.3, k.okap ?? 1.1, k.okapK ?? det, { h: 1.3, kons: k.kons ?? 0 });
  for (const q of wyk) {
    const a = (q.u - q.w / 2) * L, b = (q.u + q.w / 2) * L, u = (a + b) / 2, o = q.gl ?? 2, y0 = q.od ? Y(q.od) - 0.1 : 0, y1 = q.do >= p ? H + (q.wyz ?? (q.dach === 'helm' ? 0 : -1.3)) : Y(q.do + 1), c = q.kol ?? kol, n = q.okna ?? 2;
    m.mur(y0, y1, c, { u0: a, u1: b, o, gr: o + 0.4 }); m.box(a - 0.15, b + 0.15, y0 - 0.35, y0 + 0.15, o + 0.2, det); if (q.od) for (let i = 1; i <= 3; i++) m.box(a + i * 0.5, b - i * 0.5, y0 - 0.35 - i * 0.5, y0 - 0.35 - (i - 1) * 0.5, o * (1 - i * 0.24), c); // wspornik schodkowy
    for (let i = q.od; i <= Math.min(q.do, p); i++) { for (const v of os(n, a + 0.3, b - 0.3)) okno(v, i, o, { w: Math.min(w, (b - a) / n * 0.62), luk: q.luk ?? 0, op: 0.16, nad: 0 }); if (i > q.od) m.box(a - 0.05, b + 0.05, Y(i) - 0.15, Y(i) + 0.2, o + 0.15, det); }
    if (q.wyz > 3) { for (const v of os(n, a + 0.3, b - 0.3)) m.okno(v, H + 0.8, Math.min(w, (b - a) / n * 0.62), q.wyz - 2, { o, op: 0.16, opK: q.mur ?? det, rama, krzyz: 2, parapet: 0 }); m.box(a - 0.05, b + 0.05, H - 0.2, H + 0.3, o + 0.15, q.mur ?? det); } if (q.mur) szachulec(m, a, b, q.wyz > 3 ? H + 0.3 : Y(p) + 0.2, y1 - 0.2, o, q.mur);
    const kd = q.kd ?? dach; m.box(a - 0.25, b + 0.25, y1 - 0.1, y1 + 0.45, o + 0.3, det);
    if (q.dach === 'taras') m.balustrada(a, b, y1 + 0.45, o - 0.2, det, 1.6);
    else if (q.dach === 'helm') { const r = (b - a) / 2 + 0.3, h = q.wys ?? 9; m.walec(u, o - r * 0.8, r * 1.12, r * 0.42, y1 + 0.45, y1 + h * 0.55, kd, 8); m.walec(u, o - r * 0.8, r * 0.42, 0.05, y1 + h * 0.55, y1 + h, kd, 8); m.walec(u, o - r * 0.8, 0.07, 0.03, y1 + h, y1 + h + 1.8, '#8d9296', 5); }
    else m.prism([[a - 0.3, y1 + 0.45], [b + 0.3, y1 + 0.45], [b - 0.8, y1 + 1.7], [a + 0.8, y1 + 1.7]], o * 0.8, kd);
  }
  for (const q of log) { const a = (q.u - q.w / 2) * L, b = (q.u + q.w / 2) * L, n = q.n ?? 1, y = Y(q.p) + d * 0.1, s = (b - a) / n, hh = d * 0.8, c = q.kol ?? det, cien = ciemniej(kol); // loggie: cień wnęki, słupki i balustrada
    for (let i = 0; i < n; i++) { const v = a + s * (i + 0.5); m.okno(v, y, s - 0.7, hh, { luk: q.luk ?? 0.5, op: 0.16, opK: c, krzyz: 0, rama: cien, typ: 2, parapet: 0 }); m.box(v - s / 2 + 0.35, v + s / 2 - 0.35, y, y + hh, -0.24, cien, -0.4); m.okno(v, y + 0.2, Math.min(2.4, s * 0.5), hh * 0.68, { o: -0.24, gl: -0.02, op: 0, krzyz: 2, rama, typ: 2, parapet: 0 }); }
    for (let i = 0; i <= n && n > 1; i++) m.walec(a + s * i, 0.1, 0.34, 0.28, y, y + hh * 0.8, c, 7); if (q.typ === 'drew') { m.box(a, b, y + 1.5, y + 1.75, 0.45, c, 0.15); m.box(a, b, y, y + 0.25, 0.45, c, 0.1); for (let v = a + 0.2; v < b; v += 0.7) m.box(v, v + 0.24, y, y + 1.6, 0.4, c, 0.2); } else m.balustrada(a, b, y, 0.25, c, 1.7); }
  for (const q of balk) m.balkon(q.u * L, Y(q.p) + 0.5, q.w ?? 5, { typ: q.typ ?? 'k', gl: q.gl ?? 2, col: q.kol ?? det, o: q.o ?? 0 });
  for (const q of szczyt) {
    const a = (q.u - q.w / 2) * L, b = (q.u + q.w / 2) * L, u = (a + b) / 2, c = q.kol ?? kol, o = q.o ?? 0.25, O = obrysSzczytu(q.typ, a, b, H, q.h); m.mur(H, H + q.h, c, { u0: a, u1: b, obrys: O, o, gr: 1.4, tyl: true });
    if (q.okno !== 0) { const n = q.okno ?? 1; for (const v of os(n, u - (b - a) * 0.2, u + (b - a) * 0.2)) m.okno(v, H + q.h * 0.14, q.ow ?? Math.min(2, (b - a) * 0.22), q.h * (q.oh ?? 0.36), { krzyz: q.ow > 3 ? 4 : 1,  o, luk: q.luk ?? 0.8, op: 0.22, opK: det, rama }); }
    for (let i = 1; i < O.length; i++) { const A = O[i], B = O[(i + 1) % O.length]; if (A[1] <= H && B[1] <= H) continue; const l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, x = (B[1] - A[1]) / l * 0.3, y = -(B[0] - A[0]) / l * 0.3; m.prism([[A[0], A[1]], [B[0], B[1]], [B[0] + x, B[1] + y], [A[0] + x, A[1] + y]], o + 0.25, q.obw ?? det, o - 1.4, [], true); }
    if (q.pin) for (const v of q.pin === 1 ? [u] : q.pin.map(f => a + (b - a) * f)) { const y = q.pin === 1 ? H + q.h : H + q.h * 0.25; m.walec(v, o - 0.5, 0.42, 0.3, y - 0.6, y + 1.8, det, 6); m.walec(v, o - 0.5, 0.5, 0.05, y + 1.8, y + 4, det, 6); }
  }
  for (const f of lukarny) m.lukarna(f * L, H - 0.2, 2.8, 3.2, { o: -0.9, gl: 4, col: k.lukKol ?? det, dach });
}
