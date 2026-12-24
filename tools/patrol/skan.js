// Patrol, część w przeglądarce: składa kafel tak samo jak gra i szuka brył, które nie łączą się z ziemią. Robi też zdjęcia zgłoszeń.
import * as THREE from 'three';
import { FREE } from '../../js/tracks.js';
import { createView } from '../../js/view.js';
import { buildWorld } from '../../js/world3d.js';
import { TILE, height, inBuilding, loadDrzewa, loadParkingi, loadPlace, loadTerrain, loadThings, roof, setExtra } from '../../js/miasto.js';
import { loadZnaki, signCircles } from '../../js/pojazdy.js';
import { loadRuch } from '../../js/ruch.js';
import { loadSklepy, shopWalls } from '../../js/sklepy.js';
import { loadMeble, mebleWalls } from '../../js/meble-dane.js';
import { loadPodworka, podworkaWalls } from '../../js/podworka-dane.js';
import { loadUnilever } from '../../js/unilever.js';

const E = 0.5, NX = 2400, NY = 640, W = NY / 32, PAD = 90, kol = new Int32Array(NX * NX), grunt = new Float32Array(NX * NX); // kolumny pionowe: numer w tablicy bitów
let bity = new Uint32Array(W * 600000);
let swiat, widok, nazwy;

export async function start() {
  await Promise.all([loadTerrain(), loadThings(), loadZnaki(), loadRuch(), loadSklepy(), loadMeble(), loadPodworka(), loadParkingi(), loadPlace(), loadDrzewa(), loadUnilever()]);
  setExtra(k => [...signCircles(k), ...shopWalls(k), ...mebleWalls(k), ...podworkaWalls(k)]);
  widok = createView(document.getElementById('view')); swiat = buildWorld(FREE, widok.renderer, { pora: 'dzien' });
  nazwy = new Map(); const idz = (o, n, d) => { if (!o || typeof o !== 'object' || d > 4) return; if (o.isMaterial || o.isBufferGeometry) { if (!nazwy.has(o)) nazwy.set(o, n); return; } if (o.isObject3D || o.isTexture) return; for (const [k, v] of o instanceof Map ? o : Object.entries(o)) idz(v, n ? `${n}.${k}` : k, d + 1); }; idz(swiat.kit, '', 0);
}
const nazwa = o => { const m = Array.isArray(o.material) ? o.material[0] : o.material, a = nazwy.get(o.geometry), b = nazwy.get(m); return a && b ? `${a} / ${b}` : a ?? b ?? `inne #${m.color?.getHexString() ?? '?'}${m.map ? ' z obrazkiem' : ''} (${o.geometry.type}, ${o.geometry.attributes.position.count})`; };

async function kafel(i, j) { const k = `${i}_${j}`; await swiat.ready([[(i + 0.5) * TILE, (j + 0.5) * TILE]], 1); return swiat.kafle.get(k); }

/** Punkty co ok. 0,4 na powierzchni trójkątów; g w swoim układzie, przeskalowane przez s. */
const cache = new WeakMap();
function probki(g, s) {
  const id = s.map(v => v.toFixed(2)).join(); let m = cache.get(g); if (!m) cache.set(g, m = new Map()); if (m.has(id)) return m.get(id);
  const p = g.attributes.position, ix = g.index, n = Math.min(ix ? ix.count : p.count, g.drawRange.count), seen = new Set(), out = [];
  for (let t = 0; t + 2 < n; t += 3) { const v = [0, 1, 2].map(q => { const i = ix ? ix.getX(t + q) : t + q; return [p.getX(i) * s[0], p.getY(i) * s[1], p.getZ(i) * s[2]]; }), L = Math.max(Math.hypot(v[0][0] - v[1][0], v[0][1] - v[1][1], v[0][2] - v[1][2]), Math.hypot(v[1][0] - v[2][0], v[1][1] - v[2][1], v[1][2] - v[2][2]), Math.hypot(v[0][0] - v[2][0], v[0][1] - v[2][1], v[0][2] - v[2][2])); if (!(L > 1e-6) || L > 600) continue;
    const k = Math.max(1, Math.ceil(L / 0.4)); for (let a = 0; a <= k; a++) for (let b = 0; b <= k - a; b++) { const u = a / k, w = b / k, r = 1 - u - w, x = v[0][0] * r + v[1][0] * u + v[2][0] * w, y = v[0][1] * r + v[1][1] * u + v[2][1] * w, z = v[0][2] * r + v[1][2] * u + v[2][2] * w, q = `${Math.round(x / 0.35)},${Math.round(y / 0.35)},${Math.round(z / 0.35)}`; if (!seen.has(q)) { seen.add(q); out.push(x / s[0], y / s[1], z / s[2]); } } }
  const f = new Float32Array(out); m.set(id, f); return f;
}

