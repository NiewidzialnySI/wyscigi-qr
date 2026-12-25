// Brzmienie silników: każde auto ma własny układ cylindrów, rurę wydechową i zakres obrotów. Same liczby, bez Web Audio, więc działa też w testach.
const TAU = Math.PI * 2;
/** Filtr rezonansowy: jedna „rura” w wydechu. */
export const peak = (f, q, sr) => { const w = TAU * Math.min(f, sr * 0.45) / sr, a = Math.sin(w) / (2 * q), c = Math.cos(w); let x2 = 0, x1 = 0, y1 = 0, y2 = 0; return x => { const y = (a * x - a * x2 + 2 * c * y1 - (1 - a) * y2) / (1 + a); x2 = x1; x1 = x; y2 = y1; y1 = y; return y; }; };

/**
 * cyl: zapłonów na dwa obroty; rytm: odstępy między zapłonami (nierówne dają bulgot V8); sila: moc kolejnych cylindrów; rura: strojenie wydechu (mniej = niżej);
 * szorst: chropowatość; stuk: klekot diesla; jalowe i max: obroty; turbo: świst i upust przy zmianie biegu; strzal: strzały z wydechu po odjęciu gazu.
 */
export const BRZMIENIA = {
  czworka: { cyl: 4, sila: [1, 0.84, 1.08, 0.9], rura: 1, max: 6300, nagranie: true },
  trojka: { cyl: 3, sila: [1, 0.7, 0.86], rura: 1.22, szorst: 1.3, max: 6500, glos: 0.92 },
  diesel: { cyl: 4, sila: [1, 0.93, 1.05, 0.96], rura: 0.82, stuk: 1, jalowe: 820, max: 4600, turbo: 0.5 },
  dostawczy: { cyl: 4, sila: [1, 0.86, 1.1, 0.9], rura: 0.66, stuk: 1.5, jalowe: 760, max: 4100, turbo: 0.9, glos: 1.05 },
  v6: { cyl: 6, rytm: [1.22, 0.78], sila: [1, 0.82, 0.95], rura: 0.86, max: 6200 },
  v8: { cyl: 8, rytm: [1.5, 0.5, 1, 1, 0.5, 1.5, 1, 1], sila: [1.25, 0.55, 1, 0.8, 0.6, 1.2, 0.75, 1], rura: 0.62, szorst: 1.2, jalowe: 700, max: 6000, strzal: 0.6, glos: 1.12 },
  potwor: { cyl: 8, rytm: [1.6, 0.4, 1.1, 0.9, 0.4, 1.6, 1, 1], sila: [1.4, 0.5, 1, 0.75, 0.55, 1.3, 0.7, 1.05], rura: 0.46, szorst: 1.7, jalowe: 620, max: 5000, strzal: 1, glos: 1.2 },
  bokser: { cyl: 6, sila: [1, 0.9, 1.04], rura: 1.12, szorst: 0.8, max: 8600, strzal: 0.8 },
  v12: { cyl: 12, sila: [1, 0.95, 1.03, 0.98], rura: 1.3, szorst: 0.55, jalowe: 950, max: 9000, strzal: 0.4 },
  f1: { cyl: 10, sila: [1, 0.96], rura: 1.75, szorst: 0.7, jalowe: 3000, max: 15000, strzal: 1 },
  turbo4: { cyl: 4, sila: [1, 0.9, 1.05, 0.93], rura: 0.94, max: 6600, turbo: 1, strzal: 0.5 },
  ciezarowka: { cyl: 6, sila: [1, 0.92, 1.05], rura: 0.44, stuk: 1.7, jalowe: 560, max: 2500, turbo: 1.2, glos: 1.15 },
  traktor: { cyl: 3, sila: [1, 0.75, 0.9], rura: 0.38, szorst: 1.9, stuk: 2.2, jalowe: 480, max: 2100, glos: 1.15 },
  zabawka: { typ: 'prad', ton: 760, max: 16000, jalowe: 0, chrop: 1, glos: 0.5 },
  dwojka: { cyl: 2, sila: [1, 0.82], rura: 1.05, szorst: 1.5, jalowe: 850, max: 5400, glos: 0.9 },
  rajdowy: { cyl: 4, rytm: [1.2, 0.8], sila: [1, 0.78, 1.1, 0.85], rura: 0.8, szorst: 1.3, jalowe: 1100, max: 7400, turbo: 1.4, strzal: 1.2, glos: 1.08 },
  dron: { typ: 'dron', ton: 205, jalowe: 3800, max: 8200, glos: 0.6 },
  serwo: { typ: 'prad', ton: 150, jalowe: 900, max: 7000, chrop: 1.6, glos: 0.6 },
};
const AUTO = { szybkie: 'v12', robot: 'turbo4', sport: 'bokser', muscle: 'v8', monster: 'potwor', pickup: 'v6', dostawczak: 'dostawczy', rc: 'zabawka', bolid: 'f1', policja: 'turbo4', sedan: 'czworka', hatchback: 'trojka', suv: 'diesel', kombi: 'diesel', taxi: 'diesel', karetka: 'dostawczy', straz: 'ciezarowka', traktor: 'traktor', maluch: 'dwojka', terenowka: 'diesel', rajdowka: 'rajdowy', dron: 'dron' };
export const brzmienie = (auto, robot = false) => (robot ? 'serwo' : AUTO[auto] ?? 'czworka');
/** Zapłony na sekundę przy podanych obrotach. */
export const zaplony = (b, rpm) => rpm * b.cyl / 120;
/** Obroty, przy których pętla gra w naturalnym tempie: środek zakresu. */
export const obrotyPetli = b => (b.typ ? b.max / 2 : b.max * 0.55);

