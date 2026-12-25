// Punkty, poziomy i dobieranie przeciwników. Bez DOM, sieci i three.js.
// Każde urządzenie liczy swój poziom samo i trzyma go u siebie, więc ranking jest na słowo honoru, dopóki gra nie ma własnego serwera.
import { UKRYJ } from './chowany.js';

export const GRY = { wyscig: 'Wyścig', chowany: 'Chowany' };
/** Poziom na początku, liczba gier ustalających poziom i największy skład meczu. */
export const START = 1000, PROBA = 5, SKLAD = 6;
const WAGA_PROBY = 160, WAGA = 48, MIN = 100, MAX = 3000; // ile najwyżej zmienia jedna gra: w pierwszych pięciu więcej, żeby szybko trafić na swój poziom
const RANGI = [[1350, 'Diament'], [1200, 'Platyna'], [1050, 'Złoto'], [900, 'Srebro'], [0, 'Brąz']];
export const ranga = p => RANGI.find(r => p >= r[0])[1];
export const opisPoziomu = r => (r.n < PROBA ? `ustalam poziom, gra ${r.n + 1} z ${PROBA}` : `${ranga(r.p)}, ${r.p}`);

/** Szansa gracza z poziomem a na wygraną z graczem b. */
export const szansa = (a, b) => 1 / (1 + 10 ** ((b - a) / 400));
/** Nowy stan { p, n } po meczu. rywale: [{ p, s }], gdzie s to 1 za wygraną z tą osobą, 0,5 za remis i 0 za przegraną. */
export function poMeczu({ p, n }, rywale) {
  if (!rywale.length) return { p, n }; const d = rywale.reduce((a, r) => a + r.s - szansa(p, r.p), 0) / rywale.length;
  return { p: Math.max(MIN, Math.min(MAX, Math.round(p + (n < PROBA ? WAGA_PROBY : WAGA) * d))), n: n + 1 };
}

/** Wynik a przeciw b. Wyścig: { finish, progress }, Chowany: { rola, zlapany }; uciekl: wyszedł przed końcem. */
export function para(gra, a, b) {
  const wiecej = (x, y) => (x === y ? 0.5 : x > y ? 1 : 0);
  if (gra === 'wyscig') {
    if (b.uciekl && b.finish === null) return 1; if (a.finish !== null || b.finish !== null) return wiecej(-(a.finish ?? Infinity), -(b.finish ?? Infinity)); return wiecej(a.progress, b.progress);
  }
  if (b.uciekl) return 1; if (a.rola === 's') return b.rola === 'z' ? 1 : 0; if (b.rola === 's') return a.rola === 'z' ? 0 : 1;
  return wiecej(a.rola === 'z' ? a.zlapany : Infinity, b.rola === 'z' ? b.zlapany : Infinity);
}

/** Punkty po wyścigu za miejsce i (od 0) na liście [{ finish, bot }]: za metę i za każdego pokonanego, za bota połowa. */
export function punktyWyscigu(i, lista) { return lista[i].finish === null ? 5 : 20 + lista.slice(i + 1).reduce((s, r) => s + (r.bot ? 10 : 20), 0); }
/** Punkty po Chowanym. Szukający: za część znalezionych. Chowający się: za czas w ukryciu i za dotrwanie do końca. t: czas rundy, min: minuty szukania. */
export function punktyChowany(s, wszyscy, t, min) {
  if (s.rola === 's') { const ch = wszyscy.filter(q => q.rola !== 's'); return 10 + (ch.length ? Math.round(90 * ch.filter(q => q.rola === 'z').length / ch.length) : 0); }
  const czas = Math.max(0, Math.min(1, ((s.rola === 'z' ? s.zlapany : t) - UKRYJ) / (min * 60))); return 10 + Math.round(60 * czas) + (s.rola !== 'z' && czas > 0.99 ? 30 : 0);
}

/* ---------- szukanie meczu ---------- */

