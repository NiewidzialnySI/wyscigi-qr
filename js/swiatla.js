// Światła auta: co wybrał kierowca i co z tego świeci w danej chwili. Bez DOM i three.js.
export const SWIATLA = ['Światła zgaszone', 'Światła postojowe', 'Światła mijania', 'Światła drogowe'];
export const MIJANIA = 2, DROGOWE = 3;
/** Przełącznik jak w aucie: mijania, drogowe, zgaszone, postojowe. */
export const nastepne = s => ((s ?? MIJANIA) + 1) % SWIATLA.length;
/**
 * Jasność lamp od 0 do 1: przod, dlugie, tyl, stop, cofania; plama to snop na jezdni po zmroku.
 * Stop świeci tylko wtedy, gdy auto naprawdę hamuje: ten sam klawisz na postoju włącza wsteczny i wtedy świecą białe lampy cofania.
 */
export function lampy(c, hamulec, noc = 0, gaz = false) {
  const s = c.swiatla ?? MIJANIA, v = c.speed ?? 0, wstecz = v < -0.6 || (hamulec && v < 0.6 && v > -0.6 && !c.air && c.rusza), stop = (hamulec && v > 0.6) || (gaz && v < -0.6) || !!c.reczny;
  return { przod: [0, 0.22, 0.75, 1][s], dlugie: s === DROGOWE ? 1 : 0, tyl: s ? 1 : 0, stop: stop ? 1 : 0, cofania: wstecz && !stop ? 1 : 0, plama: noc >= 0.3 ? [0, 0, 1, 1.9][s] : 0 };
}
