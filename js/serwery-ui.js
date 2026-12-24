// Ekran z nazwą gracza, lista serwerów, okna haseł i czat. Nie wie nic o sieci: woła funkcje podane przez host.js.
import { DLUGOSC, MAX, MIN_HASLO, czysc } from './serwery.js';

const $ = id => document.getElementById(id);
const el = (tag, cls, text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = text; return e; };
const przycisk = (cls, text, f) => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', f); return b; };
export const DL_NAZWY = 14;

/** Pyta o nazwę tylko za pierwszym razem; obietnica spełnia się, gdy nazwa już jest. */
export function pytajONazwe(zapisz) {
  if (czysc($('imie').value, DL_NAZWY)) return Promise.resolve();
  $('powitanie').hidden = false; $('powimie').focus();
  return new Promise(ok => $('powitanie').addEventListener('submit', e => {
    e.preventDefault(); $('imie').value = czysc($('powimie').value, DL_NAZWY) || `Kierowca ${100 + Math.floor(Math.random() * 900)}`; $('powimie').blur(); $('powitanie').hidden = true; zapisz(); ok();
  }, { once: true }));
}

/** Lista serwerów i okna do zakładania własnego oraz wpisania hasła. */
export function makeSerwery({ dolacz, zaloz, sprawdz }) {
  let klucz = '', cel = null; const okna = ['nowyserwer', 'haslobox'];
  const zamknij = id => { $(id).hidden = true; $(id).reset(); $(id).querySelector('[role=status]').textContent = ''; document.activeElement?.blur(); };
  const otworz = id => { okna.forEach(zamknij); $(id).hidden = false; $(id).querySelector('input').focus(); };
  for (const id of okna) { $(id).addEventListener('keydown', e => { if (e.code === 'Escape') zamknij(id); }); $(id).querySelector('[type=button]').addEventListener('click', () => zamknij(id)); }
  /** Blokuje przycisk na czas liczenia klucza, żeby drugie kliknięcie nie weszło drugi raz. */
  const wyslij = (id, f) => $(id).addEventListener('submit', async e => {
    e.preventDefault(); const b = $(id).querySelector('button:not([type=button])'), o = $(id).querySelector('[role=status]'); if (b.disabled) return; b.disabled = true; o.textContent = 'Chwila…';
    let why; try { why = await f(); } catch (q) { console.warn(q); why = 'Nie udało się w tej przeglądarce.'; } b.disabled = false; if (why) o.textContent = why; else zamknij(id);
  });
  $('serwernowy').addEventListener('click', () => otworz('nowyserwer'));
  wyslij('nowyserwer', async () => {
    const nazwa = czysc($('sernazwa').value, 24), h = $('serhaslo').value; if (!nazwa) return 'Wpisz nazwę serwera.'; if (h && h.length < MIN_HASLO) return `Hasło musi mieć co najmniej ${MIN_HASLO} znaki.`;
    await zaloz(nazwa, h); return '';
  });
  wyslij('haslobox', () => sprawdz(cel, $('haslo').value));
  return {
    pytajOHaslo(s) { otworz('haslobox'); cel = s; $('haslotyt').textContent = s.nazwa; },
    rysuj(lista, stan) {
      if ($('serwerystan').textContent !== stan) $('serwerystan').textContent = stan;
      const k = JSON.stringify(lista.map(s => [s.id, s.nazwa, s.ile, !!s.v])); if (k === klucz) return; klucz = k; // bez zmian nie ruszamy przycisków pod palcem
      const mial = document.activeElement?.dataset?.serwer;
      $('serwery').replaceChildren(...lista.map(s => {
        const li = el('li'), pelny = s.ile >= MAX, b = przycisk('serwer', '', () => dolacz(s.id)); b.dataset.serwer = s.id; b.disabled = pelny;
        b.append(el('b', '', s.nazwa)); if (s.v) b.append(el('small', 'zhaslem', 'na hasło')); b.append(el('span', 'ile', pelny ? 'pełny' : `${s.ile}/${MAX}`)); b.setAttribute('aria-label', `${s.nazwa}, graczy ${s.ile} z ${MAX}${s.v ? ', na hasło' : ''}${pelny ? ', pełny' : ''}`); li.append(b); return li;
      }));
      if (mial) $('serwery').querySelector(`[data-serwer="${mial}"]`)?.focus();
    },
  };
}

/** Czat: w menu stoi w pokoju, w trakcie jazdy leży na obrazie, a nowe wiadomości po chwili znikają. */
export function makeCzat({ napisz, wycisz }) {
  const box = $('czat'), log = $('czatlog'), pole = $('czatpole'); let wGrze = null; pole.maxLength = DLUGOSC;
  const naDol = () => { log.scrollTop = log.scrollHeight; };
  function dodaj(...tresc) {
    const dol = log.scrollHeight - log.scrollTop - log.clientHeight < 40, li = el('li'); li.append(...tresc); log.append(li); while (log.children.length > 80) log.firstChild.remove();
    setTimeout(() => li.classList.add('stary'), 12000); if (dol || wGrze) naDol(); return li;
  }
  const otwarty = () => box.classList.contains('otwarty');
  function pokaz(on = !otwarty()) { if (box.hidden) return; box.classList.toggle('otwarty', on); $('czatblad').textContent = ''; if (on) { pole.focus(); naDol(); } else pole.blur(); }
  $('czatform').addEventListener('submit', e => { e.preventDefault(); const why = napisz(pole.value); $('czatblad').textContent = why; if (why) return; pole.value = ''; if (wGrze) pokaz(false); });
  $('czatzamknij').addEventListener('click', () => pokaz(false));
  pole.addEventListener('keydown', e => { if (e.code === 'Escape') { e.stopPropagation(); pokaz(false); } });
  return {
    pokaz, otwarty,
    system: text => dodaj(el('i', '', text)),
    /** `id` to urządzenie autora; własne wiadomości go nie mają. */
    wiadomosc(imie, text, id = null) {
      const kto = id ? przycisk('kto', `${imie}:`, () => wycisz(id)) : el('b', '', `${imie}:`); if (id) { kto.title = `Wycisz: ${imie}`; kto.setAttribute('aria-label', `${imie}, wycisz`); }
      const li = dodaj(kto, ` ${text}`); if (id) li.dataset.od = id;
    },
    wyciszono(id, imie) { for (const li of log.querySelectorAll('[data-od]')) if (li.dataset.od === id) li.remove(); dodaj(el('i', '', `Wyciszono: ${imie} `), przycisk('cofnij', 'Cofnij', e => { e.target.remove(); wycisz(id); })); },
    /** Raz na chwilę: czy jesteśmy na serwerze i czy trwa jazda. */
    stan(jest, gra) {
      if (box.hidden === jest) { box.hidden = !jest; if (!jest) { log.replaceChildren(); pole.value = ''; box.classList.remove('otwarty'); } }
      if (wGrze === gra) return; wGrze = gra; box.classList.remove('otwarty'); pole.blur(); (gra ? document.body : $('czatmenu')).append(box); naDol();
    },
  };
}
