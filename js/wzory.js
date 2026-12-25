// Szczegóły nadwozi wzorowanych na prawdziwych typach aut (bez marek i znaków). Układ jak w nadwozia.js: przód w +x, 1 jednostka = 0,5 m.
import * as THREE from 'three';

/* Każdy wzór może mieć: spec (kształt), przod/tyl/gora (rysunek na obrazku nadwozia), dodatki (wystające części: [bryła, rodzaj materiału]) i felga. */
export const bryla = (pts, d, r = 0.015) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), { depth: d - 2 * r, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelOffset: -r, bevelSegments: 2, curveSegments: 10 }).translate(0, 0, r - d / 2);
/** Pas blachy prowadzony po powierzchni auta: przekrój [w przód, w górę] ciągnięty po punktach [x, y, z]. */
export function listwa(pts, prof, zamknij = true) {
  const v = [], idx = [], n = prof.length, up = new THREE.Vector3(0, 1, 0), T = new THREE.Vector3(), N = new THREE.Vector3();
  pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; T.set(b[0] - a[0], 0, b[2] - a[2]).normalize(); N.crossVectors(T, up); for (const [o, h] of prof) v.push(p[0] + N.x * o, p[1] + h, p[2] + N.z * o); });
  for (let i = 0; i + 1 < pts.length; i++) for (let j = 0; j < (zamknij ? n : n - 1); j++) { const a = i * n + j, b = i * n + (j + 1) % n; idx.push(a, b, a + n, b, b + n, a + n); }
  if (zamknij) for (const [s, f] of [[0, 1], [(pts.length - 1) * n, 0]]) for (let j = 1; j + 1 < n; j++) f ? idx.push(s, s + j + 1, s + j) : idx.push(s, s + j, s + j + 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(v.length / 3 * 2), 2)); g.setIndex(idx); const q = g.toNonIndexed(); q.computeVertexNormals(); return q;
}
export const walec = (r0, r1, h, n) => new THREE.CylinderGeometry(r1, r0, h, n).rotateZ(-Math.PI / 2); // oś wzdłuż +x
export const rura = (r, gr, h, n) => new THREE.LatheGeometry([[r - gr, -h / 2], [r, -h / 2], [r, h / 2], [r - gr, h / 2], [r - gr, -h / 2]].map(q => new THREE.Vector2(...q)), n).rotateZ(-Math.PI / 2);

export const pud = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

/** Pędzle do obrazka nadwozia. Miejsca podaje się jako [s, wysokość]: s = 0 to narożnik, 1 środek przodu ('p') albo tyłu ('t'), ujemne zachodzi na bok. */
export function malarz(r) {
  const { g, m, Y } = r, na = (d, l) => l.map(([s, y]) => [d === 'p' ? r.front(s) : r.rear(s), Y(y)]), rgb = v => `rgb(${v.map(q => Math.round(q * 255)).join(',')})`;
  const R = { ...r, pole: (d, l, kolor, mat = r.PLAST) => r.fill(r.poly(na(d, l)), kolor, mat), linia: (d, l, w = 2.6) => r.seam(na(d, l), w),
    /** Świecąca kreska (lampa) albo zwykła: rysowana na obu obrazkach. */
    kreska(d, l, w, kolor, mat) { const p = na(d, l); for (const [q, c] of [[g, kolor], [m, rgb(mat)]]) { q.strokeStyle = c; q.lineWidth = w; q.lineJoin = q.lineCap = 'round'; q.beginPath(); p.forEach((v, i) => q[i ? 'lineTo' : 'moveTo'](...v)); q.stroke(); } },
    /** Wlot albo atrapa: czarne wnętrze, żeberka i ramka. */
    krata(d, l, { styl = 'poziom', rama = null, gruba = 4, zebra = '#4a4f55', co = 0.075 } = {}) {
      const p = na(d, l), xs = p.map(q => q[0]), ys = p.map(q => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), k = Y(0) - Y(co); R.pole(d, l, '#07080a'); g.save(); g.beginPath(); r.poly(p)(g); g.clip(); g.strokeStyle = zebra; g.lineWidth = 2.4; g.beginPath();
      if (styl === 'poziom') for (let y = y0 + k; y < y1; y += k) { g.moveTo(x0, y); g.lineTo(x1, y); } else if (styl === 'pion') for (let x = x1; x > x0; x -= k * 2.2) { g.moveTo(x, y0); g.lineTo(x, y1); } else for (let x = x0 - 200; x < x1 + 200; x += k * 1.6) { g.moveTo(x, y0); g.lineTo(x + (y1 - y0) * 1.8, y1); g.moveTo(x, y1); g.lineTo(x + (y1 - y0) * 1.8, y0); } g.stroke(); g.restore(); if (rama) R.kreska(d, [...l, l[0]], gruba, rama, rama === '#d3d7db' ? r.CHROM : r.PLAST);
    },
    /** Reflektor: ciemny klosz z odblaskiem, soczewki, światło dzienne i kierunkowskaz. */
    reflektor(l, { oczka = [], drl = [], mig = null, w = 5 }) {
      const p = na('p', l), ys = p.map(q => q[1]), a = Math.min(...ys), b = Math.max(...ys); R.pole('p', l, '#14171a', [0, 0.06, 0]); g.save(); g.beginPath(); r.poly(p)(g); g.clip(); const q = g.createLinearGradient(0, a, 0, b); q.addColorStop(0, '#7f8b94'); q.addColorStop(0.45, '#333a40'); q.addColorStop(1, '#15181b'); g.fillStyle = q; g.fillRect(r.front(-1.2), a, 900, b - a); g.restore();
      for (const [s, y, o] of oczka) { const x = r.front(s), h = Y(y); r.fill(c => c.ellipse(x, h, o * 1.2, o, 0, 0, 7), '#0a0c0e'); r.fill(c => c.ellipse(x, h, o * 0.95, o * 0.8, 0, 0, 7), '#e4edf3', r.HEAD); }
      for (const k of drl) R.kreska('p', k, w, '#f7fbff', [0, 0.08, 0.5]); if (mig) R.kreska('p', mig, w, '#c9853a', [0, 1, 0]);
    },
    /** Tylna lampa: ciemnoczerwony klosz, świecące paski, kierunkowskaz i cofania. */
    lampaT(l, { paski = [], mig = null, cof = null, w = 6 }) { R.pole('t', l, '#54080b', [0, 0.1, 0]); for (const k of paski) R.kreska('t', k, w, '#ff3a30', r.TAILL); if (mig) R.kreska('t', mig, w * 1.2, '#a85a1a', [0, 1, 0]); if (cof) R.kreska('t', cof, w * 1.2, '#dfe3e6', [0, 0.1, 0]); },
    /** Zwykła maska i podszybie. */
    maska(z0 = 0.72, z1 = 0.6, konce = 0.5) { r.seam([[r.tx(r.c1 - 0.05), r.ty(z0)], [r.tx(r.F.H - 1.2), r.ty(z1)], [r.tx(r.F.H - konce - 0.12), r.ty(z1 * 0.7)], [r.tx(r.F.H - konce), r.ty(0)]], 1.2); r.fill(r.box(r.tx(r.c1 - 0.6), r.ty(0.8), r.tx(r.c1 + 0.06), r.ty(-0.3)), '#0d0e10', r.PLAST); },
    klapa(x, z = 0.7) { r.seam([[r.tx(r.c0 + 0.08), r.ty(z)], [r.tx(x), r.ty(z)], [r.tx(x), r.ty(0)]], 1.1); }, };
  return R;
}

