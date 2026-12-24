// Serwery i czat: lista serwerów, hasła i wiadomości. Bez DOM i three.js.
// Nie ma stałego serwera gry: lista powstaje z ogłoszeń, które co kilka sekund wysyła jedna osoba z każdego serwera.
import { MAX_GOSCI, ZNAKI_KODU } from './ekipa.js';

export const MAX = MAX_GOSCI + 1, LISTA = 'lista serwerow', OGLOS = 4, ZNIKA = 13, MIN_HASLO = 4;
/** Serwery publiczne są na liście zawsze, także puste. */
export const PUBLICZNE = [['rynek', 'Stary Rynek'], ['wyspa', 'Wyspa Młyńska'], ['fordon', 'Fordon'], ['myslecinek', 'Myślęcinek']].map(([id, nazwa]) => ({ id, nazwa }));
const publiczny = id => PUBLICZNE.find(s => s.id === id), wlasny = id => typeof id === 'string' && id.length === 12 && [...id].every(z => ZNAKI_KODU.includes(z));
export const czytajId = id => (publiczny(id) || wlasny(id) ? id : null);
export const noweId = () => Array.from(crypto.getRandomValues(new Uint32Array(12)), v => ZNAKI_KODU[v % ZNAKI_KODU.length]).join('');
/** Tekst od innych graczy: bez znaków sterujących i odwracających kolejność liter, najwyżej n znaków. */
export const czysc = (s, n) => [...String(s ?? '').replace(/\s/g, ' ').replace(/\p{C}/gu, '').replace(/ +/g, ' ').trim()].slice(0, n).join('').trim();

/** Kod serwera, z którego powstaje klucz szyfrowania. Przy haśle liczy się także z hasła; `v` pozwala sprawdzić hasło, nie zdradzając kodu. */
export async function kodSerwera(id, haslo = '') {
  if (!haslo) return { kod: `${publiczny(id) ? 'publiczny' : 'otwarty'} ${id}`, v: '' };
  const enc = new TextEncoder(), key = await crypto.subtle.importKey('raw', enc.encode(haslo), 'PBKDF2', false, ['deriveBits']);
  const b = Array.from(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(`wyscigi-qr serwer ${id}`), iterations: 250000 }, key, 256)), q => q.toString(16).padStart(2, '0')).join('');
  return { kod: b.slice(0, 48), v: b.slice(48) };
}

export function createLista() {
  const znane = new Map();
  return {
    /** Ogłoszenie z sieci; zła treść jest pomijana. */
    przyjmij(s, teraz) {
      if (!s || typeof s !== 'object' || !czytajId(s.id) || !Number.isInteger(s.ile) || s.ile < 0 || s.ile > MAX) return;
      if (!s.ile) { znane.delete(s.id); return; }
      const stary = znane.get(s.id); if (stary) { stary.ile = s.ile; stary.kiedy = teraz; return; } // nazwy i hasła działającego serwera nikt nie podmieni
      const p = publiczny(s.id), v = !p && typeof s.v === 'string' && /^[0-9a-f]{16}$/.test(s.v) ? s.v : '', nazwa = p?.nazwa ?? czysc(s.nazwa, 24); if (!nazwa || znane.size >= 60) return;
      znane.set(s.id, { id: s.id, nazwa, v, ile: s.ile, kiedy: teraz });
    },
    sprzataj(teraz) { for (const [id, s] of znane) if (teraz - s.kiedy > ZNIKA) znane.delete(id); },
    daj: id => znane.get(id) ?? (publiczny(id) ? { ...publiczny(id), v: '', ile: 0 } : null),
    /** Najpierw publiczne, potem własne od najpełniejszego. */
    wszystkie() { return [...PUBLICZNE.map(p => this.daj(p.id)), ...[...znane.values()].filter(s => !publiczny(s.id)).sort((a, b) => b.ile - a.ile || a.nazwa.localeCompare(b.nazwa, 'pl'))]; },
  };
}

/** Czat: sieć może zgubić wiadomość, więc każda jest przez kilka sekund dołączana do wysyłanego stanu, a odbiorca pomija powtórki. */
export const DLUGOSC = 160;
const TRZYMAJ = 6, OKNO = 10, WYSLE = 5, PRZYJME = 8;
export function createCzat() {
  let nr = 0, moje = [], czasy = []; const inni = new Map(), wyciszeni = new Set();
  return {
    wyciszeni,
    /** Zwraca [tekst do pokazania, powód odmowy]. */
    napisz(tekst, teraz) {
      const t = czysc(tekst, DLUGOSC); if (!t) return ['', '']; czasy = czasy.filter(c => teraz - c < OKNO);
      if (czasy.length >= WYSLE) return ['', 'Za szybko. Odczekaj chwilę.']; czasy.push(teraz); moje.push({ nr: ++nr, t, do: teraz + TRZYMAJ }); return [t, ''];
    },
    wiadomosc(teraz) { moje = moje.filter(q => q.do > teraz); return moje.length ? { cz: moje.map(q => [q.nr, q.t]) } : {}; },
    /** Nowe wiadomości od urządzenia `id`; limit działa też u odbiorcy, bo nadawca mógł zmienić program. */
    odbierz(id, cz, teraz) {
      if (!Array.isArray(cz)) return []; let p = inni.get(id); if (!p) inni.set(id, p = { nr: 0, czasy: [] }); const out = [];
      for (const q of cz.slice(0, 10)) {
        if (!Array.isArray(q) || !Number.isSafeInteger(q[0]) || q[0] <= p.nr || typeof q[1] !== 'string') continue; p.nr = q[0];
        p.czasy = p.czasy.filter(c => teraz - c < OKNO); if (p.czasy.length >= PRZYJME) continue; p.czasy.push(teraz);
        const t = czysc(q[1].slice(0, 1000), DLUGOSC); if (t && !wyciszeni.has(id)) out.push(t);
      }
      return out;
    },
    zapomnij(id) { inni.delete(id); wyciszeni.delete(id); },
  };
}
