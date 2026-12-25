// Wspólne narzędzia do elementów przy ścianach galerii: skrzynki, napisy z jednego obrazka i składanie w jedną bryłę na materiał.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FONT, canvasTex } from './models.js';

/** Pisze tekst [tekst z kreskami między kolorami, kolory...] wpasowany w prostokąt. */
export const pisz = (g, [s, ...k], x, y, w, h) => { const p = s.split('|'); g.textBaseline = 'middle'; g.font = `900 ${h * 0.72}px "Arial Rounded MT Bold", "Segoe UI Black", ${FONT}`; const W = p.map(t => g.measureText(t).width), S = W.reduce((a, b) => a + b), q = Math.min(1, w * 0.96 / S); g.save(); g.translate(x + (w - S * q) / 2, y + h / 2); g.scale(q, 1); let u = 0; p.forEach((t, i) => { g.fillStyle = k[i % k.length]; g.fillText(t, u, h * 0.04); u += W[i]; }); g.restore(); };
/** Obrazek z napisami `nazwy` w dwóch kolumnach po lewej; pas po prawej (256 px) maluje `dopisz`. Zwraca materiał i pole danego napisu. */
export function szyldy(std, nazwy, dopisz, tlo) {
  const nr = s => nazwy.findIndex(q => q[0].replace('|', '') === s), tex = canvasTex(1024, 1024, g => { g.clearRect(0, 0, 1024, 1024); nazwy.forEach((q, i) => { const x = i % 2 * 384, y = (i >> 1) * 128; if (q.tlo ?? tlo) { g.fillStyle = q.tlo ?? tlo; g.fillRect(x, y, 384, 128); } pisz(g, q, x + 4, y + 8, 376, 112); }); dopisz?.(g, s => nazwy[nr(s)]); });
  return { mat: std({ map: tex, emissiveMap: tex, emissive: '#fff', emissiveIntensity: 0.35, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.5 }), pole: s => { const i = nr(s), x = i % 2 * 384, y = (i >> 1) * 128; return [x / 1024, 1 - (y + 128) / 1024, (x + 384) / 1024, 1 - y / 1024]; } };
}
export function warsztat(b, cx, cz) {
  const n = b.r.length / 2, G = {}, C = new THREE.Color();
  /** Ściana od narożnika `i` do następnego, od lewej do prawej patrząc z zewnątrz; `at(s, o)`: punkt `s` wzdłuż i `o` przed ścianą. */
  const sciana = i => { const j = (i + 1) % n, x = b.r[i * 2], z = b.r[i * 2 + 1], L = Math.hypot(b.r[j * 2] - x, b.r[j * 2 + 1] - z), ux = (b.r[j * 2] - x) / L, uz = (b.r[j * 2 + 1] - z) / L; return { L, ...uklad(x, z, ux, uz) }; };
  const uklad = (x, z, ux, uz) => ({ x, z, ux, uz, at: (s, o) => [x + ux * s - uz * o, z + uz * s + ux * o] });
  const daj = (k, g, c = '#fff') => { C.set(c); const m = g.attributes.position.count, q = new Float32Array(m * 3); for (let i = 0; i < m; i++) q.set([C.r, C.g, C.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(q, 3)); (G[k] ??= []).push(g); };
  /** Skrzynka przy ścianie `w`: od `s0` do `s1` wzdłuż, od `o0` do `o1` przed ścianą. */
  const box = (k, w, s0, s1, o0, o1, y0, y1, c) => { const [x, z] = w.at((s0 + s1) / 2, (o0 + o1) / 2); daj(k, new THREE.BoxGeometry(s1 - s0, y1 - y0, o1 - o0).rotateY(-Math.atan2(w.uz, w.ux)).translate(x - cx, (y0 + y1) / 2, z - cz), c); };
  const napis = (w, s, o, y, sz, wy, [u0, v0, u1, v1], k = 't') => { const g = new THREE.PlaneGeometry(sz, wy), [x, z] = w.at(s, o), uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) ? u1 : u0, uv.getY(i) ? v1 : v0); daj(k, g.rotateY(-Math.atan2(w.uz, w.ux)).translate(x - cx, y, z - cz)); };
  const koniec = (root, maty) => { for (const [k, l] of Object.entries(G)) { const q = new THREE.Mesh(mergeGeometries(l.map(g => (g.index ? g.toNonIndexed() : g))), maty[k]); q.castShadow = q.receiveShadow = k !== 't'; root.add(q); } };
  return { n, sciana, uklad, daj, box, napis, koniec };
}