/** Części wystające z nadwozia, wspólne dla wszystkich wzorów. lo: wersja dla ruchu ulicznego, bez drobiazgów. */
export function czesci({ na, F, S, lo, fl }) {
  const lista = [], put = (g, k) => lista.push([g, k]), n = lo ? 10 : 22, oba = f => { for (const e of [1, -1]) f(e); };
  /** Ustawia bryłę zbudowaną wzdłuż +x tak, żeby wychodziła z blachy w kierunku N. */
  const osadz = (g, P, N, e) => { const x = new THREE.Vector3(...N).normalize(), y = new THREE.Vector3(0, 1, 0).addScaledVector(x, -x.y).normalize(), z = new THREE.Vector3().crossVectors(x, y); g.applyMatrix4(new THREE.Matrix4().makeBasis(x, y, z).setPosition(...P)); if (e < 0) { g.scale(1, 1, -1); const i = g.index; if (i) for (let j = 0; j < i.count; j += 3) { const a = i.getX(j); i.setX(j, i.getX(j + 1)); i.setX(j + 1, a); } } return g; };
  const obrys = (y, q0, q1, m, wys) => Array.from({ length: m + 1 }, (_, i) => { const w = na(q0 + (q1 - q0) * i / m, Array.isArray(y) ? y[0] + (y[1] - y[0]) * i / m : y); return [w.p[0] + w.n[0] * wys, w.p[1], w.p[2] + w.n[2] * wys]; }), odbij = l => l.map(([x, y, z]) => [x, y, -z]).reverse();
  const C = { na, F, S, lo, fl, lista, put, oba, osadz,
    /** Listwa po blasze od q0 do q1 na wysokości y (albo skośnie [y0, y1]); q = 1 łączy ją przez środek przodu, 0 przez środek tyłu. */
    pas(y, q0, q1, h, k, gr = 0.03, m = lo ? 4 : 10) { const prof = [[-0.03, -h], [gr, -h], [gr, h], [-0.03, h]], a = obrys(y, q0, q1, m, 0); if (q1 === 1) put(listwa([...a, ...odbij(a).slice(1)], prof), k); else if (q0 === 0) put(listwa([...odbij(a), ...a.slice(1)], prof), k); else { put(listwa(a, prof), k); put(listwa(odbij(a), prof), k); } },
    /** Okrągły reflektor. garnek: długość lakierowanej osłony za lampą, soczewki: 1 albo 4. */
    okragla(q, y, R, { N = null, w = [0, 0, 0], garnek = 0, soczewki = 1, rant = 'paint', ring = true } = {}) {
      const H = na(q, y), P = H.p.map((v, i) => v + w[i]), K = N ?? H.n; oba(e => { const o = (g, k) => put(osadz(g, P, K, e), k); o(new THREE.TorusGeometry(R, R * 0.13, lo ? 4 : 7, n).rotateY(Math.PI / 2).scale(1.4, 1.05, 1), rant); o(walec(R, R, 0.04, n).scale(1, 1.05, 1).translate(-0.02, 0, 0), 'czarny'); if (garnek) o(new THREE.SphereGeometry(R * 1.05, lo ? 8 : 16, lo ? 5 : 8, 0, Math.PI, 0, Math.PI).rotateY(-Math.PI / 2).scale(garnek, 1.05, 1), 'paint');
        if (lo) return o(walec(R * 0.8, R * 0.8, 0.03, 8).translate(0.02, 0, 0), 'lampa'); if (ring) o(rura(R * 0.93, R * 0.12, 0.03, n).scale(1, 1.05, 1).translate(0.022, 0, 0), 'lampa');
        for (const [a, b] of soczewki === 4 ? [[1, 1], [1, -1], [-1, 1], [-1, -1]] : [[0, 0]]) { const r = soczewki === 4 ? R * 0.27 : R * 0.62; o(rura(r * 1.25, r * 0.25, 0.05, 12).translate(0.03, a * R * 0.42, b * R * 0.38), 'chrom'); o(new THREE.SphereGeometry(r, 12, 5).scale(0.4, 1, 1).translate(0.02, a * R * 0.42, b * R * 0.38), 'lampa'); } });
    },
    soczewka(q, y, r, k = 'lampa') { if (lo) return; const H = na(q, y); oba(e => { put(osadz(rura(r * 1.25, r * 0.22, 0.05, 14).translate(0.01, 0, 0), H.p, H.n, e), 'chrom'); put(osadz(new THREE.SphereGeometry(r, 12, 5).scale(0.35, 1, 1), H.p, H.n, e), k); }); },
    spliter(y, q) { put(listwa((a => [...a, ...odbij(a).slice(1)])(obrys(y, q, 1, lo ? 5 : 12, 0.012)), [[-0.08, -0.03], [0.1, -0.03], [0.1, 0], [-0.08, 0.02]]), 'czarny'); },
    progi(k = 'czarny', gr = 0.07) { const Q = Array.from({ length: 9 }, (_, i) => { const x = S.wheels[0] + F.R + 0.05 + (S.wheels[1] - S.wheels[0] - 2 * F.R - 0.1) * i / 8, w = na(F.q(x), fl + 0.1); return [w.p[0], w.p[1] - 0.04, w.p[2] + 0.02]; }), p = [[-0.1, -0.05], [gr, -0.05], [gr, -0.01], [-0.02, 0.06], [-0.1, 0.06]]; put(listwa(Q, p), k); put(listwa(odbij(Q), p), k); },
    /** Rura pod progiem do wsiadania. */
    stopnie(k = 'czarny') { oba(e => put(new THREE.CylinderGeometry(0.075, 0.075, S.wheels[1] - S.wheels[0] - F.R * 2 - 0.1, lo ? 6 : 10).rotateZ(Math.PI / 2).translate((S.wheels[0] + S.wheels[1]) / 2, fl - 0.02, e * (S.w + 0.1)), k)); },
    klamki(xs = S.jedneDrzwi ? [S.doors[1] + 0.38] : [S.doors[1] + 0.38, S.doors[2] + 0.56], k = 'paint', dy = 0.262) { if (!lo) for (const x of xs) oba(e => { const w = na(F.q(x), F.belt(x) - dy); put(bryla([[-0.23, -0.028], [0.23, -0.028], [0.23, 0.028], [-0.23, 0.028]], 0.05, 0.014).translate(w.p[0], w.p[1], e * (w.p[2] + 0.03)), k); }); },
    /** Poszerzenia nadkoli wystające z blachy. */
    nadkola(szer = 0.1, k = 'czarny', gr = 0.1) { for (const x of S.wheels) oba(e => { const s = new THREE.Shape(), r = F.R; s.absarc(0, 0, r + gr, -0.12, Math.PI + 0.12, false); s.absarc(0, 0, r - 0.02, Math.PI + 0.12, -0.12, true); const z = na(F.q(x), S.r + r + 0.03).p[2]; put(new THREE.ExtrudeGeometry(s, { depth: 0.16 + szer, bevelEnabled: false, curveSegments: lo ? 6 : 16 }).translate(x, S.r, e > 0 ? z - 0.16 : -z - szer), k); }); },
    wycieraczki() { if (lo) return; const A = F.cab(1, 0.03), B = F.cab(1, 0.42), T = new THREE.Vector3(B[0] - A[0], B[1] - A[1], 0).normalize(); for (const [z, d] of [[-S.w * 0.5, 0.8], [S.w * 0.03, 0.78]]) { const a = new THREE.Vector3(A[0] - 0.02, A[1] + 0.05, z), b = a.clone().addScaledVector(T, 0.26).add(new THREE.Vector3(0.0, 0, d)), t = b.clone().sub(a), l = t.length(); put(new THREE.CylinderGeometry(0.014, 0.018, l, 5).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), t.normalize())).translate((a.x + b.x) / 2 + 0.03, (a.y + b.y) / 2 + 0.02, (a.z + b.z) / 2), 'czarny'); } },
    wydech(zs, y, r, strony = 2) { const x = na(0, Math.max(y, fl + 0.06)).p[0]; for (const e of strony === 2 ? [1, -1] : [1]) for (const z of zs) { put(rura(r, r * 0.18, 0.42, lo ? 7 : 14).translate(x + 0.17, y, e * z), 'chrom'); put(walec(r * 0.8, r * 0.8, 0.02, lo ? 7 : 14).translate(x + 0.02, y, e * z), 'czarny'); } },
    /** Daszek nad tylną szybą z trzecim światłem stop. */
    daszek(dl = 0.45, k = 'paint', szer = 0.5) { const x = S.cab[1], y = S.top - 0.04; put(bryla([[x + 0.25, y + 0.04], [x - dl, y - 0.02], [x - dl, y - 0.07], [x + 0.1, y - 0.12]], S.w * szer * 2, 0.02), k); put(pud(0.02, 0.035, 0.6, x - dl - 0.015, y - 0.045, 0), 'stop'); },
    relingi(k = 'chrom', x0 = S.cab[1] + 0.1, x1 = S.cab[2] - 0.1) { const z = S.w * (S.wb ?? 0.875) * 0.7, y = S.top + 0.08; oba(e => { put(pud(x1 - x0, 0.045, 0.06, (x0 + x1) / 2, y, e * z), k); if (!lo) for (const x of [x0 + 0.06, (x0 + x1) / 2, x1 - 0.06]) put(pud(0.12, 0.12, 0.05, x, y - 0.06, e * z), k); }); },
    pret(a, b, r, k) { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length(); put(new THREE.CylinderGeometry(r, r, l, lo ? 5 : 8).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(...A.addScaledVector(d, l / 2).toArray()), k); },
    antena(x = S.cab[1] + 0.35, k = 'paint') { if (!lo) put(bryla([[-0.16, 0], [0.14, 0], [-0.1, 0.13], [-0.15, 0.13]], 0.05, 0.01).translate(x, S.top + 0.07, 0), k); },
    halogen(x, y, z, r, k = 'lampa') { put(walec(r * 0.7, r, 0.12, lo ? 7 : 14).translate(x, y, z), 'czarny'); put(new THREE.SphereGeometry(r * 0.86, lo ? 7 : 12, 4).scale(0.3, 1, 1).translate(x + 0.055, y, z), k); },
  }; return C;
}

