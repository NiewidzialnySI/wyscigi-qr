// Szukanie ulicy po nazwie: bez polskich znaków, wielkości liter i skrótów „ul.”, „al.”.
let list = null, wait = null;
export const norm = s => String(s).toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/^\s*(ulica|ul|aleja|al|plac|pl)\s+/, '').replace(/\s+/g, ' ').trim();
export const loadUlice = (read = () => fetch(new URL('../miasto/ulice.json', import.meta.url), { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(`Ulice: ${r.status}`); return r.json(); })) => wait ??= read().then(d => { list = Object.entries(d).map(([name, p]) => ({ name, key: norm(name), x: p[0], z: p[1], a: p[2] ?? 0 })); return list.map(q => q.name); }, e => { wait = null; throw e; });
/** Odległość edycyjna, żeby literówka nie psuła szukania. */
function miss(a, b) { let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = q; } return p[b.length]; }
/** Miejsce do nawigacji: znane miejsce z mapy albo ulica. miejsca: [{ name, x, z }]. */
export function findMiejsce(text, miejsca) {
  const t = norm(text); if (t.length < 2) return null; const dom = findAdres(text); if (dom && !miejsca.some(m => norm(m.name) === t)) return dom; const M = miejsca.map(m => ({ m, k: norm(m.name) })), hit = M.find(q => q.k === t) ?? M.find(q => q.k.startsWith(t)) ?? (t.length > 3 ? M.find(q => q.k.includes(t)) : null), u = ulicaBezNumeru(text);
  if (hit && (hit.k === t || !u || u.key !== norm(rozbij(text).ulica))) return { name: hit.m.name, x: hit.m.x, z: hit.m.z }; return u?.dom ? u : u ? { name: u.name, x: u.x, z: u.z } : null;
}
/** Jak dobrze szukany tekst pasuje do nazwy: im mniej, tym lepiej; null, gdy wcale. */
function ocena(t, key) {
  const words = key.split(' '), score = key === t ? 0 : words.includes(t) || words.at(-1) === t ? 1 : key.startsWith(t) ? 2 : words.some(w => w.startsWith(t)) ? 3 : key.includes(t) ? 4 : t.length > 3 ? 5 + Math.min(miss(t, key), ...words.map(w => miss(t, w) + 0.5)) : 99;
  return score <= 5 + Math.max(1, Math.floor(t.length / 4)) + 0.5 ? score + key.length * 0.001 : null;
}
const najlepszy = (t, l) => { let best = null, low = 1e9; for (const q of l) { const s = ocena(t, q.key); if (s !== null && s < low) { low = s; best = q; } } return best; };
/** Najlepiej pasująca ulica albo null. */
export function findUlica(text) { const t = norm(text), f = pelny(text); return !list || t.length < 2 ? null : list.find(q => pelny(q.name) === f) ?? najlepszy(t, list); }
/** Jak norm, ale z „plac” i „aleja” w nazwie: ulica Kościuszki to nie Plac Kościuszki. */
function pelny(s) { return String(s).toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/^\s*(ul\.?|ulica)\s+/, '').replace(/^pl\.?\s/, 'plac ').replace(/^al\.?\s/, 'aleja ').replace(/[^a-z0-9]+/g, ' ').trim(); }

