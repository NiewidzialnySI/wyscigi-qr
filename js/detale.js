// Detale budynków: balkony, rynny, wejścia do klatek, drzwi domów, bramy hal i urządzenia na dachach. Trafiają w okna z tekstur elewacji.
import { box, canvasTex, merge } from './models.js';
import * as THREE from 'three';

/** Kształty i materiały wspólne dla kafli. */
export function detaleKit(std) {
  const plat = (w, x, z, ry) => { const g = new THREE.PlaneGeometry(w, 2).rotateY(ry).translate(x, 1.2, z), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, u.getX(i) * w / 2); return g; }, kraty = [plat(4, 1.85, 0, Math.PI / 2), plat(1.85, 0.92, -2, 0), plat(1.85, 0.92, 2, 0)];
  return {
    plyta: merge([box(2, 0.3, 4.3, 1, 0.1, 0)]), kraty: merge(kraty),
    loggia: merge([box(2.3, 0.26, 5.9, 1.15, 0.1, 0), box(0.16, 1.9, 5.9, 2.25, 1.15, 0), box(2.2, 1.9, 0.14, 1.1, 1.15, -2.9), box(2.2, 1.9, 0.14, 1.1, 1.15, 2.9)]), porecz: box(0.24, 0.14, 6, 2.25, 2.2, 0),
    rura: merge([box(0.3, 1, 0.3, 0.2, 0.5, 0)]), rynna: box(0.5, 0.35, 1, 0.3, 0, 0),
    klatka: merge([box(2.6, 0.25, 4.6, 1.3, 5.2, 0), box(0.2, 5.1, 0.2, 2.3, 2.55, -2), box(0.2, 5.1, 0.2, 2.3, 2.55, 2), box(2, 0.3, 4.2, 1, 0.1, 0)]), drzwi: merge([box(0.24, 4.7, 3.2, 0.06, 2.35, 0)]), szybka: merge([box(0.28, 3, 0.9, 0.08, 2.9, -0.7), box(0.28, 3, 0.9, 0.08, 2.9, 0.7)]),
    dom: merge([box(1.7, 0.2, 3.6, 0.85, 4.7, 0), box(1.7, 0.35, 3.2, 0.85, 0.12, 0), box(0.8, 0.18, 2.6, 2, 0.05, 0)]), dDrzwi: merge([box(0.24, 4.2, 2, 0.06, 2.1, 0)]),
    brama: new THREE.BoxGeometry(0.3, 5.6, 5.4).translate(0.08, 2.8, 0), odboj: merge([box(0.5, 1.8, 0.3, 0.4, 0.9, -3), box(0.5, 1.8, 0.3, 0.4, 0.9, 3), box(0.4, 0.4, 6.2, 0.15, 5.8, 0)]),
    went: merge([box(2.2, 1.5, 3, 0, 0.75, 0), box(1.7, 0.2, 1.7, 0, 1.6, 0), box(0.5, 1.8, 0.5, 2.2, 0.9, 0.8), box(0.9, 0.2, 0.9, 2.2, 1.9, 0.8)]), antena: merge([box(0.12, 5, 0.12, 0, 2.5, 0), box(0.06, 0.06, 2.2, 0, 4.8, 0), box(0.06, 0.06, 1.7, 0, 4.2, 0), box(0.06, 0.06, 1.2, 0, 3.6, 0)]),
    talerz: new THREE.SphereGeometry(0.62, 12, 5, 0, 6.3, 0, 0.9).rotateZ(-1.25).translate(2.2, 2.9, 0),
    jasny: std({ color: '#d9d5ca', roughness: 0.85 }), zelazo: std({ color: '#26282b', roughness: 0.55, metalness: 0.5 }), blacha: std({ color: '#8f969a', roughness: 0.45, metalness: 0.5 }), kolor: std({ color: '#fff', roughness: 0.75 }), szklo: std({ color: '#40525e', roughness: 0.12, metalness: 0.4 }),
    krata: std({ side: THREE.DoubleSide, alphaTest: 0.4, roughness: 0.55, metalness: 0.4, map: canvasTex(128, 128, g => { g.clearRect(0, 0, 128, 128); g.fillStyle = '#26282b'; g.fillRect(0, 0, 128, 9); g.fillRect(0, 116, 128, 7); g.lineWidth = 3; g.strokeStyle = '#26282b'; for (let x = 0; x < 128; x += 16) { g.fillRect(x + 5, 0, 6, 128); g.beginPath(); g.arc(x + 16, 62, 7, 0, 7); g.stroke(); } }, { repeat: [1, 1] }) }),
    zaluzja: std({ roughness: 0.6, map: canvasTex(64, 256, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 256); for (let y = 0; y < 256; y += 16) { g.fillStyle = '#0003'; g.fillRect(0, y, 64, 4); g.fillStyle = '#0001'; g.fillRect(0, y + 4, 64, 4); } }) }),
  };
}
const PANEL = ['#e9e4d6', '#d9b36a', '#8fae9a', '#c98a6a', '#8aa3b8', '#e6d9a8', '#b9bdb6'], SKRZYDLA = ['#4a3324', '#5b2a22', '#2f4a3a', '#3c4650', '#7a5a3a'], BRAMY = ['#c9ced2', '#5a7c9a', '#b8b2a4', '#7d3a30'];