/** Coupé z silnikiem z tyłu: okrągłe lampy na wysokich błotnikach, szerokie tylne biodra, opadający dach, listwa świetlna przez cały tył. */
const sport = {
  spec: {
    len: 9, w: 1.8, r: 0.7, up: -0.1, wheels: [-2.35, 2.62], top: 2.5, cab: [-4.05, -0.75, 0.42, 2.12],
    belt: [[-4.5, 1.5], [-4.1, 1.68], [-3.2, 1.84], [-2.3, 1.88], [-1, 1.74], [0.6, 1.66], [1.8, 1.66], [2.7, 1.68], [3.3, 1.64], [3.8, 1.48], [4.2, 1.2], [4.5, 0.98]],
    roof: [[-3.9, 1.8], [-1.9, 2.36], [-0.7, 2.56], [0.4, 2.5], [2, 1.66]], posts: [-0.68], doors: [1.62, -0.95, -1.9], jedneDrzwi: true, koniec: [-2.3, -0.8], tylSzyba: 0.4,
    szer: [[-4.5, 0], [-3.4, 0.09], [-2.35, 0.15], [-1.3, 0.05], [0, -0.02], [1.4, 0], [2.62, 0.06], [3.6, 0.03], [4.5, 0]],
    garb: [[-4.5, 0.05], [-2, 0.09], [1.6, 0.06], [2.4, -0.06], [3.3, -0.17], [3.9, -0.12], [4.4, 0.02]],
    nos: [[0, 0.22], [0.1, 0.05], [0.24, 0], [0.42, 0], [0.6, 0.06], [0.78, 0.17], [0.92, 0.34], [1, 0.52]], ogon: [[0, 0.42], [0.12, 0.2], [0.3, 0.04], [0.48, 0], [0.62, 0.02], [0.85, 0.12], [0.94, 0.22], [1, 0.36]], rogi: [1.05, 1.5],
  },
  przod({ g, fill, poly, box, front, Y, seam, fl, PLAST }) {
    const y0 = fl + 0.14, y1 = fl + 0.46; // wloty w zderzaku: środkowy i dwa boczne z listwami
    seam([[front(-0.35), Y(fl + 0.86)], [front(0.3), Y(fl + 0.66)], [front(1.05), Y(fl + 0.62)]], 2.6);
    for (const p of [[[0.7, y1 - 0.06], [1.05, y1 - 0.06], [1.05, y0], [0.68, y0]], [[0.3, y1 + 0.01], [0.62, y1 - 0.03], [0.6, y0], [0.36, y0]]]) { const P = p.map(([s, y]) => [front(s), Y(y)]); fill(poly(P), '#07080a', PLAST); g.save(); g.beginPath(); poly(P)(g); g.clip(); g.fillStyle = '#3a3e44'; for (let y = y0 + 0.05; y < y1; y += 0.085) g.fillRect(front(0), Y(y), front(1.05) - front(0), 2.2); g.restore(); }
    fill(box(front(0.06), Y(fl + 0.07), front(1.05), Y(fl - 0.02)), '#0c0d0f', PLAST);
  },
  tyl({ g, fill, poly, box, rear, Y, seam, fl, X, F, PLAST, TAILL, MIG }) {
    const y1 = fl + 1.0, y0 = fl + 0.84; // świetlna listwa na całą szerokość, zachodzi na błotnik
    fill(poly([[rear(1.05), Y(y1 - 0.01)], [rear(0.1), Y(y1 + 0.02)], [rear(-0.75), Y(y1 + 0.05)], [rear(-0.95), Y(y1 - 0.04)], [rear(-0.3), Y(y0 + 0.01)], [rear(0.2), Y(y0 - 0.06)], [rear(0.5), Y(y0 + 0.04)], [rear(1.05), Y(y0 + 0.05)]]), '#3f0709', [0, 0.12, 0]);
    fill(poly([[rear(1.05), Y(y1 - 0.045)], [rear(0.1), Y(y1 - 0.02)], [rear(-0.7), Y(y1 + 0.015)], [rear(-0.7), Y(y1 - 0.02)], [rear(0.1), Y(y1 - 0.06)], [rear(1.05), Y(y1 - 0.08)]]), '#ff3328', TAILL);
    fill(box(rear(0.42), Y(y0 + 0.07), rear(0.12), Y(y0 + 0.0), 3), '#e8453c', TAILL); fill(box(rear(0.08), Y(y0 + 0.08), rear(-0.28), Y(y0 + 0.02), 3), '#9a5118', MIG);
    seam([[X(F.xa + 0.35), Y(fl + 0.72)], [rear(0), Y(fl + 0.68)], [rear(1.05), Y(fl + 0.68)]], 2.6);
    fill(box(rear(1.05), Y(fl + 0.6), rear(0.62), Y(fl + 0.36), 5), 'rgba(0,0,0,.3)');
    fill(poly([[rear(1.05), Y(fl + 0.3)], [rear(0.3), Y(fl + 0.3)], [rear(0.02), Y(fl + 0.12)], [rear(-0.1), Y(fl - 0.05)], [rear(1.05), Y(fl - 0.05)]]), '#101113', PLAST);
    for (const s of [0.02, 0.1]) fill(box(rear(s + 0.05), Y(fl + 0.58), rear(s), Y(fl + 0.34), 3), '#08090a', PLAST);
  },
  gora({ fill, box, seam, tx, ty, F, c1, PLAST }) {
    seam([[tx(c1 - 0.02), ty(0.66)], [tx(3.2), ty(0.56)], [tx(F.H - 0.9), ty(0.4)], [tx(F.H - 0.62), ty(0)]], 1.2); fill(box(tx(c1 - 0.7), ty(0.8), tx(c1 + 0.04), ty(-0.3)), '#0d0e10', PLAST); fill(box(tx(-3.4), ty(0.72), tx(-1.5), ty(-0.3)), '#17181b', PLAST);
  },
  dodatki(C) {
    const { na, F, lo, fl, put, oba } = C; C.okragla(0.9, 1.36, 0.275, { N: [0.84, 0.46, 0.26], w: [-0.1, -0.03, -0.1], garnek: 2.4, soczewki: 4 }); C.pas(fl + 0.545, 0.902, 0.956, 0.018, 'lampa');
    C.spliter(fl + 0.05, 0.89); C.progi(); C.klamki([-0.62]); C.wycieraczki(); C.wydech([0.62, 0.86], fl + 0.24, 0.1);
    { const x = -4.02, y = F.belt(x) + F.garb(x) + 0.1, p = [[-0.4, 0.05], [-0.42, 0.02], [-0.1, -0.05], [0.24, -0.02], [0.24, 0.01], [-0.08, 0.01]]; put(bryla(p.map(([a, b]) => [x + a, y + b]), 2.44, 0.012), 'paint'); oba(e => put(pud(0.3, 0.2, 0.05, x + 0.05, y - 0.1, e * 0.75), 'czarny')); put(pud(0.02, 0.035, 0.7, x - 0.43, y + 0.035, 0), 'stop'); }
    if (!lo) { for (let i = 0; i < 9; i++) { const w = F.cab(0, 0.06 + i * 0.034); put(new THREE.BoxGeometry(0.075, 0.03, 1.5 - i * 0.02).rotateZ(-0.42).translate(w[0] + 0.03, w[1] + 0.035, 0), 'czarny'); } const xt = na(0, fl + 0.18).p[0]; for (const z of [-0.36, -0.12, 0.12, 0.36]) put(bryla([[xt + 0.02, fl], [xt + 0.6, fl], [xt + 0.5, fl + 0.26], [xt, fl + 0.26]], 0.025, 0.004).translate(0, 0, z), 'czarny'); }
  },
  lampy: { przod: [0.905, 1.36], migP: [0.9, 0.9], tyl: [0.06, 1.24], migT: [0.13, 1.24], cof: [0.05, 0.75], blask: 0.34 },
  felga: { ramion: 5, rozwidlenie: 0.2, wklesla: 0.05 },
};

/** Zadziorne coupé z lat 70.: prosty pas przedni w ciemnej wnęce, cztery okrągłe lampy, garb z wlotem na masce i pasy. */
const muscle = {
  spec: {
    len: 9.7, w: 1.9, r: 0.74, wheels: [-2.85, 3], top: 2.66, cab: [-3.95, -1.75, 0.05, 1.75], kant: 3.4, opona: 0.54,
    belt: [[-4.85, 1.78], [-4.5, 1.92], [-3.4, 2.02], [-2.6, 2.04], [-1.2, 1.86], [1, 1.84], [2.6, 1.86], [3.8, 1.8], [4.6, 1.72], [4.85, 1.66]], roof: [[-3.8, 2.05], [-2, 2.62], [-1, 2.74], [0, 2.68], [1.65, 1.9]], posts: [-1.35], doors: [1.4, -1.3, -2.4], jedneDrzwi: true, koniec: [-2.5, -1.75], tylSzyba: 0.12,
    szer: [[-4.85, 0], [-2.85, 0.1], [-1.2, -0.02], [1, -0.02], [3, 0.06], [4.85, 0]], garb: [[-4.8, 0.03], [-2, 0.08], [1.7, 0.08], [3, 0.1], [4.6, 0.05]],
    nos: [[0, 0.3], [0.14, 0.16], [0.3, 0.1], [0.42, 0], [0.55, 0.06], [0.9, 0.04], [0.97, 0.06], [1, 0.14]], ogon: [[0, 0.36], [0.14, 0.14], [0.34, 0], [0.5, 0.02], [0.9, 0.06], [1, 0.16]], rogi: [0.6, 0.6],
  },
  przod(R) { const { fl } = R; R.pole('p', [[-0.02, 1.62], [1.05, 1.6], [1.05, 1.16], [0.02, 1.16]], '#08090b'); R.krata('p', [[0.44, 1.56], [1.05, 1.55], [1.05, 1.2], [0.44, 1.2]], { styl: 'siatka', zebra: '#33383d' }); R.kreska('p', [[-0.02, 1.62], [1.05, 1.6]], 4, '#d3d7db', R.CHROM); R.linia('p', [[-0.6, 1.02], [1.05, 1.02]]); R.krata('p', [[0.3, fl + 0.36], [1.05, fl + 0.36], [1.05, fl + 0.12], [0.36, fl + 0.12]]); R.kreska('p', [[-0.75, 1.2], [-0.45, 1.2]], 10, '#d07a20', [0, 1, 0]); },
  tyl(R) { const { fl } = R; R.pole('t', [[-0.02, 1.62], [1.05, 1.62], [1.05, 1.26], [0.02, 1.26]], '#0a0a0c'); R.lampaT([[0.06, 1.58], [0.82, 1.58], [0.82, 1.3], [0.08, 1.3]], { paski: [[[0.12, 1.5], [0.42, 1.5]], [[0.12, 1.38], [0.42, 1.38]]], mig: [[0.52, 1.44], [0.62, 1.44]], cof: [[0.72, 1.44], [0.77, 1.44]], w: 12 }); R.linia('t', [[-0.6, 1.06], [1.05, 1.06]]); R.pole('t', [[0.1, fl + 0.24], [1.05, fl + 0.24], [1.05, fl - 0.05], [0, fl - 0.05]], '#101113'); },
  gora(R) { const { fill, box, tx, ty, F, S, PLAST } = R; R.maska(0.8, 0.8, 0.18); R.klapa(-F.H + 0.35, 0.74); for (const [a, b] of [[S.cab[3] + 0.05, F.H], [-F.H, S.cab[0] + 0.1]]) fill(box(tx(a), ty(0.34), tx(b), ty(0.1)), '#0c0d0f', PLAST); },
  dodatki(C) {
    const { fl, F, S, put, oba, lo } = C; for (const [q, r] of [[0.892, 0.17], [0.925, 0.15]]) C.okragla(q, 1.38, r, { N: [1, 0, 0], rant: 'chrom', soczewki: 1, ring: false, w: [0.02, 0, 0] });
    C.pas(1.06, 0.8, 1, 0.055, 'chrom', 0.09); C.pas(1.1, 0, 0.19, 0.055, 'chrom', 0.09); C.spliter(fl + 0.04, 0.88); C.progi('chrom', 0.05); C.klamki(undefined, 'chrom'); C.wycieraczki(); C.wydech([0.72, 0.92], fl + 0.05, 0.09);
    const y = F.belt(3) + F.garb(3); put(bryla([[2.2, y - 0.02], [3.35, y - 0.02], [3.35, y + 0.17], [2.2, y + 0.06]], 0.95, 0.04), 'paint'); put(pud(0.02, 0.12, 0.8, 3.36, y + 0.08, 0), 'czarny');
    for (const e of [-1, 1]) put(pud(1.9, 0.012, 0.3, -0.85, S.top + 0.068, e * 0.32), 'czarny'); const x = -F.H + 0.35, h = F.belt(x) + 0.06; put(bryla([[x - 0.28, h + 0.16], [x - 0.3, h + 0.12], [x + 0.4, h - 0.02], [x + 0.4, h + 0.02]], S.w * 1.7, 0.012), 'czarny'); if (!lo) oba(e => put(walec(0.1, 0.1, 0.03, 14).rotateY(Math.PI / 2).translate(-3.4, 1.72, e * (S.w + 0.04)), 'chrom'));
  },
  lampy: { przod: [0.905, 1.38], migP: [0.82, 1.2], tyl: [0.09, 1.44], migT: [0.06, 1.44], cof: [0.035, 1.44], blask: 0.34 }, felga: { ramion: 5, rozwidlenie: 0, szer: [0.13, 0.17], wklesla: 0.07 },
};

