// Wszystkie funkcje w trakcie jazdy w jednym miejscu: ten sam panel ma komputer, telefon z grą i pilot.
import { EFEKTY } from './garaz.js';
import { POGODY, PORY } from './warunki.js';
import { SWIATLA } from './swiatla.js';

const el = (tag, cls, text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = text; return e; };
const rysunek = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
/** Znaki na małe przyciski, rysowane jedną kreską. */
export const IKONY = {
  lewy: rysunek('M13 5 5 12l8 7v-4.5h6v-5h-6z'), prawy: rysunek('m11 5 8 7-8 7v-4.5H5v-5h6z'), awaryjne: rysunek('M12 4 3 20h18zM12 9.5l4.5 8h-9z'),
  swiatla: rysunek('M13 5c5 0 8 3 8 7s-3 7-8 7c-1.5-4.5-1.5-9.5 0-14zM3 7l7 1M3 12h6.5M3 17l7-1'), czat: rysunek('M4 5h16v11h-8.5L7 20v-4H4zM8 9h8M8 12h5'), klakson: rysunek('M4 10v4h4l7 5V5l-7 5zM18 8.5c1.8 2 1.8 5 0 7'), mapa: rysunek('m9 4-6 2.5v13L9 17l6 3 6-2.5v-13L15 7zM9 4v13M15 7v13'), menu: rysunek('M4 6.5h16M4 12h16M4 17.5h16'),
  glos: rysunek('M12 4a3 3 0 0 1 3 3v5a3 3 0 1 1-6 0V7a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v3M9 20h6'),
};
/** [klucz, nazwa, klawisz, stan(s) → [opis, czy włączone], kiedy(s)]. `s` ma ten sam kształt u gospodarza i w pilocie. */
const wolna = s => s.free && !s.chow, naKolach = s => !s.fly && !s.rob;
export const KAMERY = ['blisko', 'normalnie', 'daleko'];
export const FUNKCJE = [
  ['Światła i sygnały', [
    ['swiatla', 'Światła', 'L', s => [SWIATLA[s.sw ?? 2].replace(/^Światła /, ''), (s.sw ?? 2) > 0], s => !s.fly], ['dlugie', 'Długie', '', s => [s.sw === 3 ? 'włączone' : 'wyłączone', s.sw === 3], s => !s.fly],
    ['lewy', 'W lewo', 'Q', s => ['kierunkowskaz', s.mig === -1], naKolach], ['prawy', 'W prawo', 'E', s => ['kierunkowskaz', s.mig === 1], naKolach], ['awaryjne', 'Awaryjne', 'X', s => [s.mig === 2 ? 'włączone' : 'wyłączone', s.mig === 2], naKolach],
    ['klakson', 'Klakson', 'Y', () => ['', false]], ['led', 'LED-y', 'I', s => [EFEKTY[s.efekt ?? 0].toLowerCase(), !!s.efekt], s => !s.fly],
  ]],
  ['Auto', [
    ['nastepne', 'Zmień auto', 'C', s => [s.autoNazwa ?? '', false], s => s.free], ['garaz', 'Garaż', 'B', () => ['lakier, LED-y, nitro', false]], ['drzwi', 'Drzwi', 'O', s => [s.drzwi ? 'otwarte' : 'zamknięte', !!s.drzwi], s => naKolach(s) && s.maDrzwi !== false], ['widok', 'Widok', 'V', s => [s.kab ? 'z kabiny' : 'zza auta', !!s.kab]],
    ['kamera', 'Odległość kamery', '', s => [KAMERY[s.camD ?? 1], false], s => !s.kab],
    ['biegminus', 'Bieg niżej', '−', s => [s.bieg ? `teraz ${s.bieg}` : 'teraz automat', false], s => wolna(s) && naKolach(s)], ['biegplus', 'Bieg wyżej', '+', s => [s.bieg ? `teraz ${s.bieg}` : 'teraz automat', false], s => wolna(s) && naKolach(s)], ['automat', 'Automat', '0', s => ['bez biegów', s.bieg === 0], s => wolna(s) && naKolach(s)],
    ['robot', 'Robot', 'R', s => [s.rob ? 'zmień w auto' : 'zmień w robota', !!s.rob], s => s.maRob], ['cios', 'Cios', 'F', s => [s.rob ? 'pięść robota' : 'pięść z maski', false], s => s.maRob], ['strzal', 'Strzał', 'F', s => [s.bron ?? '', false], s => !!s.bron], ['laser', 'Laser', 'G', () => ['z działka na ręce', false], s => s.rob], ['kamuflaz', 'Kamuflaż', 'G', s => [s.kam ? 'włączony' : 'zwykłe auto z ulicy', !!s.kam], s => s.maRob && !s.rob],
  ]],
  ['Dokąd', [
    ['trasa', 'Trasa', 'J', s => [s.nav ? 'wyznaczona' : 'skąd i dokąd', !!s.nav], wolna], ['autopilot', 'Auto jedzie samo', 'K', s => [s.nav?.a ? 'tak' : 'nie', !!s.nav?.a], wolna], ['ulica', 'Pod adres', 'T', () => ['przenieś auto', false], wolna], ['mapa', 'Mapa', 'M', () => ['cała Bydgoszcz', false]], ['ekipa', 'Do ekipy', '', () => ['dojedź do znajomych', false], s => s.ekipa], ['czat', 'Czat', 'Z', () => ['napisz na serwerze', false], s => s.czat],
  ]],
  ['Świat', [['pogoda', 'Pogoda', 'P', s => [POGODY[s.pogoda]?.name ?? '', false]], ['pora', 'Pora dnia', 'N', s => [PORY[s.pora] ?? '', false]], ['dzwiek', 'Dźwięk', '', s => [s.cisza ? 'wyciszony' : 'gra', !s.cisza], s => s.cisza !== undefined]]],
];
const OTWIERA = new Set(['garaz', 'trasa', 'ulica', 'mapa', 'ekipa', 'czat']); // po nich panel się zamyka
/** Panel z dużymi kaflami. stan() zwraca bieżący stan, wykonaj(klucz) robi swoje. */
export function makePanel(box, stan, wykonaj, { klawisze = false, dol = [] } = {}) {
  const kafle = []; box.classList.add('panel'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Menu jazdy');
  const gora = el('div', 'pgora'), zam = el('button', 'pzamknij', 'Wróć do jazdy'); gora.append(el('h2', '', 'Menu')); zam.type = 'button'; gora.append(zam); box.append(gora);
  for (const [nazwa, lista] of FUNKCJE) { const s = el('section', 'psekcja'), g = el('div', 'pkafle'); s.append(el('h3', '', nazwa), g); box.append(s); const moje = []; for (const [k, n, kl, opis, kiedy] of lista) { const b = el('button', 'pkafel'), o = el('small'); b.type = 'button'; b.dataset.f = k; b.append(el('b', '', n), o); if (klawisze && kl) b.append(el('kbd', '', kl)); b.addEventListener('click', () => { if (OTWIERA.has(k)) pokaz(false); wykonaj(k); b.blur(); rysuj(); }); g.append(b); const q = { b, o, opis, kiedy }; kafle.push(q); moje.push(q); } s.kafle = moje; }
  if (dol.length) { const g = el('div', 'pdol'); for (const [k, n] of dol) { const b = el('button', 'pkoniec', n); b.type = 'button'; b.dataset.f = k; b.addEventListener('click', () => wykonaj(k, b)); g.append(b); } box.append(g); }
  function rysuj() { if (box.hidden) return; const s = stan(); if (!s) return; for (const q of kafle) { q.b.hidden = !!q.kiedy && !q.kiedy(s); if (q.b.hidden) continue; const [t, on] = q.opis(s); if (q.o.textContent !== t) q.o.textContent = t; q.b.classList.toggle('on', !!on); } for (const e of box.querySelectorAll('.psekcja')) e.hidden = e.kafle.every(q => q.b.hidden); }
  function pokaz(on = box.hidden) { box.hidden = !on; if (on) { box.scrollTop = 0; rysuj(); } }
  zam.addEventListener('click', () => pokaz(false)); return { rysuj, pokaz, otwarty: () => !box.hidden };
}
/** Małe przyciski zawsze pod ręką: kierunkowskazy, awaryjne, światła i klakson. */
export function makeSzybkie(box, wykonaj, lista = ['lewy', 'awaryjne', 'prawy', 'swiatla', 'klakson']) {
  const N = { lewy: 'Kierunkowskaz w lewo', prawy: 'Kierunkowskaz w prawo', awaryjne: 'Światła awaryjne', swiatla: 'Światła', klakson: 'Klakson', mapa: 'Mapa', czat: 'Czat', glos: 'Naciśnij i mów', menu: 'Menu' }, B = {};
  for (const k of lista) {
    const b = el('button', 'sz'); b.type = 'button'; b.innerHTML = IKONY[k]; b.dataset.f = k; b.title = N[k]; b.setAttribute('aria-label', N[k]); if (k === 'menu') b.append(el('span', '', 'Menu'));
    if (k === 'glos') { const stop = e => { e.preventDefault(); wykonaj('glosStop'); }; b.addEventListener('pointerdown', e => { e.preventDefault(); wykonaj('glosStart'); }); b.addEventListener('pointerup', stop); b.addEventListener('pointercancel', stop); b.addEventListener('pointerleave', stop); }
    else b.addEventListener(k === 'klakson' ? 'pointerdown' : 'click', e => { e.preventDefault(); wykonaj(k); b.blur(); });
    box.append(b); B[k] = b;
  }
  const rysuj = s => { const t = Math.floor(performance.now() / 370) % 2 === 0; B.lewy?.classList.toggle('on', (s.mig === -1 || s.mig === 2) && t); B.prawy?.classList.toggle('on', (s.mig === 1 || s.mig === 2) && t); B.awaryjne?.classList.toggle('on', s.mig === 2); if (B.swiatla) { B.swiatla.classList.toggle('on', (s.sw ?? 2) > 0); B.swiatla.classList.toggle('dlugie', s.sw === 3); } for (const k of ['lewy', 'prawy', 'awaryjne', 'swiatla']) if (B[k]) B[k].disabled = !!s.fly || !!s.rob && k !== 'swiatla'; };
  rysuj.czat = B.czat; rysuj.glos = B.glos; return rysuj;
}
