// Rysunek przejść podziemnych: podłoga, sufit z lampami, ściany z płytek, schody i murki przy zejściach.
import * as THREE from 'three';
import { podziemne, witryna } from './sklepy.js';
import { SUFIT, ZEJ, obrys, pasy, poziom, tunele as T, wKorytarzu } from './tunele.js';

const plotno = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t; };
const los = i => { const s = Math.sin(i * 127.1) * 43758.5; return s - Math.floor(s); };
/** Płytki z fugą i lekkimi różnicami odcienia; `pas` to kolor pasa u dołu. */
const plytki = (nx, ny, base, spread, pas) => plotno(512, 512, (g, w, h) => { g.fillStyle = '#6f6c66'; g.fillRect(0, 0, w, h); for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const k = los(i * 17 + j * 131), c = pas && j >= ny - 3 ? pas : base; g.fillStyle = `rgb(${c.map(v => Math.round(v + (k - 0.5) * spread)).join(',')})`; g.fillRect(i * w / nx + 1.5, j * h / ny + 1.5, w / nx - 3, h / ny - 3); } for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(40,34,26,${0.03 + los(i) * 0.05})`; g.beginPath(); g.arc(los(i + 5) * w, h * (0.6 + los(i + 9) * 0.4), 12 + los(i + 3) * 40, 0, 7); g.fill(); } });

export function makePodziemia(height) {
  const root = new THREE.Group(), fl = T.podloga, sf = fl + SUFIT, O = [T.box[0], T.box[2]]; root.position.set(O[0], 0, O[1]);
  const mat = o => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, defines: { STANDARD: '', BEZ_POGODY: 1 }, ...o });
  const S = () => ({ v: [], u: [], i: [] }), quad = (s, p, uv) => { const n = s.v.length / 3; p.forEach(([x, y, z]) => s.v.push(x - O[0], y, z - O[1])); s.u.push(...uv.flat()); s.i.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  const add = (s, m, cast = false) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(s.v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(s.u, 2)); g.setIndex(s.i); g.computeVertexNormals(); const q = new THREE.Mesh(g, m); q.receiveShadow = true; q.castShadow = cast; root.add(q); return q; };
  const glow = (map, k) => ({ map, emissiveMap: map, emissive: '#fff4de', emissiveIntensity: k });
  const podl = S(), suf = S(), sc = S(), lampy = S(), stopnie = S(), mur = S(), czapa = S(), porecz = S(), por = [];
  for (const [a, b, c, d] of pasy(false)) quad(podl, [[a, fl, b], [a, fl, d], [c, fl, d], [c, fl, b]], [[a / 6, b / 6], [a / 6, d / 6], [c / 6, d / 6], [c / 6, b / 6]]);
  for (const [a, b, c, d] of pasy(true)) quad(suf, [[a, sf, b], [c, sf, b], [c, sf, d], [a, sf, d]], [[a / 6, b / 6], [c / 6, b / 6], [c / 6, d / 6], [a / 6, d / 6]]);
  let run = 0; for (const [ax, az, bx, bz, nx, nz] of obrys(0.5).map(s => { const l = Math.hypot(s[2] - s[0], s[3] - s[1]) || 1, ex = (s[2] - s[0]) / l * 0.16, ez = (s[3] - s[1]) / l * 0.16; return [s[0] - ex, s[1] - ez, s[2] + ex, s[3] + ez, s[4], s[5]]; })) { const l = Math.hypot(bx - ax, bz - az), u0 = run / 6; run += l - 0.32; quad(sc, [[ax, fl, az], [bx, fl, bz], [bx, sf, bz], [ax, sf, az]], [[u0, 0], [run / 6, 0], [run / 6, 1], [u0, 1]]); const e = 0.16, y = fl + 1.9; quad(porecz, [[ax + nx * e, y, az + nz * e], [bx + nx * e, y, bz + nz * e], [bx + nx * e, y + 0.12, bz + nz * e], [ax + nx * e, y + 0.12, az + nz * e]], [[0, 0], [1, 0], [1, 1], [0, 1]]); }
  for (const o of T.odc) { const n = Math.floor(o.L / 6.5); for (let i = 0; i < Math.max(o.L > 5 ? 1 : 0, n); i++) for (const e of [-1.9, 1.9]) { const u = o.L * (i + 0.5) / Math.max(1, n), P = (a, b) => [o.a[0] + o.dx * (u + a) - o.dz * (e + b), sf - 0.06, o.a[1] + o.dz * (u + a) + o.dx * (e + b)]; quad(lampy, [P(-1.4, -0.16), P(1.4, -0.16), P(1.4, 0.16), P(-1.4, 0.16)], [[0, 0], [1, 0], [1, 1], [0, 1]]); } }
  for (const o of T.zej) {
    const P = (u, y, v) => [o.a[0] + o.dx * u - o.dz * v, y, o.a[1] + o.dz * u + o.dx * v], N = 28, h = (o.gora - fl) / N, d = o.L / N, top = u => height(...[P(u, 0, 0)].map(q => [q[0], q[2]])[0]) + 1.9;
    for (let i = 0; i < N; i++) { const y = o.gora - h * i, y1 = y - h, a = i * d, b = a + d; quad(stopnie, [P(a, y1 + 0.02, -ZEJ), P(b, y1 + 0.02, -ZEJ), P(b, y1 + 0.02, ZEJ), P(a, y1 + 0.02, ZEJ)], [[0, 0], [0, 0.16], [1, 0.16], [1, 0]]); quad(stopnie, [P(a, y1, -ZEJ), P(a, y, -ZEJ), P(a, y, ZEJ), P(a, y1, ZEJ)], [[0, 0.5], [0, 0.6], [1, 0.6], [1, 0.5]]); }
    for (const e of [-1, 1]) for (let i = 0; i < 8; i++) { // murki po bokach: od schodów do metra nad chodnikiem
      const a = o.L * i / 8, b = o.L * (i + 1) / 8, v = e * ZEJ, w = e * (ZEJ + 0.36), ya = poziom(o, a) - 0.5, yb = poziom(o, b) - 0.5, ta = top(a), tb = top(b), q = a / 6, r = b / 6; quad(mur, [P(a, ya, v), P(b, yb, v), P(b, tb, v), P(a, ta, v)], [[q, ya / 6], [r, yb / 6], [r, tb / 6], [q, ta / 6]]); quad(mur, [P(a, ta - 3, w), P(b, tb - 3, w), P(b, tb, w), P(a, ta, w)], [[q, 0], [r, 0], [r, 0.5], [q, 0.5]]); quad(czapa, [P(a, ta, v - e * 0.08), P(b, tb, v - e * 0.08), P(b, tb, w + e * 0.08), P(a, ta, w + e * 0.08)], [[0, 0], [1, 0], [1, 1], [0, 1]]);
      por.push([P(a, poziom(o, a) + 1.8, v - e * 0.2), P(b, poziom(o, b) + 1.8, v - e * 0.2)]);
    }
    { const t = top(o.L), W = ZEJ + 0.36; quad(mur, [P(o.L, sf - 0.02, -ZEJ), P(o.L, sf - 0.02, ZEJ), P(o.L, t, ZEJ), P(o.L, t, -ZEJ)], [[0, 0], [1.1, 0], [1.1, 0.8], [0, 0.8]]); quad(mur, [P(o.L + 0.36, t - 3, -W), P(o.L + 0.36, t - 3, W), P(o.L + 0.36, t, W), P(o.L + 0.36, t, -W)], [[0, 0], [1.1, 0], [1.1, 0.5], [0, 0.5]]); quad(czapa, [P(o.L - 0.08, t, -W), P(o.L + 0.44, t, -W), P(o.L + 0.44, t, W), P(o.L - 0.08, t, W)], [[0, 0], [1, 0], [1, 1], [0, 1]]); quad(mur, [P(0, top(0) - 3, ZEJ), P(0, top(0) - 3, ZEJ + 0.36), P(0, top(0), ZEJ + 0.36), P(0, top(0), ZEJ)], [[0, 0], [0.1, 0], [0.1, 1], [0, 1]]); quad(mur, [P(0, top(0) - 3, -ZEJ - 0.36), P(0, top(0) - 3, -ZEJ), P(0, top(0), -ZEJ), P(0, top(0), -ZEJ - 0.36)], [[0, 0], [0.1, 0], [0.1, 1], [0, 1]]); }
  }
  for (const [a, b] of por) quad(porecz, [a, b, [b[0], b[1] + 0.12, b[2]], [a[0], a[1] + 0.12, a[2]]], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  const kafel = plytki(12, 12, [214, 206, 188], 16, [122, 62, 48]), plyta = plytki(6, 6, [138, 134, 128], 18), beton = plytki(4, 2, [168, 164, 156], 10);
  add(podl, mat({ ...glow(plyta, 0.18), roughness: 0.55 })); add(suf, mat({ color: '#8b8881', emissive: '#6b665c', emissiveIntensity: 0.12, roughness: 0.95 }), true); add(sc, mat({ ...glow(kafel, 0.2), roughness: 0.35 }), true); add(stopnie, mat({ map: beton, roughness: 0.8 }), true); add(mur, mat({ map: beton, roughness: 0.85 }), true); add(czapa, mat({ color: '#b9b4a8', roughness: 0.7 })); add(porecz, mat({ color: '#c3c7cb', metalness: 0.8, roughness: 0.3 })); add(lampy, mat({ color: '#fff', emissive: '#fff3dc', emissiveIntensity: 4 }));
  // Sklepy: każdy na najbliższym prostym kawałku ściany, blisko swojego prawdziwego miejsca
  const sciany = obrys(), wolne = sciany.filter(([ax, az, bx, bz, nx, nz]) => { const mx = (ax + bx) / 2, mz = (az + bz) / 2; return [-2.6, 0, 2.6].every(u => wKorytarzu(mx - nz * u + nx * 0.5, mz + nx * u + nz * 0.5) && !wKorytarzu(mx - nz * u - nx * 0.5, mz + nx * u - nz * 0.5) && !T.zej.some(o => Math.hypot(o.b[0] - mx, o.b[1] - mz) < 6)); }), zajete = [];
  podziemne.filter(p => !/automat/i.test(p[4])).forEach((p, i) => {
    let best = null, bd = 1e9; for (const s of wolne) { const x = (s[0] + s[2]) / 2, z = (s[1] + s[3]) / 2, d = Math.hypot(x - p[0], z - p[1]); if (d < bd && zajete.every(q => Math.hypot(q[0] - x, q[1] - z) > 5.8)) { best = [x, z, s[4], s[5]]; bd = d; } } if (!best || bd > 45) return; zajete.push(best);
    const [x, z, nx, nz] = best, map = witryna(p[4], i), q = new THREE.Mesh(new THREE.BoxGeometry(5.2, 4.1, 0.24), [0, 1, 2, 3, 4].map(k => mat(k === 4 ? { ...glow(map, 0.75), roughness: 0.25 } : { color: '#23262a' })).concat(mat({ color: '#23262a' }))); q.position.set(x + nx * 0.1 - O[0], fl + 2.05, z + nz * 0.1 - O[1]); q.rotation.y = Math.atan2(nx, nz); root.add(q);
  });
  root.traverse(o => { if (o.castShadow) o.layers.set(1); }); return root;
}