/** Limuzyna klasy średniej: szeroka niska atrapa połączona z wąskimi lampami, tylne światła w kształcie litery L. */
const sedan = {
  spec: { len: 9.4, w: 1.82, r: 0.69, wheels: [-2.8, 2.85], top: 2.8, cab: [-3.65, -1.7, 0.3, 2.3], tylSzyba: 0.03,
    belt: [[-4.7, 1.78], [-4.35, 1.95], [-3, 2.0], [0, 1.9], [1.9, 1.83], [3.2, 1.72], [4.1, 1.52], [4.7, 1.36]], roof: [[-3.35, 2.02], [-2, 2.72], [-0.9, 2.88], [0.3, 2.84], [2.05, 1.88]], posts: [-0.4], doors: [1.72, -0.4, -2.2],
    szer: [[-4.7, 0], [-2.8, 0.05], [-1, -0.01], [1, -0.01], [2.85, 0.05], [4.7, 0]], garb: [[-4.7, 0.05], [0, 0.09], [2.4, 0.07], [3.6, 0.07], [4.5, 0.05]] },
  przod(R) { const { fl } = R; R.linia('p', [[0.02, 1.28], [0.5, 1.25], [1.05, 1.25]]); R.krata('p', [[0.42, 1.2], [1.05, 1.2], [1.05, 0.94], [0.56, 0.93]], { rama: '#d3d7db', co: 0.06 }); R.reflektor([[-0.42, 1.4], [0.1, 1.25], [0.46, 1.18], [0.5, 1.03], [0.18, 1.02], [-0.1, 1.12]], { oczka: [[0.16, 1.13, 10], [0.34, 1.1, 10]], drl: [[[-0.32, 1.33], [0.02, 1.07], [0.46, 1.06]]], mig: [[-0.2, 1.33], [0.42, 1.18]] });
    R.krata('p', [[0.42, fl + 0.34], [1.05, fl + 0.34], [1.05, fl + 0.12], [0.36, fl + 0.12]]); R.pole('p', [[0.02, fl + 0.4], [0.26, fl + 0.36], [0.22, fl + 0.12], [0.04, fl + 0.16]], '#0b0c0e'); R.kreska('p', [[0.06, fl + 0.34], [0.14, fl + 0.18]], 5, '#f7fbff', [0, 0.08, 0.5]); },
  tyl(R) { const { fl } = R; R.lampaT([[0.56, 1.5], [0, 1.56], [-0.72, 1.62], [-0.62, 1.42], [-0.2, 1.36], [0.02, 1.16], [0.2, 1.18], [0.22, 1.36], [0.58, 1.4]], { paski: [[[0.52, 1.46], [0, 1.5], [-0.6, 1.55]], [[0.1, 1.24], [0.08, 1.38], [-0.45, 1.46]]], mig: [[0.24, 1.42], [0.36, 1.43]], cof: [[0.42, 1.43], [0.5, 1.44]], w: 5 }); R.linia('t', [[1.05, 1.02], [0.34, 1.02], [0.24, 1.2]]); R.linia('t', [[-0.8, 1.05], [0.3, 1.02]]); R.pole('t', [[1.05, fl + 0.3], [0.2, fl + 0.3], [0.05, fl], [1.05, fl - 0.05]], '#101113'); R.kreska('t', [[1.05, 1.36], [0.62, 1.38]], 4, '#d3d7db', R.CHROM); R.kreska('t', [[0.06, fl + 0.42], [0.24, fl + 0.4]], 5, '#a3151a', [0, 0.15, 0]); },
  gora(R) { R.maska(0.76, 0.62, 0.5); R.klapa(-R.F.H + 0.35); },
  dodatki(C) { const { fl } = C; if (C.lo) return; C.soczewka(0.8875, 1.12, 0.07); C.soczewka(0.912, 1.1, 0.07); C.pas(1.13, 0.955, 1, 0.014, 'chrom', 0.03); C.pas(1.05, 0.96, 1, 0.014, 'chrom', 0.03); C.spliter(fl + 0.05, 0.89); C.progi(); C.klamki(undefined, 'chrom'); C.wycieraczki(); C.wydech([1.02], fl + 0.16, 0.1); C.antena(-1.5); },
  lampy: { przod: [0.895, 1.12], migP: [0.86, 1.26], tyl: [0.1, 1.46], migT: [0.1, 1.42], cof: [0.075, 1.44], blask: 0.42 }, felga: { ramion: 5, rozwidlenie: 0.17, wklesla: 0.03 },
};

/** Usportowiony kompakt: wąska atrapa z czerwoną listwą, daszek nad szybą, dwa wydechy po bokach. */
const hatchback = {
  spec: { len: 8.3, w: 1.8, r: 0.68, wheels: [-2.55, 2.62], top: 2.84, cab: [-4.02, -3, 0.2, 2.2], opona: 0.48, tylSzyba: 0.16,
    belt: [[-4.15, 1.86], [-3.6, 1.98], [-2, 1.98], [0, 1.9], [1.8, 1.82], [2.9, 1.7], [3.7, 1.5], [4.15, 1.34]], roof: [[-4, 2], [-3.2, 2.76], [-1.8, 2.92], [0, 2.88], [1.95, 1.86]], posts: [-0.45, -2.3], doors: [1.6, -0.45, -1.95],
    szer: [[-4.15, 0], [-2.55, 0.08], [-1, 0], [1, 0], [2.62, 0.06], [4.15, 0]] },
  przod(R) { const { fl } = R; R.linia('p', [[0.02, 1.26], [1.05, 1.24]]); R.krata('p', [[0.44, 1.18], [1.05, 1.18], [1.05, 0.98], [0.46, 0.99]], { styl: 'siatka' }); R.kreska('p', [[0.44, 1.01], [1.05, 1.0]], 5, '#d01c1c', R.PLAST); R.reflektor([[-0.3, 1.32], [0.44, 1.2], [0.46, 0.98], [0.06, 0.98], [-0.1, 1.12]], { oczka: [[0.14, 1.09, 11], [0.33, 1.09, 11]], drl: [[[-0.2, 1.25], [0.03, 1.01], [0.42, 1.005]]], mig: [[-0.16, 1.27], [0.4, 1.18]] }); R.krata('p', [[0.2, fl + 0.38], [1.05, fl + 0.34], [1.05, fl + 0.08], [0.12, fl + 0.08]], { styl: 'siatka', co: 0.06 }); },
  tyl(R) { const { fl } = R; R.lampaT([[0.5, 1.56], [0, 1.62], [-0.5, 1.64], [-0.4, 1.34], [0, 1.24], [0.46, 1.28]], { paski: [[[0.44, 1.5], [0, 1.54], [-0.38, 1.57]], [[0.42, 1.34], [0, 1.31], [-0.3, 1.38]], [[-0.38, 1.57], [-0.3, 1.38]]], mig: [[-0.1, 1.44], [0.16, 1.43]], cof: [[0.26, 1.42], [0.38, 1.42]], w: 5 }); R.linia('t', [[1.05, 0.98], [0.3, 0.98], [0.3, 1.24]]); R.linia('t', [[0.42, 1.56], [0.44, 1.8]]); R.linia('t', [[-0.6, 1.0], [0.3, 0.98]]); R.pole('t', [[1.05, fl + 0.36], [0.3, fl + 0.36], [0.05, fl + 0.1], [0, fl], [1.05, fl - 0.05]], '#101113'); R.kreska('t', [[0.02, fl + 0.46], [0.2, fl + 0.45]], 5, '#a3151a', [0, 0.15, 0]); },
  gora(R) { R.maska(0.76, 0.62, 0.45); },
  dodatki(C) { const { fl } = C; C.daszek(0.42); if (C.lo) return; C.soczewka(0.885, 1.085, 0.075); C.soczewka(0.911, 1.085, 0.075); C.spliter(fl + 0.03, 0.88); C.progi(); C.klamki(); C.wycieraczki(); C.wydech([0.98], fl + 0.16, 0.12); C.antena(-2.6); },
  lampy: { przod: [0.898, 1.09], migP: [0.86, 1.2], tyl: [0.1, 1.44], migT: [0.135, 1.44], cof: [0.095, 1.42], blask: 0.42 }, felga: { ramion: 5, rozwidlenie: 0.24, szer: [0.07, 0.05], wklesla: 0.05, kolor: '#5d6268' },
};

