// Dobieranie rozdzielczości na telefonie. Zmniejsza ją tylko wtedy, gdy to naprawdę przyspiesza obraz, i sama do niej wraca.
// Spowolnienie może brać się z procesora (doczytywanie miasta, dużo aut) i wtedy mniejszy obraz nic nie daje, a tylko psuje wygląd. Dlatego każda zmiana to próba: mierzymy przed i po, a nieudaną cofamy.
export const START = 0.85, NAJMNIEJ = 0.6;
const OKNO = 45, KROK = 0.17, WOLNO = 36, PLYNNIE = 20;

/** Typowy czas klatki: średnia bez piątej części najdłuższych, więc pojedyncze przycięcia nic nie znaczą. */
const typowy = l => { const s = [...l].sort((a, b) => a - b), n = Math.ceil(s.length * 0.8); let t = 0; for (let i = 0; i < n; i++) t += s[i]; return t / n; };

export function makeOstrosc() {
  let skala = START, okno = [], pomin = 0, czas = 0, proba = null, dol = { od: 3000, przerwa: 30000 }, gora = { od: 0, przerwa: 8000 };
  const zmien = s => { skala = s; okno = []; pomin = 6; }; // pierwsze klatki po zmianie rozmiaru są wolniejsze
  const odloz = q => { q.od = czas + q.przerwa; q.przerwa = Math.min(240000, q.przerwa * 2); };
  return {
    skala: () => skala, ustaw: zmien,
    /** Podaje czas kolejnej klatki w milisekundach i zwraca skalę obrazu. */
    klatka(ms) {
      czas += ms; if (pomin > 0) { pomin--; return skala; } okno.push(ms); if (okno.length < OKNO) return skala;
      const t = typowy(okno); okno = [];
      if (proba) {
        const { z, przed } = proba, wDol = skala < z; proba = null;
        if (wDol && t > przed * 0.92) { zmien(z); odloz(dol); } // mniejszy obraz nie pomógł
        else if (wDol) odloz(gora);
        else if (t > Math.max(PLYNNIE, przed * 1.12)) { zmien(z); odloz(gora); } // ostrzejszy obraz spowolnił grę
        return skala;
      }
      const s = t > WOLNO && skala > NAJMNIEJ && czas > dol.od ? Math.max(NAJMNIEJ, skala - KROK) : czas > gora.od && (t < PLYNNIE && skala < 1 || t <= WOLNO && skala < START) ? Math.min(t < PLYNNIE ? 1 : START, skala + KROK / 2) : skala;
      if (s !== skala) { proba = { z: skala, przed: t }; zmien(s); }
      return skala;
    },
  };
}
