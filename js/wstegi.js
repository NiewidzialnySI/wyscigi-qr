// Wstęgi nawierzchni wzdłuż łamanych: ścieżki, chodniki, oznaczenia. Bez DOM i three.js.
// Każdy zakręt ma wspólne narożniki sąsiednich odcinków (ścięcie przy ostrym kącie),
// a końce są zaokrąglone, więc ścieżka nie ma dziur ani wystających rogów na łączeniach.

/** Punkty łamanej bez duplikatów i prawie zerowych odcinków. */
const czysc = l => {
  const o = [];
  for (let i = 0; i + 1 < l.length; i += 2) {
    const p = [l[i], l[i + 1]];
    if (!o.length || Math.hypot(p[0] - o.at(-1)[0], p[1] - o.at(-1)[1]) > 0.05) o.push(p);
  }
  return o;
};

/**
 * Wstęga o szerokości w, przesunięta w bok o off, jako wypukłe wielokąty [[x, z], …].
 * dash > 0: kreski co dash (oznaczenia), bez łączeń i zaokrągleń.
 */
export function wstega(ls, off, w, dash = 0) {
  const q = [], e = off - w / 2, f = off + w / 2;
  const put = (ax, az, bx, bz, nx, nz) => q.push([[ax + nx * e, az + nz * e], [bx + nx * e, bz + nz * e], [bx + nx * f, bz + nz * f], [ax + nx * f, az + nz * f]]);
  for (const l of ls) {
    const pts = czysc(l);
    if (pts.length < 2) continue;
    if (dash) {
      for (let i = 0; i + 1 < pts.length; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[i + 1], d = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / d, uz = (bz - az) / d;
        for (let s = 0; s < d; s += dash * 2) { const k = Math.min(d, s + dash); put(ax + ux * s, az + uz * s, ax + ux * k, az + uz * k, -uz, ux); }
      }
      continue;
    }
    // Normalne odcinków i narożniki wierzchołków: średnia normalnych sąsiadów, wydłużona
    // tak, by krawędź wstęgi była ciągła; przy ostrym zakręcie ścięcie zamiast długiego kolca.
    const nor = [], rog = [];
    for (let i = 0; i + 1 < pts.length; i++) {
      const dx = pts[i + 1][0] - pts[i][0], dz = pts[i + 1][1] - pts[i][1], d = Math.hypot(dx, dz);
      nor.push([-dz / d, dx / d]);
    }
    for (let i = 0; i < pts.length; i++) {
      const a = nor[Math.max(0, i - 1)], b = nor[Math.min(nor.length - 1, i)];
      let mx = a[0] + b[0], mz = a[1] + b[1];
      const ml = Math.hypot(mx, mz);
      if (ml < 0.2) { rog.push(null); continue; } // zawrót o 180°: ścięcie z obu normalnych
      mx /= ml; mz /= ml;
      const k = Math.min(2.2, 1 / Math.max(0.45, mx * b[0] + mz * b[1]));
      rog.push([mx * k, mz * k]);
    }
    const bok = (i, s) => { // narożnik wierzchołka i po stronie s (e albo f)
      const r = rog[i];
      if (r) return [pts[i][0] + r[0] * s, pts[i][1] + r[1] * s];
      const n = nor[Math.min(nor.length - 1, i)];
      return [pts[i][0] + n[0] * s, pts[i][1] + n[1] * s];
    };
    for (let i = 0; i + 1 < pts.length; i++) q.push([bok(i, e), bok(i + 1, e), bok(i + 1, f), bok(i, f)]);
    // Zaokrąglone końce: wachlarz trójkątów wokół środka końca wstęgi.
    for (const [i, sgn] of [[0, -1], [pts.length - 1, 1]]) {
      const n = nor[sgn < 0 ? 0 : nor.length - 1], c = [pts[i][0] + n[0] * off, pts[i][1] + n[1] * off];
      const a0 = Math.atan2(n[1], n[0]) + (sgn < 0 ? Math.PI : 0), kroki = 5;
      for (let k = 0; k < kroki; k++) {
        const a = a0 - Math.PI / 2 + Math.PI * k / kroki, b = a0 - Math.PI / 2 + Math.PI * (k + 1) / kroki;
        q.push([c, [c[0] + Math.cos(a) * w / 2, c[1] + Math.sin(a) * w / 2], [c[0] + Math.cos(b) * w / 2, c[1] + Math.sin(b) * w / 2]]);
      }
    }
  }
  return q;
}

/**
 * Łączniki między końcówkami ścieżek, które w danych urywają się kilka metrów od siebie
 * (skrzyżowanie, granica kafla, zmiana rodzaju nawierzchni). Zwraca łamane do narysowania
 * wstęgą; para łączy się tylko, gdy jest wzajemnie najbliższa i środek nie leży na przeszkodzie.
 * konce: [[x, z], …], wolne(x, z): czy środek łącznika może leżeć w tym miejscu.
 */
export function laczniki(konce, wolne, max = 14) {
  const siatka = new Map(), klucz = p => `${Math.floor(p[0] / max)}_${Math.floor(p[1] / max)}`;
  konce.forEach((p, i) => { const k = klucz(p); siatka.has(k) ? siatka.get(k).push(i) : siatka.set(k, [i]); });
  const najblizszy = i => {
    const p = konce[i]; let best = -1, bd = max;
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++)
      for (const j of siatka.get(`${Math.floor(p[0] / max) + a}_${Math.floor(p[1] / max) + b}`) ?? []) {
        if (j === i) continue;
        const d = Math.hypot(p[0] - konce[j][0], p[1] - konce[j][1]);
        if (d > 1.2 && d < bd) { bd = d; best = j; }
      }
    return best;
  };
  const o = [], uzyte = new Set();
  konce.forEach((p, i) => {
    if (uzyte.has(i)) return;
    const j = najblizszy(i);
    if (j < 0 || uzyte.has(j) || najblizszy(j) !== i) return;
    const q = konce[j];
    if (!wolne((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)) return;
    uzyte.add(i); uzyte.add(j);
    o.push([p[0], p[1], q[0], q[1]]);
  });
  return o;
}