/** sciany: [ax, az, bx, bz, dół, góra, osie, piętra, rodzaj, ziarno, pierwsza oś tekstury, wysokość piętra, parter]; dachy: [x, y, z, pole, rodzaj, ziarno] */
export const detaleShared = k => Object.values(k).filter(q => q.isBufferGeometry);
export function* detale(sciany, dachy, k, t, { many, mat4, root, parent, cells, szyldy, lekko }) {
  const L = {}, K = {}, put = (n, m, c) => { (L[n] ??= []).push(m); if (c) (K[n] ??= []).push(c); };
  const siatka = new Map(), C = 40, kom = (x, z) => Math.floor(x / C) * 65536 + Math.floor(z / C); for (const b of t.builds) for (let x = Math.floor(b.box[0] / C); x <= Math.floor(b.box[1] / C); x++) for (let z = Math.floor(b.box[2] / C); z <= Math.floor(b.box[3] / C); z++) { const q = x * 65536 + z; siatka.has(q) ? siatka.get(q).push(b) : siatka.set(q, [b]); }
  yield;
  const wBudynku = (x, z) => { for (const b of siatka.get(kom(x, z)) ?? []) { if (x < b.box[0] || x > b.box[1] || z < b.box[2] || z > b.box[3]) continue; let q = false; const r = b.r; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > z !== r[j + 1] > z && x < (r[j] - r[i]) * (z - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) q = !q; if (q) return true; } return false; };
  const znak = new Set(); for (const [x, z, a, w] of szyldy) for (let e = -w / 2 - 2; e <= w / 2 + 2.1; e += 2) for (const o of [-1.5, 0.5, 2.5]) znak.add(`${Math.round((x + Math.cos(a) * o - Math.sin(a) * e) / 4)}_${Math.round((z + Math.sin(a) * o + Math.cos(a) * e) / 4)}`); const wolne = (x, z) => !znak.has(`${Math.round(x / 4)}_${Math.round(z / 4)}`);
  let n = 0;
  for (const [ax, az, bx, bz, dol, gora, osie, pietra, rodz, ziarno, o, fl, parter, ziemia] of sciany) {
    if (++n % 40 === 0) yield; if (osie < 2 || gora - dol < 4) continue;
    const len = Math.hypot(bx - ax, bz - az), nx = (bz - az) / len, nz = -(bx - ax) / len, a = Math.atan2(nz, nx), mx = (ax + bx) / 2, mz = (az + bz) / 2; if (wBudynku(mx + nx * 3, mz + nz * 3)) continue;
    const os = j => { const f = 1 - (j + 0.5) / osie; return [ax + (bx - ax) * f, az + (bz - az) * f]; }, naZiemi = parter ? false : Math.abs(dol - ziemia) < 1.5, h = (gora - dol) / pietra; // tekstura biegnie od punktu b do a
    if (rodz === 0) {
      if (!lekko) for (const f of [0.012, 0.988]) put('rura', mat4(ax + (bx - ax) * f, dol - (parter ? 7.4 : 0), az + (bz - az) * f, -a, [1, gora - dol + (parter ? 7.4 : 0) - 0.8, 1]));
      if (osie > 2 && pietra > 1 && ziarno % 3 !== 1) { const s = osie > 6 ? [Math.floor(osie / 4), osie - 1 - Math.floor(osie / 4)] : [osie >> 1]; for (const j of s) for (let p = parter ? 0 : 1; p < pietra - (ziarno % 2); p++) { const [x, z] = os(j); const y = dol + p * h + 0.3; put('plyta', mat4(x, y, z, -a)); put(lekko ? 'loggiaL' : 'kraty', mat4(x, y, z, -a, lekko ? [0.85, 1, 0.7] : 1)); } }
    } else if (rodz === 1) {
      const c = PANEL[ziarno % PANEL.length]; for (let j = 0; j < osie; j++) if ((o + j) % 4 === 2) for (let p = 0; p < pietra; p++) { const [x, z] = os(j); if (p === 0 && naZiemi) continue; if (p === 1 && !wolne(x, z)) continue; const y = dol + p * h + 0.35, m = mat4(x, y, z, -a); put('loggia', m, (p + (ziarno >> 3)) % 3 === 0 && ziarno % 2 ? '#f3f1ea' : c); if (!lekko) { put('porecz', m); if ((ziarno + p * 5 + j * 3) % 7 === 0) put('talerz', m); } }
      if (naZiemi && osie > 3) for (let j = 0; j < osie; j++) if ((o + j) % 8 === 0) { const [x, z] = os(j); if (!wolne(x, z)) continue; const m = mat4(x, dol, z, -a); put('klatka', m); put('drzwi', m, SKRZYDLA[(ziarno >> 2) % 5]); put('szybka', m); }
    } else if (rodz === 2 && naZiemi && len > 12 && ziarno % 1 === 0) {
      const j = [0, 1, 2, 3].find(j => j < osie && (o + j) % 4 === 3); if (j !== undefined) { const [x, z] = os(j), m = mat4(x, dol, z, -a); if (wolne(x, z)) { put('dom', m); put('dDrzwi', m, SKRZYDLA[ziarno % 5]); } }
    } else if (rodz === 3 && naZiemi && len > 26) for (let j = 1; j < osie - 1; j += 4) { const [x, z] = os(j); if (!wolne(x, z)) continue; const m = mat4(x, dol, z, -a); put('brama', m, BRAMY[ziarno % 4]); put('odboj', m); }
  }
  yield;
  for (const [x, y, z, pole, rodz, s] of dachy) { if (pole > 90) put('went', mat4(x, y, z, s % 6, 0.8 + s % 3 * 0.2)); if (rodz < 2 && !lekko && s % 2) put('antena', mat4(x + 1.8, y, z + 1.5, s)); }
  const M = { rura: 'blacha', plyta: 'jasny', kraty: 'krata', loggia: 'kolor', loggiaL: 'zelazo', porecz: 'blacha', klatka: 'blacha', drzwi: 'kolor', szybka: 'szklo', dom: 'jasny', dDrzwi: 'kolor', brama: 'zaluzja', odboj: 'zelazo', went: 'blacha', antena: 'zelazo', talerz: 'jasny' };
  yield;
  // Grupy po ok. 165 m: drobiazgi tylko z bliska, reszta znika dopiero w oddali
  const DUZE = ['loggia', 'plyta', 'klatka', 'dom', 'went', 'brama'], W = 1000 / 3, G = new Map();
  for (const [q, l] of Object.entries(L)) l.forEach((m, i) => { const x = Math.max(0, Math.min(2, Math.floor((m.elements[12] - t.ox) / W))), z = Math.max(0, Math.min(2, Math.floor((m.elements[14] - t.oz) / W))), id = x * 3 + z; if (!G.has(id)) G.set(id, {}); const o = G.get(id)[q] ??= [[], []]; o[0].push(m); if (K[q]) o[1].push(K[q][i]); });
  for (const [id, o] of G) {
    const g = new THREE.Group(), near = new THREE.Group(), far = new THREE.Group(); g.position.copy(parent.position); g.add(near, far); near.visible = false;
    for (const [q, [l, c]] of Object.entries(o)) { const duze = DUZE.includes(q); many(k[q === 'loggiaL' ? 'loggia' : q], k[M[q]], l, { parent: duze ? g : near, colors: c.length ? c : undefined, cast: duze && q !== 'brama' }); }
    g.userData = { at: [t.ox + (Math.floor(id / 3) + 0.5) * W, t.oz + (id % 3 + 0.5) * W, W / 2], near, far, close: 110, lim: 520 }; root.add(g); cells.push(g); yield;
  }
}