/** Duże kombi: pionowe żeberka w chromowanej ramce, ostre lampy, relingi. Jeździ też jako radiowóz. */
const kombi = {
  spec: { len: 9.5, w: 1.84, r: 0.69, wheels: [-2.8, 2.9], top: 2.88, cab: [-4.6, -3.7, 0.35, 2.35], tylSzyba: 0.16,
    belt: [[-4.75, 1.86], [-4.1, 1.99], [-2, 1.99], [0, 1.92], [1.95, 1.85], [3.3, 1.72], [4.2, 1.54], [4.75, 1.4]], roof: [[-4.5, 2.02], [-3.9, 2.78], [-1.6, 2.95], [0.3, 2.9], [2.1, 1.88]], posts: [-0.35, -2.3], doors: [1.8, -0.35, -2.15],
    szer: [[-4.75, 0], [-2.8, 0.05], [-1, 0], [1, 0], [2.9, 0.05], [4.75, 0]] },
  przod(R) { const { fl } = R; R.linia('p', [[0.02, 1.34], [0.5, 1.31], [1.05, 1.34]]); R.krata('p', [[0.52, 1.25], [0.8, 1.27], [1.05, 1.29], [1.05, 0.9], [0.64, 0.9], [0.54, 1.0]], { styl: 'pion', rama: '#d3d7db', co: 0.05, zebra: '#6a7076' }); R.reflektor([[-0.34, 1.42], [0.48, 1.25], [0.5, 1.06], [0.3, 0.98], [0.02, 1.08]], { oczka: [[0.18, 1.16, 10], [0.36, 1.13, 10]], drl: [[[-0.2, 1.33], [0.05, 1.12], [0.3, 1.02], [0.47, 1.08]]], mig: [[-0.22, 1.36], [0.44, 1.23]] }); R.krata('p', [[0.24, fl + 0.32], [1.05, fl + 0.3], [1.05, fl + 0.1], [0.18, fl + 0.1]]); R.reflektor([[0.06, fl + 0.36], [0.2, fl + 0.34], [0.16, fl + 0.18], [0.06, fl + 0.2]], { oczka: [[0.13, fl + 0.27, 8]] }); },
  tyl(R) { const { fl } = R; R.lampaT([[0.5, 1.6], [0, 1.64], [-0.6, 1.68], [-0.36, 1.32], [0, 1.2], [0.2, 1.22], [0.24, 1.38], [0.52, 1.44]], { paski: [[[0.44, 1.54], [0, 1.57], [-0.45, 1.61]], [[0.12, 1.28], [0.1, 1.42], [-0.3, 1.48]]], mig: [[-0.14, 1.4], [0.02, 1.34]], cof: [[0.28, 1.47], [0.42, 1.48]], w: 5 }); R.linia('t', [[1.05, 1.0], [0.3, 1.0], [0.28, 1.24]]); R.linia('t', [[0.42, 1.6], [0.44, 1.84]]); R.linia('t', [[-0.7, 1.04], [0.3, 1.0]]); R.pole('t', [[1.05, fl + 0.28], [0.2, fl + 0.28], [0.05, fl], [1.05, fl - 0.05]], '#101113'); R.kreska('t', [[1.05, 1.4], [0.6, 1.41]], 4, '#d3d7db', R.CHROM); },
  gora(R) { R.maska(0.76, 0.62, 0.45); },
  dodatki(C) { const { fl } = C; C.relingi(); if (C.lo) return; C.daszek(0.3); C.soczewka(0.89, 1.155, 0.07); C.soczewka(0.914, 1.13, 0.07); C.spliter(fl + 0.05, 0.89); C.progi(); C.klamki(undefined, 'chrom'); C.wycieraczki(); C.wydech([1.0], fl + 0.16, 0.09, 1); C.antena(-3.2); },
  lampy: { przod: [0.9, 1.14], migP: [0.87, 1.3], tyl: [0.1, 1.54], migT: [0.14, 1.38], cof: [0.09, 1.47], blask: 0.42 }, felga: { ramion: 5, rozwidlenie: 0.15 },
};

/** Kanciasty duży SUV: pionowa atrapa, lampy z poziomą literą T, wysokie tylne światła przy słupkach. */
const suv = {
  spec: { len: 9.3, w: 1.94, r: 0.8, wheels: [-2.75, 2.85], up: 0.2, top: 3.4, cab: [-4.5, -3.85, 0.35, 2.05], kant: 3.3, clad: true, opona: 0.5, tylSzyba: 0.2, wb: 0.9,
    belt: [[-4.65, 2.2], [-4.2, 2.3], [-2, 2.32], [0, 2.26], [1.8, 2.22], [3.2, 2.14], [4.2, 2.0], [4.65, 1.88]], roof: [[-4.4, 2.32], [-3.95, 3.28], [-1.6, 3.5], [0.4, 3.42], [2, 2.24]], posts: [-0.35, -2.4], doors: [1.6, -0.35, -2.05],
    nos: [[0, 0.3], [0.1, 0.1], [0.25, 0], [0.5, 0.02], [0.85, 0.06], [0.95, 0.12], [1, 0.26]], rogi: [0.6, 0.9] },
  przod(R) { const { fl } = R; R.linia('p', [[0, 1.76], [1.05, 1.78]]); R.krata('p', [[0.5, 1.68], [1.05, 1.7], [1.05, 1.2], [0.56, 1.2], [0.48, 1.32]], { styl: 'pion', rama: '#d3d7db', co: 0.055, zebra: '#8a9096' }); R.reflektor([[-0.36, 1.72], [0.44, 1.66], [0.44, 1.4], [0, 1.4], [-0.3, 1.5]], { oczka: [[0.08, 1.46, 8], [0.3, 1.46, 8]], drl: [[[-0.3, 1.58], [0.42, 1.54]], [[0.06, 1.65], [0.06, 1.44]]], mig: [[-0.3, 1.67], [0.4, 1.62]], w: 6 }); R.krata('p', [[0.3, fl + 0.44], [1.05, fl + 0.44], [1.05, fl + 0.2], [0.36, fl + 0.2]]); R.pole('p', [[0.42, fl + 0.16], [1.05, fl + 0.16], [1.05, fl], [0.46, fl]], '#9aa0a6', [0, 0.35, 0]); R.pole('p', [[0.02, fl + 0.58], [0.2, fl + 0.56], [0.18, fl + 0.34], [0.04, fl + 0.36]], '#0b0c0e'); R.kreska('p', [[0.06, fl + 0.46], [0.15, fl + 0.46]], 7, '#dfe8ee', [0, 0.1, 0.4]); },
  tyl(R) { const { fl } = R; R.lampaT([[0.26, 2.16], [-0.2, 2.18], [-0.34, 1.86], [-0.2, 1.42], [0.34, 1.4], [0.36, 1.62], [0.24, 1.7]], { paski: [[[0.1, 2.1], [0.1, 1.72], [0.3, 1.54]], [[-0.14, 2.1], [-0.18, 1.8], [-0.1, 1.52]]], mig: [[0.0, 1.62], [0.14, 1.52]], cof: [[0.2, 1.46], [0.3, 1.46]], w: 6 }); R.linia('t', [[1.05, 1.22], [0.36, 1.22], [0.36, 1.4]]); R.linia('t', [[0.3, 1.7], [0.32, 2.2]]); R.pole('t', [[1.05, fl + 0.34], [0.05, fl + 0.34], [0, fl], [1.05, fl]], '#17181a'); R.pole('t', [[1.05, fl + 0.2], [0.5, fl + 0.2], [0.54, fl], [1.05, fl]], '#9aa0a6', [0, 0.35, 0]); R.kreska('t', [[1.05, 1.6], [0.56, 1.6]], 4, '#d3d7db', R.CHROM); },
  gora(R) { R.maska(0.78, 0.7, 0.35); },
  dodatki(C) { const { fl } = C; C.relingi(); if (C.lo) return; C.daszek(0.34); C.soczewka(0.878, 1.46, 0.07); C.soczewka(0.904, 1.46, 0.07); C.klamki(undefined, 'chrom'); C.wycieraczki(); C.stopnie('chrom'); C.wydech([1.0], fl + 0.14, 0.11); C.antena(-3.3); C.nadkola(0.03, 'czarny', 0.12); },
  lampy: { przod: [0.89, 1.52], migP: [0.86, 1.64], tyl: [0.13, 1.8], migT: [0.13, 1.56], cof: [0.105, 1.46], blask: 0.45 }, felga: { ramion: 5, rozwidlenie: 0.13, szer: [0.07, 0.06] },
};

/** Terenowy pickup: ogromna czarna atrapa, lampy w kształcie C, poszerzone nadkola, orurowanie za kabiną. */
const pickup = {
  spec: { len: 10.6, w: 1.98, r: 0.88, up: 0.36, wheels: [-3.1, 3.25], top: 3.58, cab: [-1.95, -1.6, 1.0, 2.7], kant: 3.6, clad: true, opona: 0.6, wb: 0.9, tylSzyba: 0.2,
    belt: [[-5.3, 2.42], [-5, 2.46], [-2, 2.46], [1, 2.44], [2.8, 2.42], [4.2, 2.36], [5, 2.2], [5.3, 2.08]], roof: [[-1.9, 2.46], [-1.6, 3.5], [0, 3.7], [1, 3.62], [2.6, 2.46]], posts: [0.15], doors: [2.3, 0.15, -1.5],
    nos: [[0, 0.32], [0.12, 0.1], [0.26, 0], [0.45, 0.03], [0.88, 0.04], [0.96, 0.1], [1, 0.22]], ogon: [[0, 0.3], [0.12, 0.05], [0.3, 0], [0.4, 0.08], [1, 0.1]], rogi: [0.35, 0.7], garb: [[-5.3, 0], [0, 0.04], [2.9, 0.08], [4, 0.12], [5, 0.06]], szer: [[-5.3, 0], [-3.1, 0.07], [-1, 0], [1.4, 0], [3.25, 0.08], [5.3, 0]] },
  przod(R) { const { fl } = R; R.linia('p', [[0, 2.0], [1.05, 2.0]]); R.krata('p', [[0.36, 1.92], [1.05, 1.94], [1.05, 1.38], [0.36, 1.4]], { styl: 'siatka', rama: '#1b1d20', gruba: 8, co: 0.08 }); R.pole('p', [[0.4, 1.76], [1.05, 1.76], [1.05, 1.58], [0.4, 1.58]], '#16181b'); R.reflektor([[-0.3, 1.94], [0.34, 1.92], [0.34, 1.4], [-0.02, 1.42], [-0.2, 1.6]], { oczka: [[0.14, 1.74, 11], [0.14, 1.55, 10]], drl: [[[0.32, 1.86], [-0.12, 1.86], [0.0, 1.47], [0.32, 1.46]]], mig: [[-0.22, 1.9], [-0.14, 1.66]], w: 7 }); R.pole('p', [[-0.1, fl + 0.5], [1.05, fl + 0.5], [1.05, fl], [0, fl]], '#1a1c1f'); R.krata('p', [[0.5, fl + 0.42], [1.05, fl + 0.42], [1.05, fl + 0.22], [0.5, fl + 0.22]]); R.pole('p', [[0.55, fl + 0.18], [1.05, fl + 0.18], [1.05, fl], [0.62, fl]], '#9aa0a6', [0, 0.35, 0]); },
  tyl(R) { const { fl } = R; R.lampaT([[0.34, 2.2], [-0.3, 2.2], [-0.3, 1.46], [0.34, 1.46]], { paski: [[[0.24, 2.12], [-0.12, 2.12], [-0.12, 1.56], [0.24, 1.56]]], mig: [[0.06, 1.92], [0.2, 1.92]], cof: [[0.06, 1.76], [0.2, 1.76]], w: 8 }); R.linia('t', [[0.4, 2.44], [0.4, 1.3], [1.05, 1.3]]); R.pole('t', [[1.05, fl + 0.46], [-0.4, fl + 0.46], [-0.3, fl + 0.08], [1.05, fl + 0.08]], '#1a1c1f'); R.pole('t', [[1.05, 2.12], [0.86, 2.12], [0.86, 2.0], [1.05, 2.0]], '#0c0d0f'); R.linia('t', [[1.05, 1.44], [0.52, 1.44], [0.52, 1.86], [1.05, 1.86]], 2); },
  gora(R) { const { fill, box, tx, ty, F, c0, PLAST, g } = R; R.maska(0.78, 0.74, 0.3); fill(box(tx(-F.H + 0.16), ty(0.86), tx(c0 - 0.04), ty(-0.3)), '#0d0e10', PLAST); g.fillStyle = '#212429'; for (let z = 0.06; z < 0.8; z += 0.12) g.fillRect(tx(-F.H + 0.3), ty(z + 0.05), tx(c0 - 0.2) - tx(-F.H + 0.3), ty(z) - ty(z + 0.05)); },
  dodatki(C) {
    const { fl, F, S, put, oba, lo } = C, y = F.belt(-3), x0 = -F.H + 0.42, x1 = S.cab[0] - 0.05; oba(e => { put(pud(x1 - x0, 0.09, 0.14, (x0 + x1) / 2, y + 0.05, e * (S.w * 0.9)), 'czarny'); }); C.nadkola(0.14, 'czarny', 0.16); C.stopnie();
    { const x = x1 - 0.25, z = S.w * 0.82; oba(e => { C.pret([x, y, e * z], [x + 0.1, S.top + 0.02, e * z * 0.82], 0.065, 'czarny'); C.pret([x + 0.1, S.top + 0.02, e * z * 0.82], [x - 1.7, y, e * z], 0.055, 'czarny'); }); C.pret([x + 0.1, S.top + 0.02, -z * 0.82], [x + 0.1, S.top + 0.02, z * 0.82], 0.065, 'czarny'); for (const q of [-0.75, -0.25, 0.25, 0.75]) C.halogen(x + 0.16, S.top + 0.14, q, 0.11); }
    if (lo) return; C.soczewka(0.88, 1.74, 0.09); C.soczewka(0.88, 1.55, 0.08); C.klamki(undefined, 'czarny'); C.wycieraczki(); C.wydech([1.15], fl + 0.06, 0.12); { const p = C.na(0.96, fl + 0.12).p[0]; oba(e => { put(new THREE.TorusGeometry(0.09, 0.03, 6, 12).rotateX(Math.PI / 2).translate(p + 0.03, fl + 0.12, e * 0.7), 'stop'); }); } const h = F.belt(3.6) + F.garb(3.6); oba(e => put(pud(0.8, 0.03, 0.28, 3.7, h - 0.02, e * 0.62), 'czarny'));
  },
  lampy: { przod: [0.885, 1.66], migP: [0.84, 1.74], tyl: [0.12, 1.84], migT: [0.12, 1.92], cof: [0.12, 1.76], blask: 0.5 }, felga: { ramion: 6, rozwidlenie: 0, szer: [0.12, 0.13], kostki: true, kolor: '#33363a' },
};

