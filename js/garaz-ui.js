// Okno garażu: auto, lakier, LED-y i nitro. Używa go duży ekran, telefon z grą i pilot.
import { AUTA } from './auta.js';
import { EFEKTY, KOLORY, LAKIERY_AUT } from './garaz.js';

const el = (tag, cls, text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = text; return e; };
/** stan() zwraca { auto, garaz }, zmien({ auto }) albo zmien({ garaz: {...} }) zapisuje wybór. */
export function makeGaraz(box, stan, zmien) {
  const odswiez = [], grupa = nazwa => { const f = el('fieldset', 'gsekcja'); f.append(el('legend', '', nazwa)); box.append(f); return f; };
  const przycisk = (f, tekst, wybrany, klik) => { const b = el('button', 'gopcja', tekst); b.type = 'button'; b.addEventListener('click', () => { klik(); rysuj(); }); f.append(b); odswiez.push(() => b.setAttribute('aria-pressed', String(wybrany()))); return b; };
  const probki = (f, lista, klucz) => {
    for (const [nazwa, hex] of lista) { const b = przycisk(f, '', () => stan().garaz[klucz] === hex, () => zmien({ garaz: { [klucz]: hex } })); b.className = 'gprobka'; b.style.setProperty('--k', hex); b.title = nazwa; b.setAttribute('aria-label', nazwa); }
    const l = el('label', 'gwlasny', 'Własny'), i = document.createElement('input'); i.type = 'color'; i.addEventListener('input', () => { zmien({ garaz: { [klucz]: i.value } }); rysuj(); }); l.append(i); f.append(l); odswiez.push(() => { if (document.activeElement !== i) i.value = stan().garaz[klucz] ?? '#c8191b'; });
  };
  const gora = el('div', 'ggora'); gora.append(el('h2', '', 'Garaż')); const zam = el('button', 'gzamknij', 'Gotowe'); zam.type = 'button'; zam.addEventListener('click', () => { box.hidden = true; }); gora.append(zam); box.append(gora);
  { const f = grupa('Auto'); for (const a of AUTA) przycisk(f, a.name, () => stan().auto === a.id, () => zmien({ auto: a.id })); }
  { const f = grupa('Lakier'); przycisk(f, 'Domyślny', () => !stan().garaz.lakier, () => zmien({ garaz: { lakier: null } })); probki(f, LAKIERY_AUT, 'lakier'); }
  { const f = grupa('LED-y pod autem'); EFEKTY.forEach((n, i) => przycisk(f, n, () => stan().garaz.efekt === i, () => zmien({ garaz: { efekt: i } }))); }
  probki(grupa('Kolor LED-ów'), KOLORY, 'led'); probki(grupa('Kolor nitro'), KOLORY, 'nitro');
  const rysuj = () => odswiez.forEach(f => f());
  return { rysuj, pokaz(on = box.hidden) { box.hidden = !on; if (on) rysuj(); } };
}
