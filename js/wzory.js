// Szczegóły nadwozi wzorowanych na prawdziwych typach aut (bez marek i znaków). Układ jak w nadwozia.js: przód w +x, 1 jednostka = 0,5 m.
import * as THREE from 'three';

/* Każdy wzór może mieć: spec (kształt), przod/tyl/gora (rysunek na obrazku nadwozia), dodatki (wystające części: [bryła, rodzaj materiału]) i felga. */
const bryla = (pts, d, r = 0.015) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), { depth: d - 2 * r, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelOffset: -r, bevelSegments: 2, curveSegments: 10 }).translate(0, 0, r - d / 2);
/** Pas blachy prowadzony po powierzchni auta: przekrój [w przód, w górę] ciągnięty po punktach [x, y, z]. */
export function listwa(pts, prof, zamknij = true) {
  const v = [], idx = [], n = prof.length, up = new THREE.Vector3(0, 1, 0), T = new THREE.Vector3(), N = new THREE.Vector3();
  pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; T.set(b[0] - a[0], 0, b[2] - a[2]).normalize(); N.crossVectors(T, up); for (const [o, h] of prof) v.push(p[0] + N.x * o, p[1] + h, p[2] + N.z * o); });
  for (let i = 0; i + 1 < pts.length; i++) for (let j = 0; j < (zamknij ? n : n - 1); j++) { const a = i * n + j, b = i * n + (j + 1) % n; idx.push(a, b, a + n, b, b + n, a + n); }
  if (zamknij) for (const [s, f] of [[0, 1], [(pts.length - 1) * n, 0]]) for (let j = 1; j + 1 < n; j++) f ? idx.push(s, s + j + 1, s + j) : idx.push(s, s + j, s + j + 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(v.length / 3 * 2), 2)); g.setIndex(idx); const q = g.toNonIndexed(); q.computeVertexNormals(); return q;
}
const walec = (r0, r1, h, n) => new THREE.CylinderGeometry(r1, r0, h, n).rotateZ(-Math.PI / 2); // oś wzdłuż +x
const rura = (r, gr, h, n) => new THREE.LatheGeometry([[r - gr, -h / 2], [r, -h / 2], [r, h / 2], [r - gr, h / 2], [r - gr, -h / 2]].map(q => new THREE.Vector2(...q)), n).rotateZ(-Math.PI / 2);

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
  /** na(q, y): punkt i kierunek na blasze; pow(x, z): wysokość maski. */
  dodatki({ na, F, S, lo, fl }) {
    const L = [], put = (g, k) => L.push([g, k]), n = lo ? 10 : 22, oba = f => { for (const e of [1, -1]) f(e); };
    const osadz = (g, P, N, e) => { const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(...N), new THREE.Vector3(0, 1, 0).addScaledVector(new THREE.Vector3(...N), -N[1]).normalize(), new THREE.Vector3()), x = new THREE.Vector3().setFromMatrixColumn(m, 0), y = new THREE.Vector3().setFromMatrixColumn(m, 1), z = new THREE.Vector3().crossVectors(x, y); g.applyMatrix4(new THREE.Matrix4().makeBasis(x, y, z).setPosition(...P)); if (e < 0) { g.scale(1, 1, -1); const i = g.index; if (i) for (let j = 0; j < i.count; j += 3) { const a = i.getX(j); i.setX(j, i.getX(j + 1)); i.setX(j + 1, a); } } return g; };
    { // reflektory: okrągła oprawa, odbłyśnik, cztery soczewki, pierścień światła dziennego
      const H = na(0.9, 1.36), P = [H.p[0] - 0.1, H.p[1] - 0.03, H.p[2] - 0.1], N = new THREE.Vector3(0.84, 0.46, 0.26).normalize().toArray(), R = 0.275; oba(e => {
        const o = (g, k) => put(osadz(g, P, N, e), k); o(new THREE.TorusGeometry(R, 0.035, lo ? 5 : 7, n).rotateY(Math.PI / 2).scale(1.4, 1.08, 1), 'paint'); o(walec(R, R, 0.04, n).scale(1, 1.08, 1).translate(-0.02, 0, 0), 'czarny'); o(new THREE.SphereGeometry(R * 1.05, lo ? 8 : 16, lo ? 5 : 8, 0, Math.PI, 0, Math.PI).rotateY(-Math.PI / 2).scale(2.4, 1.08, 1), 'paint');
        o(rura(R * 0.93, 0.035, 0.03, n).scale(1, 1.08, 1).translate(0.022, 0, 0), 'lampa'); if (lo) { o(walec(0.17, 0.17, 0.03, 8).translate(0.02, 0, 0), 'lampa'); return; }
        for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { o(rura(0.095, 0.02, 0.05, 12).translate(0.03, a * 0.115, b * 0.105), 'chrom'); o(new THREE.SphereGeometry(0.075, 10, 5).scale(0.5, 1, 1).translate(0.022, a * 0.115, b * 0.105), 'lampa'); }
      });
      oba(e => { const Q = []; for (let i = 0; i <= 8; i++) { const w = na(0.902 + i * 0.0068, fl + 0.545); Q.push([w.p[0] + w.n[0] * 0.012, w.p[1], e * (w.p[2] + w.n[2] * 0.012)]); } if (e < 0) Q.reverse(); put(listwa(Q, [[-0.02, -0.018], [0.012, -0.018], [0.012, 0.018], [-0.02, 0.018]]), 'lampa'); }); // światło w zderzaku
    }
    const obrys = (y, q0, q1, m, wys = 0.012) => { const Q = []; for (let i = 0; i <= m; i++) { const w = na(q0 + (q1 - q0) * i / m, y); Q.push([w.p[0] + w.n[0] * wys, w.p[1], w.p[2] + w.n[2] * wys]); } return Q; }, pelny = (y, q, m, przod) => { const a = obrys(y, przod ? q : 0, przod ? 1 : q, m), b = a.map(([x, h, z]) => [x, h, -z]).reverse(); return przod ? [...a, ...b.slice(1)] : [...b, ...a.slice(1)]; };
    put(listwa(pelny(fl + 0.05, 0.89, lo ? 5 : 12, true), [[-0.08, -0.03], [0.1, -0.03], [0.1, 0], [-0.08, 0.02]]), 'czarny'); // przedni spliter
    // Ruchomy spojler na klapie, kratka silnika i trzecie światło
    const kl = x => F.belt(x) + F.garb(x); { const x = -4.02, y = kl(x) + 0.1, w = 1.22, p = [[-0.4, 0.05], [-0.42, 0.02], [-0.1, -0.05], [0.24, -0.02], [0.24, 0.01], [-0.08, 0.01]]; put(bryla(p.map(([a, b]) => [x + a, y + b]), w * 2, 0.012), 'paint'); oba(e => put(new THREE.BoxGeometry(0.3, 0.2, 0.05).translate(x + 0.05, y - 0.1, e * 0.75), 'czarny')); put(new THREE.BoxGeometry(0.02, 0.035, 0.7).translate(x - 0.43, y + 0.035, 0), 'stop'); }
    if (!lo) { for (let i = 0; i < 9; i++) { const t = 0.06 + i * 0.034, w = F.cab(0, t); put(new THREE.BoxGeometry(0.075, 0.03, 1.5 - i * 0.02).rotateZ(-0.42).translate(w[0] + 0.03, w[1] + 0.035, 0), 'czarny'); } }
    // Wydech: dwie podwójne końcówki, płetwy dyfuzora
    const xt = na(0, fl + 0.18).p[0]; oba(e => { for (const z of [0.62, 0.86]) { put(rura(0.1, 0.018, 0.42, lo ? 8 : 14).translate(xt + 0.1, fl + 0.24, e * z), 'chrom'); put(walec(0.082, 0.082, 0.02, lo ? 8 : 16).translate(xt + 0.05, fl + 0.24, e * z), 'czarny'); } });
    if (!lo) for (const z of [-0.36, -0.12, 0.12, 0.36]) put(bryla([[xt + 0.02, fl], [xt + 0.6, fl], [xt + 0.5, fl + 0.26], [xt, fl + 0.26]], 0.025, 0.004).translate(0, 0, z), 'czarny');
    // Progi, klamki, wycieraczki, lusterka na nóżce są w nadwozia.js
    oba(e => { const Q = []; for (let i = 0; i <= 8; i++) { const x = S.wheels[0] + F.R + 0.05 + (S.wheels[1] - S.wheels[0] - 2 * F.R - 0.1) * i / 8, w = na(F.q(x), fl + 0.1); Q.push([w.p[0], w.p[1] - 0.04, e * (w.p[2] + 0.02)]); } if (e > 0) Q.reverse(); put(listwa(Q, [[-0.1, -0.05], [0.07, -0.05], [0.07, -0.01], [-0.02, 0.06], [-0.1, 0.06]]), 'czarny'); });
    if (!lo) oba(e => { const w = na(F.q(-0.62), F.belt(-0.62) - 0.3); put(bryla([[-0.24, -0.028], [0.24, -0.028], [0.24, 0.028], [-0.24, 0.028]], 0.045, 0.014).rotateY(-e * 0.02).translate(w.p[0], w.p[1], e * (w.p[2] + 0.022)), 'paint'); });
    if (!lo) for (const [z, d] of [[-0.95, 0.9], [0.05, 0.86]]) { const a = [1.98, F.belt(2) + 0.05, z], b = [1.7, F.belt(2) + 0.2, z + d], g = new THREE.CylinderGeometry(0.014, 0.018, Math.hypot(...a.map((v, i) => v - b[i])), 6), t = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).normalize(); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), t)).translate(...a.map((v, i) => (v + b[i]) / 2)); put(g, 'czarny'); }
    return L;
  },
  lampy: { przod: [0.905, 1.36], migP: [0.9, 0.9], tyl: [0.06, 1.24], migT: [0.13, 1.24], cof: [0.05, 0.75], blask: 0.34 },
  felga: { ramion: 5, rozwidlenie: 0.2, wklesla: 0.05 },
};

export const WZORY = { sport };
