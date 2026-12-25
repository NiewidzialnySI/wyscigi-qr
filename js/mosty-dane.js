// Opisy mostów Bydgoszczy. Bez three.js.
export const MOSTY = [
  // Jedno przęsło wspornikowe z 1963 r.: dźwigary grubsze przy brzegach
  { nazwa: 'Most Bernardyński', box: [780, 990, 20, 260], gr: 1.8, luk: 2.6, filary: [], dzwigar: '#a9a59b' },
  { nazwa: 'Most Staromiejski', box: [100, 180, -310, -210], gr: 1.5, filary: [], styl: 'ozdobna', porecz: '#2f3a36' },
  { nazwa: 'Most Fordoński', box: [22500, 23750, -5450, -3500], przeslo: 1e9 }, // filary stawia js/mosty-znane.js
  { nazwa: 'Most im. Żeglugi Bydgoskiej', box: [11580, 11670, -215, -75], filary: [], gr: 1.4, dzwigar: '#3f6f9a' },
  { nazwa: 'Most Uniwersytecki', box: [2200, 2420, 200, 620], filary: [], gr: 2.4 },
];
/** Opis mostu w punkcie (z zapasem r) albo undefined. */
export const opisMostu = (x, z, r = 0) => MOSTY.find(m => m.box && x > m.box[0] - r && x < m.box[1] + r && z > m.box[2] - r && z < m.box[3] + r);