/** Szuka wiszących brył w prostokącie [x0, x1, z0, z1]. korzenie: grupy kafli. Bryły zamienia na słupki sześcianów po 25 cm i łączy sąsiednie; zostają te, od których nie da się dojść do ziemi. */
function szukaj(korzenie, x0, x1, z0, z1) {
  kol.fill(0); grunt.fill(NaN); let kolumn = 0; const X0 = x0 - PAD, Z0 = z0 - PAD, uzyte = []; let dno = 1e9; for (let x = x0; x <= x1; x += 25) for (let z = z0; z <= z1; z += 25) dno = Math.min(dno, height(x, z)); const Y0 = dno - 20;
  const g0 = c => { let v = grunt[c]; if (v !== v) v = grunt[c] = height(X0 + ((c / NX | 0) + 0.5) * E, Z0 + (c % NX + 0.5) * E); return v; };
  let co = null, zrodlo = 0; // co: drugi przebieg pyta, z czego jest wisząca bryła
  const put = (x, y, z) => { const i = (x - X0) / E | 0, k = (z - Z0) / E | 0, j = (y - Y0) / E | 0; if (i < 1 || k < 1 || j < 1 || i >= NX - 1 || k >= NX - 1 || j >= NY) return; if (co) { co(i * NX + k, j, zrodlo); return; }
    const c = i * NX + k; let n = kol[c]; if (!n) { n = kol[c] = ++kolumn; uzyte.push(c); if ((n + 1) * W > bity.length) { const v = new Uint32Array(bity.length * 1.6 + W | 0); v.set(bity); bity = v; } bity.fill(0, n * W, n * W + W); } bity[n * W + (j >> 5)] |= 1 << (j & 31); };
  const box = new THREE.Box3(), M = new THREE.Matrix4(), bb = new THREE.Box3(), oOb = new Map(), src = [], siatki = [];
  const idz = o => { if (o.isMesh && o.geometry?.attributes.position && !o.isSkinnedMesh) { const m = Array.isArray(o.material) ? o.material[0] : o.material; if (m && !(m.transparent && m.opacity < 0.9) && m.depthWrite !== false) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); siatki.push(o); } } for (const c of o.children) if (c !== o.userData.far) idz(c); }; korzenie.forEach(idz);
  const poza = b => b.max.x < X0 || b.min.x > x1 + PAD || b.max.z < Z0 || b.min.z > z1 + PAD;
  const trojkaty = (o, s, filtr) => { const g = o.geometry, p = g.attributes.position.array, ix = g.index?.array, n = ix ? ix.length : g.attributes.position.count, e = o.matrixWorld.elements, st = g.attributes.position.itemSize; zrodlo = s; if (g.attributes.position.isInterleavedBufferAttribute) return;
    for (let i = 0; i + 2 < n; i += 3) {
      const a = (ix ? ix[i] : i) * st, b = (ix ? ix[i + 1] : i + 1) * st, c = (ix ? ix[i + 2] : i + 2) * st; if (a === b || b === c || a === c) continue;
      const ax = e[0] * p[a] + e[4] * p[a + 1] + e[8] * p[a + 2] + e[12], ay = e[1] * p[a] + e[5] * p[a + 1] + e[9] * p[a + 2] + e[13], az = e[2] * p[a] + e[6] * p[a + 1] + e[10] * p[a + 2] + e[14], bx = e[0] * p[b] + e[4] * p[b + 1] + e[8] * p[b + 2] + e[12], by = e[1] * p[b] + e[5] * p[b + 1] + e[9] * p[b + 2] + e[13], bz = e[2] * p[b] + e[6] * p[b + 1] + e[10] * p[b + 2] + e[14], cx = e[0] * p[c] + e[4] * p[c + 1] + e[8] * p[c + 2] + e[12], cy = e[1] * p[c] + e[5] * p[c + 1] + e[9] * p[c + 2] + e[13], cz = e[2] * p[c] + e[6] * p[c + 1] + e[10] * p[c + 2] + e[14];
      const lx = Math.min(ax, bx, cx), hx = Math.max(ax, bx, cx), lz = Math.min(az, bz, cz), hz = Math.max(az, bz, cz); if (hx < X0 || lx > x1 + PAD || hz < Z0 || lz > z1 + PAD) continue; if (filtr && !filtr.some(f => hx > f.x - f.r[0] / 2 - 1 && lx < f.x + f.r[0] / 2 + 1 && hz > f.z - f.r[2] / 2 - 1 && lz < f.z + f.r[2] / 2 + 1)) continue;
      const l1 = Math.hypot(ax - bx, ay - by, az - bz), l2 = Math.hypot(bx - cx, by - cy, bz - cz), l3 = Math.hypot(ax - cx, ay - cy, az - cz), L = Math.max(l1, l2, l3); if (!(Math.min(l1, l2, l3) > 1e-5) || L > 1500) continue;
      if (L < 32 && ay < height(ax, az) + 0.3 && by < height(bx, bz) + 0.3 && cy < height(cx, cz) + 0.3) continue; // leży na ziemi
      // Wzdłuż boku AB idziemy co 0,45, a w poprzek tyle, ile ma szerokość w tym miejscu
      const K = Math.max(1, Math.ceil(Math.max(l1, l3) / 0.45)); for (let u = 0; u <= K; u++) { const f = u / K, px = ax + (bx - ax) * f, py = ay + (by - ay) * f, pz = az + (bz - az) * f, qx = ax + (cx - ax) * f, qy = ay + (cy - ay) * f, qz = az + (cz - az) * f, N = Math.max(1, Math.ceil(l2 * f / 0.45)); for (let v = 0; v <= N; v++) { const h = v / N; put(px + (qx - px) * h, py + (qy - py) * h, pz + (qz - pz) * h); } }
    } };
  const punkty = (c, f) => { const e = c.M.elements; zrodlo = c.s; for (let i = 0; i < f.length; i += 3) { const x = f[i], y = f[i + 1], z = f[i + 2]; put(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]); } };
  const zwykle = []; for (const o of siatki) { const s = src.push(o) - 1, g = o.geometry; if (!o.isInstancedMesh) { box.copy(g.boundingBox).applyMatrix4(o.matrixWorld); if (!poza(box)) { zwykle.push([o, s]); trojkaty(o, s); } continue; }
    for (let q = 0; q < o.count; q++) { o.getMatrixAt(q, M); const e = M.elements; if (!e[0] && !e[5] && !e[10] && !e[2]) continue; M.premultiply(o.matrixWorld); bb.copy(g.boundingBox).applyMatrix4(M); if (poza(bb) || !Number.isFinite(bb.min.y)) continue; const t = M.elements, id = `${t[12].toFixed(1)},${t[13].toFixed(1)},${t[14].toFixed(1)}`, r = { o, s, M: M.clone(), stoi: bb.min.y < Math.max(height(t[12], t[14]), height((bb.min.x + bb.max.x) / 2, (bb.min.z + bb.max.z) / 2)) + 0.7 }; oOb.has(id) ? oOb.get(id).push(r) : oOb.set(id, [r]); } }
  // Przedmioty z wielu części mają wspólny punkt zaczepienia (pień i korona, słup i lampa): wystarczy, że stoi jedna
  const P = new THREE.Vector3(), S = new THREE.Vector3(), Qq = new THREE.Quaternion(), stoja = [], luzne = []; let budzet = 6e5;
  for (const czesci of oOb.values()) { const stoi = czesci.some(c => c.stoi); for (const c of czesci) { c.M.decompose(P, Qq, S); const f = probki(c.o.geometry, [Math.abs(S.x) || 1, Math.abs(S.y) || 1, Math.abs(S.z) || 1]); const gb = c.o.geometry.boundingBox, slup = Math.min((gb.max.x - gb.min.x) * Math.abs(S.x), (gb.max.z - gb.min.z) * Math.abs(S.z)) < 3 && (gb.max.y - gb.min.y) * Math.abs(S.y) > 3; /* słupy trzymają tablice, więc liczą się zawsze */ if (stoi && !slup && (f.length > 9000 || (c.o.count > 400 && f.length > 900) || (budzet -= f.length / 3) < 0)) continue; punkty(c, f); (stoi ? stoja : luzne).push([c, f]); } }
  // Odcinki pionowe w kolumnach, potem łączenie z sąsiednimi kolumnami
  const pocz = new Int32Array(kolumn + 2), od = [], az = [], kolOd = []; for (let n = 1; n <= kolumn; n++) { pocz[n] = od.length; let s = -1; const b = n * W; for (let w = 0; w < W; w++) { const v = bity[b + w]; if (v === 0) { if (s >= 0) { od.push(s); az.push(w * 32 - 1); kolOd.push(uzyte[n - 1]); s = -1; } continue; } if (v === 0xffffffff) { if (s < 0) s = w * 32; continue; } for (let t = 0; t < 32; t++) if (v >>> t & 1) { if (s < 0) s = w * 32 + t; } else if (s >= 0) { od.push(s); az.push(w * 32 + t - 1); kolOd.push(uzyte[n - 1]); s = -1; } } if (s >= 0) { od.push(s); az.push(NY - 1); kolOd.push(uzyte[n - 1]); } } pocz[kolumn + 1] = od.length;
  const R = od.length, ojciec = new Int32Array(R + 1).map((_, i) => i), kto = a => { while (ojciec[a] !== a) a = ojciec[a] = ojciec[ojciec[a]]; return a; }, lacz = (a, b) => { a = kto(a); b = kto(b); if (a !== b) a > b ? ojciec[b] = a : ojciec[a] = b; }; // R to ziemia: największy numer zawsze wygrywa
  for (let n = 1; n <= kolumn; n++) { const c = uzyte[n - 1]; for (let r = pocz[n]; r < pocz[n + 1]; r++) if (Y0 + od[r] * E < g0(c) + 0.7) lacz(r, R); for (const d of [1, 2, NX - 1, NX, NX + 1, 2 * NX]) { const m = kol[c + d]; if (!m) continue; let a = pocz[n], b = pocz[m]; const A = pocz[n + 1], B = pocz[m + 1]; while (a < A && b < B) { if (od[a] <= az[b] + 1 && od[b] <= az[a] + 1) lacz(a, b); if (az[a] < az[b]) a++; else b++; } } }
  const odcinek = (c, j) => { const n = kol[c]; if (n) for (let r = pocz[n]; r < pocz[n + 1]; r++) if (j >= od[r] && j <= az[r]) return r; return -1; };
  co = (c, j) => { const r = odcinek(c, j); if (r >= 0) lacz(r, R); }; for (const [c, f] of stoja) punkty(c, f);
  const G = new Map(), ziemia = kto(R); for (let r = 0; r < R; r++) { const k = kto(r); if (k === ziemia) continue; const c = kolOd[r], i = c / NX | 0, l = c % NX; let g = G.get(k); if (!g) G.set(k, g = { n: 0, b: [i, i, od[r], az[r], l, l], z: new Map() }); const b = g.b; g.n += az[r] - od[r] + 1; if (i < b[0]) b[0] = i; if (i > b[1]) b[1] = i; if (l < b[4]) b[4] = l; if (l > b[5]) b[5] = l; if (od[r] < b[2]) b[2] = od[r]; if (az[r] > b[3]) b[3] = az[r]; }
  const out = []; for (const g of G.values()) { if (g.n < 4) continue; const { n, b } = g, X = X0 + (b[0] + b[1] + 1) / 2 * E, Z = Z0 + (b[4] + b[5] + 1) / 2 * E; let nad = 1e9; for (const i of [b[0], b[1], (b[0] + b[1]) >> 1]) for (const k of [b[4], b[5], (b[4] + b[5]) >> 1]) nad = Math.min(nad, Y0 + b[2] * E - g0(i * NX + k)); g.f = { x: +X.toFixed(1), z: +Z.toFixed(1), y: +(Y0 + (b[2] + b[3] + 1) / 2 * E).toFixed(1), r: [(b[1] - b[0] + 1) * E, (b[3] - b[2] + 1) * E, (b[5] - b[4] + 1) * E], nad: +nad.toFixed(1), n }; out.push(g.f); }
  if (out.length) { co = (c, j, s) => { const r = odcinek(c, j); if (r < 0) return; const g = G.get(kto(r)); if (g) g.z.set(s, (g.z.get(s) ?? 0) + 1); }; for (const [o, s] of zwykle) trojkaty(o, s, out); for (const [c, f] of luzne) punkty(c, f); for (const g of G.values()) if (g.f) g.f.co = [...new Set([...g.z].sort((a, c) => c[1] - a[1]).slice(0, 3).map(q => nazwa(src[q[0]])))]; }
  return { out, ile: R };
}
export async function skanuj(klucz) {
  const [i, j] = klucz.split('_').map(Number), t0 = performance.now(), t = await kafel(i, j); if (!t?.root) return { klucz, blad: 'kafel się nie wczytał' };
  const x0 = i * TILE, z0 = j * TILE, x1 = x0 + TILE, z1 = z0 + TILE, t1 = performance.now(), { out, ile } = szukaj([t.root], x0, x1, z0, z1), t2 = performance.now(), dobre = [];
  const brzeg = f => f.x - f.r[0] / 2 < x0 + 2 || f.x + f.r[0] / 2 > x1 - 2 || f.z - f.r[2] / 2 < z0 + 2 || f.z + f.r[2] / 2 > z1 - 2, skraj = out.filter(brzeg); dobre.push(...out.filter(f => !brzeg(f)));
  if (skraj.length) { // przy granicy podpora bywa na sąsiednim kaflu
    const S = new Map([[klucz, t]]); for (const f of skraj) for (const a of [-1, 1]) for (const b of [-1, 1]) { const p = Math.floor((f.x + a * (f.r[0] / 2 + 4)) / TILE), q = Math.floor((f.z + b * (f.r[2] / 2 + 4)) / TILE), k = `${p}_${q}`; if (!S.has(k)) { const s = await kafel(p, q); if (s?.root) S.set(k, s); } }
    const w = szukaj([...S.values()].map(s => s.root), x0, x1, z0, z1).out; for (const f of skraj) if (w.some(g => Math.hypot(g.x - f.x, g.z - f.z) < 2 && Math.abs(g.y - f.y) < 2)) dobre.push(f);
  }
  for (const [k, s] of [...swiat.kafle]) { const [a, b] = k.split('_').map(Number); if (Math.abs(a - i) > 1 || b < j || b > j + 1) swiat.zwolnij(k, s); }
  return { klucz, zle: dobre, ile, budowa: Math.round(t1 - t0), skan: Math.round(t2 - t1) };
}
/** Zdjęcie miejsca z czerwoną ramką. f: { x, y, z, r: [dx, dy, dz], a?, auto? } */
export async function zdjecie(f) {
  const pts = [[f.x, f.z]]; await swiat.ready(pts, 330); for (const [k, s] of [...swiat.kafle]) if (Math.hypot(s.x - f.x, s.z - f.z) > 1700) swiat.zwolnij(k, s);
  for (const s of swiat.kafle.values()) for (const c of s.root?.userData.cells ?? []) { const [x, z, r] = c.userData.at, d = Math.hypot(x - f.x, z - f.z) - r; c.visible = d < 500; const n = c.userData.near, l = c.userData.far; if (n) { n.visible = d < 140; l.visible = !n.visible; } } for (const s of swiat.kafle.values()) for (const q of s.drobne ?? []) q.o.layers.mask = q.m;
  const wiel = Math.max(...f.r), R = Math.max(f.auto ? 24 : 13, Math.min(120, wiel * 1.9 + 7)), cam = new THREE.PerspectiveCamera(50, 16 / 9, 0.3, 2600); cam.layers.enable(1); let best = null;
  for (let q = 0; q < 16; q++) for (const w of [0.25, 0.6, 1.1]) { const a = q * Math.PI / 8, x = f.x + Math.cos(a) * R, z = f.z + Math.sin(a) * R, y = Math.max(height(x, z) + 2.5, f.y + R * w); let k = w * 1.2; for (let u = 0.1; u <= 1; u += 0.1) { const X = f.x + (x - f.x) * u, Z = f.z + (z - f.z) * u, Y = f.y + (y - f.y) * u; if (u * R > wiel * 0.6 + 1 && (roof(X, Z) ?? -1e9) > Y - 0.5) k += 5; if (Y < height(X, Z) + 0.3) k += 3; } if (!best || k < best.k) best = { k, x, y, z }; }
  cam.position.set(best.x, best.y, best.z); cam.lookAt(f.x, f.y, f.z); cam.updateMatrixWorld(); const znaki = []; const kolor = new THREE.LineBasicMaterial({ color: new THREE.Color(8, 0.1, 0.1), depthTest: false });
  const ram = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(...f.r.map(v => v + 0.5))), kolor); ram.position.set(f.x, f.y, f.z); ram.rotation.y = -(f.a ?? 0); ram.renderOrder = 99; znaki.push(ram); if (f.linia) { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(f.linia.map(([x, z]) => new THREE.Vector3(x, (f.most ?? height(x, z)) + 0.5, z))), kolor); l.renderOrder = 99; znaki.push(l); } znaki.forEach(z => swiat.scene.add(z)); swiat.scene.updateMatrixWorld();
  let url = ''; for (let q = 0; q < 2; q++) { widok.render(swiat.scene, [cam], swiat.theme.exposure, () => swiat.focus(cam)); url = document.getElementById('view').toDataURL('image/jpeg', 0.8); } znaki.forEach(z => { swiat.scene.remove(z); z.geometry.dispose(); }); kolor.dispose(); return url;
}
Object.assign(window, { patrol: { start, skanuj, zdjecie } }); document.title = 'Patrol gotowy';
