// Myślęcinek (Leśny Park Kultury i Wypoczynku): miejsca i zwierzęta według myslecinek.pl, Wikipedii i OSM. Bez DOM i three.js.
// Współrzędne świata gry (1 m = 2 jednostki), przeliczone z szerokości i długości geograficznej jak place() w miasto.js.
/** Kluczowe miejsca parku: [nazwa, x, z]. */
export const MIEJSCA_M = [
  ['Ogród Zoologiczny', 4562, -8881], ['Polana Różopole', 3547, -8661], ['Jezioro Myślęcińskie', 3936, -9515],
  ['Plaża i wakepark', 3831, -9069], ['Alpinarium', 4871, -10844], ['Zaginiony Świat', 3730, -7050],
];
/** Wybiegi zoo: [gatunek, środek x, z, półszerokość, półgłębokość, rodzaj ogrodzenia]. */
export const WYBIEGI = [
  ['zubr', 4380, -8720, 95, 62, 'plot'], ['jelen', 4720, -8700, 88, 58, 'plot'], ['los', 4380, -9030, 80, 55, 'plot'],
  ['niedzwiedz', 4720, -9020, 72, 52, 'siatka'], ['wilk', 4380, -9280, 78, 50, 'siatka'], ['rys', 4620, -9240, 58, 42, 'siatka'],
  ['dzik', 4550, -8480, 70, 44, 'plot'], ['koza', 4550, -9120, 44, 34, 'plot'],
];
/** Zwierzęta: [gatunek, wybieg (indeks), przesunięcie fazy, promień spaceru wzdłuż x, prędkość]. */
export const ZWIERZETA = [
  ['zubr', 0, 0.1, 55, 0.05], ['zubr', 0, 2.4, 48, 0.04], ['zubr', 0, 4.2, 60, 0.045],
  ['jelen', 1, 0.6, 52, 0.07], ['jelen', 1, 2.9, 44, 0.06], ['sarna', 1, 4.8, 58, 0.09],
  ['los', 2, 1.4, 46, 0.05], ['niedzwiedz', 3, 0.4, 40, 0.06], ['niedzwiedz', 3, 3.6, 34, 0.05],
  ['wilk', 4, 0.2, 48, 0.11], ['wilk', 4, 2.2, 42, 0.1], ['wilk', 4, 4.4, 52, 0.12],
  ['rys', 5, 1.1, 36, 0.08], ['dzik', 6, 0.8, 40, 0.09], ['dzik', 6, 3.3, 34, 0.08],
  ['koza', 7, 0.5, 26, 0.1], ['koza', 7, 2.8, 22, 0.09], ['owca', 7, 4.6, 24, 0.07],
];
/** Pozycja zwierzęcia w czasie t: spacer tam i z powrotem po wybiegu, z lekkim falowaniem w poprzek. Zwraca [x, z, kąt]. */
export function pozycjaZwierzecia([, wybieg, faza, promien, predkosc], t) {
  const [, cx, cz] = WYBIEGI[wybieg], u = Math.sin(t * predkosc * Math.PI * 2 + faza), x = cx + u * promien, z = cz + Math.sin(t * predkosc * Math.PI + faza * 2) * promien * 0.32;
  const dx = Math.cos(t * predkosc * Math.PI * 2 + faza), dz = Math.cos(t * predkosc * Math.PI + faza * 2) * 0.16;
  return [x, z, Math.atan2(dz, dx)];
}