/** Duży furgon: wysoki nos z małą atrapą, pionowe lampy, prowadnica drzwi przesuwnych, wysokie tylne światła. */
const van = {
  spec: { len: 10.8, w: 1.98, r: 0.72, wheels: [-3.2, 3.5], up: 0.08, top: 4.2, cab: [-5.32, -5.2, 2.3, 4.15], kant: 3.3, blind: 1.2, wb: 0.93, rogi: [0.35, 1.0], kab: [[0, 1], [0.6, 0.975], [0.84, 0.94], [0.93, 0.9], [0.97, 0.85], [1, 0.76]],
    belt: [[-5.4, 2.3], [-4.8, 2.34], [0, 2.34], [3, 2.28], [4.1, 2.12], [4.9, 1.88], [5.4, 1.7]], roof: [[-5.32, 2.4], [-5.2, 4.18], [-3, 4.3], [1.6, 4.26], [2.4, 4], [3.95, 2.2]], posts: [], doors: [3.2, 1.15, -1.9] },
  przod(R) { const { fl } = R; R.linia('p', [[-0.1, 1.72], [0.5, 1.6], [1.05, 1.6]]); R.krata('p', [[0.42, 1.5], [1.05, 1.52], [1.05, 1.16], [0.5, 1.16]], { rama: '#2c3034', co: 0.1, zebra: '#c3c8cc' }); R.reflektor([[-0.5, 1.84], [0.1, 1.58], [0.38, 1.46], [0.42, 1.16], [0.06, 1.14], [-0.2, 1.36]], { oczka: [[0.12, 1.34, 12], [0.28, 1.28, 10]], drl: [[[-0.42, 1.74], [-0.1, 1.42], [0.08, 1.19], [0.38, 1.2]]], mig: [[-0.3, 1.74], [0.3, 1.48]] }); R.pole('p', [[-0.3, fl + 0.42], [1.05, fl + 0.44], [1.05, fl], [-0.3, fl]], '#1a1c1f'); R.krata('p', [[0.42, fl + 0.36], [1.05, fl + 0.36], [1.05, fl + 0.14], [0.42, fl + 0.14]]); R.kreska('p', [[0.12, fl + 0.24], [0.2, fl + 0.24]], 13, '#dfe8ee', [0, 0.1, 0.4]); },
  tyl(R) { const { fl } = R; R.lampaT([[0.16, 2.2], [-0.3, 2.2], [-0.3, 1.16], [0.16, 1.16]], { paski: [[[-0.05, 2.1], [-0.05, 1.8]]], mig: [[-0.05, 1.64], [-0.05, 1.54]], cof: [[-0.05, 1.36], [-0.05, 1.28]], w: 20 }); R.linia('t', [[1, 2.6], [1, 0.86]], 4); R.linia('t', [[0.22, 2.6], [0.22, 0.86], [1.05, 0.86]]); R.pole('t', [[1.05, fl + 0.34], [-0.3, fl + 0.34], [-0.3, fl], [1.05, fl]], '#1a1c1f'); R.pole('t', [[0.95, 1.6], [0.9, 1.6], [0.9, 1.44], [0.95, 1.44]], '#0c0d0f'); for (const y of [2.05, 1.05]) R.pole('t', [[0.27, y + 0.06], [0.2, y + 0.06], [0.2, y - 0.06], [0.27, y - 0.06]], '#2a2d31'); },
  gora(R) { R.maska(0.76, 0.66, 0.4); },
  dodatki(C) { const { S, put, oba, fl } = C; if (C.lo) return; C.soczewka(0.8745, 1.34, 0.09); C.soczewka(0.899, 1.28, 0.075); C.wycieraczki(); C.progi(); C.wydech([1.1], fl + 0.02, 0.07, 1); oba(e => { put(pud(4.2, 0.05, 0.03, -2.3, 2.02, e * (S.w + 0.0)), 'czarny'); put(pud(5.6, 0.12, 0.03, 0, 1.22, e * (S.w + 0.005)), 'czarny'); }); put(pud(0.02, 0.05, 0.8, -5.27, 4.06, 0), 'stop'); C.antena(1.6, 'czarny'); },
  lampy: { przod: [0.885, 1.32], migP: [0.84, 1.62], tyl: [0.14, 1.95], migT: [0.14, 1.6], cof: [0.14, 1.32], blask: 0.45 }, felga: { ramion: 8, rozwidlenie: 0, szer: [0.09, 0.09], kolor: '#a5a9ad' },
};

/** Mały miejski klasyk z silnikiem z tyłu: pudełkowaty, okrągłe lampy, chromowane zderzaki, kratki na tylnej klapie. */
const maluch = {
  spec: { len: 6.9, w: 1.52, r: 0.56, wheels: [-2.05, 2.05], up: -0.02, top: 2.76, cab: [-3.1, -1.95, 0.3, 1.8], kant: 3.6, wb: 0.93, opona: 0.36, tylSzyba: 0.12, jedneDrzwi: true, rogi: [0.5, 0.5], kab: [[0, 1], [0.5, 0.96], [0.84, 0.9], [0.92, 0.87], [0.97, 0.81], [1, 0.72]], bok: [[0, 0.92], [0.14, 0.97], [0.45, 1], [0.8, 0.985], [0.93, 0.96], [1, 0.9]],
    belt: [[-3.45, 1.62], [-3.1, 1.78], [-2, 1.84], [0, 1.8], [1.6, 1.74], [2.6, 1.64], [3.2, 1.52], [3.45, 1.42]], roof: [[-3.05, 1.84], [-2.05, 2.7], [-0.8, 2.86], [0.3, 2.78], [1.7, 1.8]], posts: [-0.85], doors: [1.4, -0.9, -1.6],
    nos: [[0, 0.24], [0.12, 0.08], [0.3, 0], [0.7, 0.03], [0.9, 0.12], [1, 0.26]], ogon: [[0, 0.24], [0.12, 0.08], [0.3, 0], [0.7, 0.04], [0.92, 0.12], [1, 0.24]], garb: [[-3.4, 0.03], [0, 0.07], [2.4, 0.05], [3.2, 0.03]] },
  przod(R) { const { fl } = R; R.linia('p', [[0.1, 1.38], [1.05, 1.36]], 2); R.kreska('p', [[0.02, 0.98], [0.22, 0.98]], 13, '#d07a20', [0, 1, 0]); R.kreska('p', [[0.6, 1.22], [1.05, 1.22]], 5, '#d3d7db', R.CHROM); R.pole('p', [[-0.4, fl + 0.12], [1.05, fl + 0.12], [1.05, fl], [-0.4, fl]], '#141517'); },
  tyl(R) { const { fl } = R; R.lampaT([[0.4, 1.32], [0.02, 1.32], [0.02, 1.0], [0.4, 1.0]], { paski: [[[0.24, 1.24], [0.34, 1.24]], [[0.24, 1.1], [0.34, 1.1]]], mig: [[0.09, 1.24], [0.13, 1.24]], cof: [[0.09, 1.08], [0.13, 1.08]], w: 13 }); R.linia('t', [[0.5, 1.7], [0.5, 0.86], [1.05, 0.86]], 2.4); R.krata('t', [[0.58, 1.42], [1.05, 1.42], [1.05, 1.18], [0.58, 1.18]], { styl: 'pion', co: 0.04, zebra: '#30343a' }); R.pole('t', [[-0.4, fl + 0.12], [1.05, fl + 0.12], [1.05, fl], [-0.4, fl]], '#141517'); },
  gora(R) { R.maska(0.76, 0.74, 0.32); },
  dodatki(C) { const { fl, put, oba, S } = C; C.okragla(0.906, 1.22, 0.185, { N: [1, 0.03, 0], rant: 'chrom', ring: false, w: [0.01, 0, 0] }); C.pas(fl + 0.36, 0.86, 1, 0.055, 'chrom', 0.13); C.pas(fl + 0.36, 0, 0.14, 0.055, 'chrom', 0.13); if (C.lo) return; for (const [q, d] of [[1, 1], [0, -1]]) { const x = C.na(q, fl + 0.36).p[0]; oba(e => put(pud(0.09, 0.22, 0.1, x + d * 0.13, fl + 0.36, e * 0.62), 'czarny')); } oba(e => put(pud(4.1, 0.022, 0.02, 0, 1.5, e * (S.w + 0.0)), 'chrom')); C.klamki(undefined, 'chrom'); C.wycieraczki(); C.progi('czarny', 0.02); C.wydech([0.7], fl + 0.04, 0.055, 1); C.pret([1.55, 1.78, -1.15], [1.0, 2.9, -1.2], 0.012, 'chrom'); },
  lampy: { przod: [0.906, 1.22], migP: [0.875, 0.98], tyl: [0.1, 1.17], migT: [0.125, 1.24], cof: [0.125, 1.08], blask: 0.3 }, felga: { ramion: 8, rozwidlenie: 0, szer: [0.11, 0.09], kolor: '#c4c8cc' },
};

