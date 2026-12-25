// Zasady Chowanego: etapy szukającego, podpowiedzi, łapanie, strefa i kryjówki botów. Bez DOM i three.js.
import { grunt, height, inBuilding, inWater, outside, roof, street, tafla, tileAt, touch } from './miasto.js';
import { podZiemia, wolne } from './tunele.js';

/** Chowający jeżdżą tylko zwykłymi autami, takimi jak w ruchu ulicznym. */
export const CHOWAJACY = ['hatchback', 'sedan', 'suv', 'dostawczak', 'taxi'];
/** Tyle sekund jest na schowanie się; potem runda trwa tyle minut, ile wybrano. */
export const UKRYJ = 60, RUNDY = { 3: 'Krótka', 5: 'Normalna', 8: 'Długa' };
/** Gra toczy się w kole o tym promieniu (2 jednostki to metr). */
export const STREFA = 700;
/** Broń szukającego. zasieg w jednostkach, stozek: jak daleko od celownika pomaga (rad), przerwa między strzałami, grzeje: ile dokłada pudło (1 to przegrzanie). */
export const BRON = {
  woda: { nazwa: 'Woda', zasieg: 60, stozek: 0.32, trwa: 1.6, przerwa: 2.6, grzeje: 0 },
  siatka: { nazwa: 'Siatka', zasieg: 84, stozek: 0.22, przerwa: 1.1, grzeje: 0.36 },
  dzialko: { nazwa: 'Działko', zasieg: 130, stozek: 0.3, przerwa: 0.7, grzeje: 0.3 },
};
/** Pojazdy szukającego; od: część czasu szukania, po której się pojawia. Od ostatniego chowający mogą uciekać. */
export const ETAPY = [
  { id: 'maluch', od: 0, nazwa: 'Maluch', opis: 'łapiesz dotknięciem' },
  { id: 'straz', od: 0.2, nazwa: 'Straż', bron: 'woda', opis: 'łapiesz armatką wodną' },
  { id: 'policja', od: 0.42, nazwa: 'Policja', bron: 'siatka', opis: 'sygnały i siatka' },
  { id: 'robot', od: 0.62, nazwa: 'Robot', opis: 'wysoki skok i laser' },
  { id: 'dron', od: 0.79, nazwa: 'Dron', bron: 'dzialko', opis: 'działko i radar' },
];
export const FINAL = ETAPY.at(-1).od, TRZYMA = 8; // tyle sekund ma szukający na drugie trafienie
/** Podpowiedzi. duzy i maly: promień koła na początku i na końcu, do: przy jakiej części szukania jest już najmniejsze. goraco: od ilu jednostek podaje prawdziwą odległość, znak: z jak daleka widać znacznik nad autem. */
export const SLAD = { duzy: 240, maly: 50, do: 0.8, goraco: 100, znak: 120 };
/** Co ile sekund ukryte auto się odzywa: na początku, od połowy i w finale. */
export const coOdzew = p => (p >= FINAL ? 5 : p >= 0.4 ? 9 : 14);
/** Radar drona. zasieg w jednostkach, obieg: ile sekund trwa pełny obrót, gasnie: po ilu sekundach punkt znika. */
export const RADAR = { zasieg: 220, obieg: 5, gasnie: 3 };
const kat = d => Math.atan2(Math.sin(d), Math.cos(d));

/** Która to część rundy po t sekundach od startu. */
export function faza(t, min) { return t < UKRYJ ? 'ukryj' : t >= UKRYJ + min * 60 ? 'koniec' : t < UKRYJ + min * 60 * FINAL ? 'szukaj' : 'final'; }
/** Jaka część szukania już minęła, od 0 do 1. */
export const postep = (t, min) => Math.max(0, Math.min(1, (t - UKRYJ) / (min * 60)));
export const etap = (t, min) => { const p = postep(t, min); let i = 0; while (i + 1 < ETAPY.length && p >= ETAPY[i + 1].od) i++; return i; };
/** Ile sekund zostało do etapu i. */
export const doEtapu = (i, t, min) => UKRYJ + min * 60 * ETAPY[i].od - t;

