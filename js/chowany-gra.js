// Przebieg Chowanego na tym urządzeniu: role, pojazdy, łapanie, podpowiedzi i napisy. Zasady są w chowany.js, a gospodarz (host.js) podaje dostęp do gry w `h`.
// W pokoju każde urządzenie liczy własne auta: szukający zgłasza trafienia, a chowający się sam uznaje, że został złapany.
import { BRON, CHOWAJACY, ETAPY, FINAL, SLAD, STREFA, UKRYJ, coOdzew, dotyka, etap, faza, granica, doEtapu, kryjowki, lufa, mozeTrafic, radar, nowyStan, postep, rozpakujStan, slad, spakujStan, strzel, stygnie, szuka, trafiony, trzymaj, wCelu, wDal, widac } from './chowany.js';
import { makeStrefa, smuga, struga } from './chowany3d.js';
import { punktyChowany } from './ranking.js';
import { autopilot, sledz, trasaOdAuta } from './nawigacja.js';
import { street, tafla } from './miasto.js';
import { przemien } from './burzenie.js';

const czas = s => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }, metry = d => `${Math.max(5, Math.round(d / 2 / 5) * 5)} m`;

export function makeChowany(h) {
  let R = null; const zaproszeni = []; // gracze, którym trzeba potem oddać ich auto
  const moi = () => h.racers().filter(r => r.chow), idx = r => h.jadacy().indexOf(r), klucz = r => h.ja() + idx(r), koniec = () => !R || !!R.wynik;
  const kazdemu = (text, time = 3) => { for (const r of moi()) if (r.player) h.say(r.player, text, time); };
  /** Wszyscy w rundzie, także z innych urządzeń: { klucz, car, stan, imie, r }. */
  function wszyscy() {
    const l = moi().map(r => ({ klucz: klucz(r), car: r.car, stan: r.chow, imie: r.name, kolor: r.color, r })); for (const [k, g] of h.goscie()) { const o = R.obce.get(k); if (o) l.push({ klucz: k, car: g.car, stan: o, imie: g.imie, kolor: g.color ?? '#eceff2', auto: g.auto }); } return l;
  }
  const chowajacy = () => (R.lista ?? []).filter(q => q.stan.rola === 'c');

  /** Wsadza szukającego do pojazdu z etapu i. */
  function pojazd(r, i) {
    const p = r.player, E = ETAPY[i]; r.chow.etap = i; if (!p) return; p.auto = E.id; h.remodel(r); r.car.bieg = p.bieg = 0; r.car.sygnal = E.id === 'policja'; r.car.bezSkrzydel = true; r.chow.sika = 0; r.chow.czeka = 0.5; r.chow.cieplo = 0; r.chow.zar = false; if (E.id === 'robot') przemien(h.sim(), r.car); if (p.cam) p.cam.back = 14; h.sfx.zmiana();
  }
  function zlapany(q) {
    q.stan.etap = -1; kazdemu(`Znaleziono: ${q.imie}`, 3.5); h.sfx.zlapany(); const c = q.car; h.czastki().burst(c.x, c.y + 1.5, c.z, 40, { color: '#ffd23a', power: 3, add: 1, jitter: 13, vy: 9, g: 20, life: 1, size: 0.3, grow: 0.1 });
    if (q.r?.player) { h.say(q.r.player, 'Znaleziono Cię! Teraz szukasz razem z innymi', 5); q.stan.czekaj = 1.5; } else if (q.r) q.stan.odszedl = true; // złapany bot zostaje na miejscu
  }
  /** Szukający r trafił cel q. */
  function zalicz(r, q, ile, co) {
    if (q.stan.rola !== 'c' || !mozeTrafic(r.chow, q.klucz, R.t, co)) return; if (r.player && ile < 2) { h.say(r.player, 'Trafiony! Jeszcze raz', 1.6); h.sfx.klik(); }
    if (q.r) { if (trafiony(q.stan, q.car, R.t, ile)) zlapany(q); else if (q.r.player) h.say(q.r.player, 'Trafienie! Drugie Cię złapie', 2.5); } else R.trafienia.set(q.klucz, (R.trafienia.get(q.klucz) ?? 0) + ile);
  }
  /** Czyje oczy widać na tym ekranie: podczas szukania chowający się stąd nie mogą zdradzić kryjówki. */
  function widoki() {
    const l = moi().filter(r => r.player), s = l.filter(r => szuka(r.chow)); return (R.faza === 'szukaj' && s.length && !R.wynik ? s : l).map(r => r.player);
  }
  function pokazWidoki() { const l = widoki(), k = l.map(p => p.id).join(); if (k !== R.widoki) { R.widoki = k; h.widoki(l); } }

  /** Podpowiedzi z bliska: ukryte auto co jakiś czas się odzywa, a gdy szukający je widzi, ma nad sobą żółty znacznik. */
  function znak(q, s, c, P, t) {
    const nr = Math.floor((t - UKRYJ) / coOdzew(postep(t, R.min))), d = Math.min(1e9, ...h.oczy().map(o => Math.hypot(o.x - c.x, o.z - c.z))); if (s.odzew !== nr) { s.odzew = nr; if (nr > 0 && d < 260) h.sfx.odzew((1 - d / 260) ** 1.3); }
    if (!(t < s.znakT)) { s.znakT = t + 0.25; s.widac = moi().some(r => r.player && szuka(r.chow) && Math.hypot(r.car.x - c.x, r.car.z - c.z) < SLAD.znak && widac(r.car, c, r.car.robot ? 13 : 1.6)); }
    if (s.widac && !(t < s.znakP)) { s.znakP = t + 0.06; for (let i = 0; i < 5; i++) P.spawn(c.x, c.y + 5.5 + i * 0.75, c.z, { color: '#ffc400', power: 1.6, life: 0.2, size: 0.5 + i * 0.32, grow: 0.5 + i * 0.32, alpha: 0.9, drag: 0 }); }
  }

  const gra = {
    stan: () => R, trwa: () => !!R && !R.wynik, szuka: p => szuka(p?.racer?.chow), czesc: () => R?.faza,
    /** Przed ustawieniem aut: kto szuka i czym jadą pozostali. */
    przygotuj(humans, szukajacy) {
      for (const p of humans) { if (p.autoPrzed === undefined) { p.autoPrzed = p.auto; p.biegPrzed = p.bieg; zaproszeni.push(p); } p.szukaPierwszy = p === szukajacy; p.bieg = 0; p.auto = p.szukaPierwszy ? ETAPY[0].id : CHOWAJACY.includes(p.auto) ? p.auto : CHOWAJACY[Math.floor(Math.random() * CHOWAJACY.length)]; }
    },
    /** Auta już stoją: zaczyna rundę i dokłada boty. */
    zacznij({ nr, x, z, min, boty }) {
      R?.sprzatnij?.(); R = { nr, x, z, min, t: 0, t0: null, faza: 'ukryj', obce: new Map(), trafienia: new Map(), przyjete: new Map(), efekty: new Map(), lista: [], wynik: null, widoki: '', byliSzukajacy: false, sprzatnij: makeStrefa(h.scena(), x, z) };
      for (const r of h.racers()) if (r.player) { r.chow = nowyStan(r.player.szukaPierwszy ? 's' : 'c'); r.car.bieg = 0; if (r.player.szukaPierwszy) { r.chow.etap = 0; r.car.bezSkrzydel = true; h.say(r.player, 'Ty szukasz', 4); } else h.say(r.player, 'Schowaj się!', 4); }
      if (boty) kryjowki(boty, x, z).forEach((m, i) => { const r = h.dodajBota(m, CHOWAJACY[(i + nr) % CHOWAJACY.length], i); r.bot = true; r.chow = nowyStan('c'); r.car.bieg = 0; r.car.y = m.y; r.chow.trzyma = { x: m.x, z: m.z, a: m.a, y: m.y, wisi: false }; });
      const w = h.sim(); w.cele = c => R.lista.filter(q => q.stan.rola === 'c' && Math.hypot(q.car.x - c.x, q.car.z - c.z) < 170 && widac(c, q.car, c.robot ? 13 : 1.6)).map(q => q.car); w.trafLaser = (c, o) => { const r = moi().find(k => k.car === c), q = R.lista.find(k => k.car === o); if (r && q && szuka(r.chow)) zalicz(r, q, 1, 0.6); };
      R.widoki = widoki().map(p => p.id).join();
    },
    /** Koniec trybu: gracze dostają z powrotem swoje auta. */
    zamknij() { for (const p of zaproszeni.splice(0)) { p.auto = p.autoPrzed; p.bieg = p.biegPrzed; delete p.autoPrzed; delete p.biegPrzed; } R?.sprzatnij?.(); R = null; },

    /** Raz na krok fizyki, przed ruchem aut: sterowanie dozwolone w tej chwili. */
    wejscie(r, input) { const s = r.chow; if (!s || koniec()) return {}; return s.trzyma || gra.stoi(r) ? {} : input; },
    stoi(r) { const s = r.chow; if (s.czekaj > 0) return true; if (r.bot) return s.rola !== 'c' || R.faza !== 'final' || !r.trasa; return s.rola === 'c' ? R.faza === 'szukaj' : R.faza === 'ukryj'; },
    /** Bot ucieka dopiero w finale: jedzie trasą na inną ulicę. */
    wejscieBota(r, dt) {
      if (koniec() || R.faza !== 'final' || r.chow.rola !== 'c') return {}; const c = r.car;
      if (r.trasa === undefined) { r.trasa = null; r.proby = c.woda > 0 || Math.random() > 0.8 ? 0 : 14; r.proba = R.t + 0.5 + Math.random() * 3; } // kto siedzi pod wodą, zostaje; reszta rusza po kolei
      if (!r.trasa && r.proby > 0 && R.t > r.proba) {
        r.proby--; r.proba = R.t + 0.25; const a = Math.random() * 6.283, d = 160 + Math.random() * 260, u = street(c.x + Math.cos(a) * d, c.z + Math.sin(a) * d, 60), T = u && Math.hypot(u.x - R.x, u.z - R.z) < STREFA * 0.9 ? trasaOdAuta(c, { x: u.x, z: u.z }) : null;
        if (T && T.dl > 120 && T.dl < 1500 && T.pts.every(q => Math.hypot(q[0] - R.x, q[1] - R.z) < STREFA - 10)) r.trasa = T; // trasa nie wychodzi poza strefę
      }
      if (r.trasa) sledz(r.trasa, c.x, c.z);
      return r.trasa && !gra.stoi(r) ? autopilot(r.trasa, c, h.sim(), h.clock(), dt, true) : {};
    },
    /** Raz na krok fizyki, po ruchu aut. */
    krok(dt) {
      if (koniec()) return; const teraz = h.teraz(); R.t0 ??= teraz; R.t = teraz - R.t0; const byla = R.faza; R.faza = faza(R.t, R.min); R.lista = wszyscy(); const E = etap(R.t, R.min);
      if (R.faza !== byla) {
        if (R.faza === 'koniec') return gra.podsumuj(); h.sfx.go();
        for (const r of moi()) if (r.player) h.say(r.player, R.faza === 'szukaj' ? (szuka(r.chow) ? 'Szukaj!' : 'Od teraz nie wolno się ruszać') : szuka(r.chow) ? 'Finał! Chowający mogą uciekać' : 'Finał! Możesz uciekać', 4);
      }
      const cele = chowajacy();
      for (const r of moi()) {
        const s = r.chow, c = r.car, p = r.player; stygnie(s, dt); if (s.czekaj > 0) s.czekaj -= dt; trzymaj(s, c, gra.stoi(r), dt); if (granica(R, c) && p) h.say(p, 'Tu kończy się teren gry', 1.6);
        if (!szuka(s)) { c.dmg = Math.min(c.dmg, 0.5); c.fuse = 0; continue; } if (!p || s.czekaj > 0) continue;
        if (s.etap < 0 || (R.faza !== 'ukryj' && E > s.top)) { const pierwszy = s.etap < 0; s.top = E; pojazd(r, E); if (E || pierwszy) h.say(p, `${ETAPY[E].nazwa}: ${ETAPY[E].opis}`, 5); }
        if (R.faza === 'ukryj' || c.spin > 0) continue;
        for (const q of cele) if (q.stan.rola === 'c' && dotyka(c, q.car)) zalicz(r, q, 2, 1.5);
        if (s.sika > 0) { s.sika -= dt; const b = BRON.woda, id = ETAPY[s.etap].id, l = lufa(id), q = wCelu(c, cele, b, l), w = q ? { x: q.car.x, y: q.car.y + 0.8, z: q.car.z } : wDal(c, b, l); s.strzal = [s.strzal[0], w.x, w.y, w.z]; if (q) zalicz(r, q, 1, 0.6); }
      }
      if (moi().some(r => szuka(r.chow)) || R.lista.some(q => q.stan.rola === 's')) R.byliSzukajacy = true;
      const szukaja = R.lista.some(q => szuka(q.stan) && !q.stan.odszedl), reszta = R.lista.some(q => q.stan.rola === 'c');
      if (R.t > UKRYJ + 3 && !reszta) return gra.podsumuj(); if (!szukaja && (R.brak = (R.brak ?? 0) + dt) > 8) { R.uciekl = true; return gra.podsumuj(); } if (szukaja) R.brak = 0;
      pokazWidoki();
    },
    podsumuj() {
      if (koniec()) return; const L = R.lista = wszyscy(), wolni = L.filter(q => q.stan.rola === 'c'), zl = L.filter(q => q.stan.rola === 'z').sort((a, b) => b.stan.zlapany - a.stan.zlapany), s = L.filter(q => q.stan.rola === 's');
      R.wynik = { tytul: R.uciekl ? 'Nikt już nie szuka' : wolni.length ? 'Wygrywają chowający się' : 'Wygrywa szukający', wiersze: [...(wolni.length ? [] : s.map(q => [q, 'znalezieni wszyscy'])), ...wolni.map(q => [q, 'bez wpadki']), ...zl.map(q => [q, `ukrycie przez ${czas(Math.max(0, q.stan.zlapany - UKRYJ))}`]), ...(wolni.length ? s.map(q => [q, `szukanie, znalezieni: ${zl.length}`]) : [])].map(([q, info], i) => [i + 1, q.kolor, q.imie, info, punktyChowany(q.stan, L.map(o => o.stan), R.t, R.min), q.r]) }; h.koniec();
    },

    /* ---------- akcje gracza ---------- */
    strzal(p) {
      const r = p.racer, s = r?.chow; if (!szuka(s) || koniec() || R.faza === 'ukryj' || s.czekaj > 0) return; const E = ETAPY[s.etap]; if (!E?.bron) return h.say(p, `${E?.nazwa ?? 'To auto'} nie strzela, złap dotknięciem`, 1.8); if (s.zar) return h.say(p, 'Przegrzane, poczekaj chwilę', 1.2);
      const o = strzel(s, r.car, chowajacy(), E.id, E.bron); if (!o) return; h.sfx[E.bron](); if (o.cel) zalicz(r, o.cel, 1, 0.1);
    },
    /** Zmiana pojazdu: szukający wybiera z tych, które już dostał, chowający się ze zwykłych aut i tylko przed szukaniem. Zwraca true, gdy tryb trwa. */
    zmien(p, id) {
      if (!R) return false; const r = p.racer, s = r?.chow; if (!s || koniec()) return true; const w = r.car;
      if (szuka(s)) { if (R.faza === 'ukryj' || s.top < 1 || p.zmiana > h.clock()) return true; const i = id ? ETAPY.findIndex(e => e.id === id) : (s.etap + 1) % (s.top + 1); if (i < 0 || i > s.top || i === s.etap) return true; p.zmiana = h.clock() + 0.8; pojazd(r, i); h.say(p, `${ETAPY[i].nazwa}: ${ETAPY[i].opis}`, 3); }
      else if (R.faza !== 'ukryj') h.say(p, 'Auto można zmienić tylko przed szukaniem', 2);
      else { const n = id ?? CHOWAJACY[(CHOWAJACY.indexOf(p.auto) + 1) % CHOWAJACY.length]; if (!CHOWAJACY.includes(n)) h.say(p, 'Chować się można tylko zwykłym autem', 2.4); else if (n !== p.auto) { p.auto = n; h.remodel(r); w.bieg = 0; } } return true;
    },
    /** Auto po wybuchu wraca nowe; szukający dostaje ten sam pojazd. */
    odnow(r) { if (szuka(r.chow)) pojazd(r, Math.max(0, r.chow.etap)); else { h.remodel(r); r.car.bieg = 0; } },

    /* ---------- co kto widzi ---------- */
    /** Czy gracz p nie może wiedzieć, gdzie jest to auto. */
    ukryty(p, car) { if (!R || R.wynik) return false; const q = R.lista.find(k => k.car === car); return !!q && q.stan.rola === 'c' && q.r?.player !== p && szuka(p?.racer?.chow); },
    /** Podpowiedzi na mapie szukającego: [{ x, z, r }]. */
    slady(p) { if (koniec() || !szuka(p?.racer?.chow)) return []; return chowajacy().map(q => { const o = slad(R.nr, q.klucz, q.car.x, q.car.z, R.t, R.min), b = q.stan.slad; if (!o) return null; return b?.k === o.k ? b : q.stan.slad = o; }).filter(Boolean); },
    /** Radar drona: { a, punkty, nowe } albo null, gdy szukający jedzie czym innym. */
    radar(p) { const s = p?.racer?.chow; if (koniec() || !szuka(s) || ETAPY[s.etap]?.id !== 'dron') return null; const o = radar(p.racer.car, chowajacy(), R.t, s.radar ??= new Map()); if (o.nowe.length) h.sfx.pik(); return o; },
    /** Napisy na ekranie i na pilocie. */
    napisy(p) {
      const s = p?.racer?.chow; if (!s || koniec()) return null; const c = p.racer.car, wszyscyCh = R.lista.filter(q => q.stan.rola !== 's').length, wolni = chowajacy().length, zostalo = `zostało ${wolni} z ${wszyscyCh}`, doKonca = UKRYJ + R.min * 60 - R.t;
      if (R.faza === 'ukryj') return szuka(s) ? { kurtyna: Math.max(0, Math.ceil(UKRYJ - R.t)), gora: `Liczysz · ${czas(UKRYJ - R.t)}`, dol: 'Pozostali się chowają. Nie podglądaj!' } : { gora: `Schowaj się · ${czas(UKRYJ - R.t)}`, dol: 'Potem nie ruszysz się aż do finału' };
      if (szuka(s)) {
        const l = gra.slady(p).map(q => ({ q, d: Math.hypot(q.x - c.x, q.z - c.z) })).sort((a, b) => a.d - b.d)[0], n = s.top + 1, b = ETAPY[s.etap]?.bron, bron = b && { nazwa: BRON[b].nazwa, gotowa: !s.zar && !(s.czeka > 0) };
        const g = Math.min(...chowajacy().map(q => Math.hypot(q.car.x - c.x, q.car.z - c.z)));
        return { gora: `Szukaj · ${czas(doKonca)} · ${zostalo}`, dol: g < SLAD.goraco ? `Gorąco! Auto jest ${metry(g)} od Ciebie` : l ? (l.d < l.q.r ? `Jesteś w śladzie, szukaj w promieniu ${metry(l.q.r)}` : `Najbliższy ślad: ${metry(l.d - l.q.r)}`) : n < ETAPY.length ? `${ETAPY[n].nazwa} za ${czas(doEtapu(n, R.t, R.min))}` : '', kat: l && l.d >= l.q.r ? Math.atan2(l.q.z - c.z, l.q.x - c.x) : null, bron, wybor: s.top > 0 };
      }
      const blisko = Math.min(...R.lista.filter(q => szuka(q.stan) && !q.stan.odszedl).map(q => Math.hypot(q.car.x - c.x, q.car.z - c.z))), final = R.faza === 'final';
      return { gora: final ? `Możesz uciekać · ${czas(doKonca)}` : `Nie ruszaj się · ${czas(UKRYJ + R.min * 60 * FINAL - R.t)}`, dol: blisko < 160 ? `Szukający jest ${metry(blisko)} od Ciebie!` : `Do końca ${czas(doKonca)} · ${zostalo}`, alarm: blisko < 160 };
    },
    /** Rola i czas złapania auta o kluczu k, do rozliczenia meczu. */
    wynikAuta(k) { const s = R?.lista.find(q => q.klucz === k)?.stan; return s ? { rola: s.rola, zlapany: s.zlapany } : null; },
    postep: () => (R ? postep(R.t, R.min) : 0),

    /* ---------- pokój ---------- */
    wiadomosc() { return R ? { h: spakujStan(R.nr, h.jadacy().map(r => r.chow).filter(Boolean), R.trafienia) } : {}; },
    odbierz(id, m) {
      if (koniec()) return; const d = rozpakujStan(m.h, R.nr); if (!d) return;
      d.auta.forEach((q, i) => { if (!q) return; const k = id + i; let o = R.obce.get(k); if (!o) R.obce.set(k, o = { rola: q.rola, zlapany: q.zlapany, strzal: q.strzal }); if (o.rola === 'c' && q.rola === 'z') { Object.assign(o, q); const g = h.goscie().get(k); if (g) zlapany({ stan: o, imie: g.imie, car: g.car }); } o.rola = o.rola === 'z' ? 'z' : q.rola; o.zlapany = q.zlapany; o.strzal = q.strzal; });
      for (const [k, n] of d.trafienia) { if (!k.startsWith(h.ja())) continue; const byl = R.przyjete.get(id + k) ?? 0; if (n <= byl) continue; R.przyjete.set(id + k, n); const r = h.jadacy()[+k.slice(h.ja().length)], q = R.lista.find(w => w.r === r); if (r?.chow?.rola !== 'c' || R.faza === 'ukryj' || !q) continue; if (trafiony(r.chow, r.car, R.t, n - byl)) zlapany(q); else if (r.player) h.say(r.player, 'Trafienie! Drugie Cię złapie', 2.5); }
    },

    /* ---------- obraz i dźwięk, raz na klatkę ---------- */
    klatka(dt) {
      if (koniec()) return; const P = h.czastki(), t = R.t, oczy = h.oczy();
      for (const q of R.lista) {
        const s = q.stan, c = q.car, id = q.r?.player?.auto ?? q.auto; if (!szuka(s)) { if (R.faza !== 'ukryj') { znak(q, s, c, P, t); const l = tafla(c.x, c.z, c.y); if (l !== null && l - c.y > 1.75 && Math.random() < dt * 14) P.burst(c.x, l + 0.15, c.z, 2, { color: h.kropla(), jitter: 1.6, vy: 1.5, g: 5, life: 0.9, size: 0.3, grow: 1.3, alpha: 0.7, drag: 1 }); } continue; }
        const E = R.efekty.get(q.klucz) ?? { nr: s.strzal[0], woda: 0, syrena: 0 }, bron = ETAPY.find(e => e.id === id)?.bron; R.efekty.set(q.klucz, E); const y = c.y + lufa(id), w = { x: s.strzal[1], y: s.strzal[2], z: s.strzal[3] }, d = Math.min(1e9, ...oczy.map(o => Math.hypot(o.x - c.x, o.z - c.z)));
        if (s.strzal[0] !== E.nr) { E.nr = s.strzal[0]; if (bron === 'woda') E.woda = t + BRON.woda.trwa; else if (bron) smuga(P, bron, c.x + Math.cos(c.a) * 1.6, y, c.z + Math.sin(c.a) * 1.6, w); if (!q.r && d < 200 && bron) h.sfx[bron](1 - d / 200); }
        if (E.woda > t && bron === 'woda') struga(P, c.x + Math.cos(c.a) * 1.8, y, c.z + Math.sin(c.a) * 1.8, w, h.kropla(), dt);
        if (id === 'policja' && R.faza !== 'ukryj' && t > E.syrena && d < 320) { E.syrena = t + 1.3; h.sfx.syrena(0.09 * (1 - d / 320) ** 1.5); }
      }
    },
  };
  return gra;
}
