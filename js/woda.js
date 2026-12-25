// Dno i brzegi wody: gdzie auto zjeżdża do rzeki łagodnym brzegiem, gdzie stoi mur nabrzeża i jak głęboko jest pod taflą. Bez DOM i three.js.
// Brzegi liczy tools/brzegi.mjs; każdy kafel zna też brzegi sąsiadów, które sięgają na jego dno, więc na granicy kafli nie ma uskoku.
/** Brzeg leży tyle nad taflą, a dno tyle pod nią. */
export const BRZEG = 3.2, GLEB = 8.5;
const OCZKO = 25, BOK = 4; // siatka do szukania brzegów; tyle razy stromszy jest bok zjazdu niż sam zjazd
/** Rozpakowuje brzegi kafla: [ax, az, bx, bz, rodzaj] w ćwiartkach decymetra; rodzaj: 0 mur, do 999 spadek brzegu razy 100, od 1000 zjazd w murze. */
export function ulozBrzegi(d, ox, oz, gora) { // gora(x, z): jak wysoko nad taflą jest ląd
  const m = new Map(), all = [];
  for (let i = 0; i + 4 < d.length; i += 5) {
    const ax = d[i] / 5 + ox, az = d[i + 1] / 5 + oz, bx = d[i + 2] / 5 + ox, bz = d[i + 3] / 5 + oz, r = d[i + 4], L = Math.hypot(bx - ax, bz - az) || 1e-6, k = (r % 1000) / 100, e = { ax, az, L, dx: (bx - ax) / L, dz: (bz - az) / L, k, zjazd: r >= 1000, g: gora(ax, az), h: gora(bx, bz) }, R = k ? (Math.max(e.g, e.h) + GLEB) / k : 6; all.push(e);
    for (let x = Math.floor((Math.min(ax, bx) - R) / OCZKO); x <= Math.floor((Math.max(ax, bx) + R) / OCZKO); x++) for (let z = Math.floor((Math.min(az, bz) - R) / OCZKO); z <= Math.floor((Math.max(az, bz) + R) / OCZKO); z++) { const c = x * 65536 + z, l = m.get(c); l ? l.push(e) : m.set(c, [e]); }
  }
  return { m, all };
}
export const brzegiPrzy = (b, x, z) => b.m.get(Math.floor(x / OCZKO) * 65536 + Math.floor(z / OCZKO)) ?? [];
/** Dno w wodzie: płaskie pośrodku, przy naturalnym brzegu i na zjazdach podnosi się aż do lądu. `tafla` to poziom wody w tym punkcie. */
export function dnoPod(b, x, z, tafla, skad) { // skad.e: brzeg, który tu rządzi
  let y = tafla - GLEB + (Math.sin(x * 0.11 + Math.sin(z * 0.07) * 2) + Math.sin(z * 0.13 + 1.7)) * 0.35;
  for (const e of brzegiPrzy(b, x, z)) {
    if (!e.k) continue; const u = (x - e.ax) * e.dx + (z - e.az) * e.dz, v = Math.abs((z - e.az) * e.dx - (x - e.ax) * e.dz), poza = Math.max(0, -u, u - e.L), h = tafla + e.g + (e.h - e.g) * Math.max(0, Math.min(1, u / e.L)) - e.k * (e.zjazd ? v + poza * BOK : Math.sqrt(v * v + poza * poza)); if (h > y) { y = h; if (skad) skad.e = e; }
  }
  return y;
}
/** Najbliższy punkt brzegu: { x, z, d } albo null. */
export function najblizej(b, x, z, r) {
  let best = null; for (const e of brzegiPrzy(b, x, z)) { const u = Math.max(0, Math.min(e.L, (x - e.ax) * e.dx + (z - e.az) * e.dz)), X = e.ax + e.dx * u, Z = e.az + e.dz * u, d = Math.hypot(x - X, z - Z); if (d <= r && (!best || d < best.d)) best = { x: X, z: Z, d, e }; } return best;
}
/** Mur nabrzeża albo przyczółek, o który opiera się koło pod wodą. */
export function murWody(b, x, z, r, y) { // y: wysokość auta nad taflą
  let best = null; for (const e of brzegiPrzy(b, x, z)) { if (e.k) continue; const u = Math.max(0, Math.min(e.L, (x - e.ax) * e.dx + (z - e.az) * e.dz)), dx = x - e.ax - e.dx * u, dz = z - e.az - e.dz * u, d = Math.hypot(dx, dz), deep = r - d; if (deep > 0 && y < e.g + (e.h - e.g) * u / e.L - 2 && (!best || deep > best.deep)) best = { deep, nx: d ? dx / d : -e.dz, nz: d ? dz / d : e.dx, o: {} }; } return best;
}
/** Filar w wodzie: prostopadłościan { x, z, dx, dz, a, b } albo słup { x, z, r }. */
export function filar(l, x, z, r) {
  let best = null; for (const f of l ?? []) {
    const X = x - f.x, Z = z - f.z; if (Math.abs(X) + Math.abs(Z) > 90) continue; const u = f.r ? X : X * f.dx + Z * f.dz, v = f.r ? Z : Z * f.dx - X * f.dz, a = f.r ? 0 : f.a, c = f.r ? 0 : f.b, pu = Math.max(-a, Math.min(a, u)), pv = Math.max(-c, Math.min(c, v)); let nu = u - pu, nv = v - pv, d = Math.hypot(nu, nv), deep = r + (f.r ?? 0) - d;
    if (deep <= 0) continue; if (d < 1e-6) { if (a - Math.abs(u) < c - Math.abs(v)) { nu = Math.sign(u) || 1; nv = 0; deep = r + a - Math.abs(u); } else { nu = 0; nv = Math.sign(v) || 1; deep = r + c - Math.abs(v); } d = 1; }
    nu /= d; nv /= d; if (!best || deep > best.deep) best = { deep, nx: f.r ? nu : nu * f.dx - nv * f.dz, nz: f.r ? nv : nu * f.dz + nv * f.dx, o: {} };
  }
  return best;
}
