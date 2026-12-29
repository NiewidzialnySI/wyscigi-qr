// Okno garażu: auto, lakier, LED-y i nitro. Używa go duży ekran, telefon z grą i pilot.
import { KATEGORIE, filtrujAuta, kategoria } from './auta.js';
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
  { // Galeria pojazdów: wyszukiwarka, kategorie i karty z parametrami zamiast przeklikiwania listy
    const f = grupa('Pojazd'); f.classList.add('gpojazdy');
    const szukaj = document.createElement('input'); szukaj.type = 'search'; szukaj.className = 'gszukaj'; szukaj.placeholder = 'Szukaj pojazdu…'; szukaj.setAttribute('aria-label', 'Szukaj pojazdu');
    const katy = el('div', 'gkaty'), siatka = el('div', 'gsiatka'); let kat = 'Wszystkie';
    const pasek = (opis, wartosc, max) => { const w = el('span', 'gpasek'); w.title = opis; const i = el('i', ''); i.style.width = `${Math.min(100, Math.round(wartosc / max * 100))}%`; w.append(i); return w; };
    const ulubione = () => { try { return new Set(JSON.parse(localStorage.ulubioneAuta ?? '[]')); } catch { return new Set(); } };
    const rysujSiatke = () => {
      siatka.replaceChildren(); const ulub = ulubione();
      const lista = filtrujAuta(szukaj.value, kat).sort((x, y) => (ulub.has(y.id) ? 1 : 0) - (ulub.has(x.id) ? 1 : 0));
      for (const a of lista) {
        const b = el('button', 'gkarta'); b.type = 'button'; b.setAttribute('aria-pressed', String(stan().auto === a.id));
        const gwiazdka = el('span', 'ggwiazdka', ulub.has(a.id) ? '★' : '☆'); gwiazdka.title = 'Ulubiony pojazd';
        gwiazdka.addEventListener('click', e => { e.stopPropagation(); const u = ulubione(); u.has(a.id) ? u.delete(a.id) : u.add(a.id); try { localStorage.ulubioneAuta = JSON.stringify([...u]); } catch { /* bez zapisu */ } rysujSiatke(); });
        b.append(gwiazdka, el('b', '', a.name), el('small', '', `${kategoria(a)} · ${a.kmh} km/h`));
        if (a.spec) { const st = el('span', 'gstaty'); st.append(el('small', '', 'Przyspieszenie'), pasek('Przyspieszenie', a.spec.a, 62), el('small', '', 'Przyczepność'), pasek('Przyczepność', a.spec.g, 72)); b.append(st); }
        b.addEventListener('click', () => { zmien({ auto: a.id }); rysuj(); });
        siatka.append(b);
      }
      if (!siatka.children.length) siatka.append(el('p', 'gbrak', 'Nie ma takiego pojazdu.'));
    };
    for (const k of KATEGORIE) { const b = el('button', 'gkat', k); b.type = 'button'; b.setAttribute('aria-pressed', String(k === kat)); b.addEventListener('click', () => { kat = k; for (const q of katy.children) q.setAttribute('aria-pressed', String(q.textContent === k)); rysujSiatke(); }); katy.append(b); }
    szukaj.addEventListener('input', rysujSiatke);
    f.append(szukaj, katy, siatka); odswiez.push(rysujSiatke); rysujSiatke();
  }
  { const f = grupa('Lakier'); przycisk(f, 'Domyślny', () => !stan().garaz.lakier, () => zmien({ garaz: { lakier: null } })); probki(f, LAKIERY_AUT, 'lakier'); }
  { const f = grupa('LED-y pod autem'); EFEKTY.forEach((n, i) => przycisk(f, n, () => stan().garaz.efekt === i, () => zmien({ garaz: { efekt: i } }))); }
  probki(grupa('Kolor LED-ów'), KOLORY, 'led'); probki(grupa('Kolor nitro'), KOLORY, 'nitro');
  const rysuj = () => odswiez.forEach(f => f());
  return { rysuj, pokaz(on = box.hidden) { box.hidden = !on; if (on) rysuj(); } };
}