/** Surowa terenówka: proste ściany, okrągłe lampy, koło zapasowe na drzwiach, bagażnik dachowy i komin powietrza. */
const terenowka = {
  spec: { len: 8.4, w: 1.86, r: 0.9, up: 0.4, wheels: [-2.45, 2.6], top: 3.95, cab: [-4.02, -3.92, 0.95, 1.75], kant: 5.5, wb: 0.96, clad: true, opona: 0.6, tylSzyba: 0.2, rogi: [0.28, 0.32], kab: [[0, 1], [0.5, 0.985], [0.84, 0.96], [0.93, 0.94], [0.97, 0.9], [1, 0.84]], bok: [[0, 0.96], [0.12, 0.99], [0.4, 1], [0.9, 1], [1, 0.96]],
    belt: [[-4.2, 2.46], [-2, 2.48], [1.6, 2.46], [3.4, 2.42], [4.2, 2.36]], roof: [[-4.02, 2.48], [-3.92, 3.86], [-2, 4.02], [0.9, 3.98], [1.7, 2.48]], posts: [-0.55, -2.2], doors: [1.45, -0.55, -1.95],
    nos: [[0, 0.3], [0.14, 0.08], [0.3, 0.02], [0.9, 0.02], [1, 0.1]], ogon: [[0, 0.2], [0.14, 0.04], [0.3, 0], [1, 0.02]], garb: [[-4, 0.02], [1.8, 0.05], [3, 0.07], [4.1, 0.03]] },
  przod(R) { const { fl } = R; R.linia('p', [[-0.3, 2.22], [1.05, 2.22]]); R.pole('p', [[0.02, 2.1], [1.05, 2.1], [1.05, 1.5], [0.02, 1.5]], '#101214'); R.krata('p', [[0.62, 2.04], [1.05, 2.04], [1.05, 1.56], [0.62, 1.56]], { styl: 'poziom', co: 0.1, zebra: '#50565c' }); R.pole('p', [[-0.5, fl + 0.36], [1.05, fl + 0.36], [1.05, fl], [-0.5, fl]], '#1a1c1f'); R.kreska('p', [[-0.5, 2.02], [-0.4, 2.02]], 16, '#d07a20', [0, 1, 0]); },
  tyl(R) { const { fl } = R; R.lampaT([[0.36, 1.62], [0.04, 1.62], [0.04, 1.16], [0.36, 1.16]], { paski: [[[0.2, 1.54], [0.2, 1.48]]], mig: [[0.2, 1.4], [0.2, 1.38]], cof: [[0.2, 1.26], [0.2, 1.24]], w: 15 }); R.linia('t', [[0.44, 2.6], [0.44, 1.1], [1.05, 1.1]]); R.pole('t', [[-0.5, fl + 0.34], [1.05, fl + 0.34], [1.05, fl], [-0.5, fl]], '#1a1c1f'); },
  gora(R) { R.maska(0.84, 0.84, 0.16); },
  dodatki(C) {
    const { fl, F, S, put, oba, lo } = C; C.okragla(0.91, 1.8, 0.23, { N: [1, 0, 0], rant: 'czarny', w: [0.02, 0, 0] }); C.nadkola(0.16, 'czarny', 0.16); C.stopnie(); const xp = F.H, xt = -F.H;
    put(bryla([[xp - 0.1, fl + 0.06], [xp + 0.32, fl + 0.16], [xp + 0.32, fl + 0.4], [xp - 0.1, fl + 0.44]], S.w * 1.84, 0.03), 'czarny'); oba(e => { C.pret([xp + 0.26, fl + 0.4, e * 0.75], [xp + 0.16, 2.12, e * 0.62], 0.05, 'czarny'); }); C.pret([xp + 0.16, 2.12, -0.62], [xp + 0.16, 2.12, 0.62], 0.05, 'czarny'); put(walec(0.11, 0.11, 0.05, lo ? 8 : 14).rotateY(Math.PI / 2).translate(xp + 0.34, fl + 0.28, 0), 'chrom');
    put(new THREE.CylinderGeometry(S.r * 0.9, S.r * 0.9, 0.42, lo ? 12 : 28).rotateZ(Math.PI / 2).translate(xt - 0.24, 2.0, 0.1), 'tyre'); put(walec(S.r * 0.5, S.r * 0.55, 0.06, lo ? 8 : 18).translate(xt - 0.46, 2.0, 0.1), 'chrom'); put(pud(0.16, 0.2, S.w * 1.8, xt - 0.05, fl + 0.16, 0), 'czarny');
    { const y = S.top + 0.24, x0 = -3.6, x1 = 0.7, z = 1.42; oba(e => { C.pret([x0, y, e * z], [x1, y, e * z], 0.035, 'czarny'); C.pret([x0, y + 0.2, e * z], [x1, y + 0.2, e * z], 0.03, 'czarny'); for (const x of [x0, -2.2, -0.8, x1]) C.pret([x, y - 0.2, e * z], [x, y + 0.2, e * z], 0.028, 'czarny'); }); for (let x = x0; x <= x1 + 0.01; x += (x1 - x0) / (lo ? 3 : 7)) C.pret([x, y, -z], [x, y, z], 0.025, 'czarny'); for (const h of [0.2]) for (const x of [x0, x1]) C.pret([x, y + h, -z], [x, y + h, z], 0.03, 'czarny'); if (!lo) { put(pud(1.1, 0.34, 0.9, -2.7, y + 0.2, -0.6), 'czarny'); put(pud(0.75, 0.42, 0.34, -1.5, y + 0.24, 0.85), 'stop0'); put(pud(0.75, 0.42, 0.34, -1.5, y + 0.24, 0.4), 'stop0'); } for (const q of [-0.9, -0.3, 0.3, 0.9]) C.halogen(x1 + 0.12, y + 0.16, q, 0.13); }
    if (lo) return; C.pret([2.0, 2.0, S.w + 0.05], [2.0, 2.62, S.w + 0.05], 0.075, 'czarny'); C.pret([2.0, 2.62, S.w + 0.05], [1.28, 4.02, S.w * 0.96 + 0.05], 0.065, 'czarny'); put(pud(0.3, 0.24, 0.2, 1.34, 4.1, S.w * 0.96 + 0.05), 'czarny'); C.klamki(undefined, 'czarny'); C.wycieraczki(); const h = F.belt(2.8) + F.garb(2.8); oba(e => put(pud(1.6, 0.02, 0.5, 2.8, h - 0.02, e * 1.2), 'czarny'));
  },
  lampy: { przod: [0.91, 1.8], migP: [0.86, 2.02], tyl: [0.11, 1.5], migT: [0.11, 1.4], cof: [0.11, 1.26], blask: 0.38 }, felga: { ramion: 8, rozwidlenie: 0, szer: [0.1, 0.1], kostki: true, kolor: '#d6d8d9' },
};