const losowa = s => { let h = 2166136261; for (const z of s) h = Math.imul(h ^ z.charCodeAt(0), 16777619); h = Math.imul(h ^ h >>> 15, 2246822507); return ((h ^ h >>> 13) >>> 0) / 4294967296; };
/** Podpowiedź na mapie: koło, w którym na pewno jest chowający się. Z czasem maleje, a mniejsze zawsze mieści się w większym, więc kilka kół naraz nic więcej nie zdradza. */
export function slad(nr, klucz, x, z, t, min) {
  if (t < UKRYJ) return null; const p = postep(t, min), co = p >= FINAL ? 4 : 12, q = Math.floor((t - UKRYJ) / co) * co / (min * 60), r = SLAD.duzy - (SLAD.duzy - SLAD.maly) * Math.max(0, Math.min(1, q / SLAD.do));
  const a = losowa(`${nr} ${klucz}`) * 6.283, d = r * (0.25 + 0.5 * losowa(`${klucz} ${nr}`)); return { x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, r, k: Math.floor((t - UKRYJ) / co) };
}

/** Czy auto jest całe pod wodą. */
const podWoda = c => { const l = tafla(c.x, c.z, c.y); return l !== null && c.y + 1.75 * (c.robot ? 6 : c.skala ?? 1) < l; };
/** Czy z a widać b: nie przez ściany, ziemię ani taflę wody. h: wysokość oczu albo lufy nad a. */
export function widac(a, b, h = 1.6) {
  const pa = podZiemia(a.x, a.z, a.y), pb = podZiemia(b.x, b.z, b.y); if (pa !== pb || podWoda(a) !== podWoda(b)) return false;
  const y0 = a.y + h, y1 = b.y + 1, dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), n = Math.ceil(d / 1.6), mokro = podWoda(a);
  for (let i = 1; i < n; i++) {
    const u = i / n, x = a.x + dx * u, z = a.z + dz * u, y = y0 + (y1 - y0) * u; if (pa) { if (!wolne(x, z, y, a.x, a.z)) return false; continue; }
    if (y < (mokro ? grunt(x, z, y) : height(x, z)) - 0.4 || y < (roof(x, z) ?? -1e9) - 0.3) return false;
  }
  return true;
}

/** Stan gracza w rundzie. rola: s – szuka od początku, c – chowa się, z – złapany, więc też szuka. */
export const nowyStan = rola => ({ rola, zlapany: null, licz: 0, ost: -99, trzyma: null, czeka: 0, cieplo: 0, zar: false, sika: 0, razy: 0, etap: -1, top: 0, strzal: [0, 0, 0, 0], ciosy: new Map() });
export const szuka = s => s?.rola === 's' || s?.rola === 'z';
/** Trafienie chowającego: pierwsze spowalnia, drugie w krótkim czasie łapie, dotknięcie (ile 2) łapie od razu. Zwraca true, gdy złapany. */
export function trafiony(s, c, t, ile = 1) {
  if (s.rola !== 'c' || ile <= 0) return false; s.licz = (t - s.ost < TRZYMA ? s.licz : 0) + ile; s.ost = t; c.jam = Math.max(c.jam, 2.5); c.boost = 0; c.vx *= 0.4; c.vz *= 0.4;
  if (s.licz < 2) return false; s.rola = 'z'; s.zlapany = t; s.trzyma = null; c.jam = 0; return true;
}
/** Ten sam cel nie może oberwać kilka razy w jednej chwili. */
export function mozeTrafic(s, klucz, t, co) { if (t - (s.ciosy.get(klucz) ?? -99) < co) return false; s.ciosy.set(klucz, t); return true; }