/** Wypełnia pętlę dźwiękiem silnika. */
export function silnik(d, sr, b, los = Math.random) {
  if (b.typ === 'prad') { let f = 0; const n1 = peak(b.ton * 5.2, 6, sr); for (let i = 0; i < d.length; i++) { f += TAU * b.ton * (1 + Math.sin(i / sr * 31) * 0.002) / sr; const n = los() * 2 - 1; d[i] = Math.sin(f) * 0.42 + Math.sin(f * 2.003) * 0.24 + Math.sin(f * 6) * 0.16 + Math.sin(f * 11.98) * 0.07 + n1(n) * 0.25 + (b.chrop ? Math.sign(Math.sin(f * 0.5)) * 0.12 * b.chrop : 0); } return; }
  if (b.typ === 'dron') { const F = [1, 1.021, 0.986, 1.043], f = [0, 1, 2, 3], hs = peak(2900, 0.8, sr); for (let i = 0; i < d.length; i++) { let s = 0; for (let k = 0; k < 4; k++) { f[k] += b.ton * F[k] / sr; const u = f[k] % 1; s += (u * 2 - 1) * 0.2 + Math.sin(TAU * u * 3) * 0.08; } d[i] = s + hs(los() * 2 - 1) * 0.35; } return; }
  const smiglo = b.typ === 'smiglo', ogien = smiglo ? b.ton : zaplony(b, obrotyPetli(b)), rytm = b.rytm ?? [1], sila = b.sila ?? [1, 0.92, 0.97], szorst = b.szorst ?? 1, puls = new Float32Array(d.length), kle = new Float32Array(d.length); let t = 0;
  const len = Math.min(sr * 0.0055 / (b.rura ?? 1), sr / ogien * 1.6);
  for (let k = 0; t < d.length; k++) { const p = sila[k % sila.length] * (1 - 0.1 * szorst + los() * 0.2 * szorst); for (let i = 0; i < len && t + i < d.length; i++) { const u = i / len, j = Math.floor(t + i); puls[j] += p * (Math.exp(-u * 5) * Math.sin(Math.PI * Math.min(1, u * 5)) - 0.35 * Math.exp(-((u - 0.55) ** 2) * 30) + (los() - 0.5) * 0.5 * szorst * Math.exp(-u * 4)); if (b.stuk && u < 0.35) kle[j] += (los() - 0.5) * p * Math.exp(-u * 16); } t += sr / ogien * rytm[k % rytm.length] * (1 + (los() - 0.5) * 0.012 * szorst); }
  const R = b.rura ?? 0.8, rury = [[95, 2.2, 1.5], [210, 3, 1.1], [430, 3.5, 0.7], [880, 3, 0.42], [1700, 2.5, 0.22], [3100, 2, 0.1]].map(([f, q, g]) => [peak(f * R, q, sr), g]), stal = peak(2300, 1.4, sr), wiatr = peak(700, 0.6, sr);
  for (let i = 0; i < d.length; i++) { let s = puls[i] * 0.3; for (const [f, g] of rury) s += f(puls[i]) * g; if (b.stuk) s += stal(kle[i]) * 1.1 * b.stuk; if (smiglo) s = s * 0.8 + wiatr(los() * 2 - 1) * (0.25 + 0.5 * Math.abs(puls[i])); d[i] = Math.tanh(s * 1.3); }
}
