// Auta do wyboru: wygląd i osiągi. Bez DOM i three.js. W wyścigach wszystkie jadą tak samo, różnią się tylko wyglądem.
const s = (kmh, a, hold = 46) => ({ v: kmh / 1.8, a, bv: kmh / 1.8 * 1.28, ba: a * 1.6, b: 50 + Math.max(0, kmh - 100) * 0.36, g: hold });
/** file: gotowy model z modele/, body: nadwozie z wzory.js, wzor: własna budowa z specjalne.js. Kolejność w menu od najwolniejszych do najmocniejszych. */
export const AUTA = [
  { id: 'traktor', name: 'Traktor', kmh: 60, wzor: 'traktor', spec: s(60, 20, 40), mass: 2.6 },
  { id: 'maluch', name: 'Maluch', kmh: 90, body: 'maluch', spec: s(90, 24, 46), mass: 0.8 },
  { id: 'rc', name: 'RC', kmh: 100, spec: null },
  { id: 'straz', name: 'Straż', kmh: 110, wzor: 'straz', spec: s(110, 24, 40), mass: 3 },
  { id: 'karetka', name: 'Karetka', kmh: 130, body: 'van', spec: s(130, 28, 44), mass: 1.8 },
  { id: 'dostawczak', name: 'Dostawczak', kmh: 140, body: 'van', spec: s(140, 28, 44), mass: 1.9 },
  { id: 'taxi', name: 'Taxi', kmh: 130, body: 'sedan', spec: s(130, 30, 48) },
  { id: 'monster', name: 'Monster', kmh: 130, body: 'pickup', monster: true, spec: s(130, 44, 58), mass: 3 },
  { id: 'terenowka', name: 'Terenówka', kmh: 135, body: 'terenowka', spec: s(135, 38, 52), mass: 1.9 },
  { id: 'suv', name: 'SUV', kmh: 140, body: 'suv', spec: s(140, 32, 48), mass: 1.4 },
  { id: 'hatchback', name: 'Hatchback', kmh: 150, body: 'hatchback', spec: s(150, 37, 56) },
  { id: 'sedan', name: 'Sedan', kmh: 160, body: 'sedan', spec: s(160, 38, 54) },
  { id: 'pickup', name: 'Pickup', kmh: 160, body: 'pickup', spec: s(160, 36, 50), mass: 1.7 },
  { id: 'policja', name: 'Policja', kmh: 170, body: 'kombi', spec: s(170, 40, 56) },
  { id: 'robot', name: 'Robot', kmh: 190, robot: true, body: 'robot', spec: s(190, 50, 66), mass: 1.5 },
  { id: 'rajdowka', name: 'Rajdówka', kmh: 200, body: 'rajdowka', spec: s(200, 54, 68) },
  { id: 'szybkie', name: 'Szybkie', kmh: 200, file: 'concept', spec: { v: 111, a: 52, bv: 139, ba: 78, b: 88, g: 66 } },
  { id: 'bolid', name: 'Bolid', kmh: 210, wzor: 'bolid', spec: s(210, 54, 72) },
  { id: 'muscle', name: 'Muscle', kmh: 220, body: 'muscle', spec: s(220, 62, 54), mass: 1.3 },
  { id: 'sport', name: 'Sportowe', kmh: 250, body: 'sport', spec: s(250, 58, 72) },
  { id: 'dron', name: 'Dron', kmh: 110, fly: 'dron', spec: { ...s(110, 50), fly: 'dron' }, mass: 0.5 },
];
/** Osiągi na nogach: biegnie do 80 km/h, za to skręca prawie w miejscu. */
export const PIESZO = { ...s(80, 46, 90), b: 90 };
/** Kamuflaż auta „Robot”: nadwozia i lakiery z ruchu ulicznego. c.kamuf = 1 + nadwozie + 4 × lakier, 0 to brak kamuflażu. */
export const KAMUFLAZ = ['sedan', 'hatchback', 'kombi', 'suv'], KAMUFLAZ_LAKIER = ['#c9ced2', '#2b2f35', '#7d868e', '#1d3557', '#8c1f24', '#eceef0'];
/** Skrzynia: bieg ogranicza prędkość (km/h). 0 to automat bez ograniczenia, na starcie jest trójka. */
export const BIEGI = [Infinity, 30, 50, 80, 120, 170, Infinity], NA_START = 3;
/** Skala aut graczy: małe auta RC, w wyścigach i w jeździe swobodnej. Robot po przemianie rośnie, żeby mógł burzyć bloki, a auto w kamuflażu ma dokładnie wielkość aut z ulicy. */
export const SKALA = 1, SKALA_ROBOTA = 2.36;
export const rozmiar = robot => (robot ? SKALA_ROBOTA : SKALA);
export const auto = id => AUTA.find(a => a.id === id) ?? AUTA.find(a => a.id === 'rc');
export const nextAuto = id => AUTA[(AUTA.indexOf(auto(id)) + 1) % AUTA.length].id;

/** Kategorie do galerii wyboru pojazdu. */
export const KATEGORIE = ['Wszystkie', 'Codzienne', 'Sportowe', 'Terenowe', 'Służbowe', 'Specjalne'];
const SLUZBOWE = new Set(['traktor', 'straz', 'karetka', 'dostawczak', 'taxi', 'policja']), TERENOWE = new Set(['terenowka', 'suv', 'pickup', 'monster']);
export const kategoria = a => a.fly || a.robot ? 'Specjalne' : SLUZBOWE.has(a.id) ? 'Służbowe' : TERENOWE.has(a.id) ? 'Terenowe' : a.kmh >= 190 ? 'Sportowe' : 'Codzienne';
const bezZnakow = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l');
/** Filtr galerii: kategoria i wyszukiwarka po nazwie (bez polskich znaków też działa). */
export const filtrujAuta = (szukaj = '', kat = 'Wszystkie') => AUTA.filter(a => (kat === 'Wszystkie' || kategoria(a) === kat) && bezZnakow(a.name).includes(bezZnakow(szukaj.trim())));
export const prevAuto = id => AUTA[(AUTA.indexOf(auto(id)) - 1 + AUTA.length) % AUTA.length].id;
