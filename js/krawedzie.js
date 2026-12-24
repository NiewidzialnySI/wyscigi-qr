// Wspólne krawędzie połaci dachu. Bez DOM i three.js.
/** Daje funkcję numerującą krawędzie budynku: ta sama krawędź (z dokładnością do ćwiartki jednostki, w dowolnym kierunku) ma zawsze ten sam numer. */
export function numerKrawedzi([x0, z0]) {
  const rogi = new Map(), X = Math.round(x0 * 4) - 32768, Z = Math.round(z0 * 4) - 32768;
  const rog = p => { const k = ((Math.round(p[0] * 4) - X) * 65536 + Math.round(p[1] * 4) - Z) * 65536 + Math.round(p[2] * 4) + 32768; let n = rogi.get(k); if (n === undefined) rogi.set(k, n = rogi.size); return n; };
  return (a, b) => { const i = rog(a), j = rog(b); return i < j ? i * 65536 + j : j * 65536 + i; };
}
