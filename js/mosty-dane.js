// Opisy mostów Bydgoszczy. Bez three.js.
export const MOSTY = [
  // Jedno przęsło wspornikowe z 1963 r.: dźwigary grubsze przy brzegach
  { nazwa: 'Most Bernardyński', box: [780, 990, 20, 260], gr: 1.8, luk: 2.6, filary: [], dzwigar: '#a9a59b' },
  { nazwa: 'Most Staromiejski', box: [100, 180, -310, -210], gr: 1.5, filary: [], styl: 'ozdobna', porecz: '#2f3a36' },
  { nazwa: 'Most Fordoński', box: [22500, 23750, -5450, -3500], przeslo: 1e9 }, // filary stawia js/mosty-znane.js
  { nazwa: 'Most im. Żeglugi Bydgoskiej', box: [11580, 11670, -215, -75], filary: [], gr: 1.4, kapa: '#e3be3c', porecz: '#2b66ad' },
  { nazwa: 'Most portowy', box: [13580, 13725, 615, 845], przeslo: 1e9, dzwigar: '#8d7a5c', kapa: '#8d7a5c' },
  { nazwa: 'Kładka przy Łuczniczce', box: [3025, 3085, 235, 345], filary: [], gr: 1.2, kapa: '#e6c544', dzwigar: '#d9b93c' },
  { nazwa: 'Most Królowej Jadwigi', box: [-960, -880, -1810, -1700], przeslo: 1e9, gr: 1.6, luk: 2.6, styl: 'ozdobna', porecz: '#3f6b5c', kapa: '#cfc9b8', dzwigar: '#c9c2b0' },
  { nazwa: 'Most Uniwersytecki', box: [2200, 2420, 200, 620], filary: [], gr: 2.6, kapa: '#ee9440', dzwigar: '#e6dcb0', filar: '#8dbb84', przyczolek: '#a7b79c' },
  { nazwa: 'Trasa Uniwersytecka', box: [2170, 2260, 620, 1090], kapa: '#ee9440', dzwigar: '#e6dcb0', filar: '#8dbb84' },
];
/** Opis mostu w punkcie (z zapasem r) albo undefined. */
export const opisMostu = (x, z, r = 0) => MOSTY.find(m => m.box && x > m.box[0] - r && x < m.box[1] + r && z > m.box[2] - r && z < m.box[3] + r);