/** Czy szukający dotyka chowającego się. */
export function dotyka(c, o) { const r = c.robot ? 7.5 : 4.4; return Math.abs(c.x - o.x) < r && Math.abs(c.z - o.z) < r && Math.hypot(c.x - o.x, c.z - o.z) < r && Math.abs(o.y - c.y) < (c.robot ? 7 : 3.2) && podZiemia(c.x, c.z, c.y) === podZiemia(o.x, o.z, o.y); }
/** Radar: promień obraca się wokół c i zapala punkt tam, gdzie auto było, gdy przez nie przeszedł. Pod wodą nic nie widzi. pam pamięta punkty między wywołaniami. */
export function radar(c, cele, t, pam) {
  const a = t / RADAR.obieg * 6.2832 % 6.2832, nowe = []; for (const { klucz, car: o } of cele) {
    const dx = o.x - c.x, dz = o.z - c.z, nr = Math.floor((t / RADAR.obieg * 6.2832 - Math.atan2(dz, dx)) / 6.2832), q = pam.get(klucz); if (q?.nr === nr) continue;
    if (!q || Math.hypot(dx, dz) > RADAR.zasieg || podWoda(o)) { pam.set(klucz, { nr, t: -99 }); continue; } pam.set(klucz, { nr, t, x: o.x, z: o.z }); nowe.push(klucz);
  }
  return { a, nowe, punkty: cele.map(q => pam.get(q.klucz)).filter(q => t - q.t < RADAR.gasnie).map(q => ({ x: q.x, z: q.z, sila: 1 - (t - q.t) / RADAR.gasnie })) };
}
const LUFA = { straz: 2.8, policja: 1.8, dron: 0.4 };
export const lufa = id => LUFA[id] ?? 1.6;
/** Najbliższy widoczny cel przy celowniku. Dron celuje też prosto w dół. */
export function wCelu(c, cele, b, h, dron = false) {
  let best = null, far = b.zasieg; for (const q of cele) { const o = q.car, dx = o.x - c.x, dz = o.z - c.z, d = Math.hypot(dx, dz); if (Math.hypot(d, o.y - c.y) >= far || !(dron && d < 16) && Math.abs(kat(Math.atan2(dz, dx) - c.a - (dron ? c.oko ?? 0 : 0))) > b.stozek + Math.min(0.5, 2 / Math.max(d, 1)) || !widac(c, o, h)) continue; far = Math.hypot(d, o.y - c.y); best = q; } return best;
}
/** Stygnięcie i przerwy między strzałami. */
export function stygnie(s, dt) { s.czeka = Math.max(0, s.czeka - dt); s.cieplo = Math.max(0, s.cieplo - dt * (s.zar ? 0.36 : 0.2)); if (!s.cieplo) s.zar = false; }
/** Strzał: zwraca null, gdy broń jeszcze nie gotowa, albo { cel, x, y, z }: w co i dokąd poleciał. */
export function strzel(s, c, cele, id, bron) {
  const b = BRON[bron]; if (!b || s.czeka > 0 || s.zar || c.spin > 0) return null; const h = lufa(id), q = wCelu(c, cele, b, h, id === 'dron'); s.czeka = b.przerwa; if (b.trwa) s.sika = b.trwa;
  if (!q && b.grzeje && (s.cieplo += b.grzeje) >= 1) { s.cieplo = 1; s.zar = true; }
  const w = q ? { x: q.car.x, y: q.car.y + 0.8, z: q.car.z } : wDal(c, b, h, id === 'dron'); s.strzal = [s.strzal[0] + 1, w.x, w.y, w.z]; return { cel: b.trwa ? null : q, ...w };
}
/** Dokąd leci strzał bez celu: do pierwszej ściany, ziemi albo wody. */
export function wDal(c, b, h, dron) {
  const A = c.a + (dron ? c.oko ?? 0 : 0), P = dron && c.okoP !== undefined ? c.okoP : null, cs = Math.cos(A), sn = Math.sin(A), L = b.zasieg * (dron ? 0.7 : 0.95) * Math.cos(P ?? 0), spad = P !== null ? -Math.tan(P) : dron ? Math.max(4, c.hop ?? 0) / L : 0.02, krok = 2 * Math.cos(P ?? 0); let d = krok, y = c.y + h; for (; d < L; d += krok) { y = c.y + h - spad * d; const x = c.x + cs * d, z = c.z + sn * d; if (y < height(x, z) || y < (roof(x, z) ?? -1e9)) break; } return { x: c.x + cs * d, y, z: c.z + sn * d };
}

/** Trzyma auto w miejscu: zanim ktoś ruszy albo gdy nie wolno zmieniać kryjówki. Najpierw pozwala wylądować i wyhamować. */
export function trzymaj(s, c, stoj, dt) {
  if (!stoj) { s.trzyma = null; return; } const T = s.trzyma;
  if (T) { Object.assign(c, { x: T.x, z: T.z, a: T.a, vx: 0, vz: 0, yaw: 0, speed: 0, slip: 0 }); if (T.y !== undefined) { c.y = T.y; c.vy = 0; c.air = T.wisi; } return; }
  const k = Math.max(0, 1 - 5 * dt); c.vx *= k; c.vz *= k; c.wings = false; c.boost = 0; c.drift = c.burn = 0; if (!c.air && Math.hypot(c.vx, c.vz) < 1.2) s.trzyma = { x: c.x, z: c.z, a: c.a, y: c.y, wisi: false };
}
/** Granica strefy odbija auto do środka. Zwraca true, gdy właśnie w nią uderzyło. */
export function granica(R, c) {
  const dx = c.x - R.x, dz = c.z - R.z, d = Math.hypot(dx, dz); if (d <= STREFA) return false; const nx = dx / d, nz = dz / d, v = c.vx * nx + c.vz * nz; if (d - STREFA < 6) { c.x -= nx * (d - STREFA); c.z -= nz * (d - STREFA); } else { c.x -= nx * 6; c.z -= nz * 6; }
  if (v > 0) { c.vx -= nx * v * 1.4; c.vz -= nz * v * 1.4; } return v > 4;
}