/* ---------- adresy z numerami domów (tools/adresy.py) ---------- */
let adresy = null, czekam = null;
export const loadAdresy = (read = () => fetch(new URL('../miasto/adresy.json', import.meta.url), { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(`Adresy: ${r.status}`); return r.json(); })) => czekam ??= read().then(d => { adresy = Object.entries(d).map(([name, s]) => ({ name, key: norm(name), full: pelny(name), s, get nr() { const v = this.s.split(';').map(q => { const [n, x, z] = q.split(','); return { n, x: +x, z: +z }; }); Object.defineProperty(this, 'nr', { value: v }); return v; } })); }, e => { czekam = null; throw e; });
/** Dzieli „Długa 41” na ulicę i numer; „11 Listopada” zostaje w całości. */
export function rozbij(napis) { const text = String(napis).trim().replace(/,?\s*Bydgoszcz$/i, '').replace(/^(.+?)\s+(\d+\s?[a-z]?(?:[/-]\d+\s?[a-z]?)?)\s*,\s*([^\d,]+)$/i, '$1, $3 $2'), m = /^(.*?[^\s,].*?|\S)[\s,]+(?:nr\.?\s*)?(\d+\s?[a-z]?(?:[/-]\d+\s?[a-z]?)?)$/i.exec(String(text).trim()); return m ? { ulica: m[1].trim(), nr: m[2].toLowerCase().replace(/\s/g, '') } : { ulica: String(text).trim(), nr: null }; }
const ulicaZNumerami = t => { const k = norm(t); if (!adresy || k.length < 2) return null; const f = pelny(t); return adresy.find(q => q.full === f) ?? adresy.find(q => q.key === k) ?? (u => u && adresy.find(q => q.name === u.name))(findUlica(t)) ?? najlepszy(k, adresy); };
/** Dom o podanym adresie: { name, ulica, x, z, dom, blisko }. Gdy nie ma takiego numeru, daje najbliższy. */
export function findAdres(text) {
  const { ulica, nr } = rozbij(text); if (!nr) return null; const u = ulicaZNumerami(ulica); if (!u) return null; const v = parseInt(nr, 10);
  const d = u.nr.find(q => q.n === nr) ?? u.nr.reduce((b, q) => { const p = Math.abs(parseInt(q.n, 10) - v) + (parseInt(q.n, 10) % 2 === v % 2 ? 0 : 0.5); return Number.isFinite(p) && (!b || p < b.p) ? { ...q, p } : b; }, null);
  return d && { name: `${u.name} ${d.n}`, ulica: u.name.split(',')[0], x: d.x, z: d.z, dom: true, blisko: d.n !== nr };
}
/** Adres, gdy jest numer, w innym razie ulica. */
export const findCel = text => findAdres(text) ?? ulicaBezNumeru(text);
/** Sama ulica: dokładna nazwa z planu, potem dokładna z listy adresów (środkowy dom), na końcu najbliższa podobna. */
function ulicaBezNumeru(text) {
  const { ulica } = rozbij(text), f = pelny(ulica), k = norm(ulica), z = (list ?? []).find(q => pelny(q.name) === f); if (z) return z;
  const a = adresy?.find(q => q.full === f) ?? (list?.some(q => q.key === k) ? null : adresy?.find(q => q.key === k)); if (a) { const d = a.nr[a.nr.length >> 1]; return { name: a.name, ulica: a.name.split(',')[0], key: a.key, x: d.x, z: d.z, dom: true }; }
  return findUlica(ulica) ?? findUlica(text);
}
/** Podpowiedzi do pola: ulice i miejsca, a gdy ulica jest już znana, numery domów. */
export function podpowiedzi(text, miejsca = [], ile = 7) {
  const s = String(text), { ulica, nr } = rozbij(s), spacja = /\s$/.test(s), szuk = nr && !spacja ? ulica : s, pelna = adresy?.find(q => q.full === pelny(szuk)) ?? adresy?.find(q => q.key === norm(szuk));
  if (pelna && (nr || spacja)) { const l = pelna.nr.filter(q => !nr || spacja || q.n.startsWith(nr)); if (l.length && !(l.length === 1 && l[0].n === nr)) return l.slice(0, 60).map(q => ({ n: `${pelna.name} ${q.n}`, nr: q.n })); if (nr) return []; }
  const t = norm(s); if (t.length < 2) return []; const out = [], jest = new Set(), rang = k => k === t ? 0 : k.startsWith(t) ? 1 : k.split(' ').some(w => w.startsWith(t)) ? 2 : t.length > 2 && k.includes(t) ? 3 : 9;
  for (const m of miejsca) { const r = rang(norm(m.name)); if (r < 9) out.push({ n: m.name, r: r - 0.5, opis: 'miejsce' }); }
  for (const l of [adresy ?? [], list ?? []]) for (const q of l) { if (jest.has(q.name)) continue; const r = rang(q.key); if (r > 8) continue; jest.add(q.name); out.push({ n: q.name, r: r + (q.name.includes(',') ? 0.4 : 0) + q.name.length * 0.001, opis: q.s ? 'ulica, wpisz numer' : 'ulica', dalej: !!q.s }); }
  if (!out.length) { const u = findUlica(s); if (u) out.push({ n: u.name, r: 5, opis: 'może ta ulica?', dalej: !!adresy?.some(q => q.name === u.name) }); }
  return out.sort((a, b) => a.r - b.r || a.n.localeCompare(b.n, 'pl')).slice(0, ile);
}