/** Jak daleki poziom pasuje po t sekundach czekania; po minucie już każdy, bo lepszy taki mecz niż żaden. */
export const tolerancja = t => (t >= 60 ? Infinity : 100 + 8 * t);
/** Dzieli szukających [{ id, p, t }] na mecze. Najdłużej czekający wybiera pierwszy, najbliższych sobie poziomem. Każde urządzenie liczy to samo. */
export function dobierz(lista) {
  const wolni = [...lista].sort((a, b) => b.t - a.t || (a.id < b.id ? -1 : 1)), out = [];
  while (wolni.length) {
    const a = wolni.shift(), pasuja = wolni.filter(b => Math.abs(a.p - b.p) <= tolerancja(a.t)).sort((x, y) => Math.abs(a.p - x.p) - Math.abs(a.p - y.p) || (x.id < y.id ? -1 : 1)).slice(0, SKLAD - 1);
    for (const b of pasuja) wolni.splice(wolni.indexOf(b), 1); out.push([a, ...pasuja]);
  }
  return out;
}
const NA_RESZTE = 5; // tyle sekund czekamy, aż dołączy ktoś jeszcze
/** Skład meczu, który ma teraz ogłosić gracz `ja`, albo null. */
export function mojMecz(ja, lista) { const g = dobierz(lista).find(q => q[0].id === ja); return g && g.length > 1 && (g.length === SKLAD || g.every(q => q.t >= NA_RESZTE)) ? g.map(q => q.id) : null; }
/** Kod pokoju wynika ze składu, więc dwa takie same ogłoszenia naraz prowadzą w to samo miejsce. */
export const kodMeczu = ids => `mecz ${[...ids].sort().join(' ')}`;

const urzadzenie = id => typeof id === 'string' && /^[0-9a-f]{16}$/.test(id), liczba = (v, a, b) => Number.isFinite(v) && v >= a && v <= b;
/** Ogłoszenie szukającego z sieci: { gra, p, t } albo null. */
export const czytajSzuka = q => (Array.isArray(q) && Object.hasOwn(GRY, q[0]) && liczba(q[1], MIN, MAX) && liczba(q[2], 0, 1e5) ? { gra: q[0], p: q[1], t: q[2] } : null);
export const czytajSklad = q => (Array.isArray(q) && Object.hasOwn(GRY, q[0]) && Array.isArray(q[1]) && q[1].length > 1 && q[1].length <= SKLAD && q[1].every(urzadzenie) && new Set(q[1]).size === q[1].length ? { gra: q[0], ids: q[1] } : null);
/** Wizytówka gracza w pokoju meczu: { kto, p, n } albo null. */
export const czytajWizytowke = q => (Array.isArray(q) && typeof q[0] === 'string' && /^[0-9a-f]{16}$/.test(q[0]) && liczba(q[1], MIN, MAX) && Number.isInteger(q[1]) && Number.isInteger(q[2]) && liczba(q[2], 0, 1e6) ? { kto: q[0], p: q[1], n: q[2] } : null);

/* ---------- profil ---------- */

const ZNANYCH = 30;
/** Profil z pamięci przeglądarki; złe pola zastępuje nowymi. */
export function czytajProfil(tekst, noweId) {
  let q = null; try { q = JSON.parse(tekst ?? 'null'); } catch { /* zły zapis */ } if (!q || typeof q !== 'object') q = {};
  const calk = (v, a, b, d) => (Number.isInteger(v) && v >= a && v <= b ? v : d), rank = {}; for (const g of Object.keys(GRY)) rank[g] = { p: calk(q.rank?.[g]?.p, MIN, MAX, START), n: calk(q.rank?.[g]?.n, 0, 1e6, 0) };
  return {
    id: urzadzenie(q.id) ? q.id : noweId(), pkt: calk(q.pkt, 0, 1e9, 0), rank,
    znani: (Array.isArray(q.znani) ? q.znani : []).filter(z => z && urzadzenie(z.id) && Object.hasOwn(GRY, z.gra) && typeof z.imie === 'string' && czytajWizytowke([z.id, z.p, z.n])).slice(0, ZNANYCH * 2),
    trwa: q.trwa && Object.hasOwn(GRY, q.trwa.gra) && Array.isArray(q.trwa.rywale) && q.trwa.rywale.every(p => liczba(p, MIN, MAX)) ? { gra: q.trwa.gra, rywale: q.trwa.rywale, t: Number(q.trwa.t) || 0 } : null,
  };
}
/** Zapamiętuje spotkanego gracza; najnowsi są z przodu. */
export function poznaj(profil, z) { profil.znani = [z, ...profil.znani.filter(q => q.id !== z.id || q.gra !== z.gra)]; const ile = {}; profil.znani = profil.znani.filter(q => (ile[q.gra] = (ile[q.gra] ?? 0) + 1) <= ZNANYCH); }
/** Tabela jednej gry: ja i gracze spotkani w meczach, od najlepszego. Kto nie ma pięciu gier, stoi na końcu. */
export function tabela(profil, gra, imie) {
  return [{ id: profil.id, imie, ja: true, ...profil.rank[gra] }, ...profil.znani.filter(z => z.gra === gra && z.id !== profil.id)].sort((a, b) => (b.n >= PROBA) - (a.n >= PROBA) || b.p - a.p);
}
