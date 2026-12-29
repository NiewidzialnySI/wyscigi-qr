// Prawdziwe miejsca w Bydgoszczy: znaczniki na planie, minimapie i w mieście. Bez DOM.
import { place } from './miasto.js';

export const RODZAJE = {
  kultura: ['Kultura', '#c86bd8'], zabytek: ['Zabytki', '#e0a23a'], sport: ['Sport', '#3f9df0'], transport: ['Transport', '#2fb38a'],
  zakupy: ['Zakupy', '#ee6a52'], park: ['Parki', '#5fae3f'], nauka: ['Urzędy, nauka, zdrowie', '#7f8bab'],
};
const IKONY = { kultura: '🎭', zabytek: '🏛️', sport: '🏟️', transport: '🚗', zakupy: '🛒', park: '🌳', nauka: '🎓' };
const WLASNE = {"Stary Rynek": "🏛️", "Wyspa Młyńska": "🏝️", "Młyny Rothera": "🏭", "Katedra": "⛪", "Ratusz": "🏛️", "Spichrze": "🏚️", "Poczta Główna": "✉️", "Hotel Pod Orłem": "🛏️", "Muzeum Okręgowe": "🖼️", "Filharmonia Pomorska": "🎻", "Hala Łuczniczka": "🏀", "Torbyd": "⛸️", "Dworzec Główny": "🚆", "Dworzec Autobusowy": "🚌", "Port Lotniczy": "✈️", "Marina": "⛵", "Stadion Zawiszy": "⚽", "Stadion Polonii": "🏍️", "Astoria": "🏊", "Szpital Dziecięcy": "🏥", "Biblioteka UKW": "📚", "Most Uniwersytecki": "🌉", "Most Fordoński": "🌉", "Śluza Miejska": "⚓", "Muzeum Kanału Bydgoskiego": "⚓", "Muzeum Wojsk Lądowych": "🛡️", "Bazylika w Fordonie": "⛪", "Pałac w Ostromecku": "🏰"};
// nazwa, szerokość, długość, rodzaj, ważność (1 = widać zawsze)
export const ZNAKI = [
  ['Stary Rynek', 53.122, 17.9999, 'zabytek', 1], ['Opera Nova', 53.1244, 17.9978, 'kultura', 1], ['Wyspa Młyńska', 53.1229, 17.997, 'park', 1], ['Młyny Rothera', 53.1229, 17.9953, 'kultura', 2],
  ['Katedra', 53.1229, 17.9991, 'zabytek', 3], ['Ratusz', 53.1223, 17.999, 'nauka', 3], ['Spichrze', 53.1224, 18.0035, 'zabytek', 2], ['Pałacyk Lloyda', 53.1226, 18.0031, 'zabytek', 3],
  ['Poczta Główna', 53.1236, 18.0038, 'zabytek', 3], ['Hotel Pod Orłem', 53.1259, 18.004, 'zabytek', 2], ['Muzeum Okręgowe', 53.1246, 18.0032, 'kultura', 3], ['Filharmonia Pomorska', 53.129, 18.0108, 'kultura', 2],
  ['Teatr Polski', 53.1312, 18.011, 'kultura', 3], ['Pomnik Łuczniczki', 53.1309, 18.0121, 'zabytek', 3], ['Hala Łuczniczka', 53.1197, 18.0263, 'sport', 1], ['Torbyd', 53.1199, 18.0235, 'sport', 3],
  ['Dworzec Główny', 53.1349, 17.9921, 'transport', 1], ['Dworzec Autobusowy', 53.1225, 18.0173, 'transport', 2], ['Port Lotniczy', 53.0967, 17.9778, 'transport', 1], ['Marina', 53.1247, 17.9955, 'sport', 3],
  ['Focus Mall', 53.1245, 18.0177, 'zakupy', 2], ['Zielone Arkady', 53.1158, 18.0105, 'zakupy', 2], ['Galeria Pomorska', 53.1248, 18.067, 'zakupy', 2], ['CH Rondo', 53.1242, 17.985, 'zakupy', 2],
  ['Stadion Zawiszy', 53.1456, 18.0203, 'sport', 1], ['Stadion Polonii', 53.1275, 18.0242, 'sport', 2], ['Astoria', 53.1309, 17.9929, 'sport', 3],
  ['Wieża ciśnień', 53.1197, 17.9907, 'zabytek', 2], ['Wieża Bismarcka', 53.1174, 18.0211, 'zabytek', 3], ['Ogród Botaniczny', 53.1316, 18.0178, 'park', 2], ['Myślęcinek', 53.1691, 18.0246, 'park', 1], ['Park Kazimierza Wielkiego', 53.1263, 18.0055, 'park', 3],
  ['Ogród Zoologiczny', 53.1622, 18.0344, 'park', 2], ['Polana Różopole', 53.1612, 18.0269, 'park', 3], ['Jezioro Myślęcińskie', 53.1651, 18.0298, 'park', 3], ['Zaginiony Świat', 53.154, 18.028, 'kultura', 3],
  ['Politechnika', 53.1433, 18.1308, 'nauka', 3], ['Biblioteka UKW', 53.1281, 18.0206, 'nauka', 3], ['Szpital Dziecięcy', 53.1298, 18.0265, 'nauka', 3],
  ['Most Uniwersytecki', 53.1194, 18.0171, 'transport', 2], ['Most Fordoński', 53.1423, 18.1736, 'transport', 1], ['Śluza Miejska', 53.127, 17.9961, 'zabytek', 3], ['Muzeum Kanału Bydgoskiego', 53.1293, 17.975, 'kultura', 2], ['Muzeum Wojsk Lądowych', 53.1418, 18.0209, 'kultura', 2],
  ['Bazylika w Fordonie', 53.1539, 18.1345, 'zabytek', 2], ['Pałac w Ostromecku', 53.1454, 18.2077, 'zabytek', 1],
  ['Rondo Jagiellonów', 53.1235, 18.0076, 'transport', 3], ['Rondo Fordońskie', 53.1211, 18.0332, 'transport', 3], ['Rondo Grunwaldzkie', 53.1259, 17.986, 'transport', 3],
].map(([name, la, lo, kind, rank]) => { const [x, z] = place(la, lo); return { name, x, z, kind, rank, color: RODZAJE[kind][1], icon: WLASNE[name] ?? IKONY[kind] }; });

/** Pinezka jak na mapach w telefonie: czubek w (x, y), r to promień główki. */
export function drawPin(g, x, y, r, m) {
  const cy = y - r * 1.75; g.save(); g.lineJoin = 'round'; g.shadowColor = '#0006'; g.shadowBlur = r * 0.3; g.shadowOffsetY = r * 0.1;
  g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x - r * 0.25, y - r * 0.7, x - r, y - r * 1.05, x - r, cy); g.arc(x, cy, r, Math.PI, 0); g.bezierCurveTo(x + r, y - r * 1.05, x + r * 0.25, y - r * 0.7, x, y); g.closePath();
  g.fillStyle = m.color; g.fill(); g.shadowColor = '#0000'; g.strokeStyle = '#fff'; g.lineWidth = Math.max(1.5, r * 0.12); g.stroke();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(x, cy, r * 0.72, 0, 7); g.fill(); g.fillStyle = '#15161c'; g.font = `${r * 0.95}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(m.icon, x, cy + r * 0.06); g.restore();
}
