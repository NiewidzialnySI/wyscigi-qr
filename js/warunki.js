// Pogoda i pory dnia: nazwy, przyczepność i kolory nieba. Bez DOM i three.js.
/** grip: przyczepność względem suchego asfaltu, tempo: jak szybko jadą auta z miasta. */
export const POGODY = {
  sucho: { name: 'Sucho', grip: 1, tempo: 1, mokro: 0, snieg: 0, lod: 0 },
  deszcz: { name: 'Deszcz', grip: 0.72, tempo: 0.9, mokro: 1, snieg: 0, lod: 0 },
  snieg: { name: 'Śnieg', grip: 0.45, tempo: 0.72, mokro: 0, snieg: 1, lod: 0 },
  lod: { name: 'Gołoledź', grip: 0.24, tempo: 0.55, mokro: 0, snieg: 0.12, lod: 1 },
};
export const PORY = { rano: 'Rano', dzien: 'Dzień', zachod: 'Zachód', wieczor: 'Wieczór', noc: 'Noc', zmienna: 'Zmienna' };
export const THEMES = {
  rano: { sunDir: [0.6, 0.42, 0.45], sun: '#ffd49a', sunPower: 5.5, hemi: ['#b9cbe6', '#957d62', 1.15], env: 0.6, top: '#2f70bf', mid: '#8fbbe2', low: '#eadfce', ground: '#a39b90', fog: ['#d2d3d2', 340, 1350], exposure: 0.9, clouds: 0.75, stars: 0, noc: 0 },
  dzien: { sunDir: [0.62, 0.6, 0.5], sun: '#ffe9c8', sunPower: 5.4, hemi: ['#bcd0ea', '#94866e', 1.2], env: 0.6, top: '#2466b4', mid: '#82b2de', low: '#dfe4e6', ground: '#a3a5a4', fog: ['#c3d3e2', 380, 1450], exposure: 0.88, clouds: 0.6, stars: 0, noc: 0 },
  zachod: { sunDir: [-0.8, 0.27, 0.42], sun: '#ffb478', sunPower: 5.4, hemi: ['#b3aed0', '#7c5c4c', 1.0], env: 0.75, top: '#33539b', mid: '#dc957e', low: '#ffd096', ground: '#a07c6c', fog: ['#e3b097', 240, 1150], exposure: 0.98, clouds: 0.8, stars: 0, noc: 0.35 },
  wieczor: { sunDir: [-0.5, 0.55, -0.4], sun: '#a4b8f0', sunPower: 1.1, hemi: ['#5f73b4', '#3a3340', 1.35], env: 0.75, top: '#0a1130', mid: '#2c3566', low: '#8d6478', ground: '#2e2c40', fog: ['#4a4664', 160, 1000], exposure: 1.25, clouds: 0.4, stars: 1, noc: 1 },
  noc: { sunDir: [-0.35, 0.7, -0.45], sun: '#9db4ee', sunPower: 0.75, hemi: ['#3c4c86', '#24222e', 1.15], env: 0.6, top: '#03050f', mid: '#0d1430', low: '#2a2b45', ground: '#15151f', fog: ['#1b1e31', 120, 900], exposure: 1.3, clouds: 0.35, stars: 1, noc: 1 },
};
const ZEGAR = [[0, 'noc'], [4.6, 'noc'], [6.6, 'rano'], [9.5, 'dzien'], [16, 'dzien'], [19, 'zachod'], [20.6, 'wieczor'], [22.4, 'noc'], [24, 'noc']];
const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), str = c => '#' + c.map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, k) => typeof a === 'number' ? a + (b - a) * k : typeof a === 'string' ? str(hex(a).map((v, i) => v + (hex(b)[i] - v) * k)) : Array.isArray(a) ? a.map((v, i) => mix(v, b[i], k)) : Object.fromEntries(Object.keys(a).map(q => [q, mix(a[q], b[q], k)]));
/** Niebo o danej godzinie: płynne przejście między porami dnia. */
export function oGodzinie(h) { h = ((h % 24) + 24) % 24; let i = 1; while (ZEGAR[i][0] < h) i++; const [a, A] = ZEGAR[i - 1], [b, B] = ZEGAR[i]; return mix(THEMES[A], THEMES[B], (h - a) / (b - a || 1)); }
const grey = (c, k, m) => { const q = hex(c), l = q[0] * 0.3 + q[1] * 0.59 + q[2] * 0.11; return str(q.map(v => (v + (l - v) * k) * m)); };
/** Chmury, mgła i słabsze słońce przy danej pogodzie. */
export function zPogoda(T, id) {
  const [k, m, sun, near, far, cl] = { sucho: [0, 1, 1, 1, 1, T.clouds], deszcz: [0.8, 0.8, 0.16, 0.25, 0.55, 1.6], snieg: [0.75, 1.04, 0.34, 0.12, 0.42, 1.5], lod: [0.35, 1, 0.8, 0.5, 0.75, 0.4] }[id]; if (!k) return T;
  const c = q => grey(q, k, m); return { ...T, sun: grey(T.sun, k * 0.6, sun < 0.5 ? 0.35 : 1), sunPower: T.sunPower * sun * (sun < 0.5 ? 2 : 1), hemi: [c(T.hemi[0]), c(T.hemi[1]), T.hemi[2] * (sun < 0.5 ? 1.35 : 1)], top: grey(T.top, k, m * 1.25), mid: c(T.mid), low: c(T.low), ground: c(T.ground), fog: [c(T.fog[0]), T.fog[1] * near, T.fog[2] * far], clouds: cl, stars: T.stars * (1 - k) };
}
