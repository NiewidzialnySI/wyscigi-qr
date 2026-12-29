// Kompleks Sportowy Zawisza (ul. Gdańska 163): dane według Wikipedii, BCS Bydgoszcz i OSM. Bez DOM i three.js.
// Współrzędne świata gry (1 m = 2 jednostki), środek stadionu z 53.145556, 18.020278 jak place() w miasto.js.
/** Środek stadionu głównego im. Zdzisława Krzyszkowiaka. */
export const STADION = { x: 2669, z: -5183, pojemnosc: 20559, boisko: [105, 68], bieznaTorow: 9, maszty: 4, masztWysokosc: 50 };
/** Miejsca kompleksu: [nazwa, x, z]. Hotel z OSM (53.14673, 18.01657), boisko treningowe na zielonym terenie na południowy wschód od misy. */
export const MIEJSCA_Z = [
  ['Stadion Zawiszy', 2669, -5183], ['Boisko treningowe', 2904, -5552], ['Hotel Zawisza', 2173, -5444], ['Przystanek Stadion Zawisza', 3030, -5000],
];
/** Maszty oświetleniowe w narożnikach misy: [x, z]. */
export const MASZTY = [[-175, -215], [175, -215], [-175, 215], [175, 215]].map(([dx, dz]) => [STADION.x + dx, STADION.z + dz]);
