// Szukanie ulicy po nazwie: bez polskich znaków, wielkości liter i skrótów „ul.”, „al.”.
let list = null, wait = null;
export const norm = s => String(s).toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/^\s*(ulica|ul|aleja|al|plac|pl)\s+/, '').replace(/\s+/g, ' ').trim();
export const loadUlice = (read = () => fetch(new URL('../miasto/ulice.json', import.meta.url), { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(`Ulice: ${r.status}`); return r.json(); })) => wait ??= read().then(d => { list = Object.entries(d).map(([name, p]) => ({ name, key: norm(name), x: p[0], z: p[1], a: p[2] ?? 0 })); return list.map(q => q.name); }, e => { wait = null; throw e; });
/** Odległość edycyjna, żeby literówka nie psuła szukania. */
function miss(a, b) { let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = q; } return p[b.length]; }
/** Miejsce do nawigacji: znane miejsce z mapy albo ulica. miejsca: [{ name, x, z }]. */
export function findMiejsce(text, miejsca) {
  const t = norm(text); if (t.length < 2) return null; const M = miejsca.map(m => ({ m, k: norm(m.name) })), hit = M.find(q => q.k === t) ?? M.find(q => q.k.startsWith(t)) ?? (t.length > 3 ? M.find(q => q.k.includes(t)) : null), u = findUlica(text);
  if (hit && (hit.k === t || !u || u.key !== t)) return { name: hit.m.name, x: hit.m.x, z: hit.m.z }; return u ? { name: u.name, x: u.x, z: u.z } : null;
}
/** Najlepiej pasująca ulica albo null. */
export function findUlica(text) {
  const t = norm(text); if (!list || t.length < 2) return null; let best = null, low = 1e9;
  for (const q of list) {
    const words = q.key.split(' '), score = q.key === t ? 0 : words.includes(t) || words.at(-1) === t ? 1 : q.key.startsWith(t) ? 2 : words.some(w => w.startsWith(t)) ? 3 : q.key.includes(t) ? 4 : t.length > 3 ? 5 + Math.min(miss(t, q.key), ...words.map(w => miss(t, w) + 0.5)) : 99;
    const limit = 5 + Math.max(1, Math.floor(t.length / 4)) + 0.5, s = score + q.key.length * 0.001; if (score <= limit && s < low) { low = s; best = q; }
  }
  return best;
}
