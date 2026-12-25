// Mecze rankingowe na tym urządzeniu: profil, szukanie przeciwników, zbiórka w pokoju i rozliczenie. Zasady są w ranking.js, a gospodarz (host.js) podaje dostęp do gry w `h`.
import { GRY, PROBA, czytajProfil, czytajSklad, czytajSzuka, czytajWizytowke, kodMeczu, mojMecz, opisPoziomu, para, poMeczu, poznaj, tabela } from './ranking.js';
import { grupa } from './lacze.js';

const $ = id => document.getElementById(id), set = (e, t) => { if (e.textContent !== t) e.textContent = t; };
const CISZA = 6, ZNIKL = 15, ZBIORKA = 15, SAM = 25, LIMIT = 80; // sekundy: szukający znika z listy, rywal bez wiadomości uznany za nieobecnego (słaby telefon potrafi zamilknąć na czas wczytywania), start bez spóźnialskich, rezygnacja, gdy nikt nie przyszedł, i gdy mecz nie ruszył
const losoweId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), v => v.toString(16).padStart(2, '0')).join('');
const minuty = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function makeRanking(h) {
  let bezZapisu = null, szukam = null, mecz = null, opis = '', wynik = ''; // szukam: { gra, od, kanal, inni }, mecz: { gra, ile, faza: zbiorka | gra | koniec, od, wizytowki, rywale }
  const czytaj = () => { let t = bezZapisu; try { t = localStorage.getItem('ranking') ?? bezZapisu; } catch { /* tryb prywatny */ } return czytajProfil(t, losoweId); };
  /** Zmienia profil zawsze na świeżo wczytanym, bo druga karta mogła go w międzyczasie zapisać. */
  const zmien = f => { const p = czytaj(); f(p); bezZapisu = JSON.stringify(p); try { localStorage.setItem('ranking', bezZapisu); } catch { /* tryb prywatny */ } return p; };
  zmien(() => {});

  /* ---------- szukanie ---------- */
  const inni = () => { const t = h.teraz(); return [...szukam.inni].filter(([, q]) => q.gra === szukam.gra && t - q.kiedy < CISZA).map(([id, q]) => ({ id, p: q.p, t: q.t + t - q.kiedy })); };
  function przestan() { const s = szukam; szukam = null; opis = ''; s?.kanal?.wyjdz(); rysuj(); }
  async function szukaj(gra) {
    if (!Object.hasOwn(GRY, gra) || szukam || h.gra()) return; if (h.graczy() > 1) { opis = 'W meczu rankingowym na jednym urządzeniu gra jedna osoba.'; return rysuj(); }
    if (mecz?.faza === 'zbiorka') return; const s = szukam = { gra, od: h.teraz(), kanal: null, inni: new Map() }; wynik = ''; opis = 'Łączę…'; h.wybierz(gra); rysuj(); await h.wyjdz(); if (szukam !== s) return;
    try {
      const k = await grupa('mecze rankingowe', m => { if (szukam === s) slucham(s, m); }, ok => { s.laczy = ok; if (ok) s.wyslane = 0; });
      if (szukam !== s) return k.wyjdz(); s.kanal = k;
    } catch (e) { console.warn(e); if (szukam === s) { szukam = null; opis = 'Mecze rankingowe nie działają w tej przeglądarce.'; rysuj(); } }
  }
  function slucham(s, m) {
    if (typeof m.id !== 'string' || !/^[0-9a-f]{16}$/.test(m.id)) return; if (m.pa) { s.inni.delete(m.id); return; }
    const q = czytajSzuka(m.sz), M = czytajSklad(m.mecz); if (q) { if (s.inni.size > 300) s.inni.clear(); s.inni.set(m.id, { ...q, kiedy: h.teraz() }); }
    if (M && M.gra === s.gra && M.ids.includes(m.id) && M.ids.includes(s.kanal?.id)) znaleziony(s, M.ids);
  }
  /** Skład już jest: powtarza go chwilę na kanale, bo wiadomość mogła zginąć, i wchodzi do pokoju meczu. */
  async function znaleziony(s, ids) {
    szukam = null; const k = s.kanal, powiedz = () => k.wyslij({ mecz: [s.gra, ids] }); powiedz(); for (const t of [700, 1500, 3000]) setTimeout(powiedz, t); setTimeout(() => k.wyjdz(), 3600);
    const m = mecz = { gra: s.gra, ile: ids.length, faza: 'zbiorka', od: h.teraz(), wizytowki: new Map(), wyszli: new Set(), rywale: [] }; opis = 'Mam przeciwnika! Łączę was…'; h.sygnal(); rysuj();
    if (!await h.wejdz(kodMeczu(ids)) && mecz === m) { mecz = null; opis = 'Nie udało się połączyć.'; rysuj(); }
  }
  /** Kto się zgłosił i nie wyszedł, także gdy chwilowo milczy. */
  const sklad = () => [...mecz.wizytowki.keys()].filter(id => !mecz.wyszli.has(id));
  async function odNowa(text) { const { gra } = mecz; await h.wyjdz(); if (mecz || szukam) return; await szukaj(gra); if (szukam) szukam.czemu = text; }
  /** Raz na sekundę. */
  function pilnuj() {
    const t = h.teraz();
    if (szukam?.kanal) {
      const s = szukam, ja = { id: s.kanal.id, p: czytaj().rank[s.gra].p, t: t - s.od };
      if (h.gra()) return przestan(); if (!document.hidden && t - (s.wyslane || -9) > 1.8) { s.wyslane = t; s.kanal.wyslij({ sz: [s.gra, ja.p, Math.round(ja.t * 10) / 10] }); } // kto schował kartę, nie szuka
      const l = inni(), ids = document.hidden || !s.laczy ? null : mojMecz(ja.id, [ja, ...l]); if (ids) return znaleziony(s, ids);
      opis = s.laczy === false ? 'Brak połączenia, próbuję dalej…' : `${s.czemu ? `${s.czemu} ` : ''}Szukam gracza o podobnym poziomie, ${minuty(ja.t)}. ${l.length ? `Szukają też: ${l.length}` : 'Na razie nikt inny nie szuka.'}`; rysuj();
    } else if (mecz?.faza === 'zbiorka') {
      const n = sklad().length, minelo = t - mecz.od; if (minelo > LIMIT || (!n && minelo > SAM)) return odNowa('Przeciwnik się nie połączył.');
      opis = n + 1 < mecz.ile ? `Łączę graczy: ${n + 1} z ${mecz.ile}` : 'Wszyscy są. Zaraz ruszamy…'; rysuj(); if (n && (n + 1 >= mecz.ile || minelo > ZBIORKA) && h.gotowa() && sklad().every(id => id > h.ja())) h.zacznij(mecz.gra);
    } else if (mecz?.faza === 'gra') zmien(p => { if (p.trwa) p.trwa.t = Date.now(); });
  }
  setInterval(pilnuj, 1000);

  /* ---------- mecz ---------- */
  /** Co wiadomo o autach rywali: ostatni znany stan zostaje, gdy ktoś wyjdzie. */
  function odswiez() {
    const sa = new Set(h.ludzie()), t = h.teraz();
    for (const r of mecz.rywale) { if (sa.has(r.id)) r.slychac = t; r.uciekl = mecz.wyszli.has(r.id) || t - r.slychac > ZNIKL; const w = h.wynik(mecz.gra, r.id); if (w) Object.assign(r, w); }
  }
  function sledz() {
    if (mecz?.faza !== 'gra') return; odswiez();
    if (mecz.rywale.every(r => r.uciekl && !(r.finish >= 0 && r.finish !== null))) h.przerwij(); // nie ma już z kim grać
  }
  /** Zapisuje nowy poziom i kończy mecz. `ja`: mój wynik albo null, gdy wyszedłem w trakcie. */
  function rozlicz(ja) {
    const m = mecz; if (m?.faza !== 'gra') return; odswiez(); m.faza = 'koniec'; const sami = m.rywale.every(r => r.uciekl), zerwane = ja && sami && h.cisza() > 4; let byl, jest;
    zmien(p => { p.trwa = null; byl = p.rank[m.gra]; if (!zerwane) p.rank[m.gra] = poMeczu(byl, m.rywale.map(r => ({ p: r.p, s: ja ? para(m.gra, ja, r) : 0 }))); jest = p.rank[m.gra]; });
    m.tytul = zerwane ? 'Połączenie zerwane' : ja && sami && ja.finish == null ? 'Przeciwnik wyszedł, wygrywasz' : ''; opis = '';
    wynik = zerwane ? 'Mecz się nie liczy, Twój poziom zostaje.' : jest.n < PROBA ? `Gra ${jest.n} z ${PROBA} ustalających poziom. Jeszcze ${PROBA - jest.n}.` : byl.n < PROBA ? `Poziom ustalony: ${opisPoziomu(jest)}` : `Poziom: ${opisPoziomu(jest)} (${jest.p >= byl.p ? '+' : '−'}${Math.abs(jest.p - byl.p)})`; if (!ja) wynik = `Mecz przerwany, liczy się jako przegrany. ${wynik}`; rysuj();
  }

  /** Mecz przerwany zamknięciem strony też jest przegrany. Chwilę czeka, bo może trwać w drugiej karcie. */
  { const { trwa } = czytaj(); if (trwa) setTimeout(() => { if (mecz) return; const p = czytaj(); if (p.trwa?.t !== trwa.t) return; zmien(q => { q.rank[trwa.gra] = poMeczu(q.rank[trwa.gra], trwa.rywale.map(r => ({ p: r, s: 0 }))); q.trwa = null; }); wynik = 'Poprzedni mecz został przerwany i liczy się jako przegrany.'; rysuj(); }, 4000); }

  /* ---------- menu ---------- */
  let klucz = '';
  function rysuj() {
    const p = czytaj(), gra = szukam?.gra ?? mecz?.gra ?? h.wybrana(), zajety = !!szukam || mecz?.faza === 'zbiorka';
    set($('rankpkt'), `${p.pkt.toLocaleString('pl')} pkt`); set($('rankpoziom'), `${GRY[gra]}: ${opisPoziomu(p.rank[gra])}`); set($('rankszukaj'), zajety ? 'Przestań szukać' : 'Szukaj meczu rankingowego'); $('rankszukaj').classList.toggle('szuka', zajety); set($('rankinfo'), opis);
    set($('rankwynik'), wynik); $('rankwynik').hidden = !wynik;
    const l = tabela(p, gra, h.imie()), k = JSON.stringify([gra, l]); if (k === klucz) return; klucz = k;
    $('ranktabela').replaceChildren(...l.map((z, i) => { const li = document.createElement('li'), s = (c, t) => { const e = document.createElement('span'); e.className = c; e.textContent = t; return e; }; li.classList.toggle('ja', !!z.ja); li.append(s('pos', z.n < PROBA ? '–' : i + 1), s('name', z.imie), s('info', z.n < PROBA ? `gra ${z.n} z ${PROBA}` : opisPoziomu(z))); return li; }));
  }
  $('rankszukaj').addEventListener('click', () => { if (szukam) przestan(); else if (mecz?.faza === 'zbiorka') { opis = ''; h.wyjdz(); } else { h.dotyk(); szukaj(h.wybrana()); } });

  return {
    rysuj, szukaj, sledz, sklad, odNowa,
    wyszedlInny(id) { mecz?.wyszli.add(id); },
    rozlicz, mecz: () => mecz, szuka: () => !!szukam,
    /** Gracz wybrał coś innego: koniec szukania. */
    przestan() { if (szukam) przestan(); },
    dodajPunkty(n) { zmien(p => { p.pkt += n; }); rysuj(); },
    /** Wyjście z pokoju. Kto wychodzi w trakcie, przegrywa, chyba że dojechał już do mety. */
    wyszedl(ja) { if (!mecz) return; if (mecz.faza === 'gra') rozlicz(ja); mecz = null; if (!szukam) opis = ''; rysuj(); },
    /** Auta stoją na starcie: skład i poziomy są już ustalone. */
    ruszyl() {
      if (!mecz) return; const kto = sklad(), slychac = h.teraz(); mecz.faza = 'gra'; opis = ''; wynik = ''; mecz.rywale = kto.map(id => ({ id, p: mecz.wizytowki.get(id).p, slychac, uciekl: false, finish: null, progress: 0, rola: 'c', zlapany: null }));
      zmien(p => { p.trwa = { gra: mecz.gra, rywale: mecz.rywale.map(r => r.p), t: Date.now() }; }); rysuj();
    },
    wiadomosc() { if (!mecz) return {}; const p = czytaj(), r = p.rank[mecz.gra]; return { rk: [p.id, r.p, r.n] }; },
    odbierz(id, m, imie) {
      const w = mecz && czytajWizytowke(m.rk), byla = mecz?.wizytowki.get(id); if (!w || byla && byla.p === w.p && byla.n === w.n) return;
      mecz.wizytowki.set(id, w); zmien(p => { if (w.kto !== p.id) poznaj(p, { id: w.kto, gra: mecz.gra, imie, p: w.p, n: w.n }); }); rysuj();
    },
    /** Dla pilota w telefonie. */
    stan() { const p = czytaj(); return { szuka: !!szukam || mecz?.faza === 'zbiorka', opis, wynik, w: opisPoziomu(p.rank.wyscig), c: opisPoziomu(p.rank.chowany), pkt: p.pkt }; },
  };
}