/** Miejsca dla botów: na uboczu, przy ścianach, w zaułkach i pod wodą. Tylko tam, gdzie miasto jest już wczytane. */
export function kryjowki(ile, x, z, rng = Math.random) {
  const kand = []; for (let i = 0; i < 900 && kand.length < ile * 26; i++) {
    const a = rng() * 6.283, d = 130 + (STREFA * 0.86 - 130) * Math.sqrt(rng()), X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (![[0, 0], [40, 0], [-40, 0], [0, 40], [0, -40]].every(([p, q]) => tileAt(X + p, Z + q)) || outside(X, Z) || inBuilding(X, Z) || podZiemia(X, Z, height(X, Z) - 2)) continue;
    const mokro = inWater(X, Z), y = mokro ? grunt(X, Z, height(X, Z)) : height(X, Z); if (mokro) { const l = tafla(X, Z, y); if (l === null || l - y < 3.2) continue; } else if (touch(X, Z, 2.6)) continue;
    let sciany = 0; if (!mokro) for (let k = 0; k < 8; k++) if (inBuilding(X + Math.cos(k * 0.785) * 9, Z + Math.sin(k * 0.785) * 9) || touch(X + Math.cos(k * 0.785) * 5, Z + Math.sin(k * 0.785) * 5, 1.5)) sciany++;
    const u = mokro ? null : street(X, Z, 30); if (u && u.d < (u.w ?? 8) / 2 + 2) continue; // nie na środku ulicy
    kand.push({ x: X, z: Z, y, mokro, a: rng() * 6.283, ocena: (mokro ? 4 : sciany) + (u ? 0 : 2) + rng() * 2.5 });
  }
  kand.sort((p, q) => q.ocena - p.ocena); const out = [], zmiesci = k => k.mokro ? out.filter(o => o.mokro).length < Math.ceil(ile / 3) : true; for (const od of [220, 90, 0]) for (const k of kand) if (out.length < ile && !out.includes(k) && zmiesci(k) && out.every(o => Math.hypot(o.x - k.x, o.z - k.z) > od)) out.push(k); return out; // pod wodą najwyżej co trzeci bot
}

/** Dane startu z sieci: środek strefy, kto szuka i los, który gracz na jego urządzeniu. Null, gdy są złe. */
export function czytajDane(d) {
  if (!Array.isArray(d) || d.length !== 4) return null; const [x, z, kto, los] = d; if (![x, z].every(v => Number.isFinite(v) && Math.abs(v) < 60000) || outside(x, z) || typeof kto !== 'string' || !/^[0-9a-f]{16}$/.test(kto) || !Number.isFinite(los) || los < 0 || los >= 1) return null; return { x, z, kto, los };
}
/** Losuje szukającego, ale nie tego samego dwa razy z rzędu. */
export function losuj(lista, ostatni, rng = Math.random) { const l = lista.length > 1 ? lista.filter(q => q !== ostatni) : lista; return l[Math.floor(rng() * l.length)]; }

const r1 = v => Math.round(v * 10) / 10;
/** Stan aut do wysłania. trafienia: ile razy trafiliśmy cudze auta (sumy, więc zgubiona wiadomość nic nie psuje). */
export const spakujStan = (nr, stany, trafienia) => [nr, [...trafienia], stany.map(s => [s.rola, s.zlapany === null ? -1 : r1(s.zlapany), s.strzal[0], ...s.strzal.slice(1).map(r1)])];
/** Sprawdza wiadomość z sieci; null, gdy jest zła albo z innej rundy. */
export function rozpakujStan(h, nr) {
  if (!Array.isArray(h) || h.length !== 3 || h[0] !== nr || !Array.isArray(h[1]) || !Array.isArray(h[2])) return null; const L = v => Number.isFinite(v) && Math.abs(v) < 1e6;
  return { trafienia: h[1].slice(0, 60).filter(q => Array.isArray(q) && typeof q[0] === 'string' && q[0].length < 20 && Number.isInteger(q[1]) && q[1] > 0 && q[1] < 1e6), auta: h[2].slice(0, 6).map(q => Array.isArray(q) && q.length === 6 && ['s', 'c', 'z'].includes(q[0]) && q.slice(1).every(L) ? { rola: q[0], zlapany: q[1] < 0 ? null : q[1], strzal: q.slice(2) } : null) };
}