/** Rajdówka na bazie sedana: wielkie skrzydło, wlot na masce i dachu, złote felgi, chlapacze i listwa lamp na masce. */
const rajdowka = {
  spec: { len: 9, w: 1.86, r: 0.7, up: 0.06, wheels: [-2.6, 2.75], top: 2.92, cab: [-3.55, -1.7, 0.3, 2.15], opona: 0.52, tylSzyba: 0.03, garb: [[-4.5, 0.05], [0, 0.09], [2.4, 0.08], [3.6, 0.08], [4.3, 0.04]],
    belt: [[-4.5, 1.92], [-4.15, 2.05], [-2.8, 2.08], [0, 1.98], [1.9, 1.92], [3.2, 1.82], [4, 1.62], [4.5, 1.46]], roof: [[-3.3, 2.08], [-2, 2.82], [-0.9, 3], [0.3, 2.95], [1.95, 1.95]], posts: [-0.45], doors: [1.6, -0.45, -2.1], szer: [[-4.5, 0], [-3.4, 0.04], [-2.6, 0.16], [-1.7, 0.02], [0, -0.02], [1.8, 0.02], [2.75, 0.15], [3.6, 0.04], [4.5, 0]] },
  przod(R) { const { fl } = R; R.linia('p', [[0.02, 1.38], [1.05, 1.35]]); R.krata('p', [[0.55, 1.28], [1.05, 1.28], [1.05, 1.08], [0.62, 1.08]], { styl: 'siatka', rama: '#d3d7db', gruba: 3 }); R.reflektor([[-0.36, 1.48], [0.5, 1.3], [0.54, 1.1], [0.2, 1.05], [-0.06, 1.18]], { oczka: [[0.18, 1.2, 11], [0.37, 1.18, 10]], drl: [[[-0.2, 1.38], [0.08, 1.12], [0.24, 1.09], [0.5, 1.13]]], mig: [[-0.24, 1.41], [0.44, 1.28]] }); R.krata('p', [[0.4, fl + 0.46], [1.05, fl + 0.46], [1.05, fl + 0.08], [0.32, fl + 0.08]], { styl: 'siatka', co: 0.07 }); R.pole('p', [[0.02, fl + 0.46], [0.28, fl + 0.44], [0.22, fl + 0.14], [0.02, fl + 0.18]], '#0a0b0d'); },
  tyl(R) { const { fl } = R; R.lampaT([[0.44, 1.68], [0, 1.74], [-0.5, 1.76], [-0.36, 1.46], [0, 1.38], [0.42, 1.42]], { paski: [[[0.36, 1.62], [0, 1.66], [-0.36, 1.68]], [[0.36, 1.48], [0, 1.46], [-0.24, 1.5]]], mig: [[-0.06, 1.56], [0.1, 1.56]], cof: [[0.2, 1.55], [0.32, 1.55]], w: 6 }); R.linia('t', [[1.05, 1.14], [0.34, 1.14], [0.24, 1.38]]); R.linia('t', [[-0.6, 1.16], [0.34, 1.14]]); R.pole('t', [[1.05, fl + 0.34], [0.2, fl + 0.34], [0.05, fl], [1.05, fl]], '#101113'); },
  gora(R) { const { fill, box, tx, ty, PLAST } = R; R.maska(0.76, 0.64, 0.45); R.klapa(-R.F.H + 0.35); for (const z of [0.52, 0.34]) fill(box(tx(2.45), ty(z + 0.1), tx(2.95), ty(z)), '#0b0c0e', PLAST); },
  dodatki(C) {
    const { fl, F, S, put, oba, lo } = C, h = F.belt(2.9) + F.garb(2.9); put(bryla([[2.2, h + 0.02], [3.1, h - 0.03], [3.05, h + 0.2], [2.7, h + 0.22]], 0.86, 0.03), 'paint'); put(pud(0.03, 0.13, 0.72, 3.09, h + 0.09, 0), 'czarny'); put(bryla([[-0.35, S.top + 0.05], [0.25, S.top + 0.03], [0.22, S.top + 0.2], [0, S.top + 0.21]], 0.5, 0.02), 'paint'); put(pud(0.02, 0.1, 0.4, 0.25, S.top + 0.12, 0), 'czarny');
    { const x = -4.1, y = F.belt(x) + 0.05; put(bryla([[x - 0.42, y + 0.66], [x - 0.44, y + 0.62], [x + 0.1, y + 0.54], [x + 0.32, y + 0.58], [x + 0.1, y + 0.61]], S.w * 1.86, 0.012), 'paint'); oba(e => { put(bryla([[x - 0.46, y + 0.82], [x + 0.3, y + 0.72], [x + 0.36, y + 0.48], [x - 0.3, y + 0.5]], 0.05, 0.01).translate(0, 0, e * S.w * 0.94), 'paint'); put(bryla([[x - 0.18, y + 0.58], [x + 0.14, y + 0.58], [x + 0.42, y], [x - 0.02, y]], 0.06, 0.01).translate(0, 0, e * 0.95), 'czarny'); }); put(pud(0.02, 0.03, 0.8, x - 0.44, y + 0.64, 0), 'stop'); }
    const p = F.H - 0.42; for (const z of [-0.72, -0.24, 0.24, 0.72]) C.halogen(p + 0.12, F.belt(p) + 0.14, z, 0.2); for (const x of S.wheels) oba(e => put(pud(0.03, 0.36, 0.42, x - F.R - 0.05, fl - 0.06, e * (S.w - 0.2)), 'stop0'));
    if (lo) return; C.soczewka(0.8905, 1.19, 0.075); C.soczewka(0.916, 1.17, 0.07); C.spliter(fl + 0.03, 0.88); C.progi(); C.klamki(); C.wycieraczki(); C.wydech([1.0], fl + 0.18, 0.14, 1); C.pret([-1.2, S.top, 0.5], [-1.5, S.top + 0.75, 0.5], 0.012, 'czarny');
  },
  lampy: { przod: [0.9, 1.18], migP: [0.865, 1.35], tyl: [0.1, 1.56], migT: [0.14, 1.56], cof: [0.1, 1.55], blask: 0.42 }, felga: { ramion: 6, rozwidlenie: 0, szer: [0.1, 0.12], kolor: '#c39a3a', wklesla: 0.04 },
};

/** Auto Robota: kanciaste, opancerzone coupé. Szczeliny idą tam, gdzie blachy rozchodzą się przy przemianie. */
const robot = {
  spec: {
    len: 9.3, w: 1.94, r: 0.76, wheels: [-2.72, 2.86], top: 2.44, cab: [-3.7, -1.35, 0.25, 2.05], kant: 3.7, opona: 0.56,
    belt: [[-4.65, 1.72], [-4.2, 1.9], [-3.2, 1.98], [-2.4, 1.98], [-1.2, 1.76], [0.8, 1.7], [2, 1.74], [3, 1.74], [3.8, 1.6], [4.4, 1.34], [4.65, 1.2]], roof: [[-3.6, 1.95], [-1.7, 2.4], [-0.8, 2.5], [0.2, 2.44], [1.95, 1.74]], posts: [-1.1], doors: [1.6, -1.15, -2.2], jedneDrzwi: true, koniec: [-2.1, -1.35], tylSzyba: 0.3,
    szer: [[-4.65, 0], [-2.72, 0.14], [-1.3, -0.03], [1.2, -0.03], [2.86, 0.1], [4.65, 0]], garb: [[-4.6, 0.03], [-2, 0.07], [2, 0.06], [3, 0.02], [4.4, 0.02]],
    nos: [[0, 0.24], [0.14, 0.06], [0.3, 0], [0.5, 0.03], [0.7, 0.12], [0.88, 0.22], [1, 0.4]], ogon: [[0, 0.46], [0.16, 0.2], [0.36, 0.02], [0.55, 0], [0.88, 0.08], [1, 0.18]], rogi: [0.62, 0.8],
  },
  przod(R) { const { fl } = R; R.krata('p', [[0.3, 1.02], [1.05, 0.98], [1.05, fl + 0.1], [0.42, fl + 0.1]], { styl: 'siatka', zebra: '#3b4147' }); R.krata('p', [[-0.2, 0.98], [0.2, 0.96], [0.3, fl + 0.14], [-0.1, fl + 0.14]], { styl: 'pion' }); R.reflektor([[-0.5, 1.4], [0.1, 1.32], [0.72, 1.2], [0.7, 1.1], [0.05, 1.16], [-0.45, 1.24]], { oczka: [[0.02, 1.24, 9], [0.22, 1.21, 9], [0.42, 1.18, 9]], drl: [[[-0.46, 1.37], [0.1, 1.3], [0.7, 1.19]]], mig: [[-0.44, 1.27], [-0.2, 1.235]] }); R.linia('p', [[1.05, 1.5], [1.05, 1]], 5); },
  tyl(R) { const { fl } = R; R.pole('t', [[-0.1, 1.56], [1.05, 1.5], [1.05, 1.2], [0, 1.22]], '#0a0b0d'); R.lampaT([[-0.12, 1.54], [0.7, 1.49], [0.62, 1.3], [0, 1.26]], { paski: [[[-0.08, 1.5], [0.66, 1.45]], [[0.02, 1.32], [0.5, 1.34]]], mig: [[0, 1.41], [0.25, 1.4]], cof: [[0.36, 1.4], [0.52, 1.39]], w: 8 }); R.linia('t', [[1.05, 1.7], [1.05, 0.6]], 5); R.krata('t', [[0.15, fl + 0.36], [1.05, fl + 0.4], [1.05, fl], [0.05, fl]], { styl: 'pion' }); },
  gora(R) { const { fill, box, seam, tx, ty, F, S, PLAST } = R; R.maska(0.82, 0.66, 0.4); R.klapa(-F.H + 0.4, 0.72); seam([[tx(S.cab[3]), ty(0)], [tx(F.H), ty(0)]], 2.4); seam([[tx(-F.H), ty(0)], [tx(S.cab[0]), ty(0)]], 2.4); fill(box(tx(2.45), ty(0.5), tx(3.35), ty(0.2)), '#101215', PLAST); },
  dodatki(C) {
    const { fl, F, S, put, oba, lo } = C; C.spliter(fl + 0.05, 0.88); C.progi('czarny', 0.1); C.klamki(); C.wycieraczki(); C.nadkola(0.03, 'czarny', 0.075); C.wydech([0.5, 0.78], fl + 0.2, 0.12);
    // pancerne żebra na masce, wloty za drzwiami, płetwy na klapie, skrzydło i chłodnica na dachu
    oba(e => { put(bryla([[2.1, 1.76], [3.9, 1.6], [3.9, 1.66], [3.1, 1.86], [2.2, 1.88]], 0.16, 0.025).translate(0, 0, e * 1.06), 'paint'); put(bryla([[2.2, 1.78], [3.5, 1.7], [3.3, 1.8], [2.3, 1.86]], 0.5, 0.02).translate(0, 0, e * 0.42), 'czarny'); put(bryla([[-1.95, 0.95], [-1.45, 0.8], [-1.35, 1.5], [-1.75, 1.6]], 0.12, 0.02).translate(0, 0, e * (S.w + 0.03)), 'czarny'); put(bryla([[-4.55, 1.88], [-3.3, 1.98], [-3.7, 2.16], [-4.72, 2.3]], 0.09, 0.02).translate(0, 0, e * 1.5), 'paint'); });
    put(bryla([[-4.78, 2.3], [-4.1, 2.2], [-4.1, 2.25], [-4.74, 2.38]], 3.1, 0.015), 'czarny'); put(pud(0.02, 0.04, 1.6, -4.79, 2.33, 0), 'stop'); put(bryla([[-1.7, 2.42], [0.05, 2.5], [-0.2, 2.62], [-1.2, 2.6]], 0.56, 0.03), 'czarny'); if (!lo) for (const z of [-0.16, 0, 0.16]) put(pud(0.03, 0.1, 0.03, -0.06, 2.56, z), 'chrom');
  },
  lampy: { przod: [0.93, 1.22], migP: [0.84, 1.26], tyl: [0.09, 1.42], migT: [0.12, 1.41], cof: [0.08, 1.4], blask: 0.4 }, felga: { ramion: 6, rozwidlenie: 0, szer: [0.12, 0.19], wklesla: 0.08 },
};
export const WZORY = { robot, sedan, hatchback, kombi, suv, van, sport, muscle, pickup, maluch, terenowka, rajdowka };
