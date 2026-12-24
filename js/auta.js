// Auta do wyboru: wygląd i osiągi. Bez DOM i three.js. W wyścigach wszystkie jadą tak samo, różnią się tylko wyglądem.
const s = (kmh, a, hold = 46) => ({ v: kmh / 1.8, a, bv: kmh / 1.8 * 1.28, ba: a * 1.6, b: 50 + Math.max(0, kmh - 100) * 0.36, g: hold });
/** Model `concept` to osobny plik, reszta pochodzi z Kenney Car Kit. */
export const AUTA = [
  { id: 'szybkie', name: 'Szybkie', kmh: 200, file: 'concept', spec: { v: 111, a: 52, bv: 139, ba: 78, b: 88, g: 66 } },
  { id: 'robot', name: 'Robot', kmh: 190, robot: true, body: 'sport', spec: s(190, 50, 66), mass: 1.5 },
  { id: 'sport', name: 'Sportowe', kmh: 250, body: 'sport', spec: s(250, 58, 72) },
  { id: 'muscle', name: 'Muscle', kmh: 220, body: 'muscle', spec: s(220, 62, 54), mass: 1.3 },
  { id: 'monster', name: 'Monster', kmh: 130, body: 'pickup', monster: true, spec: s(130, 44, 58), mass: 3 },
  { id: 'pickup', name: 'Pickup', kmh: 160, body: 'pickup', spec: s(160, 36, 50), mass: 1.7 },
  { id: 'dostawczak', name: 'Dostawczak', kmh: 140, body: 'van', spec: s(140, 28, 44), mass: 1.9 },
  { id: 'rc', name: 'RC', kmh: 100, spec: null },
  { id: 'futuro', name: 'Futuro', kmh: 230, file: 'race-future', spec: s(230, 56, 70) },
  { id: 'bolid', name: 'Bolid', kmh: 210, file: 'race', spec: s(210, 54, 72) },
  { id: 'policja', name: 'Policja', kmh: 170, body: 'kombi', spec: s(170, 40, 56) },
  { id: 'sedan', name: 'Sedan', kmh: 160, body: 'sedan', spec: s(160, 38, 54) },
  { id: 'hatchback', name: 'Hatchback', kmh: 150, body: 'hatchback', spec: s(150, 37, 56) },
  { id: 'suv', name: 'SUV', kmh: 140, body: 'suv', spec: s(140, 32, 48), mass: 1.4 },
  { id: 'taxi', name: 'Taxi', kmh: 130, body: 'sedan', spec: s(130, 30, 48) },
  { id: 'karetka', name: 'Karetka', kmh: 130, body: 'van', spec: s(130, 28, 44), mass: 1.8 },
  { id: 'straz', name: 'Straż', kmh: 110, file: 'firetruck', spec: s(110, 24, 40), mass: 3 },
  { id: 'traktor', name: 'Traktor', kmh: 60, file: 'tractor', spec: s(60, 20, 40), mass: 2.6 },
  { id: 'samolot', name: 'Samolot', kmh: 300, fly: 'samolot', spec: { ...s(300, 40), fly: 'samolot' } },
  { id: 'dron', name: 'Dron', kmh: 110, fly: 'dron', spec: { ...s(110, 50), fly: 'dron' }, mass: 0.5 },
];
/** Osiągi na nogach: biegnie do 80 km/h, za to skręca prawie w miejscu. */
export const PIESZO = { ...s(80, 46, 90), b: 90 };
/** Skrzynia: bieg ogranicza prędkość (km/h). 0 to automat bez ograniczenia, na starcie jest trójka. */
export const BIEGI = [Infinity, 30, 50, 80, 120, 170, Infinity], NA_START = 3;
/** Skala aut graczy: małe auta RC, w wyścigach i w jeździe swobodnej. Transformer po przemianie rośnie, żeby dalej mógł burzyć bloki. */
export const SKALA = 1, SKALA_ROBOTA = 2.36;
export const rozmiar = robot => (robot ? SKALA_ROBOTA : SKALA);
export const auto = id => AUTA.find(a => a.id === id) ?? AUTA.find(a => a.id === 'rc');
export const nextAuto = id => AUTA[(AUTA.indexOf(auto(id)) + 1) % AUTA.length].id;
