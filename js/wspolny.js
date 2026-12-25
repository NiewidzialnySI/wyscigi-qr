// Wyścig w pokoju: kto zaczyna, kto już wczytał trasę i kiedy wszyscy ruszają. Bez DOM i three.js.
// Serwer może zgubić wiadomość, dlatego każdy stale powtarza cały stan zamiast pojedynczych poleceń.
const CZEKAJ = 25, ODLICZ = 3.4, SPOZNIONY = 12;
const liczba = (v, a, b) => Number.isFinite(v) && v >= a && v <= b;

export function createWspolny(ja) {
  let w = null, gotowy = 0; const konczone = new Set(), inni = new Map(); // inni: urządzenie -> numer wyścigu, na który jest gotowe
  const zakoncz = () => { if (w) konczone.add(w.nr); w = null; gotowy = 0; inni.clear(); };
  return {
    stan: () => w, zakoncz,
    /** Ten gracz wciska Start: reszta pokoju dostaje trasę i liczbę okrążeń. */
    zacznij(tor, okr, teraz, dane = null) { zakoncz(); w = { dane, nr: 1 + Math.floor(Math.random() * 1e9), tor, okr, kto: ja, od: teraz, t0: null, ruszyl: false }; return w; },
    /** Trasa wczytana. */
    gotow(nr) { if (w?.nr === nr) gotowy = nr; },
    /** Dołącza do wiadomości wysyłanej do pokoju. */
    wiadomosc: teraz => w ? { gt: gotowy, ...(w.kto === ja ? { w: [w.nr, w.tor, w.okr, w.t0 === null ? -1 : Math.round((teraz - w.t0) * 100) / 100, ...(w.dane ? [w.dane] : [])] } : {}) } : {},
    /** Wiadomość innego urządzenia; zwraca „nowy”, gdy trzeba wczytać trasę. `wolny`: nie jesteśmy w trakcie jazdy. */
    odbierz(id, m, teraz, wolny) {
      if (Number.isInteger(m.gt)) inni.set(id, m.gt); const q = m.w; if (!Array.isArray(q) || (q.length !== 4 && q.length !== 5)) return null; const [nr, tor, okr, od, dane = null] = q; // dane: dodatkowe ustawienia mini gry, sprawdza je host
      if (!Number.isInteger(nr) || konczone.has(nr) || typeof tor !== 'string' || tor.length > 30 || !Number.isInteger(okr) || !liczba(okr, 1, 20) || !liczba(od, -1, 1e5)) return null;
      if (w?.nr === nr) { w.slych = teraz; if (od >= 0 && w.t0 === null) w.t0 = teraz - od; return null; }
      if (od > SPOZNIONY || (!wolny && !w)) return null; if (w && (w.ruszyl || w.kto < id)) return null; // dwa Starty naraz: wygrywa mniejszy numer urządzenia
      zakoncz(); w = { dane, nr, tor, okr, kto: id, od: teraz, slych: teraz, t0: od >= 0 ? teraz - od : null, ruszyl: false }; inni.set(id, m.gt); return 'nowy';
    },
    /** Co klatkę; zwraca czas do startu, gdy pora odliczać, albo „koniec”, gdy zaczynający zniknął. */
    krok(teraz, ludzie) {
      if (!w || w.ruszyl) return null;
      if (w.kto === ja) { if (w.t0 === null && gotowy === w.nr && (ludzie.every(id => inni.get(id) === w.nr) || teraz - w.od > CZEKAJ)) w.t0 = teraz; }
      else if (w.t0 === null && teraz - w.slych > CZEKAJ) { zakoncz(); return 'koniec'; }
      if (w.t0 === null || gotowy !== w.nr) return null; w.ruszyl = true; return Math.max(0.3, ODLICZ - (teraz - w.t0));
    },
    czekamyNa: ludzie => (w && !w.ruszyl ? ludzie.filter(id => inni.get(id) !== w.nr) : []),
  };
}
