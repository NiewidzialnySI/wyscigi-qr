import * as THREE from 'three';
import { FREE, TRACKS as RACES } from './tracks.js';
import * as plan from './plan.js';
import { loadZnaki, signCircles } from './pojazdy.js';
import { loadRuch } from './ruch.js';
import { TELEFON, makeDotyk } from './telefon.js';
import { instalacja } from './instalacja.js';
import { atFuel, loadSklepy, shopWalls } from './sklepy.js';
import { mebleWalls } from './meble-dane.js';
import { podworkaWalls } from './podworka-dane.js';
import { ZNAKI, drawPin } from './znaki.js';
import { naParkingu } from './parking-pb.js';
import { podZiemia, wSrodku, wolne } from './tunele.js';
import { PLYWA } from './wyskok.js';
import { MIEJSCA, dno, grunt, height, inBuilding, loadTerrain, loadThings, place, roof, street, setExtra, tafla, tileAt } from './miasto.js';
import { AUTA, BIEGI, NA_START, PIESZO, auto, nextAuto, prevAuto, rozmiar } from './auta.js';
import { DOMYSLNY, EFEKTY, czytajGaraz } from './garaz.js';
import { makeGaraz } from './garaz-ui.js';
import { akcja, przemien } from './burzenie.js';
import { autopilot, punkt, sledz, trasaOdAuta, wskazowka, wyznacz } from './nawigacja.js';
import { makeTrasa } from './trasa3d.js';
import { createTraffic, loadDrogi } from './ulica.js';
import { migacz } from './migacz.js';
import { PORY, POGODY } from './warunki.js';
import { licz, nowePunkty } from './punkty.js';
import { grupa, nasluchuj } from './lacze.js';
import { createGlos } from './glos.js';
import { DROGOWE, MIJANIA, SWIATLA, nastepne } from './swiatla.js';
import { createWspolny } from './wspolny.js';
import { RADAR, CHOWAJACY, RUNDY, STREFA, czytajDane, losuj } from './chowany.js';
import { makeChowany } from './chowany-gra.js';
import { punktyWyscigu } from './ranking.js';
import { makeRanking } from './ranking-gra.js';
import { LISTA, OGLOS, createCzat, createLista, czysc, czytajId, kodSerwera, noweId } from './serwery.js';
import { DL_NAZWY, makeCzat, makeSerwery, pytajONazwe } from './serwery-ui.js';
import { MAX_GOSCI, createEkipa, czytajKod, nowyKod, spakuj } from './ekipa.js';
import { POWERS, STEP, createCar, createWorld, cudzaMoc, lapOf, moveTo, rank, step, zderz } from './sim.js';
import { loadUnilever } from './unilever.js';
import { findCel, findMiejsce, loadAdresy, loadUlice } from './teleport.js';
import { makePanel, makeSzybkie, KAMERY } from './funkcje.js';
import { podepnij } from './podpowiedz.js';
import { buildWorld } from './world3d.js';
import { makeCar, makeParticles, makeShots, makeSkids } from './fx.js';
import { createView, layout } from './view.js';
import * as audio from './audio.js';

const TRACKS = [...RACES, FREE];
const $ = id => document.getElementById(id);
const COLORS = ['#e8301f', '#1f74f0', '#ffc21f', '#17b978', '#f06ab8', '#eceff2'];
const BOTS = ['Zenek', 'Grażyna', 'Mirek', 'Halina', 'Sebek', 'Bożena'];
const PREFIX = 'wyscigi-qr-', AWAY_MS = 2500, DROP_MS = 12000, FINISH_WAIT = 25;

const players = new Map(); // id telefonu -> gracz
let phase = 'lobby';       // lobby | count | race | results
const zLinku = new URLSearchParams(location.search);
let trackIx = czytajKod(zLinku.get('pokoj')) || czytajId(zLinku.get('serwer')) ? TRACKS.findIndex(t => t.free) : Math.max(0, TRACKS.findIndex(t => t.id === sessionStorage.tor)), countdown = 0, firstFinish = null, seq = 0, resultsAt = 0;
let ready = false, sim, stage, racers = []; // racers: { car, model, name, color, player }

/* ---------- pokój ---------- */

function newCode() {
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
  return Array.from(crypto.getRandomValues(new Uint32Array(12)), v => abc[v % abc.length]).join('');
}

let relayFor = '', relayStop = null;
function openRoom(code = (sessionStorage.room?.length === 12 && sessionStorage.room) || newCode()) {
  let ready = false;
  const me = new Peer(PREFIX + code);
  const show = () => { // kod QR i nasłuch przez pośrednika; działa też, gdy zawiedzie połączenie bezpośrednie
    if (relayFor !== code) { relayFor = code; relayStop?.(); nasluchuj(code, accept).then(f => { relayStop = f; }, e => console.warn(e)); } // telefony z innych sieci
    sessionStorage.room = code; // po odświeżeniu strony kod QR zostaje ten sam
    const url = new URL(`pad.html#${code}`, location.href).href, qr = qrcode(0, 'M');
    qr.addData(url); qr.make();
    $('qr').innerHTML = qr.createSvgTag({ cellSize: 4, margin: 12, scalable: true });
    $('qr').href = url;
    $('status').textContent = ['localhost', '127.0.0.1'].includes(location.hostname)
      ? 'Ta kopia gry działa tylko na tym komputerze. Kliknij kod, żeby otworzyć pilota tutaj.'
      : 'Zeskanuj kod aparatem i wpisz imię. Każdy telefon to jeden gracz.';
  };
  me.on('open', () => { ready = true; show(); });
  setTimeout(() => { if (!ready && !me.destroyed) show(); }, 4000); // serwer PeerJS bywa wolny, a pośrednik już działa
  me.on('connection', c => { setTimeout(() => { if (!c.open) c.close(); }, 15000); accept(c); }); // nieudane próby zamykamy, bo przeglądarka ma limit połączeń
  me.on('disconnected', () => { if (!me.destroyed) setTimeout(() => !me.destroyed && me.disconnected && me.reconnect(), 1500); });
  me.on('error', e => {
    console.warn('peer', e.type, e.message);
    if (e.type === 'unavailable-id' && !ready) { me.destroy(); openRoom(newCode()); }
    else if (!ready) {
      show(); if (e.type !== 'browser-incompatible') { me.destroy(); setTimeout(() => openRoom(code), 8000); }
    }
  });
}

function accept(conn) {
  let player = null;
  conn.on('data', msg => {
    if (!msg || typeof msg !== 'object') return;
    if (msg.t === 'hello') {
      const id = String(msg.id).slice(0, 40);
      player = players.get(id);
      if (!player) {
        const slot = COLORS.findIndex((_, i) => ![...players.values()].some(p => p.slot === i));
        if (slot < 0) return conn.send({ t: 'full' });
        player = { id, slot, color: COLORS[slot], racer: null, input: {}, garaz: { ...DOMYSLNY } };
        players.set(id, player);
      }
      if (player.conn && player.conn !== conn) player.conn.close();
      Object.assign(player, { conn, inputSeq: -1, seen: performance.now(), name: String(msg.name || '').trim().slice(0, 14) || `Gracz ${player.slot + 1}` });
      if (msg.g) ustawGaraz(player, msg.g);
      if (phase === 'race' && sim.track.free && !player.racer) joinRide(player);
      sendState(player); drawPanel();
    } else if (player && player.conn === conn) {
      player.seen = performance.now();
      if (msg.t === 'in' && msg.n > player.inputSeq) { // kanał nie gwarantuje kolejności
        player.inputSeq = msg.n;
        player.input = { steer: Number(msg.s) || 0, gas: !!msg.g, brake: !!msg.b, use: !!msg.u, drift: !!msg.d, ...(Number.isFinite(msg.x) && Number.isFinite(msg.y) ? { mx: msg.x, my: msg.y, ra: Number(msg.a) || 0, rp: Number(msg.p) || 0 } : {}) };
      } else if (msg.t === 'start') startMode(msg.m, player);
      else if (msg.t === 'ranking') { if (msg.g === null) { ranking.przestan(); if (ranking.mecz()?.faza === 'zbiorka') wyjdzZPokoju(); } else if (ready) ranking.szukaj(msg.g); }
      else if (msg.t === 'koniec') { if (ready && playing()) sim.track.free ? loadTrack(trackIx) : toLobby(); }
      else if (msg.t === 'sprzet') sprzet(player, msg.k);
      else if (msg.t === 'auto') { swapCar(player, msg.k); sendState(player); }
      else if (msg.t === 'nastepne') { swapCar(player); sendState(player); }
      else if (msg.t === 'ulica') teleport(player, String(msg.n ?? '').slice(0, 60));
      else if (msg.t === 'garaz') { ustawGaraz(player, msg.g); sendState(player); }
      else if (msg.t === 'trasa') jedzTrase(player, String(msg.z ?? '').slice(0, 60), String(msg.d ?? '').slice(0, 60), msg.a !== false, Number.isFinite(msg.x) && Number.isFinite(msg.y) ? { name: String(msg.d ?? '').slice(0, 60) || 'Punkt na mapie', x: msg.x, z: msg.y } : null);
      else if (msg.t === 'start0') { if (!playing()) { const f = document.querySelector('[name=tryb][value=swobodna]'); (async () => { await loadAdresy().catch(() => {}); await loadUlice().catch(() => {}); if (playing() || !ready) return; const u = findCel(String(msg.n ?? '').slice(0, 60)); if (!u) return say(player, 'Nie znam takiego adresu', 4); startAt = u; f.checked = true; const ix = TRACKS.findIndex(t => t.free); document.querySelectorAll('[name=track]')[ix].checked = true; await loadTrack(ix); say(player, `Start: ${u.name}`, 4); })(); } }
      else if (msg.t === 'opcje') conn.send({ t: 'opcje', l: opcje() });
      else if (msg.t === 'ustaw') ustawOpcje(msg.k, msg.v);
      else if (msg.t === 'pokoj') { const kod = czytajKod(String(msg.kod ?? '')); if (msg.co === 'nowy') wejdz(nowyKod()); else if (msg.co === 'wyjdz') wyjdzZPokoju(); else if (kod) wejdz(kod); }
      else if (msg.t === 'bye') conn.close();
    }
  });
  conn.on('close', () => { if (player?.conn === conn) player.seen = Math.min(player.seen, performance.now() - AWAY_MS - 1); });
  conn.on('error', e => console.warn('conn', e.type));
}

/* ---------- gracze przy komputerze: klawiatura i pady ---------- */

const KEYS = [{ left: 'KeyA', right: 'KeyD', gas: 'KeyW', brake: 'KeyS', use: 'Space' }, { left: 'ArrowLeft', right: 'ArrowRight', gas: 'ArrowUp', brake: 'ArrowDown', use: 'Enter' }];
const typing = e => e.target?.matches?.('input[type=text], input[type=search], input[type=password]');
const down = new Set(), playing = () => phase === 'race' || phase === 'count';
const gameKeys = new Set(KEYS.flatMap(k => Object.values(k)));
for (const ev of ['keydown', 'keyup']) addEventListener(ev, e => {
  if (typing(e) || !gameKeys.has(e.code) || e.ctrlKey || e.altKey || e.metaKey) return;
  if (ev === 'keyup') down.delete(e.code);
  if (!playing() || ![...players.values()].some(p => p.local)) return;
  e.preventDefault(); if (ev === 'keydown') down.add(e.code);
});
addEventListener('keydown', e => { if (typing(e) || e.repeat || e.ctrlKey || e.altKey || e.metaKey || !['KeyC', 'Slash'].includes(e.code)) return; const p = players.get(e.code === 'Slash' && players.has('klawisze-1') ? 'klawisze-1' : 'klawisze-0'); if (p && playing()) swapCar(p, e.shiftKey && e.code === 'KeyC' ? prevAuto(p.auto) : null); });
// Kierunkowskazy: Q lewy, E prawy, X awaryjne; bez wciskania włączają się same przy wolnym skręcaniu
addEventListener('keydown', e => { const w = { KeyQ: -1, KeyE: 1, KeyX: 2 }[e.code]; if (!w || typing(e) || e.repeat || e.ctrlKey || e.altKey || e.metaKey || !playing()) return; sprzet(players.get('klawisze-0'), { [-1]: 'lewy', 1: 'prawy', 2: 'awaryjne' }[w]); });
addEventListener('blur', () => down.clear());
function addLocal(id, name, extra) {
  const slot = COLORS.findIndex((_, i) => ![...players.values()].some(p => p.slot === i)); if (slot < 0 || players.has(id)) return;
  const p = { id, slot, color: COLORS[slot], racer: null, input: {}, local: true, seen: Infinity, name, turn: 0, auto: picked('auto'), garaz: { ...mojGaraz }, ...extra }; p.color = p.garaz.lakier ?? COLORS[slot];
  players.set(id, p); if (phase === 'race' && sim.track.free) joinRide(p);
}
instalacja($('instaluj'), $('instalujopis'));
const dotyk = TELEFON ? makeDotyk() : null; if (TELEFON) { document.body.classList.add('telefon'); const z = $('credit').cloneNode(true); z.id = 'zrodla'; $('menu').append(z); }
const kick = id => { const p = players.get(id); if (p) p.seen = -Infinity; }; // sweep() posprząta
/** Ustawia liczbę graczy przy klawiaturze. Jeden gracz może używać obu zestawów klawiszy. */
function setKeyboard(n) {
  for (let i = 0; i < 2; i++) i < n ? addLocal(`klawisze-${i}`, i ? 'Strzałki' : n > 1 ? 'WASD' : imieMoje() || 'Gracz PC', { keys: i }) : players.has(`klawisze-${i}`) && !playing() && players.delete(`klawisze-${i}`);
  const p = players.get('klawisze-0'); if (p) p.name = n > 1 ? 'WASD' : imieMoje() || 'Gracz PC';
  document.querySelector(`[name=keyboard][value="${n}"]`).checked = true; drawPanel();
}
document.getElementById('auta').addEventListener('change', () => { try { localStorage.setItem('auto', picked('auto')); } catch { /* tryb prywatny */ } for (const p of players.values()) if (p.keys !== undefined || p.touch) p.auto = picked('auto'); });
function readLocal(dt) {
  const pads = navigator.getGamepads?.() ?? [];
  for (const g of pads) if (g && g.connected && !players.has(`pad-${g.index}`) && g.buttons.some(b => b.pressed)) addLocal(`pad-${g.index}`, `Pad ${g.index + 1}`, { pad: g.index });
  for (const p of players.values()) {
    if (p.pad !== undefined) {
      const g = pads[p.pad]; if (!g) { kick(p.id); continue; }
      const b = i => g.buttons[i]?.value > 0.15; if (b(3) && !p.swap) swapCar(p); p.swap = b(3); const x = g.axes[0] ?? 0, os = i => { const v = g.axes[i] ?? 0; return Math.abs(v) < 0.14 ? 0 : v; }; { const nowe = { robot: b(4), cios: b(1) && !!p.racer?.car.robot || b(5) && !!p.racer?.car.moce, laser: b(7) && !!p.racer?.car.robot, kamuflaz: b(12), strzal: b(5) && chow.szuka(p) }, stare = p.wcis ?? {}; p.wcis = nowe; for (const k in nowe) if (nowe[k] && !stare[k] && (p.racer?.car.moce || k === 'strzal')) sprzet(p, k); }
      if (p.racer?.car.robot) { p.pra = (p.pra ?? 0) + os(2) * 2.9 * dt; p.prp = (p.prp ?? 0) - os(3) * 1.7 * dt; p.input = { use: b(0) || b(2), mx: b(14) ? -1 : b(15) ? 1 : os(0), my: b(12) ? 1 : b(13) ? -1 : -os(1), ra: p.pra, rp: p.prp }; continue; }
      if (p.racer?.car.spec?.fly) { p.pra = (p.pra ?? 0) + os(2) * 2.4 * dt; p.prp = (p.prp ?? 0) - os(3) * 1.6 * dt; }
      p.input = { ra: p.pra ?? 0, rp: p.prp ?? 0, steer: b(14) ? -1 : b(15) ? 1 : Math.abs(x) < 0.12 ? 0 : x * Math.abs(x) ** 0.4, gas: b(7) || b(0), brake: b(6) || b(1), use: b(2) || b(5) && !p.racer?.car.moce && !chow.szuka(p) };
    } else if (p.touch) p.input = { ...dotyk.input };
    else if (p.keys !== undefined) {
      const sets = players.has('klawisze-1') ? [KEYS[p.keys]] : KEYS, on = k => sets.some(s => down.has(s[k])), to = on('right') - on('left');
      // Klawisz jest zero-jedynkowy, więc kierownica dochodzi płynnie, a wraca szybciej
      const rate = (to === 0 || to * p.turn < 0 ? 9 : 4.5) * dt; p.turn += Math.max(-rate, Math.min(rate, to - p.turn));
      p.input = { steer: p.turn, gas: on('gas'), brake: on('brake'), use: on('use'), mx: to, my: on('gas') - on('brake'), ra: p.mra ?? 0, rp: p.mrp ?? 0 };
    }
  }
}

/** Garaż gracza przy tym urządzeniu; zostaje w przeglądarce. */
const mojGaraz = (() => { try { return czytajGaraz(JSON.parse(localStorage.garaz ?? '{}')); } catch { return { ...DOMYSLNY }; } })();
const ubierz = (car, g) => Object.assign(car, { efekt: g.efekt, ledKolor: g.led, nitro: g.nitro, lakier: g.lakier });
function ustawGaraz(p, g) {
  const nowy = czytajGaraz({ ...p.garaz, ...(g && typeof g === 'object' ? g : {}) }), lak = nowy.lakier !== p.garaz.lakier; p.garaz = nowy; p.color = nowy.lakier ?? COLORS[p.slot];
  if (p.local) { Object.assign(mojGaraz, nowy); try { localStorage.garaz = JSON.stringify(nowy); } catch { /* bez zapisu */ } }
  const r = p.racer; if (!r) return; ubierz(r.car, nowy); if (lak) { r.color = p.color; clearTimeout(p.maluj); p.maluj = setTimeout(() => { if (p.racer !== r) return; const { robot, dmg } = r.car; remodel(r); if (robot) { p.zmiana = 0; przemien(sim, r.car); } r.car.dmg = dmg; p.hud?.cell.style.setProperty('--c', p.color); }, 120); }
}
const flying = p => (sim?.track.free && auto(p.auto).fly) || null;
/** Napis na przycisku mocy: w jeździe swobodnej zależy od tego, co teraz zrobi. */
const moc = c => !c ? null : sim.track.free && !c.spec?.fly && (c.wyskok || c.woda > PLYWA) ? 'Wyskok' : c.robot ? 'Skok' : c.spec?.fly ? 'W górę' : sim.track.free && c.air && !c.wings ? (c.moce ? 'Przemiana' : c.bezSkrzydel ? null : 'Skrzydła') : sim.track.free && !c.air && c.boost > 0 && c.speed > 14 ? 'Skok' : POWERS[c.power] ?? null;
const say = (p, text, time = 2.4) => { if (p) p.say = { text, until: clock + time }; };
const isAway = p => performance.now() - p.seen > AWAY_MS;
const present = () => [...players.values()].filter(p => !isAway(p));
const rywale = () => (wspolny?.stan()?.ruszyl && !sim.track.free ? [...ekipa.goscie.values()].filter(g => g.color) : []); // auta z innych urządzeń w tym samym wyścigu
const order = () => { const all = [...racers, ...rywale()]; return rank(all.map(r => r.car)).map(c => all.find(r => r.car === c)); };

function sendState(p, list = order()) {
  if (!p.conn?.open) return;
  const c = p.racer?.car;
  p.conn.send({
    t: 'st', n: ++seq, phase, color: p.color, name: p.name, laps: sim.laps, count: Math.ceil(countdown),
    waiting: phase !== 'lobby' && !c, pos: list.indexOf(p.racer) + 1, of: list.length, lap: c ? lapOf(sim, c) : 0,
    time: c?.finish ?? null, power: flying(p) || (moc(c) && !c.power) ? 'turbo' : c?.power ?? null, powerName: moc(c), wings: !!c?.wings, fly: flying(p), msg: p.say?.until > clock ? p.say.text : '', hit: !!c && c.spin > 0, jam: !!c && c.jam > 0, free: !!sim.track.free, load: !ready, auto: auto(p.auto).id, rob: !!c?.robot, bieg: c?.bieg ?? null, garaz: p.garaz, nav: p.nav?.wsk ? { t: p.nav.wsk.tekst, za: Math.round(p.nav.wsk.za), u: p.nav.wsk.ulica, a: p.nav.auto } : null, street: c?.street ?? '', ...stanPanelu(p), ...(chow.stan() ? { chow: chowDlaPilota(p) } : {}), ...(playing() ? { poz: racers.filter(r => (r.player || r === p.racer) && !chow.ukryty(p, r.car)).map(r => [Math.round(r.car.x), Math.round(r.car.z), +r.car.a.toFixed(2), r.color, r === p.racer ? 1 : 0]) } : { ust: wybraneOpcje() }), pokoj: serwer?.nazwa ?? (ranking.mecz() ? '' : pokojKod), rank: ranking.stan(), pkt: p.pktGry ?? 0, pokojblad: $('pokojblad').textContent,
  });
}

/** Stan wszystkich funkcji auta: czyta go panel na ekranie i w telefonie. */
function stanPanelu(p) {
  const c = p?.racer?.car, a = auto(p?.auto); return { chow: chow.trwa(), bron: chow.napisy(p)?.bron?.nazwa ?? null, free: !!sim?.track.free, fly: (p && flying(p)) || false, rob: !!c?.robot, maRob: !!a.robot && !!sim?.track.free, kam: !!c?.kamuf, gotC: !(c?.czekaC > 0), gotL: !(c?.czekaL > 0), gotK: !(c?.czekaK > 0), bieg: c?.bieg ?? null, sw: c?.swiatla ?? p?.swiatla ?? MIJANIA, mig: c?.turn ?? 0, drzwi: !!c?.drzwi, maDrzwi: !!p?.racer?.model.drzwi?.(), kab: !!p?.kabina, camD: p?.camD ?? 1, efekt: p?.garaz?.efekt ?? 0, autoNazwa: a.name, pogoda: aura.pogoda, pora: aura.pora ?? TRACKS[trackIx].sky, ekipa: !!pokoj && ekipa.goscie.size > 0 && !chow.trwa(), czat: !!pokojKod };
}
const OPCJE = ['track', 'laps', 'bots', 'runda', 'pogoda', 'pora', 'place'], pola = k => [...document.querySelectorAll(`[name=${k}]`)].filter(i => !i.closest('label')?.hidden);
/** Ustawienia z menu do wyboru na telefonie: { nazwa: [[wartość, opis], …] }. */
const opcje = () => Object.fromEntries(OPCJE.map(k => [k, pola(k).map(i => [i.value, (i.nextElementSibling.querySelector('b') ?? i.nextElementSibling).textContent])])), wybraneOpcje = () => Object.fromEntries(OPCJE.map(k => [k, pola(k).find(i => i.checked)?.value ?? '']));
function ustawOpcje(k, v) { if (!OPCJE.includes(k) || playing() && k !== 'pogoda' && k !== 'pora' || !ready && (k === 'track' || k === 'place')) return; const i = pola(k).find(q => q.value === String(v)); if (!i || i.checked && !(k === 'place' && startAt)) return; i.checked = true; if (k === 'track') { document.querySelector('[name=tryb][value=wyscig]').checked = true; miniGra('wyscig'); } i.dispatchEvent(new Event('change')); }

/* ---------- scena ---------- */

const view = createView($('view'));
/** Miejsca startu w jeździe swobodnej: jedno za drugim na najbliższej ulicy. */
let startAt = null, srodek = null; // ulica wpisana przed startem i środek Chowanego, gdy zaczął go ktoś inny
const startPlace = () => srodek ? [srodek.x, srodek.z] : startAt ? [startAt.x, startAt.z] : place(...MIEJSCA[+picked('place')].slice(1));
function parkAt(i) {
  const [x, z] = startPlace(), s = (startAt && !srodek ? named(startAt) : null) ?? street(x, z) ?? { x, z, a: 0 }, d = 13 * (i + (pokoj ? 2 * ekipa.kolejnosc(pokoj.id) : 0)), side = 2.9;
  return { x: s.x - Math.cos(s.a) * d - Math.sin(s.a) * side, z: s.z - Math.sin(s.a) * d + Math.cos(s.a) * side, a: s.a };
}
/** Punkt na ulicy o podanej nazwie, najbliżej jej środka. */
function named(u) {
  if (u.dom) { // pod dom: najbliższy punkt jego ulicy, po prawej stronie jezdni
    let best = null, far = 260; const T = new Set(); for (const e of [-150, 0, 150]) for (const f of [-150, 0, 150]) { const t = tileAt(u.x + e, u.z + f); if (t) T.add(t); }
    for (const t of T) for (const s of t.names) for (let i = 0; i + 3 < s.l.length; i += 2) { const ax = s.l[i], az = s.l[i + 1], dx = s.l[i + 2] - ax, dz = s.l[i + 3] - az, k = Math.max(0, Math.min(1, ((u.x - ax) * dx + (u.z - az) * dz) / (dx * dx + dz * dz || 1))), x = ax + dx * k, z = az + dz * k, d = Math.hypot(x - u.x, z - u.z) + (s.name === u.ulica ? 0 : 120); if (d < far) { far = d; const a = Math.atan2(dz, dx), o = Math.min(3, (s.w ?? 8) / 4), po = (u.x - x) * -Math.sin(a) + (u.z - z) * Math.cos(a) >= 0 ? a : a + Math.PI; best = { name: u.name, x: x - Math.sin(po) * o, z: z + Math.cos(po) * o, a: po }; } }
    return best;
  }
  let best = null, far = 1e9; for (const s of tileAt(u.x, u.z)?.names ?? []) if (s.name === u.name) for (let i = 0; i + 3 < s.l.length; i += 2) { const x = (s.l[i] + s.l[i + 2]) / 2, z = (s.l[i + 1] + s.l[i + 3]) / 2, d = Math.hypot(x - u.x, z - u.z); if (d < far) { far = d; best = { name: s.name, x, z, a: Math.atan2(s.l[i + 3] - s.l[i + 1], s.l[i + 2] - s.l[i]) }; } }
  return best;
}
let going = null; // cel przenosin: miasto wokół niego już się wczytuje
async function teleport(p, text) {
  if (chow.trwa()) return 'W Chowanym nie można się przenosić.';
  try { await loadUlice(); } catch { say(p, 'Nie udało się wczytać ulic'); return 'Nie udało się wczytać listy ulic.'; }
  await loadAdresy().catch(e => console.warn(e)); const u = findCel(text); if (!u) { say(p, 'Nie ma takiej ulicy'); return 'Nie znam takiej ulicy w Bydgoszczy.'; }
  if (!sim.track.free) return 'Przenoszenie działa w jeździe swobodnej.';
  if (!playing()) { startAt = u; await loadTrack(trackIx); return ''; }
  if (!p?.racer) return 'Najpierw dołącz do jazdy.';
  const mine = going = { x: u.x, z: u.z }, r = p.racer; say(p, `Przenoszę: ${u.name}…`, 20);
  try { await stage.world.ready([[u.x, u.z]], 330); } catch (e) { console.warn(e); }
  if (going === mine) going = null; if (p.racer !== r || !playing()) return '';
  const s = named(u) ?? street(u.x, u.z) ?? u; moveTo(r.car, s); r.prev = { x: r.car.x, y: r.car.y, z: r.car.z, a: r.car.a }; p.cam = null; say(p, u.blisko ? `Nie ma takiego numeru, najbliżej: ${u.name}` : u.name, 3); return '';
}
let loading = 0, pierwszyStart = true;
async function loadTrack(ix) {
  const mine = ++loading, track = TRACKS[ix]; ready = false;
  trackIx = ix; sessionStorage.tor = track.id;
  const pierwszy = pierwszyStart; pierwszyStart = false;
  const pasek = (proc, tekst) => { if (mine !== loading) return; const el = $('loading-pasek'); if (el?.firstElementChild) { el.firstElementChild.style.width = `${Math.round(proc * 100)}%`; el.setAttribute('aria-valuenow', Math.round(proc * 100)); } const t = $('loading-tekst'); if (tekst && t) t.textContent = tekst; }; // stary index.html z cache nie ma paska: gra ma działać mimo to
  pasek(0.02, 'Wczytuję Bydgoszcz…'); $('loading-tekst').hidden = pierwszy; $('intro').hidden = !pierwszy; $('loading').hidden = false;
  pokazPola();
  const beat = () => { if (mine === loading && !ready) { for (const p of players.values()) sendState(p, []); setTimeout(beat, 800); } }; if (sim) beat(); // telefony wiedzą, że gra żyje
  await new Promise(f => setTimeout(f, 30)); // najpierw napis, potem budowanie
  if (mine !== loading) return;
  chow.zamknij(); zdejmijGosci(); stage?.world.dispose(); racers.forEach(r => r.model.dispose()); racers = [];
  pasek(0.06, 'Buduję trasę…');
  const world = buildWorld(track, view.renderer, { pora: aura.pora ?? track.sky, pogoda: aura.pogoda });
  stage = { world, scene: world.scene, shots: makeShots(world.scene), parts: makeParticles(world.scene), skid: makeSkids(world.scene), trasa: makeTrasa(world.scene) };
  try { await world.ready([track.free ? startPlace() : [track.pts[0].x, track.pts[0].z]], 520, ({ etap, zrobione, razem }) => { const czesc = razem ? zrobione / razem : 1; pasek(etap === 'pobieranie' ? 0.1 + czesc * 0.45 : 0.55 + czesc * 0.4, etap === 'pobieranie' ? `Pobieram miasto: ${zrobione}/${razem} kafli` : `Buduję miasto: ${zrobione}/${razem} kafli`); }); pasek(0.97, 'Rozgrzewam grafikę…'); await view.warm(world.scene); pasek(1); } catch (e) { console.error(e); }
  if (mine !== loading) return;
  if (!track.free) drawMapBase();
  toLobby(); ready = true; last = performance.now(); $('loading').hidden = true;
}

/** Pogoda i pora dnia: wybrane w menu albo przełączane w trakcie jazdy; pora null to ta, którą proponuje trasa. */
const aura = { pogoda: 'sucho', pora: null };
function ustawAure(o, glosno = false) {
  if (o.pogoda && ranking.mecz()?.faza === 'gra') return; // w meczu rankingowym wszyscy mają tę samą nawierzchnię
  Object.assign(aura, o); if (sim) { sim.warunki = POGODY[aura.pogoda]; sim.traffic?.pogoda(POGODY[aura.pogoda].tempo); } if (stage) stage.world.ustaw(o);
  for (const k of ['pogoda', 'pora']) for (const i of document.querySelectorAll(`[name=${k}]`)) i.checked = i.value === (aura[k] ?? TRACKS[trackIx].sky);
  if (glosno) for (const p of views) say(p, o.pogoda ? POGODY[o.pogoda].name : PORY[o.pora], 1.6);
}
const dalej = (lista, id) => { const k = Object.keys(lista); return k[(k.indexOf(id) + 1) % k.length]; };
const nextPogoda = () => ustawAure({ pogoda: dalej(POGODY, aura.pogoda) }, true), nextPora = () => ustawAure({ pora: dalej(PORY, aura.pora ?? TRACKS[trackIx].sky) }, true);

function addRacer(car, player, slot, name, id = null) {
  let kind = id ? auto(id) : player ? auto(player.auto) : auto(['szybkie', 'sedan', 'hatchback', 'suv', 'kombi', 'rc'][slot % 6]); if (kind.fly && !sim.track.free) kind = auto('szybkie'); car.spec = kind.spec; car.mass = kind.mass; car.moce = !!kind.robot && !!sim.track.free; ubierz(car, player ? player.garaz : { ...DOMYSLNY, efekt: slot % 3 === 1 && !id ? 5 : 0 }); if (sim.track.free) { car.skala = rozmiar(false); car.bieg = player ? player.bieg ??= NA_START : 2; } car.swiatla = player ? player.swiatla ??= MIJANIA : MIJANIA; const color = player?.color ?? COLORS[slot], model = makeCar(color, name, slot + 1, kind);
  model.beam.visible = false;  stage.scene.add(model.root); sim.cars.push(car);
  const r = { auto: kind.id, car, model, name, color, player, prev: { x: car.x, y: car.y, z: car.z, a: car.a } };
  if (player) { player.racer = r; player.input = {}; player.cam = null; player.nav = null; }
  racers.push(r); return r;
}
/** Ustawia auta: gracze, potem boty. W lobby jadą same boty jako tło. */
function setGrid(humans, total, laps) {
  racers.forEach(r => { stage.scene.remove(r.model.root); r.model.dispose(); });
  players.forEach(p => { p.racer = null; });
  const track = TRACKS[trackIx], n = track.free ? Math.max(1, humans.length) : Math.max(humans.length, total);
  sim = createWorld(track, laps); racers = []; if (track.free) sim.traffic = createTraffic(Math.random, TELEFON ? 18 : 40);
  const freeColors = COLORS.map((_, i) => i).filter(i => !humans.some(p => p.slot === i)), names = [...BOTS].sort(() => Math.random() - 0.5);
  ustawAure({});
  for (let i = 0; i < n; i++) {
    const player = humans[i - (n - humans.length)] ?? null; // ludzie startują z tyłu, będzie kogo gonić
    const slot = player ? player.slot : freeColors.shift();
    const car = createCar(track, wspolny?.stan() && !track.free ? i + 2 * ekipa.kolejnosc(pokoj.id) : i, player ? null : { lane: Math.random() * 1.6 - 0.8, skill: 0.88 + Math.random() * 0.08 }, track.free ? parkAt(i) : null); car.slot = i;
    addRacer(car, player, slot, player ? player.name : track.free ? '' : names[i]);
  }
}
/** Dołączenie w trakcie jazdy swobodnej: auto staje obok kogoś, kto już jeździ. */
function joinRide(player) {
  if (chow.stan()) return; // runda już trwa
  const c = racers.find(r => r.player)?.car;
  addRacer(createCar(sim.track, racers.length, null, c ? { ...c.home[0] } : parkAt(racers.length)), player, player.slot, player.name);
  views = racers.filter(r => r.player).map(r => r.player); buildHud();
}
/** Nowy model auta gracza, od razu bez wgnieceń. */
function remodel(r) {
  const kind = auto(r.player.auto); stage.scene.remove(r.model.root); r.model.dispose(); r.car.spec = kind.spec; r.car.mass = kind.mass; r.car.moce = !!kind.robot && !!sim.track.free; r.car.kamuf = 0; r.car.slam = false; if (sim.track.free) r.car.skala = rozmiar(false); r.car.laser = 0; r.car.promien = null; r.car.dmg = 0; r.model = makeCar(r.color, r.name, r.player.slot + 1, kind); r.model.beam.visible = false; stage.scene.add(r.model.root); r.car.pitch = r.car.roll = 0; r.car.fuse = 0; r.car.robot = r.car.drzwi = false; r.player.oko = null;
}
/** Wyposażenie auta: LED-y, drzwi, widok z kabiny i przemiana w robota. */
function sprzet(p, co) {
  const c = p?.racer?.car, m = p?.racer?.model; if (!c || !playing()) return;
  if (chow.trwa()) { if (chow.szuka(p) && !c.robot && ['cios', 'laser', 'strzal'].includes(co) && !(c.moce && co !== 'strzal')) return chow.strzal(p); if (['autopilot', 'trasastop', 'ekipa'].includes(co) || co === 'strzal') return; }
  if (co === 'lewy' || co === 'prawy' || co === 'awaryjne') { if (!c.spec?.fly && !c.robot) p.mig = { lewy: -1, prawy: 1, awaryjne: 2 }[co]; }
  else if (co === 'swiatla' || co === 'dlugie' || /^swiatla[0-3]$/.test(co)) { if (c.spec?.fly) return say(p, 'Ta maszyna nie ma świateł drogowych', 1.6); c.swiatla = p.swiatla = co === 'swiatla' ? nastepne(p.swiatla) : co === 'dlugie' ? (p.swiatla === DROGOWE ? MIJANIA : DROGOWE) : +co.at(-1); audio.sfx.klik(); say(p, SWIATLA[p.swiatla], 1.3); }
  else if (co === 'klakson') audio.sfx.klakson(auto(p.auto).id);
  else if (co === 'pogoda') nextPogoda(); else if (co === 'pora') nextPora();
  else if (co === 'nastepne') { swapCar(p); sendState(p); } else if (co === 'automat') sprzet(p, 0); else if (co === 'ekipa') doEkipy(p);
  else if (co === 'led') { if (c.spec?.fly) return say(p, 'Ta maszyna nie ma LED-ów', 1.6); ustawGaraz(p, { efekt: (p.garaz.efekt + 1) % EFEKTY.length }); audio.sfx.klik(); say(p, `LED-y: ${EFEKTY[p.garaz.efekt].toLowerCase()}`, 1.4); }
  else if (co === 'biegplus' || co === 'biegminus' || Number.isInteger(co)) {
    if (!sim.track.free || c.spec?.fly || c.robot) return; const b = c.bieg ?? NA_START, n = Number.isInteger(co) ? co : co === 'biegplus' ? (b === 0 ? 0 : (b + 1) % BIEGI.length) : b === 0 ? BIEGI.length - 1 : Math.max(1, b - 1); if (!(n >= 0 && n < BIEGI.length) || n === b) return;
    c.bieg = p.bieg = n; audio.sfx.bieg(n > b || n === 0); say(p, n === 0 ? 'Automat, bez ograniczenia' : n === BIEGI.length - 1 ? `Bieg ${n}: pełna moc` : `Bieg ${n}: do ${BIEGI[n]} km/h`, 1.3); }
  else if (co === 'cios' || co === 'laser' || co === 'kamuflaz') { if (!c.robot) { if (!c.moce) return say(p, 'To umie auto „Robot” w grze swobodnej', 2); if (co === 'laser') co = 'kamuflaz'; } if (akcja(sim, c, co) || co !== 'kamuflaz') return; say(p, c.czekaK > 0 ? `Kamuflaż wróci za ${Math.ceil(c.czekaK)} s` : 'Za mało miejsca na kamuflaż', 1.4); }
  else if (co === 'autopilot') { if (!p.nav) return p.conn ? say(p, 'Najpierw wybierz trasę', 1.8) : otworzTrase(); p.nav.auto = !p.nav.auto; p.nav.reka = 0; say(p, p.nav.auto ? 'Auto jedzie samo' : 'Ty prowadzisz, strzałki zostają', 2); }
  else if (co === 'trasastop') koniecTrasy(p);
  else if (co === 'drzwi') { if (!m.drzwi()) return say(p, 'To auto nie ma otwieranych drzwi', 1.8); if (!c.drzwi && Math.abs(c.speed) > 11) return say(p, 'Zwolnij, żeby otworzyć drzwi', 1.6); c.drzwi = !c.drzwi; audio.sfx.drzwi(c.drzwi); }
  else if (co === 'widok') { p.kabina = !p.kabina; say(p, p.kabina ? 'Widok z kabiny' : 'Widok zza auta', 1.2); }
  else if (co === 'kamera') { p.camD = ((p.camD ?? 1) + 1) % KAMERY.length; say(p, `Kamera: ${KAMERY[p.camD]}`, 1.2); }
  else if (co === 'robot') {
    if (!m.robot) return say(p, 'W robota zmienia się auto „Robot”', 2.2); if (!sim.track.free) return say(p, 'Przemiana działa w grze swobodnej', 2); if (p.zmiana > clock) return; p.zmiana = clock + 0.7; przemien(sim, c);
  }
}
/** Zmiana auta na następne albo na wskazane. W jeździe swobodnej działa od razu. */
function swapCar(p, id = null) {
  if (playing() && chow.zmien(p, id)) return; id ??= nextAuto(p.auto);
  if (p.local) try { localStorage.setItem('auto', auto(id).id); } catch { /* tryb prywatny */ }
  if (sim.track.free || !playing()) p.auto = auto(id).id; const r = p.racer; if (p.keys === 0 || p.touch) document.querySelector(`[name=auto][value="${p.auto}"]`).checked = true;
  if (r && sim.track.free && playing()) { remodel(r); if (p.cam) p.cam.back = 14; say(p, r.car.spec?.fly ? p.keys !== undefined ? 'Kliknij obraz, a myszą się rozejrzysz' : 'Gaz: do przodu. Prawy kciuk: rozglądanie' : auto(p.auto).name, r.car.spec?.fly ? 5 : 1.5); }
}
const demo = () => { setGrid([], 5, Infinity); audio.deszcz(false); };
/** Wraca autem na najbliższą ulicę, gdy utknie w terenie albo wodzie. */
function naDroge(p) { const c = p?.racer?.car; if (!c || !playing() || !sim.track.free || chow.trwa()) return; const s = street(c.x, c.z); if (!s) return say(p, 'Nie widzę tu ulicy', 1.6); moveTo(c, s); p.cam = null; say(p, s.name ? `Na drodze: ${s.name}` : 'Na drodze', 1.6); }

/** Mecz rankingowy: trasę albo miejsce losuje ten, kto zaczyna. */
function zacznijMecz(gra) {
  if (wspolny.stan() || playing()) return; trzymaj = true; toLobby(); trzymaj = false; const los = l => l[Math.floor(Math.random() * l.length)]; let w;
  if (gra === 'chowany') { const kto = los([pokoj.id, ...ekipa.ludzie.keys()]), d = MIEJSCA.map(m => place(...m.slice(1))).map(([x, z]) => [r2(x), r2(z), kto, Math.floor(Math.random() * 1e4) / 1e4]).filter(czytajDane); w = wspolny.zacznij('chowany', 3, teraz(), los(d)); }
  else w = wspolny.zacznij(los(RACES).id, 2, teraz());
  wyslane = 0; przyjmijWyscig(w).catch(e => console.warn(e));
}
/** Wyścig w pokoju: najpierw wszyscy wczytują tę samą trasę, potem ruszają razem. */
function zacznijWspolnie() {
  trzymaj = true; toLobby(); trzymaj = false; let w;
  if (wybranyChowany()) { const [x, z] = startPlace(); w = wspolny.zacznij('chowany', +picked('runda'), teraz(), [r2(x), r2(z), ostatniSzuka = losuj([pokoj.id, ...[...ekipa.ludzie].filter(([, p]) => !p.zajety).map(([id]) => id)], ostatniSzuka), Math.floor(Math.random() * 1e4) / 1e4]); }
  else w = wspolny.zacznij(TRACKS[trackIx].id, +picked('laps'), teraz()); wspolny.gotow(w.nr); wyslane = 0; drawPanel();
}
async function przyjmijWyscig(w, kto) {
  if (ranking.mecz()) kto = null;
  if (w.tor === 'chowany') {
    const d = czytajDane(w.dane); if (!d || !RUNDY[w.okr]) return wspolny.zakoncz(); const [x, z] = startPlace(), blisko = trackIx === FREE_IX && ready && Math.hypot(x - d.x, z - d.z) < 60; pokojStan = kto ? `${kto} zaczyna Chowanego` : 'Mecz rankingowy: Chowany'; $('trasabox').hidden = $('garaz').hidden = $('ulicabox').hidden = true;
    document.querySelectorAll('[name=track]')[FREE_IX].checked = true; document.querySelector('[name=tryb][value=wyscig]').checked = true; miniGra('chowany'); srodek = { x: d.x, z: d.z }; pokazPola(); trzymaj = true;
    try { if (!blisko) await loadTrack(FREE_IX); else toLobby(); } finally { trzymaj = false; } if (trackIx === FREE_IX && ready) wspolny?.gotow(w.nr); wyslane = 0; drawPanel(); return;
  }
  const ix = TRACKS.findIndex(t => t.id === w.tor && !t.free); if (ix < 0) return wspolny.zakoncz(); pokojStan = `${kto ? `${kto} zaczyna wyścig` : 'Mecz rankingowy'}: ${TRACKS[ix].name}`; $('trasabox').hidden = $('garaz').hidden = $('ulicabox').hidden = true;
  document.querySelectorAll('[name=track]')[ix].checked = true; document.querySelector('[name=tryb][value=wyscig]').checked = true; miniGra('wyscig'); trzymaj = true;
  try { if (ix !== trackIx || !ready) await loadTrack(ix); else toLobby(); } finally { trzymaj = false; } if (trackIx === ix && ready) wspolny?.gotow(w.nr); wyslane = 0; drawPanel();
}
function start(wspolnie = null) {
  if (TELEFON && !players.has('dotyk')) addLocal('dotyk', imieMoje() || 'Ty', { touch: true });
  if (!present().length) setKeyboard(1); // nikt nie zeskanował kodu: gramy na klawiaturze
  document.activeElement?.blur(); down.clear();
  let humans = present(); const mecz = ranking.mecz(); if (mecz && !wspolnie) return; ranking.przestan();
  if (!ready || (phase !== 'lobby' && phase !== 'results') || !humans.length) return;
  if (mecz) { if (!ekipa.ludzie.size) { ranking.odNowa('Przeciwnik się nie połączył.'); return; } humans = humans.slice(0, 1); mecz.pogoda = aura.pogoda; ustawAure({ pogoda: 'sucho' }); ranking.ruszyl(); }
  wynikWyscigu = null;
  const chowany = wspolnie ? wspolnie.tor === 'chowany' : wybranyChowany(); chow.zamknij();
  if (pokoj && (chowany ? ekipa.ludzie.size > 0 : !sim.track.free) && !wspolnie) { if (!wspolny.stan() || wspolny.stan().ruszyl) zacznijWspolnie(); return; }
  if (chowany) return zacznijChowanego(humans, wspolnie);
  setGrid(humans, wspolnie ? 0 : Math.min(COLORS.length, humans.length + (+picked('bots'))), sim.track.free ? Infinity : wspolnie ? wspolnie.okr : +picked('laps'));
  countdown = sim.track.free ? 0.2 : wspolnie ? wspolnie.za : 3.4; firstFinish = null; phase = 'count'; views = humans; buildHud(); drawPanel();
}
/** Chowany: w pokoju szukającego wylosował już ten, kto zaczął; na jednym ekranie losujemy tutaj. Kto gra sam, zawsze szuka, a chowają się boty. */
function zacznijChowanego(humans, wspolnie) {
  const d = wspolnie ? czytajDane(wspolnie.dane) : null, szukajacy = d ? (d.kto === pokoj.id ? humans[Math.floor(d.los * humans.length)] : null) : losuj(humans, players.get(ostatniSzuka)); if (!d) ostatniSzuka = szukajacy.id;
  chow.przygotuj(humans, szukajacy); setGrid(humans, 0, Infinity); const [x, z] = d ? [d.x, d.z] : startPlace(), wolne = COLORS.length - humans.length, boty = d ? 0 : Math.min(wolne, Math.max(+picked('bots'), humans.length < 2 ? 2 : 0));
  chow.zacznij({ nr: wspolnie ? wspolnie.nr : 1 + Math.floor(Math.random() * 1e9), x, z, min: wspolnie ? wspolnie.okr : +picked('runda'), boty });
  countdown = wspolnie ? wspolnie.za : 0.2; firstFinish = null; phase = 'count'; views = humans; buildHud(); drawPanel();
}
/** Start z telefonu: najpierw przełącza na wybrany tryb, potem rusza. */
async function startMode(mode, kto = null) {
  if (!ready || playing()) return; if (ranking.mecz()) { if (ranking.mecz().faza !== 'koniec') return; await wyjdzZPokoju(); } ranking.przestan();
  const free = TRACKS.findIndex(t => t.free), ix = mode === 'swobodna' || mode === 'chowany' ? free : mode === 'wyscig' && trackIx === free ? +(sessionStorage.trasa ?? 0) : trackIx;
  if (mode) { document.querySelector(`[name=tryb][value=${mode === 'swobodna' ? 'swobodna' : 'wyscig'}]`).checked = true; if (mode !== 'swobodna') miniGra(mode); srodek = null; pokazPola(); }
  if (ix !== trackIx) {
    document.querySelectorAll('[name=track]')[ix].checked = true;
    await loadTrack(ix); if (trackIx !== ix) return;
  }
  if (kto) kto.seen = Math.max(kto.seen, performance.now()); // wczytywanie trasy potrafi wstrzymać odbiór, a telefon wciąż tu jest
  start();
}
function toLobby() { if (!trzymaj) { wspolny?.zakoncz(); srodek = null; } if (!trzymaj && ranking.mecz() && ranking.mecz().faza !== 'zbiorka') wyjdzZPokoju(); chow.zamknij(); wynikWyscigu = null; phase = 'lobby'; views = []; demo(); buildHud(); drawPanel(); audio.quiet(); }

/* ---------- przebieg gry ---------- */

const inputs = new Map();
let beeped = 9;
function tick(dt) {
  racers.forEach(r => { const { x, y, z, a } = r.car; r.prev = { x, y, z, a }; });
  if (phase === 'count') {
    countdown -= dt;
    const n = Math.ceil(countdown); if (n !== beeped && n <= 3 && n > 0) audio.sfx.beep(); beeped = n;
    if (countdown <= 0) { countdown = 0; phase = 'race'; audio.sfx.go(); if (sim.track.free) for (const p of present()) if (!p.racer) joinRide(p); }
    return;
  }
  inputs.clear(); readLocal(dt);
  for (const r of racers) if (r.player) { const i = isAway(r.player) ? {} : prowadz(r, dt) ?? (r.car.robot ? wejscieRobota(r, dt) : r.car.spec?.fly ? wejscieDrona(r, dt) : r.player.input); inputs.set(r.car.slot, chow.stan() ? chow.wejscie(r, i) : i); } else if (r.bot) inputs.set(r.car.slot, chow.wejscieBota(r, dt));
  sim.now = clock; step(sim, inputs, dt); for (const r of racers) if (r.player) { migacz(r.car, dt, r.player.mig); r.player.mig = null; if (sim.track.free && !chow.stan()) punktuj(r, dt); }
  if (pokoj) sim.goscie = rywale().map(g => g.car); if (pokoj && (sim.track.free || wspolny.stan()?.ruszyl)) for (const g of ekipa.goscie.values()) for (const r of racers) if (r.player) zderz(sim, r.car, g.car);
  if (phase === 'race') chow.krok(dt); if (phase === 'race') ranking.sledz();
  handleEvents(); audio.deszcz(aura.pogoda === 'deszcz');
  if (phase !== 'race' || sim.track.free) return;
  const people = racers.filter(r => r.player);
  if (firstFinish === null && people.some(r => r.car.finish !== null)) firstFinish = sim.time;
  if ((people.every(r => r.car.finish !== null || isAway(r.player)) && rywale().every(g => g.car.finish !== null)) || (firstFinish !== null && sim.time - firstFinish > FINISH_WAIT)) {
    koniecWyscigu();
  }
}
/** Zapamiętuje wyniki, bo auta innych graczy znikną, gdy ktoś wyjdzie, i rozdaje punkty. */
function koniecWyscigu() {
  const l = order(), auta = l.map(r => ({ finish: r.car.finish, bot: !!r.car.bot })); wynikWyscigu = l.map((r, i) => [i + 1, r.color, r.name, r.car.finish !== null ? fmt(r.car.finish) : 'na trasie', punktyWyscigu(i, auta), racers.includes(r) ? r : null]);
  phase = 'results'; resultsAt = performance.now(); views = []; podlicz(wynikWyscigu); buildHud(); drawPanel(); audio.quiet();
}
/** Punkty dla graczy z tego ekranu; do profilu idą punkty właściciela urządzenia. A po meczu rankingowym także nowy poziom. */
function podlicz(wiersze) {
  const moi = wiersze.filter(w => w[5]?.player), glowny = moi.length === 1 ? moi[0] : moi.find(w => w[5].player.keys === 0 || w[5].player.touch); for (const w of moi) w[5].player.pktGry = (w[5].player.pktGry ?? 0) + w[4];
  if (glowny) ranking.dodajPunkty(glowny[4]); ranking.rozlicz(mojWynik()); if (ranking.mecz()) pokojStan = 'Mecz skończony.'; requestAnimationFrame(() => { $('menu').scrollTop = 0; }); // wyniki są na górze menu
}
/** Mój wynik w trwającym meczu rankingowym. */
function mojWynik() { const r = racers.find(q => q.player); return !r ? null : r.chow ? { rola: r.chow.rola, zlapany: r.chow.zlapany } : { finish: r.car.finish, progress: r.car.progress }; }

/* ---------- robot: chodzenie względem kamery i celowanie ---------- */

/** Gałka (albo WSAD) wyznacza kierunek względem kamery, a mysz, prawy kciuk albo prawa gałka obraca kamerę: p.patrz = { a: w bok, p: w górę }. */
function wejscieRobota(r, dt) {
  const p = r.player, i = p.input, c = r.car, k = p.patrz ??= { a: c.a, p: -0.1, ra: i.ra ?? 0, rp: i.rp ?? 0, cisza: 9 }, da = (i.ra ?? 0) - k.ra, dp = (i.rp ?? 0) - k.rp; k.ra = i.ra ?? 0; k.rp = i.rp ?? 0;
  if (da || dp) { k.a = wrap(k.a + Math.max(-1.5, Math.min(1.5, da))); k.p = Math.max(-0.7, Math.min(0.6, k.p + dp)); k.cisza = 0; } else k.cisza += dt;
  const x = i.mx ?? i.steer ?? 0, y = i.my ?? (i.gas ? 1 : 0) - (i.brake ? 1 : 0), cs = Math.cos(k.a), sn = Math.sin(k.a), v = Math.hypot(c.vx, c.vz);
  if (k.cisza > 1.2 && v > 8 && Math.hypot(x, y) > 0.2 && !(c.laser > 0)) { const o = wrap(Math.atan2(c.vz, c.vx) - k.a); if (Math.abs(o) < 2.3) k.a = wrap(k.a + o * alpha(1.3, dt)); k.p += (-0.1 - k.p) * alpha(0.8, dt); } // kto się nie rozgląda, temu kamera sama wraca za plecy
  return { use: !!i.use, ruch: [cs * y - sn * x, sn * y + cs * x], patrz: k.a, cel: c.laser > 0 ? podCelownikiem(p) : undefined };
}
/** Dron: mysz, prawy kciuk albo prawa gałka obraca kamerę wokół niego, p.oko = { a: w bok od dziobu, p: w górę }. Działko strzela tam, gdzie się patrzy (c.oko, c.okoP). */
function wejscieDrona(r, dt) {
  const p = r.player, i = p.input, c = r.car, k = p.oko ??= { a: 0, p: DRON_P, ra: i.ra ?? 0, rp: i.rp ?? 0, cisza: 9, gaz: true }, da = (i.ra ?? 0) - k.ra, dp = (i.rp ?? 0) - k.rp; k.ra = i.ra ?? 0; k.rp = i.rp ?? 0;
  if (da || dp) { k.a = wrap(k.a + Math.max(-1.5, Math.min(1.5, da))); k.p = Math.max(-1.35, Math.min(0.5, k.p + dp)); k.cisza = 0; k.zwrot = false; } else k.cisza += dt;
  if (i.gas && !k.gaz && Math.abs(c.speed) < 8 && Math.abs(k.a) > 0.3) k.zwrot = true; k.gaz = !!i.gas; if (!i.gas || Math.abs(i.steer) > 0.3) k.zwrot = false; // z zawisu rusza tam, gdzie gracz patrzy
  if (k.zwrot) { const o = Math.max(-5 * dt, Math.min(5 * dt, k.a)); c.a = wrap(c.a + o); k.a -= o; if (p.cam) p.cam.a = wrap(p.cam.a + o); if (Math.abs(k.a) < 0.02) k.zwrot = false; }
  else if (k.cisza > 1.6 && (i.gas || Math.abs(i.steer) > 0.3)) { k.a -= k.a * alpha(1.8, dt); k.p += (DRON_P - k.p) * alpha(1, dt); } // w locie, gdy nikt się nie rozgląda, kamera wraca za drona
  c.oko = wrap((p.cam?.a ?? c.a) + k.a - c.a); c.okoP = k.p; return i;
}
/** Punkt miasta pod środkiem ekranu gracza. */
function podCelownikiem(p) {
  const { a, p: g } = p.patrz, c = p.racer.car, o = p.cam?.cam.position ?? c, dx = Math.cos(a) * Math.cos(g), dy = Math.sin(g), dz = Math.sin(a) * Math.cos(g); let d = Math.hypot(o.x - c.x, o.z - c.z) + 6;
  for (; d < 190; d += 2.5) { const x = o.x + dx * d, y = o.y + dy * d, z = o.z + dz * d; if (y < height(x, z) || y < (roof(x, z) ?? -1e9)) break; } return [o.x + dx * d, o.y + dy * d, o.z + dz * d];
}
// Mysz: po kliknięciu obrazu rozgląda się i celuje, lewy przycisk to cios, prawy laser
const mysz = () => { const p = players.get('klawisze-0'), c = p?.racer?.car; return playing() && (c?.robot || c?.spec?.fly) ? p : null; }, chwyc = () => { try { $('view').requestPointerLock?.()?.catch?.(() => {}); } catch { /* bez myszy: kamera chodzi sama */ } }, chwycona = () => document.pointerLockElement === $('view');
$('view').addEventListener('mousedown', e => { const p = mysz(); if (!p) return; e.preventDefault(); if (!chwycona()) return chwyc(); if (!p.racer.car.robot) { if (e.button === 0) sprzet(p, 'strzal'); return; } if (e.button === 0) sprzet(p, 'cios'); else if (e.button === 2) sprzet(p, 'laser'); });
$('view').addEventListener('contextmenu', e => { if (mysz()) e.preventDefault(); });
addEventListener('mousemove', e => { if (!chwycona()) return; const p = mysz(); if (!p) return; p.mra = (p.mra ?? 0) + e.movementX * 0.0024; p.mrp = (p.mrp ?? 0) - e.movementY * 0.0019; });
/** Oddaje kursor, gdy robot znów jest autem albo otworzyło się jakieś okno. */
const puscMysz = () => { if (chwycona() && (!mysz() || panel.otwarty() || plan.isOpen() || document.body.querySelector('#garaz:not([hidden]), #trasabox:not([hidden]), #ulicabox:not([hidden]), #czat.otwarty'))) document.exitPointerLock(); };

/* ---------- nawigacja i autopilot ---------- */

const MIEJSCA_NAV = [...ZNAKI.map(m => ({ name: m.name, x: m.x, z: m.z })), ...MIEJSCA.map(([name, la, lo]) => { const [x, z] = place(la, lo); return { name, x, z }; }).filter(m => !ZNAKI.some(q => q.name === m.name))];
/** Sterowanie z autopilota albo null, gdy prowadzi gracz. Dotknięcie gazu, hamulca lub kierownicy oddaje kierownicę. */
function prowadz(r, dt) {
  const p = r.player, n = p.nav, c = r.car; if (!n || !sim.track.free) return null; const T = n.trasa, d = sledz(T, c.x, c.z), lot = c.spec?.fly || c.robot || c.air;
  if (T.koniec) { say(p, `Jesteś na miejscu: ${n.nazwa}`, 5); mow(p, `Jesteś na miejscu. ${n.nazwa}`); audio.sfx.finish(); p.nav = null; c.bieg = p.bieg; return null; }
  n.poza = d > (lot ? 90 : 26) ? (n.poza ?? 0) + dt : 0; if (n.poza > 1.2 && !(c.air && !c.spec?.fly)) { n.poza = -2; const nowa = n.auto && !lot ? trasaOdAuta(c, n.cel) : wyznacz(c, n.cel, c.a); if (nowa) { n.trasa = nowa; if (!n.auto) say(p, 'Nowa trasa', 1.5); } }
  n.licz = (n.licz ?? 0) - dt; if (n.licz <= 0) { n.licz = 0.1; n.wsk = wskazowka(n.trasa); podpowiedz(p, n); }
  if (!n.auto || c.spec?.fly || c.robot || n.czeka) return n.czeka ? { brake: Math.abs(c.speed) > 1 } : null; const i = p.input; n.reka = i.gas || i.brake || i.drift || Math.abs(i.steer) > 0.4 ? (n.reka ?? 0) + dt : 0;
  if (n.reka > 0.25) { n.auto = false; n.reka = 0; c.bieg = p.bieg; say(p, p.touch || p.conn ? 'Prowadzisz sam. „Auto jedzie” odda kierownicę' : 'Prowadzisz sam. K: auto znów jedzie samo', 3); return null; }
  c.bieg = 0; const u = autopilot(n.trasa, c, sim, clock, dt, n.szybko), w = n.wsk; p.mig = null; if (c.mig) { const m = w && w.za < 32 && w.typ !== 'cel' ? (w.typ === 'rondo' ? (w.za < 4 ? 1 : 0) : Math.sign(w.kat)) : 0; c.mig.w = m; c.mig.sam = !!m; c.mig.skret = false; c.mig.t = 0; } return u;
}
let glos = null;
/** Mówi wskazówkę po polsku, jeśli przeglądarka ma polski głos. */
function mow(p, text) {
  if (audio.muted || !('speechSynthesis' in window) || views.filter(q => !q.conn).length > 1) return; glos ??= speechSynthesis.getVoices().find(v => /^pl/i.test(v.lang)) ?? null; if (!glos) return; const u = new SpeechSynthesisUtterance(text); u.voice = glos; u.lang = 'pl-PL'; u.rate = 1.08; u.volume = 0.8; speechSynthesis.cancel(); speechSynthesis.speak(u);
}
function podpowiedz(p, n) {
  const w = n.wsk, id = n.trasa.man.find(q => q.s > n.trasa.s - 4), t = n.trasa; if (!id || w.typ === 'cel' && w.za > 160) return; t.mowa ??= new Map(); const st = t.mowa.get(id) ?? 0, nazwa = w.ulica ? `, ${w.ulica}` : '';
  if (st < 1 && w.za < 170 && w.za > 70) { t.mowa.set(id, 1); mow(p, `Za ${Math.round(w.za / 50) * 50 || 50} metrów: ${w.tekst.toLowerCase()}${nazwa}`); } else if (st < 2 && w.za < 32) { t.mowa.set(id, 2); mow(p, w.tekst); }
}
/** Wyznacza trasę. Puste „skąd” to miejsce, w którym stoi auto. Zwraca tekst błędu albo pusty napis. */
async function planuj(p, skad, dokad, sam, xz = null) {
  if (chow.trwa()) return 'W Chowanym nie ma nawigacji.';
  if (!sim.track.free) return 'Nawigacja działa w jeździe swobodnej.'; if (!p?.racer) return 'Najpierw ruszaj, potem wybierz trasę.'; try { await loadUlice(); await loadAdresy(); } catch { /* zostają znane miejsca */ }
  const B = xz ?? findMiejsce(dokad, MIEJSCA_NAV); if (!B) return `Nie znam miejsca „${dokad}”.`; const r = p.racer, c = r.car; let A = null;
  if (skad.trim()) { A = findMiejsce(skad, MIEJSCA_NAV); if (!A) return `Nie znam miejsca „${skad}”.`; }
  const T = A ? wyznacz(A, B) : c.spec?.fly ? wyznacz(c, B, c.a) : trasaOdAuta(c, B); if (!T) return 'Nie ma przejazdu między tymi miejscami.'; if (T.dl < 20) return 'Już tam jesteś.';
  if (A) { const s = punkt(T, 0), mine = going = { x: s.x, z: s.z }; say(p, `Przenoszę: ${A.name}…`, 20); try { await stage.world.ready([[s.x, s.z]], 330); } catch (e) { console.warn(e); } if (going === mine) going = null; if (p.racer !== r || !playing()) return ''; moveTo(c, s); r.prev = { x: c.x, y: c.y, z: c.z, a: c.a }; p.cam = null; say(p, A.name, 2); }
  p.nav = { trasa: T, cel: { x: B.x, z: B.z }, nazwa: B.name, od: A?.name ?? (c.street || 'Tu, gdzie jesteś'), auto: sam, szybko: false, reka: 0 }; return '';
}
async function jedzTrase(p, skad, dokad, sam, xz = null) { const why = await planuj(p, skad, dokad, sam, xz); if (why) say(p, why, 3); else mow(p, `Jedziemy: ${p.nav?.nazwa ?? ''}`); }
function koniecTrasy(p) { if (!p?.nav) return; p.nav = null; if (p.racer) p.racer.car.bieg = p.bieg; say(p, 'Koniec trasy', 1.4); }

/** Punkty za styl i rekordy zapisane w przeglądarce. */
const rekordy = (() => { try { return JSON.parse(localStorage.rekordy ?? '{}'); } catch { return {}; } })();
function punktuj(r, dt) {
  const p = r.player; p.droga = (p.droga ?? 0) + Math.abs(r.car.speed) * dt; const st = p.pkt ??= nowePunkty(), hit = sim.events.some(e => e.slot === r.car.slot && (e.type === 'dent' || (e.type === 'crash')));
  for (const e of licz(st, r.car, dt, sim.traffic?.cars ?? [], hit)) {
    if (e.typ === 'strata') { say(p, 'Seria stracona', 1.6); continue; }
    const best = e.punkty > (rekordy.seria ?? 0); if (best) { rekordy.seria = e.punkty; try { localStorage.rekordy = JSON.stringify(rekordy); } catch { /* bez zapisu */ } } say(p, `${best && e.punkty > 300 ? 'Rekord! ' : ''}+${e.punkty.toLocaleString('pl')} pkt`, 2.2); if (e.punkty > 300) audio.sfx.pickup();
  }
}

function handleEvents() {
  const P = stage.parts, dust = '#b8b0a6';
  for (const e of sim.events.splice(0)) {
    const r = racers.find(q => q.car.slot === e.slot && e.type !== 'fizzle'), loud = phase === 'race' && (r?.player || ['boom', 'emp'].includes(e.type));
    if (['zawal', 'mur', 'zar'].includes(e.type)) { // burzenie słychać i widać z daleka
      const d = Math.min(...views.map(p => Math.hypot(p.racer.car.x - e.x, p.racer.car.z - e.z)));
      if (e.type === 'zar') { P.burst(e.x, e.y, e.z, 7, { color: '#ff7a3a', power: 6, add: 1, jitter: 12, vy: 4, g: 26, life: 0.45, size: 0.3, grow: 0.05 }); P.spawn(e.x, e.y, e.z, { color: '#2b2624', jitter: 2, vy: 5, life: 1.4, size: 1.2, grow: 4, alpha: 0.4, drag: 1 }); continue; }
      const X = stage.world.props; if (e.type === 'mur') { if (e.power > 12) { if (d < 160) audio.sfx.mur(e.power); P.burst(e.x, e.y + 2, e.z, 26, { color: '#b3aa9c', jitter: 9, vy: 3, g: 12, life: 1.5, size: 1.1, grow: 4.5, alpha: 0.5, drag: 1.8 }); P.burst(e.x, e.y + 3, e.z, 30, { color: '#8a5a48', jitter: 14, vy: 8, g: 34, life: 1.3, size: 0.36, grow: 0.2, drag: 0.5 }); X?.debris(e.x, e.y + 2, e.z, 0, 0, ['plate', 'small', 'bolt'], 1.6); } continue; }
      stage.world.zawal(e); if (d < 500) audio.sfx.zawal(); for (const p of views) { const q = Math.hypot(p.racer.car.x - e.x, p.racer.car.z - e.z); if (p.cam && q < 220) p.cam.shake = Math.max(p.cam.shake, 2.1 * (1 - q / 220)); if (q < 90) { p.zburzone = (p.zburzone ?? 0) + 1; say(p, `Budynek zburzony, razem ${p.zburzone}`, 2.4); } } continue;
    }
    if (e.type === 'iskry') { const c = r?.car; if (c) P.burst(e.x - e.nx * 1.8 * (c.skala ?? 1) * 0.9, e.y + 0.9 * (c.skala ?? 1), e.z - e.nz * 1.8 * (c.skala ?? 1) * 0.9, 5, { color: '#ffc46a', power: 6, add: 1, jitter: 7, vx: c.vx * 0.5, vz: c.vz * 0.5, vy: 4, g: 32, life: 0.5, size: 0.15, grow: 0.03 }); continue; }
    if (e.type === 'zmiana' && r) {
      const p = r.player, c = r.car; audio.sfx.zmiana(); if (p?.cam) p.cam.shake = 0.5; stage.parts.burst(c.x, c.y + 3, c.z, 40, { color: '#ffd9a0', power: 4, add: 1, jitter: 14, vy: 5, g: 26, life: 0.8, size: 0.2, grow: 0.05, drag: 1 }); if (!p) continue;
      if (c.robot) { p.pra = p.prp = 0; p.patrz = { a: p.cam?.a ?? c.a, p: -0.1, ra: p.input.ra ?? 0, rp: p.input.rp ?? 0, cisza: 9 }; p.nauka = (p.nauka ?? 0) + 1; if (p.keys === 0) chwyc(); if (p.nauka < 4) say(p, p.keys !== undefined ? 'Mysz: celuj, cios i laser' : 'Prawy kciuk: celuj', 3); } else if (p.cam) p.cam.a = p.patrz?.a ?? c.a; continue;
    }
    if (e.type === 'grzmot' && r) { for (let i = 0; i < 54; i++) { const a = i / 54 * 6.283, q = { vx: Math.cos(a) * 46, vz: Math.sin(a) * 46 }; P.spawn(e.x, e.y + 0.5, e.z, { color: '#c9bfae', ...q, vy: 2, life: 0.9, size: 1.3, grow: 5, alpha: 0.4, drag: 2.6 }); if (i % 2) P.spawn(e.x, e.y + 0.8, e.z, { color: r.car.nitro ?? '#1f9dff', power: 4, add: 1, ...q, life: 0.4, size: 0.8, grow: 0.2, drag: 1.6 }); } for (const p of views) { const d = Math.hypot(p.racer.car.x - e.x, p.racer.car.z - e.z); if (p.cam && d < 60) p.cam.shake = Math.max(p.cam.shake, 1.5 * (1 - d / 60)); } }
    if (e.type === 'kamuflaz' && r) { P.burst(e.x, e.y + 1.5, e.z, 34, { color: r.car.nitro ?? '#1f9dff', power: 3, add: 1, jitter: 9, vy: 3, life: 0.6, size: 0.35, grow: 0.05, drag: 2 }); say(r.player, e.power ? 'Kamuflaż: 20 s wyglądasz jak auto z ulicy' : 'Kamuflaż znika', e.power ? 3 : 1.4); }
    if (e.type === 'piesc' && r) { const c = r.car, k = 4.4; P.burst(c.x + Math.cos(c.a) * k, c.y + 1.2, c.z + Math.sin(c.a) * k, 14, { color: '#ffe2b0', power: 4, add: 1, jitter: 11, life: 0.25, size: 0.3, grow: 0.08, drag: 3 }); if (r.player?.cam) r.player.cam.shake = 0.5; }
    if (e.type === 'cios' && r) { const c = r.car, k = 7; P.burst(c.x + Math.cos(c.a) * k, c.y + 5, c.z + Math.sin(c.a) * k, 22, { color: '#ffe2b0', power: 4, add: 1, jitter: 16, life: 0.3, size: 0.5, grow: 0.1, drag: 3 }); if (r.player?.cam) r.player.cam.shake = 0.7; }
    if (e.type === 'use' && r?.player && pokoj && !sim.track.free) { moje.push({ nr: ++nrMocy, do: teraz() + 1.5, t: [nrMocy, e.power, racers.filter(q => q.player).indexOf(r), r2(r.car.progress), r2(r.car.lat)] }); wyslane = 0; }
    if (loud) (audio.sfx[e.type === 'use' ? e.power : e.type === 'pad' ? 'turbo' : e.type === 'wall' ? 'bump' : e.type])?.(e.power);
    const cam = r?.player?.cam, X = stage.world.props;
    if (e.type === 'smash') { X?.fell(e); if (['stop', 'vend', 'charger', 'board', 'clock'].includes(e.kind)) P.burst(e.x, e.y + 2.4, e.z, 40, { color: '#d6ecf2', jitter: 11, vy: 5, vx: (e.vx ?? 0) * 0.4, vz: (e.vz ?? 0) * 0.4, g: 34, life: 1, size: 0.16, grow: 0.03, alpha: 0.95 }); if (e.kind === 'hedge') P.burst(e.x, e.y + 1.4, e.z, 26, { color: '#5f7d3c', jitter: 8, vy: 6, g: 18, life: 1.1, size: 0.24, grow: 0.12, alpha: 0.95 }); }
    if (e.type === 'drift') { const rekord = r?.player && e.power > (rekordy.drift ?? 0); if (rekord) { rekordy.drift = e.power; try { localStorage.rekordy = JSON.stringify(rekordy); } catch { /* bez zapisu */ } } say(r?.player, `${rekord ? 'Rekord driftu! ' : 'Drift '}${e.power.toFixed(1).replace('.', ',')} s`); audio.sfx.turbo?.(); if (rekord) audio.sfx.pickup?.(); }
    if (e.type === 'wings' && e.power && r?.player && !r.player.latal) { r.player.latal = true; say(r.player, 'Szybujesz! Moc: turbo, hamulec: złóż skrzydła', 4); }
    if (e.type === 'land' && e.time > 0.9 && !chow.trwa() && !r?.car.spec?.fly && !(r?.car.woda > 0)) say(r?.player, `Skok ${Math.round(e.far)} m`);
    if (e.type === 'nowe' && r?.player) { if (chow.trwa()) chow.odnow(r); else remodel(r); say(r.player, 'Nowe auto'); }
    if (e.type === 'horn' || (e.type === 'crash' && e.slot === undefined) || (e.type === 'smash' && e.slot === undefined)) { const d = Math.min(...views.map(p => Math.hypot(p.racer.car.x - e.x, p.racer.car.z - e.z))); if (d < 90) audio.sfx[e.type](e.power); }
    if (e.type === 'dent' && r) { const c = r.car, dx = -(e.nx * Math.cos(c.a) + e.nz * Math.sin(c.a)), dz = -(-e.nx * Math.sin(c.a) + e.nz * Math.cos(c.a)); r.model.dent(dx, dz, e.power); X?.debris(e.x - e.nx, e.y, e.z - e.nz, c.vx, c.vz, e.power > 34 ? ['bumper', 'small', 'plate', 'bolt'] : e.power > 20 ? ['small', 'bolt', 'nut'] : ['bolt'], 0.9); }
    if (e.type === 'crash') { P.burst(e.x, e.y + 0.9, e.z, 16 + Math.min(30, e.power), { color: '#ffd9a0', power: 5, add: 1, jitter: 16, vy: 7, g: 34, life: 0.6, size: 0.16, grow: 0.04 }); P.burst(e.x, e.y + 1.4, e.z, 14, { color: '#cfe4ea', jitter: 12, vy: 6, g: 34, life: 0.8, size: 0.14, grow: 0.02, alpha: 0.9 }); if (e.power > 16) X?.debris(e.x, e.y, e.z, 0, 0, e.power > 40 ? ['door', 'bumper', 'tire', 'plate', 'small'] : ['bumper', 'small'], 1.9); if (cam) cam.shake = Math.min(1.3, 0.3 + e.power * 0.014); }
    if (e.type === 'smash') { P.burst(e.x, e.y + 0.8, e.z, 14, { color: '#ffd27a', power: 4, add: 1, jitter: 13, vy: 5, g: 30, life: 0.5, size: 0.15, grow: 0.04 }); if (cam) cam.shake = 0.4; }
    if (e.type === 'boom' || e.type === 'fizzle') {
      const k = e.type === 'boom' ? 1 : 0.4;
      if (k === 1 && sim.track.free) { X?.debris(e.x, e.y + 1, e.z, 0, 0, ['door', 'bumper', 'tire', 'tire', 'plate', 'plate', 'small', 'small', 'bolt'], 1.9); P.burst(e.x, e.y + 1.5, e.z, 26, { color: '#ff6a1a', power: 5, add: 1, jitter: 11, vy: 9, life: 0.9, size: 2, grow: 7, drag: 2.4 }); P.burst(e.x, e.y + 3, e.z, 34, { color: '#1d1a19', jitter: 8, vy: 9, life: 3.4, size: 2.4, grow: 10, alpha: 0.6, drag: 1.2 }); for (let i = 0; i < 48; i++) { const a = i / 48 * 6.283; P.spawn(e.x, e.y + 0.4, e.z, { color: '#c9bfae', vx: Math.cos(a) * 44, vz: Math.sin(a) * 44, vy: 1, life: 0.8, size: 1, grow: 4, alpha: 0.3, drag: 2.6 }); } for (const p of views) { const d = Math.hypot(p.racer.car.x - e.x, p.racer.car.z - e.z); if (p.cam && d < 90) p.cam.shake = Math.max(p.cam.shake, 1.5 * (1 - d / 90)); } }
      P.burst(e.x, e.y + 0.6, e.z, 34 * k, { color: '#ff8a2a', power: 4, add: 1, jitter: 15, life: 0.55, size: 0.7, grow: 2.6, drag: 3 });
      P.burst(e.x, e.y + 0.6, e.z, 26 * k, { color: '#2b2624', jitter: 7, vy: 5, life: 1.5, size: 1.4, grow: 5, alpha: 0.55, drag: 2 });
      P.burst(e.x, e.y + 0.6, e.z, 40 * k, { color: '#ffd9a0', power: 5, add: 1, jitter: 26, vy: 9, g: 38, life: 0.9, size: 0.18, grow: 0.05, drag: 0.6 });
      if (cam) cam.shake = 1.4;
    } else if (e.type === 'land' && !(r?.car.woda > 0)) { P.burst(e.x, e.y + 0.2, e.z, Math.min(18, e.power), { color: dust, jitter: 6, vy: 2, life: 0.8, size: 0.7, grow: 2.6, alpha: 0.35, drag: 2.5 }); if (cam) cam.shake = Math.min(0.7, e.power * 0.025); }
    else if (e.type === 'wall' || e.type === 'bump') { P.burst(e.x, e.y + 0.6, e.z, 12, { color: '#ffd27a', power: 5, add: 1, jitter: 12, vy: 4, g: 30, life: 0.45, size: 0.16, grow: 0.04 }); if (cam) cam.shake = 0.35; }
    else if (e.type === 'plusk') { if (r?.player && !r.car.wyskok && !r.car.spec?.fly && (r.player.pluski = (r.player.pluski ?? 0) + 1) < 4) say(r.player, '„Wyskok” wyniesie cię na brzeg', 3); const n = Math.min(70, 14 + e.power * 2); P.burst(e.x, e.y + 0.3, e.z, n, { color: kropla(), jitter: 4 + e.power * 0.25, vx: (r?.car.vx ?? 0) * 0.35, vz: (r?.car.vz ?? 0) * 0.35, vy: 6 + e.power * 0.35, g: 32, life: 1, size: 0.55, grow: 1.5, alpha: 0.6, drag: 0.8 }); if (cam) cam.shake = Math.min(0.6, e.power * 0.02); }
    else if (e.type === 'fall') P.burst(e.x, e.y - 2.5, e.z, 60, { color: '#d8ecf2', jitter: 9, vy: 17, g: 32, life: 1.1, size: 0.8, grow: 1.8, alpha: 0.6, drag: 0.8 });
    else if (e.type === 'pickup') P.burst(e.x, e.y + 1.6, e.z, 22, { color: '#6ff0ff', power: 3, add: 1, jitter: 10, life: 0.5, size: 0.3, grow: 0.05, drag: 2 });
    else if (e.type === 'use' && e.power === 'emp') { for (let i = 0; i < 70; i++) { const a = (i / 70) * 6.283; P.spawn(e.x, e.y + 0.8, e.z, { color: '#b58cff', power: 4, add: 1, vx: Math.cos(a) * 60, vz: Math.sin(a) * 60, life: 0.7, size: 0.9, grow: 0.3, drag: 1.5 }); } }
    else if (e.type === 'block') P.burst(e.x, e.y + 0.8, e.z, 26, { color: '#4fe0ff', power: 4, add: 1, jitter: 14, life: 0.5, size: 0.4, grow: 0.05, drag: 2 });
    else if (e.type === 'finish' && r?.player) for (const c of COLORS) P.burst(e.x, e.y + 3, e.z, 14, { color: c, jitter: 13, vy: 13, g: 16, life: 2, size: 0.34, grow: 0.3, drag: 1.2 });
  }
}

/** Kurz walącego się budynku: wali spod ścian na wszystkie strony i długo wisi. */
function kurz(b, k0, k, y) {
  const P = stage.parts, r = b.r, n = r.length / 2, cx = (b.box[0] + b.box[1]) / 2, cz = (b.box[2] + b.box[3]) / 2; for (let i = 0; i < 9; i++) { const a = Math.floor(Math.random() * n), c = (a + 1) % n, u = Math.random(), x = r[a * 2] + (r[c * 2] - r[a * 2]) * u, z = r[a * 2 + 1] + (r[c * 2 + 1] - r[a * 2 + 1]) * u, d = Math.hypot(x - cx, z - cz) || 1, s = 8 + Math.random() * 20; P.spawn(x, y + 1 + Math.random() * b.h * 0.3 * (1 - k), z, { color: ['#b8afa1', '#a1978a', '#c9c1b4'][i % 3], vx: (x - cx) / d * s, vz: (z - cz) / d * s, vy: 2 + Math.random() * 7, life: 2.6 + Math.random() * 2, size: 3, grow: 15, alpha: 0.42, drag: 1.1 }); }
  if (Math.random() < 0.6) stage.world.props?.debris(cx + (Math.random() - 0.5) * (b.box[1] - b.box[0]), y + b.h * 0.4 * (1 - k), cz + (Math.random() - 0.5) * (b.box[3] - b.box[2]), 0, 0, ['plate', 'small'], 2.4);
}
function fire(x, y, z, vx = 0, vz = 0, k = 1) {
  const P = stage.parts; P.spawn(x, y, z, { color: Math.random() < 0.5 ? '#ff7a1a' : '#ffb03a', power: 4, add: 1, vx: vx * 0.7, vz: vz * 0.7, jitter: 1.4 * k, vy: 5 * k, life: 0.5, size: 1.1 * k, grow: 0.3, drag: 1 });
  if (Math.random() < 0.4) P.spawn(x, y + 1.2, z, { color: '#1d1a19', vx: vx * 0.4, vz: vz * 0.4, jitter: 1.4, vy: 6, life: 2, size: 1 * k, grow: 4.5 * k, alpha: 0.5, drag: 0.8 });
}
function trail(r) {
  const c = r.car, P = stage.parts, K = c.skala ?? 1, cs = Math.cos(c.a), sn = Math.sin(c.a), bx = c.x - cs * 1.5 * K, bz = c.z - sn * 1.5 * K, bok = 0.8 * K;
  if (c.woda > 0 && Math.abs(c.speed) > 3) { // na płyciźnie rozbryzgi, głębiej bąbelki
    const l = tafla(c.x, c.z, c.y); if (l !== null && c.woda < 1 && Math.random() < 0.7) for (const s of [-bok, bok]) P.spawn(c.x + cs * K - sn * s, l + 0.2, c.z + sn * K + cs * s, { color: kropla(), vx: c.vx * 0.4 - sn * s * 4, vz: c.vz * 0.4 + cs * s * 4, vy: 5, jitter: 2, g: 24, life: 0.6, size: 0.4, grow: 1.1, alpha: 0.5, drag: 0.8 });
    if (l !== null && c.woda === 1 && Math.random() < 0.45) { const y = c.y + 0.6 + Math.random(); P.spawn(bx, y, bz, { color: kropla(), vy: 4, jitter: 0.8, life: Math.min(1.8, (l - y) / 5), size: 0.12, grow: 0.34, alpha: 0.5, drag: 0.3 }); }
  }
  if (c.woda > 0.5) return;
  if (c.robot) return;
  if (c.fuse > 0) fire(c.x + cs * 1.1 * K, c.y + K, c.z + sn * 1.1 * K, c.vx, c.vz, 0.8);
  if (c.drift && !c.air) for (const s of [-bok, bok]) P.spawn(bx - sn * s, c.y + 0.3, bz + cs * s, { color: '#e4e1e4', jitter: 1.8, vy: 1.8, vx: c.vx * 0.2, vz: c.vz * 0.2, life: 1.3, size: 0.7, grow: 4, alpha: 0.24, drag: 1.4 });
  if (c.spec?.fly) return;
  if (c.burn > 0.12 && !c.air) { // dym spod tylnych kół i czarne ślady
    const k = Math.min(1, c.burn); if (Math.abs(c.steer) > 0.2) stage.skid(c); else if (Math.random() < 0.2) stage.skid(c);
    for (const s of [-bok, bok]) P.spawn(bx - sn * s, c.y + 0.25, bz + cs * s, { color: Math.random() < 0.3 ? '#c9c6ca' : '#efedf0', jitter: 2.2, vy: 2.4, vx: -cs * 7 * k, vz: -sn * 7 * k, life: 1.9, size: 0.8, grow: 5.5, alpha: 0.3 * k, drag: 1.5 });
  }
  if (!c.air && Math.abs(c.speed) > 8) {
    if (c.slip > 8 || c.spin > 0) { stage.skid(c); if (Math.random() < 0.6) P.spawn(bx, c.y + 0.3, bz, { color: '#d9d6dc', jitter: 1.6, vy: 1.6, life: 0.9, size: 0.6, grow: 2.8, alpha: 0.26, drag: 1.5 }); }
  }
  if (c.boost > 0) for (const s of [-0.4 * K, 0.4 * K]) P.spawn(bx - cs * 0.6 * K - sn * s, c.y + (K > 1 ? 0.65 : 0.5), bz - sn * 0.6 * K + cs * s, { color: c.nitro ?? '#48b4ff', power: 4, add: 1, vx: c.vx * 0.5, vz: c.vz * 0.5, jitter: 1, life: 0.22, size: 0.5, grow: 0.1 });
  if (c.dmg > 0.45 && Math.random() < c.dmg * 0.4) P.spawn(c.x + cs * 1.3 * K, c.y + 1.1 * K, c.z + sn * 1.3 * K, { color: c.dmg > 0.8 ? '#1f1c1b' : '#8b8a8a', vx: c.vx * 0.4, vz: c.vz * 0.4, jitter: 1.2, vy: 3.5, life: 1.3, size: 0.5, grow: 2.6, alpha: 0.4, drag: 1.2 });
  if (c.jam > 0 && Math.random() < 0.5) P.spawn(c.x, c.y + 1.4, c.z, { color: '#c39bff', power: 4, add: 1, vx: c.vx, vz: c.vz, jitter: 7, life: 0.25, size: 0.22 });
}

/* ---------- pokój: wspólna jazda swobodna z innych urządzeń ---------- */

const ekipa = createEkipa(), modele = new Map(); // modele cudzych aut
let wynikWyscigu = null, wspolny = null, trzymaj = false, naStart = null, moje = [], nrMocy = 0; const moceInnych = new Map(), r2 = v => Math.round(v * 100) / 100; // wspólny wyścig oraz moce wysłane i odebrane
let pokoj = null, pokojKod = '', pokojStan = '', wyslane = 0, doKogo = 0, rozmowa = null;
const imieMoje = () => czysc($('imie').value, DL_NAZWY);
const imieGracza = p => (p.local ? imieMoje() : '') || p.name;
const teraz = () => performance.now() / 1000;
/** Auta stąd, które widzą inne urządzenia; kolejność jest numerem auta. */
const jadacyTu = () => racers.filter(r => r.player || r.bot), mojTor = () => (chow.stan() ? `chowany ${chow.stan().nr}` : TRACKS[trackIx].id);
let ostatniSzuka = null;
const chow = makeChowany({
  racers: () => racers, jadacy: jadacyTu, sim: () => sim, goscie: () => (pokoj ? ekipa.goscie : new Map()), ja: () => pokoj?.id ?? 'ja', teraz, say, remodel, sfx: audio.sfx, scena: () => stage.scene, czastki: () => stage.parts, clock: () => clock, kropla: () => kropla(), oczy: () => views.map(p => p.racer.car),
  dodajBota(m, id, i) { const wolny = COLORS.findIndex(c => !racers.some(r => r.color === c)), car = createCar(sim.track, Math.max(...racers.map(r => r.car.slot)) + 1, null, m); return addRacer(car, null, Math.max(0, wolny), BOTS[i % BOTS.length], id); },
  widoki(l) { views = l; buildHud(); }, koniec() { phase = 'results'; resultsAt = performance.now(); views = []; wyslane = 0; wspolny?.zakoncz(); podlicz(chow.stan().wynik.wiersze); buildHud(); drawPanel(); audio.quiet(); audio.sfx.finish(); },
});
const ranking = makeRanking({
  teraz, gra: () => playing(), gotowa: () => ready && !playing(), graczy: () => present().length, ludzie: () => [...ekipa.ludzie.keys()], ja: () => pokoj?.id ?? '', imie: () => imieMoje() || 'Ty', cisza: () => pokoj?.cisza() ?? 99, zacznij: zacznijMecz, dotyk: () => dotyk?.start(), sygnal: () => audio.sfx.go(),
  wybrana: () => picked('mini'), wybierz(gra) { document.querySelector('[name=tryb][value=wyscig]').checked = true; miniGra(gra); pokazPola(); },
  async wyjdz() { if (pokojKod) await wyjdzZPokoju(); }, async wejdz(kod) { await wejdz(kod); return !!pokoj && pokojKod === kod; },
  /** Ostatni znany wynik auta gracza z innego urządzenia. */
  wynik(gra, id) { if (gra === 'chowany') return chow.wynikAuta(`${id}0`); const g = ekipa.goscie.get(`${id}0`); return g?.color ? { finish: g.car.finish, progress: g.car.progress } : null; },
  przerwij() { if (chow.stan()) chow.podsumuj(); else koniecWyscigu(); },
});
const miniGra = id => { document.querySelector(`[name=mini][value=${id}]`).checked = true; }, wybranyChowany = () => picked('tryb') === 'wyscig' && picked('mini') === 'chowany';
/** Pokazuje w menu tylko ustawienia wybranego trybu; w Chowanym do wyboru są zwykłe auta. */
function pokazPola() {
  const free = !!TRACKS[trackIx].free, ch = free && wybranyChowany(); for (const e of document.querySelectorAll('.race')) e.hidden = free; $('places').hidden = !free; $('mini').hidden = $('ranking').hidden = picked('tryb') !== 'wyscig'; ranking.rysuj(); $('runda').hidden = $('chowopis').hidden = !ch; $('boty').hidden = free && !ch; $('wiecejwyscig').hidden = free && !ch; $('botyopis').textContent = ch ? 'Boty, które się chowają' : 'Boty';
  $('autaopis').textContent = ch ? 'Auto do chowania' : 'Auto'; for (const i of document.querySelectorAll('[name=auto]')) i.closest('label').hidden = ch && !CHOWAJACY.includes(i.value);
}
function zdejmijGosci() { for (const m of modele.values()) { m.model.root.removeFromParent(); m.model.dispose(); } modele.clear(); }
let ludzieKlucz = '';
function rysujPokoj() {
  $('pokojbez').hidden = !!pokojKod; $('pokojw').hidden = !pokojKod; const mecz = ranking.mecz(); $('pokojkod').textContent = mecz ? 'Mecz rankingowy' : serwer?.nazwa ?? pokojKod.toUpperCase(); $('pokojkod').classList.toggle('nazwa', !!serwer || !!mecz); $('pokojlink').hidden = !!mecz; $('pokojstan').textContent = pokojStan;
  czatUi.stan(!!pokojKod, playing()); szybkie.czat.hidden = !pokojKod; szybkie.glos.hidden = !pokojKod;
  const osoby = pokojKod ? [[null, `${imieMoje() || 'Ty'} (ty)`], ...[...ekipa.ludzie].map(([id, p]) => [id, p.imie, czat.wyciszeni.has(id)])] : [], k = JSON.stringify(osoby); if (k === ludzieKlucz) return; ludzieKlucz = k;
  $('pokojludzie').replaceChildren(...osoby.map(([id, imie, cicho]) => { const li = el('li', '', imie); if (id) { const b = el('button', '', cicho ? 'Włącz czat' : 'Wycisz'); b.type = 'button'; b.setAttribute('aria-label', `${b.textContent}: ${imie}`); b.addEventListener('click', () => przelaczCisze(id)); li.append(b); } return li; }));
}
const doWszystkich = text => views.forEach(p => say(p, text, 3));
const wchodzi = kto => { doWszystkich(`${kto} dołącza`); czatUi.system(`${kto} dołącza`); }, wychodzi = (kto, id) => { doWszystkich(`${kto} wychodzi`); czatUi.system(`${kto} wychodzi`); if (id) rozmowa?.rozlacz(id); };
/** Adres strony wskazuje, gdzie gramy: odświeżenie i link wracają w to samo miejsce. */
function adresGry(kod, srv) { const url = new URL(location.href); url.searchParams.delete('pokoj'); url.searchParams.delete('serwer'); if (srv) url.searchParams.set('serwer', srv.id); else if (kod) url.searchParams.set('pokoj', kod); history.replaceState(null, '', url); }
/** Wchodzi do pokoju na kod albo na serwer `srv`: { id, nazwa, v, nowy }. */
async function wejdz(kod, srv = null) {
  if (pokojKod) await wyjdzZPokoju(); if (!ranking.mecz()) { ranking.przestan(); adresGry(kod, srv); } serwer = srv; wszedl = teraz(); czekam = null; try { if (srv) sessionStorage.serwer = JSON.stringify({ id: srv.id, nazwa: srv.nazwa, v: srv.v, kod }); } catch { /* bez zapisu */ }
  $('pokojblad').textContent = ''; pokojKod = kod; pokojStan = 'Łączę…'; rysujPokoj();
  if (srv && !playing() && (trackIx !== FREE_IX || wybranyChowany())) document.querySelector('[name=tryb][value=swobodna]').click(); // na serwerze zaczynamy od wspólnego miasta
  try {
    const g = await grupa(kod, m => { if (pokojKod !== kod) return; const kto = odebrane(m); if (kto) { wchodzi(kto); wyslane = 0; } }, ok => { if (pokojKod === kod) { pokojStan = !ok ? 'Brak połączenia, próbuję dalej…' : ranking.mecz() ? 'Zaraz zaczynamy.' : srv ? 'Jesteś na serwerze. Możesz ruszać.' : 'Wyślij znajomym link albo kod.'; rysujPokoj(); } });
    if (pokojKod !== kod) { g.wyjdz(); return; } wspolny = createWspolny(g.id); pokoj = g; rozmowa = createGlos(g.id, (dokogo, sygnal) => pokoj?.wyslij({ rtc: { do: dokogo, ...sygnal } }), czat.wyciszeni); drawPanel();
  } catch (e) { console.warn(e); pokojKod = ''; serwer = null; pokojStan = ''; adresGry(); rysujPokoj(); $('pokojblad').textContent = 'Nie udało się połączyć w tej przeglądarce.'; }
}
async function wyjdzZPokoju() {
  { const m = ranking.mecz(); if (m) { const w = mojWynik(); ranking.wyszedl(w && w.finish >= 0 && w.finish !== null ? w : null); if (m.pogoda) ustawAure({ pogoda: m.pogoda }); } }
  const g = pokoj; if (serwer && g) oglos(ekipa.ludzie.size); try { delete sessionStorage.serwer; } catch { /* bez zapisu */ }
  rozmowa?.zniszcz(); rozmowa = null; pokoj = wspolny = serwer = null; moceInnych.clear(); moje = []; czat = createCzat(); pokojKod = pokojStan = ''; ekipa.ludzie.clear(); ekipa.goscie.clear(); zdejmijGosci(); adresGry(); rysujPokoj(); await g?.wyjdz();
}

/* ---------- serwery i czat ---------- */

let czat = createCzat(), serwer = null, wszedl = 0, czekam = null; // czekam: serwer z linku, którego ogłoszenia jeszcze nie ma
const lista = createLista(); let kanal = null, stanKanalu = 'Szukam serwerów…', otwieram = false, zbedny = 0, ogloszone = 0, maImie = false;
const oglos = ile => { ogloszone = teraz(); kanal?.wyslij({ s: { id: serwer.id, nazwa: serwer.nazwa, v: serwer.v, ile: Math.min(ile, MAX_GOSCI + 1) } }); };
/** Ogłasza jedna osoba z serwera, ta z najmniejszym numerem; nowa czeka chwilę, aż pozna pozostałych. */
const oglaszam = t => !!serwer && !!pokoj && (serwer.nowy || t - wszedl > 3) && [...ekipa.ludzie.keys()].every(id => id > pokoj.id);
async function pilnujSerwerow() {
  const t = teraz(), ja = oglaszam(t); lista.sprzataj(t);
  if (ja || !playing()) zbedny = t;
  if (maImie && !kanal && !otwieram && t === zbedny) {
    otwieram = true;
    try { kanal = await grupa(LISTA, m => { if (m.s) lista.przyjmij(m.s, teraz()); else if (m.pyt && teraz() - ogloszone > 1) ogloszone = 0; }, ok => { stanKanalu = ok ? '' : 'Brak połączenia z listą serwerów, próbuję dalej…'; if (ok) kanal.wyslij({ pyt: 1 }); }); otwieram = false; }
    catch (e) { console.warn(e); stanKanalu = 'Serwery nie działają w tej przeglądarce.'; } // drugi raz nie próbujemy
  } else if (kanal && t - zbedny > 10) { const k = kanal; kanal = null; k.wyjdz(); } // w trakcie jazdy lista jest zbędna
  if (ja && kanal && t - ogloszone > OGLOS) oglos(ekipa.ludzie.size + 1);
  if (czekam) { if (lista.daj(czekam.id)) { const { id } = czekam; czekam = null; dolacz(id); } else if (t > czekam.do) { czekam = null; adresGry(); $('pokojblad').textContent = 'Ten serwer jest pusty albo już nie istnieje.'; } }
  if (!playing()) serweryUi.rysuj(lista.wszystkie(), czekam ? 'Szukam serwera z linku…' : stanKanalu);
}
setInterval(pilnujSerwerow, 1000);
async function dolacz(id) {
  const s = lista.daj(id); $('pokojblad').textContent = ''; if (!s) { $('pokojblad').textContent = 'Tego serwera już nie ma.'; return; }
  if (s.v) serweryUi.pytajOHaslo(s); else await wejdz((await kodSerwera(id)).kod, { id, nazwa: s.nazwa, v: '' });
}
const serweryUi = makeSerwery({
  dolacz,
  async zaloz(nazwa, haslo) { const id = noweId(), { kod, v } = await kodSerwera(id, haslo); await wejdz(kod, { id, nazwa, v, nowy: true }); },
  async sprawdz(s, haslo) { const { kod, v } = await kodSerwera(s.id, haslo); if (v !== s.v) return 'Złe hasło.'; await wejdz(kod, { id: s.id, nazwa: s.nazwa, v }); return ''; },
});
function przelaczCisze(id) {
  const imie = ekipa.ludzie.get(id)?.imie ?? 'Gracz'; let cicho;
  if (czat.wyciszeni.delete(id)) { czatUi.system(`Znowu widać: ${imie}`); cicho = false; } else { czat.wyciszeni.add(id); czatUi.wyciszono(id, imie); cicho = true; }
  rozmowa?.wycisz(id, cicho); rysujPokoj();
}
const czatUi = makeCzat({ wycisz: przelaczCisze, napisz(tekst) { if (!pokoj) return 'Jeszcze się łączę.'; const [t, why] = czat.napisz(tekst, teraz()); if (t) { czatUi.wiadomosc(imieMoje() || 'Ty', t); wyslane = 0; } return why; } });
const otworzCzat = () => { if (!pokojKod) return; down.clear(); wiecej(false); czatUi.pokaz(true); };
addEventListener('keydown', e => { if (e.code === 'KeyZ' && playing() && !typing(e) && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey) { e.preventDefault(); otworzCzat(); } });
addEventListener('keydown', e => { if (e.code === 'ControlLeft' && pokoj && playing() && !typing(e) && !e.repeat) { e.preventDefault(); gadaj(true); } });
addEventListener('keyup', e => { if (e.code === 'ControlLeft') gadaj(false); });
addEventListener('blur', () => gadaj(false));
/** Naciśnij i mów: mikrofon gra tylko, gdy przycisk jest trzymany. */
async function gadaj(wlacz) { if (!pokoj || !rozmowa) return; const ok = await rozmowa.mikrofon(wlacz); szybkie.glos?.classList.toggle('on', rozmowa.mowie); if (wlacz && !ok) $('pokojblad').textContent = 'Brak dostępu do mikrofonu.'; }
/** Po wczytaniu gry: wraca na serwer sprzed odświeżenia albo wchodzi tam, dokąd prowadzi link. */
async function wejdzZLinku() {
  const kod = czytajKod(zLinku.get('pokoj')), id = czytajId(zLinku.get('serwer')); if (kod) return wejdz(kod); if (!id) return;
  let s = null; try { s = JSON.parse(sessionStorage.serwer ?? 'null'); } catch { /* zły zapis */ }
  if (s?.id === id && typeof s.kod === 'string') return wejdz(s.kod, { id, nazwa: czysc(s.nazwa, 24), v: String(s.v ?? '') });
  czekam = { id, do: teraz() + 12 }; await pilnujSerwerow();
}
/** Wiadomość z pokoju: kto gdzie jedzie, zaproszenie do wyścigu i użyte moce. */
function odebrane(m) {
  if (!m || typeof m !== 'object') return null;
  if (m.rtc && typeof m.id === 'string' && pokoj && m.rtc.do === pokoj.id) { rozmowa?.odbierz(m.id, m.rtc); return null; } // sygnalizacja czatu głosowego, bez znaczenia dla ekipy
  if (pokoj && teraz() - wszedl < 4 && !m.pa && Array.isArray(m.g) && ekipa.ludzie.size >= MAX_GOSCI && !ekipa.ludzie.has(m.id)) { wyjdzZPokoju(); $('pokojblad').textContent = 'Nie ma już miejsca, gra tu 9 osób.'; return null; } // lista bywa spóźniona o kilka sekund
  if (m.pa) ranking.wyszedlInny(m.id); { const byl = m.pa && ekipa.ludzie.get(m.id)?.imie; if (byl) wychodzi(byl, m.id); }
  const tu = m.tor === undefined || m.tor === mojTor(); const kto = ekipa.przyjmij(tu ? m : { ...m, g: Array.isArray(m.g) ? [] : null }, teraz()), p = ekipa.ludzie.get(m.id); if (kto) rozmowa?.polacz(m.id); if (!p || !wspolny) { if (m.pa && !p) czat.zapomnij(m.id); return kto; }
  ranking.odbierz(m.id, m, p.imie); for (const t of czat.odbierz(m.id, m.cz, teraz())) { czatUi.wiadomosc(p.imie, t, m.id); audio.sfx.klik(); }
  if (wspolny.odbierz(m.id, m, teraz(), !playing()) === 'nowy') przyjmijWyscig(wspolny.stan(), p.imie).catch(e => console.warn(e)); else if (Array.isArray(m.w) && m.w[3] === -1 && playing() && sim.track.free && p.wola !== m.w[0]) { p.wola = m.w[0]; doWszystkich(`${p.imie} zaczyna ${m.w[1] === 'chowany' ? 'Chowanego' : 'wyścig'}. Zakończ jazdę, żeby dołączyć`); }
  if (tu && phase === 'race' && m.h) chow.odbierz(m.id, m);
  if (tu && phase === 'race' && Array.isArray(m.u)) for (const u of m.u.slice(0, 6)) { if (!Array.isArray(u) || !u.slice(2).every(Number.isFinite) || !(u[0] > (moceInnych.get(m.id) ?? 0))) continue; moceInnych.set(m.id, u[0]); const g = ekipa.goscie.get(m.id + u[2]); if (g && u.length === 5) cudzaMoc(sim, g.car, u[1], u[3], u[4]); }
  return kto;
}
function pokojWyslij(t) {
  const jade = playing() || (phase === 'results' && (!!wspolny?.stan() || !!chow.stan())), jadacy = jade ? jadacyTu() : []; wyslane = t; moje = moje.filter(q => q.do > t);
  pokoj.wyslij({ imie: imieMoje(), tor: mojTor(), ...(playing() && sim.track.free ? { zaj: 1 } : {}), g: jadacy.map(r => spakuj(r.player ? imieGracza(r.player) : r.name, r.player?.auto ?? r.auto, r.car, !!r.player?.input.brake)), ...chow.wiadomosc(), ...(sim.track.free ? {} : { p: jadacy.map(r => [r2(r.car.progress), r.car.finish === null ? -1 : r2(r.car.finish)]) }), ...(moje.length ? { u: moje.map(q => q.t) } : {}), ...wspolny.wiadomosc(t), ...czat.wiadomosc(t), ...ranking.wiadomosc() });
}
setInterval(() => { const t = teraz(); if (pokoj && (document.hidden || !ready) && t - wyslane > 1) { pokojWyslij(t); ekipa.sprzataj(t).forEach(([id, imie]) => wychodzi(imie, id)); } }, 1000); // karta w tle i wczytująca trasę dalej jest w pokoju
/** Silniki dwóch najbliższych cudzych aut: słychać je tym ciszej, im dalej jadą. */
function slychac() {
  const ja = views[0]?.racer?.car, gra = ja && playing(), L = !gra ? [] : [...racers.filter(r => !r.player).map(r => [r.car, r.auto]), ...(pokoj ? [...ekipa.goscie.values()].filter(g => g.color).map(g => [g.car, g.auto]) : [])].map(([c, a]) => [Math.hypot(c.x - ja.x, c.z - ja.z), c, a]).filter(q => q[0] < 90 && !(chow.trwa() && chow.ukryty(views[0], q[1]))).sort((a, b) => a[0] - b[0]);
  for (const i of [0, 1]) { const q = L[i]; if (q) audio.engine(`obok${i}`, { ...q[1], gas: q[1].gas ?? !q[1].braking, slip: 0, spin: 0 }, true, 0.2 * (1 - q[0] / 90) ** 2, q[2]); else audio.engine(`obok${i}`, null, false); }
}
/** Raz na klatkę: wysyła nasze auta, przesuwa i rysuje cudze. */
function pokojKlatka(dt) {
  if (!pokoj) return; const t = teraz(), w = wspolny.stan(), wolni = [...ekipa.ludzie].filter(([, p]) => !p.zajety).map(([id]) => id), jade = sim.track.free ? phase === 'race' : !!w?.ruszyl;
  { const k = wspolny.krok(t, ranking.mecz()?.faza === 'zbiorka' ? ranking.sklad() : wolni); if (typeof k === 'number') { naStart = { od: t, za: k, okr: w.okr, tor: w.tor, dane: w.dane, nr: w.nr }; pokojStan = 'Gra trwa.'; } else if (k === 'koniec') { pokojStan = 'Start odwołany.'; drawPanel(); } else if (w && !w.ruszyl) { const cz = wspolny.czekamyNa(wolni).map(id => ekipa.ludzie.get(id)?.imie); pokojStan = cz.length && w.kto === pokoj.id ? `Czekam, aż wczytają trasę: ${cz.join(', ')}` : 'Zaraz ruszamy…'; } }
  if (t - wyslane > (jade ? 0.1 : w ? 0.3 : 1)) pokojWyslij(t);
  ekipa.sprzataj(t).forEach(([id, imie]) => wychodzi(imie, id));
  ekipa.krok(dt, t);
  for (const [k, m] of modele) if (!jade || !ekipa.goscie.has(k)) { m.model.root.removeFromParent(); m.model.dispose(); modele.delete(k); }
  if (!jade) return;
  for (const [k, g] of ekipa.goscie) {
    let m = modele.get(k); if (m && (m.auto !== g.auto || m.imie !== g.imie || (g.cel.lakier && m.color !== g.cel.lakier))) { m.model.root.removeFromParent(); m.model.dispose(); modele.delete(k); m = null; }
    if (!m) { const zajete = new Set([...racers.map(r => r.color), ...[...modele.values()].map(q => q.color)]), color = g.cel.lakier ?? COLORS.find(c => !zajete.has(c)) ?? COLORS[modele.size % COLORS.length], kind = auto(g.auto); m = { auto: g.auto, imie: g.imie, color, model: makeCar(color, g.imie, modele.size + 2, kind) }; m.model.beam.visible = false; stage.scene.add(m.model.root); modele.set(k, m); }
    g.color = m.color; g.name = g.imie; g.car.skala = !sim.track.free ? undefined : rozmiar(g.car.robot); g.car.spec = g.car.robot ? PIESZO : auto(g.auto).spec; g.car.mass = auto(g.auto).mass; g.car.hop = g.car.y - grunt(g.car.x, g.car.z, g.car.y); g.car.woda = zanurzenie(g.car); m.model.pose({ ...g.car, noc: stage.world.theme.noc, promien: null }, g.car.a, dt, clock); g.car.cios = g.car.grzmot = false; trail({ car: g.car });
  }
}
/** Przenosi gracza na ulicę obok kolejnej osoby z pokoju. */
async function doEkipy(p) {
  if (chow.trwa()) return;
  const lista = [...ekipa.goscie.values()]; if (!p?.racer || !lista.length) return; const g = lista[doKogo++ % lista.length], r = p.racer, mine = going = { x: g.car.x, z: g.car.z }; say(p, `Jadę do: ${g.imie}…`, 20);
  try { await stage.world.ready([[mine.x, mine.z]], 330); } catch (e) { console.warn(e); }
  if (going === mine) going = null; if (p.racer !== r || !playing()) return; const s = street(g.car.x, g.car.z) ?? { x: g.car.x, z: g.car.z, a: g.car.a }, e = Math.hypot(s.x - g.car.x, s.z - g.car.z) < 9 ? 9 : 0;
  moveTo(r.car, { x: s.x - Math.cos(s.a) * e, z: s.z - Math.sin(s.a) * e, a: s.a }); r.prev = { x: r.car.x, y: r.car.y, z: r.car.z, a: r.car.a }; p.cam = null; say(p, g.imie, 3);
}

function sweep() {
  const now = performance.now();
  for (const p of players.values()) {
    const racing = p.racer && (phase === 'count' || phase === 'race');
    if ((!racing || sim.track.free) && now - p.seen > DROP_MS) {
      p.conn?.close(); players.delete(p.id);
      if (racing) { stage.scene.remove(p.racer.model.root); p.racer.model.dispose(); racers = racers.filter(r => r !== p.racer); sim.cars = racers.map(r => r.car); views = views.filter(v => v !== p); if (views.length) buildHud(); else return toLobby(); }
    }
  }
  if (phase === 'results' && (!players.size || now - resultsAt > 45000)) toLobby();
}

/* ---------- woda ---------- */
const kropla = () => stage.world.theme.noc > 0.3 ? '#56656d' : '#d8ecf2'; // w nocy krople nie świecą
/** Jak głęboko auto siedzi w wodzie: 0 na lądzie, 1 całe koła i maska pod taflą. */
function zanurzenie(c) { const l = sim.track.free ? tafla(c.x, c.z, c.y) : null; return l === null ? 0 : Math.max(0, Math.min(1, (l - c.y) / (1.5 * (c.skala ?? 1)))); }
/** Czy auto schowało się całe pod wodą: z góry nie widać wtedy ani jego, ani podpisu, ani kropki na mapie. */
const niewidac = c => !!c.kamuf || schowane(c); // zamaskowanego auta też nie zdradza podpis ani kropka na mapie
function schowane(c) { const l = sim.track.free ? tafla(c.x, c.z, c.y) : null; return l !== null && c.y + (c.robot ? 12 : 1.75 * (c.skala ?? 1)) < l; }

/* ---------- kamery ---------- */

let views = [];
const DRON_P = -0.124; // zwykłe pochylenie kamery drona
const demoCam = new THREE.PerspectiveCamera(48, 1, 0.4, 5200);
const alpha = (rate, dt) => 1 - Math.exp(-rate * dt);
const wrap = d => Math.atan2(Math.sin(d), Math.cos(d));

function chase(p, pos, dt) {
  const c = p.racer.car;
  let k = p.cam;
  if (!k) k = p.cam = { cam: new THREE.PerspectiveCamera(66, 1, 0.4, 5200), a: c.a, y: pos.y, back: 14, shake: 0, fov: 66 };
  // Kamera idzie za kierunkiem jazdy, a nie nosa, więc poślizg widać z boku
  const v = Math.hypot(c.vx, c.vz), want = v > 9 && c.speed > 0 ? Math.atan2(c.vz, c.vx) + wrap(c.a - Math.atan2(c.vz, c.vx)) * 0.45 : c.a;
  if (c.spin <= 0) k.a += wrap(want - k.a) * alpha(7, dt);
  k.y += (pos.y - k.y) * alpha(c.air ? 7 : 16, dt);
  const mokro = c.woda > 0, ahead = mokro ? 0 : height(pos.x + Math.cos(k.a) * 14, pos.z + Math.sin(k.a) * 14) - height(pos.x, pos.z); k.tilt = (k.tilt ?? 0) + ((c.deck || c.air ? 0 : ahead) * 0.38 - (k.tilt ?? 0)) * alpha(5, dt);
  const fly = c.spec?.fly, K = c.skala > 1 && !fly ? 1.78 : 1, CD = [0.72, 1, 1.42][p.camD ?? 1];
  if (c.robot) return kameraRobota(p, k, pos, dt); k.wid = null; if (fly && !(p.kabina && !c.kamuf)) return kameraDrona(p, k, pos, dt);
  if (p.kabina && !c.kamuf && c.spin <= 0) { // oczy kierowcy: kamera sztywno w aucie
    const o = p.racer.model.oko, m = p.racer.model.root; o.updateWorldMatrix(true, false); const V = new THREE.Vector3(); o.getWorldPosition(k.cam.position); if (k.cam.near !== 0.12) { k.cam.near = 0.12; k.cam.updateProjectionMatrix(); }
    k.fov += (72 - k.fov) * alpha(5, dt); k.cam.fov = k.fov; k.cam.up.set(0, 1, 0).applyQuaternion(m.quaternion); V.set(10, -1.1, c.steer * 0.9).applyQuaternion(m.quaternion).add(k.cam.position); if (fly && p.oko) { const w = p.oko, y = k.wid = k.a + w.a; k.cam.up.set(0, 1, 0); V.copy(k.cam.position).add(new THREE.Vector3(Math.cos(y) * Math.cos(w.p), Math.sin(w.p), Math.sin(y) * Math.cos(w.p))); } k.cam.lookAt(V); k.back = 9; p.racer.model.kokpit(c, clock, p.nav?.wsk ? `${metry(p.nav.wsk.za)}: ${p.nav.wsk.tekst}` : c.street); return k.cam;
  }
  if (k.cam.near !== 0.4) { k.cam.near = 0.4; k.cam.up.set(0, 1, 0); }
  k.back += (CD * (c.wings ? 11 * K + v * 0.02 : fly ? 8.5 + v * 0.02 : phase === 'count' ? 6.6 * K + countdown * 1.6 : 7.4 * K + v * 0.018 + (c.boost > 0 ? 1.4 : 0) + Math.min(5, (c.hop ?? 0) * 0.35)) - k.back) * alpha(4, dt);
  k.fov += (62 + Math.min(1, v / 80) * 16 + (c.boost > 0 ? 9 : 0) - k.fov) * alpha(5, dt);
  k.shake = Math.max(0, k.shake - dt * 2.2);
  const dol = sim.track.free && podZiemia(pos.x, pos.z, pos.y); if (dol) for (let d = 1; d < k.back; d += 0.6) { const X = pos.x - Math.cos(k.a) * (d + 0.7), Z = pos.z - Math.sin(k.a) * (d + 0.7); if (!wolne(X, Z, pos.y, pos.x, pos.z)) { k.back = Math.max(2.2, d); break; } } // w przejściu kamera zostaje między ścianami
  if (sim.track.free && !dol && !c.nad && (c.hop ?? 0) < 14) for (let d = 1.5; d < k.back; d += 1.2) if (inBuilding(pos.x - Math.cos(k.a) * (d + 0.8), pos.z - Math.sin(k.a) * (d + 0.8))) { k.back = Math.max(2.4, d); break; } // kamera nie wjeżdża w ściany
  if (sim.traffic && !dol) for (let d = 3; d < k.back + 1; d += 1.2) if (sim.traffic.contact(pos.x - Math.cos(k.a) * d, pos.y + 1, pos.z - Math.sin(k.a) * d, 0.8)) { k.back = Math.max(3, d - 1); break; } // ani w auto stojące z tyłu
  const s = k.shake * k.shake * 0.7, j = () => (Math.random() - 0.5) * s;
  const x = pos.x - Math.cos(k.a) * k.back, z = pos.z - Math.sin(k.a) * k.back;
  k.cam.position.set(x + j(), Math.max(k.y + (dol ? 3 : 3.1 * K), dol && wSrodku(x, z) ? -1e9 : (dol ? grunt(x, z, k.y) : sim.track.free ? dno(x, z, k.y) ?? (mokro && dno(pos.x, pos.z, k.y) !== null && height(x, z) > k.y + 5 ? k.y : stage.world.terrain(x, z)) : stage.world.terrain(x, z)) + 2.3) + j(), z + j()); wodnaKamera(k, pos, c, x, z); if (dol && naParkingu(pos.x, pos.z, pos.y)) k.cam.position.y = Math.min(k.cam.position.y, grunt(x, z, k.y) + 6.6);
  k.cam.fov = k.fov; k.cam.lookAt(pos.x + Math.cos(k.a) * 6, k.y + 1.3 * K + k.tilt, pos.z + Math.sin(k.a) * 6);
  return k.cam;
}

/** Kamera drona: krąży wokół niego w stronę, w którą patrzy gracz. Dron zostaje pod środkiem ekranu, także przy patrzeniu prosto w dół. */
function kameraDrona(p, k, pos, dt) {
  const c = p.racer.car, v = Math.hypot(c.vx, c.vz), w = p.oko ?? { a: 0, p: DRON_P }, a = k.wid = k.a + w.a; if (k.cam.near !== 0.4) { k.cam.near = 0.4; k.cam.up.set(0, 1, 0); } k.shake = Math.max(0, k.shake - dt * 2.2);
  const cs = Math.cos(a), sn = Math.sin(a), cp = Math.cos(w.p), sp = Math.sin(w.p), H = 2.05 + 2.4 * Math.max(0, -sp - 0.15), X = pos.x - cs * sp * H, Z = pos.z - sn * sp * H, Y = k.y + cp * H; k.back += ([0.72, 1, 1.42][p.camD ?? 1] * (8.5 + v * 0.02) - k.back) * alpha(4, dt); k.fov += (62 + Math.min(1, v / 80) * 16 - k.fov) * alpha(5, dt);
  const wolno = (x, y, z) => y > stage.world.terrain(x, z) + 1 && y > (roof(x, z) ?? -1e9) + 0.6; let d = 2; for (; d < k.back; d += 1) if (!wolno(X - cs * cp * d, Y - sp * d, Z - sn * cp * d)) break; const b = Math.min(k.back, Math.max(2, d - 0.5)); // kamera nie wchodzi w ściany ani w ziemię
  const s = k.shake * k.shake * 0.7, j = () => (Math.random() - 0.5) * s, P = k.cam.position; P.set(X - cs * cp * b + j(), Math.max(Y - sp * b, stage.world.terrain(X - cs * cp * b, Z - sn * cp * b) + 0.6) + j(), Z - sn * cp * b + j()); k.cam.fov = k.fov; k.cam.lookAt(P.x + cs * cp * 50, P.y + sp * 50, P.z + sn * cp * 50); return k.cam;
}

/** Kamera robota: zza prawego barku, w stronę, w którą patrzy gracz; środek ekranu to celownik. */
function kameraRobota(p, k, pos, dt) {
  const c = p.racer.car, v = Math.hypot(c.vx, c.vz), w = p.patrz ?? { a: c.a, p: -0.1 }; if (k.cam.near !== 0.4) { k.cam.near = 0.4; k.cam.up.set(0, 1, 0); } k.a = w.a; k.y += (pos.y - k.y) * alpha(c.air ? 9 : 16, dt); k.shake = Math.max(0, k.shake - dt * 2.2); k.tilt = 0;
  const cs = Math.cos(w.a), sn = Math.sin(w.a), cp = Math.cos(w.p), sp = Math.sin(w.p), ciasno = Math.max(0, 1.5 - (k.cam.aspect || 1.5)), bok = 4.4 - ciasno * 2, X = pos.x - sn * bok, Z = pos.z + cs * bok, Y = k.y + 16.5, cel = [0.72, 1, 1.42][p.camD ?? 1] * (28 + v * 0.06 + ciasno * 20); k.back += (cel - k.back) * alpha(4, dt); k.fov += (62 + Math.min(1, v / 60) * 6 - k.fov) * alpha(5, dt);
  const wolno = (x, y, z) => y > stage.world.terrain(x, z) + 1.2 && y > (roof(x, z) ?? -1e9) + 0.6; let bx = X, bz = Z; if (!wolno(X, Y, Z)) { bx = pos.x; bz = pos.z; } for (let d = 2; d < k.back; d += 1.2) if (!wolno(bx - cs * cp * d, Y - sp * d, bz - sn * cp * d)) { k.back = Math.max(3, d - 1); break; } // kamera nie wchodzi w ściany ani w ziemię
  const s = k.shake * k.shake * 0.7, j = () => (Math.random() - 0.5) * s, P = k.cam.position; P.set(bx - cs * cp * k.back + j(), Y - sp * k.back + j(), bz - sn * cp * k.back + j()); k.cam.fov = k.fov; k.cam.lookAt(P.x + cs * cp * 50, P.y + sp * 50, P.z + sn * cp * 50); return k.cam;
}

/** Gdy auto schowa się pod taflę, kamera schodzi za nim pod wodę; przy murze i na płyciźnie podjeżdża bliżej auta. */
function wodnaKamera(k, pos, c, x, z) {
  if (!schowane({ ...c, ...pos })) return; const l = tafla(pos.x, pos.z, pos.y), P = k.cam.position;
  for (let f = 1; f > 0.2; f -= 0.1) { const X = pos.x + (x - pos.x) * f, Z = pos.z + (z - pos.z) * f, d = dno(X, Z, pos.y); if (d === null || d + 1.2 > l - 0.9) continue; P.x += X - x; P.z += Z - z; P.y = Math.max(d + 1.2, Math.min(P.y, l - 0.9)); if (f < 1) k.back = Math.max(3.5, k.back * f); return; }
  P.set(pos.x, Math.min(l - 0.9, pos.y + 4), pos.z);
}

let shot = { at: -99, i: 0 }, debugCam = null;
function cinematic(t) { // kamera telewizyjna przy torze
  if (t - shot.at > 7) shot = { at: t, i: shot.i + 1 };
  if (debugCam) { demoCam.fov = 55; demoCam.position.set(...debugCam[0]); demoCam.lookAt(...debugCam[1]); return demoCam; }
  const lead = order()[phase === 'results' ? 0 : Math.min(1, racers.length - 1)].car, k = t - shot.at, kind = sim.track.free ? 0 : shot.i % 3;
  if (kind === 0) { const a = lead.a + 2.5 + k * 0.12; demoCam.position.set(lead.x + Math.cos(a) * 8 * (lead.skala > 1 ? 1.9 : 1), lead.y + 2.2 * (lead.skala > 1 ? 1.6 : 1) + k * 0.2, lead.z + Math.sin(a) * 8 * (lead.skala > 1 ? 1.9 : 1)); demoCam.fov = 48; }
  else if (kind === 1) {
    if (!shot.p) { const tr = sim.track, p = tr.pts[(((Math.round(lead.progress) + 75) % tr.N) + tr.N) % tr.N], s = tr.half + 2.6; shot.p = [p.x - p.s * s, p.y + 5, p.z + p.c * s]; }
    demoCam.position.set(...shot.p); demoCam.fov = 40;
  } else { const a = t * 0.07; demoCam.position.set(lead.x + Math.cos(a) * 48, lead.y + 62, lead.z + Math.sin(a) * 48); demoCam.fov = 52; }
  demoCam.position.y = Math.max(demoCam.position.y, stage.world.terrain(demoCam.position.x, demoCam.position.z) + 1.2);
  demoCam.lookAt(lead.x, lead.y + 1, lead.z);
  return demoCam;
}

/* ---------- interfejs ---------- */

const picked = n => document.querySelector(`[name=${n}]:checked`)?.value; // radio może jeszcze nie istnieć (galeria garażu rysuje się przed listą aut)
const fmt = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const el = (tag, cls, text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
const set = (e, t) => { if (e.textContent !== String(t)) e.textContent = t; };

function buildHud() {
  const hud = $('hud'), [cols, rows] = layout(views.length);
  hud.replaceChildren(); hud.style.gridTemplate = `repeat(${rows},1fr)/repeat(${cols},1fr)`;
  hud.dataset.n = views.length;
  for (const p of views) {
    const cell = el('div', 'cell'); cell.style.setProperty('--c', p.color);
    p.hud = { pos: el('b', 'pos'), of: el('span', 'of'), name: el('span', 'who', p.name), lap: el('span', 'lap'), power: el('div', 'power'), msg: el('div', 'msg'), seria: el('div', 'seria'), celownik: el('i', 'celownik'), speed: el('span', 'speed'), kmh: el('b', ''), hp: el('i', 'hp'), bieg: el('div', 'bieg'), lewy: el('i', 'mig lewy'), prawy: el('i', 'mig prawy'), nav: el('div', 'nav'), nstrz: el('i', 'nstrz'), nza: el('b', ''), ntek: el('span', 'ntek'), nuw: el('span', 'nuw'), nres: el('small', ''), mini: el('canvas', 'mini'), cell };
    if (chow.trwa()) { const q = p.hud.chow = { box: el('div', 'chow'), kat: el('i', 'nstrz'), gora: el('b', ''), dol: el('span', ''), kurtyna: el('div', 'kurtyna'), ile: el('b', ''), opis: el('span', '') }; q.box.append(q.kat, q.gora, q.dol); q.kurtyna.append(q.ile, q.opis); q.kurtyna.hidden = true; }
    p.hud.mini.width = p.hud.mini.height = MINI; p.hud.mini.hidden = !sim.track.free; cell.append(p.hud.mini);
    const tl = el('div', 'tl'), bl = el('div', 'bl'); tl.append(p.hud.pos, p.hud.of); bl.append(p.hud.name, p.hud.lap);
    p.hud.speed.append(p.hud.kmh, el('small', '', 'km/h'), p.hud.hp); p.hud.speed.prepend(p.hud.lewy, p.hud.bieg, p.hud.prawy); p.hud.nav.append(p.hud.nstrz, p.hud.nza, p.hud.ntek, p.hud.nuw, p.hud.nres); p.hud.nav.hidden = true; cell.append(p.hud.nav, tl, bl, p.hud.power, p.hud.speed, p.hud.msg, p.hud.seria, p.hud.celownik); p.hud.celownik.hidden = true; if (p.hud.chow) cell.append(p.hud.chow.box, p.hud.chow.kurtyna); hud.append(cell);
  }
  const n = views.length; $('map').hidden = !n || !!sim.track.free; $('quit').hidden = !n; $('zmien').hidden = $('nadrodze').hidden = !n || !sim.track.free; $('jedz').hidden = $('trasa').hidden = !n || !sim.track.free || chow.trwa(); $('trasabox').hidden = $('garaz').hidden = true; hint(n > 0); wiecej(false); $('ulicabox').hidden = true; $('map').dataset.place = n === 1 ? 'corner' : n === 2 ? 'bottom' : n === 3 || n === 5 ? 'cell' : 'none';
}

let hintEnd = 0;
/** Pasek z klawiszami: sam znika po kilkunastu sekundach; H albo przycisk pokazuje go na stałe. */
function hint(on, stay = false) {
  const b = $('hint'), keys = views.filter(p => p.keys !== undefined); clearTimeout(hintEnd); b.hidden = !on || (!keys.length && !stay); if (b.hidden) return;
  const two = keys.length > 1, free = sim.track.free, list = chow.trwa() ? [['WASD', 'jazda'], ['Spacja', 'moc'], ['F', 'strzał szukającego'], ['C', 'zmień pojazd'], ['R', 'robot albo auto'], ['mysz', 'celowanie robota i drona'], ['M', 'mapa ze śladami'], ['V', 'kabina'], ...(pokojKod ? [['Z', 'czat'], ['Ctrl (trzymaj)', 'mów na głos']] : []), ['U', 'menu']] : [[two ? 'WASD / strzałki' : 'WASD', 'jazda'], ...(free ? [['1–6', 'biegi'], ['0', 'automat'], ['J', 'trasa'], ['K', 'auto jedzie samo'], ['B', 'garaż']] : []), [two ? 'Spacja / Enter' : 'Spacja', free ? 'turbo, drugi raz: skok, w locie: skrzydła' : 'moc'], ['skręt + gaz + hamulec', free ? 'drift, na postoju: palenie gumy' : 'drift'], ...(free ? [['C', 'auto'], ['Q / E', 'kierunkowskazy'], ['X', 'awaryjne'], ['L', 'światła'], ['I', 'LED-y'], ['Y', 'klakson'], ['O', 'drzwi'], ['V', 'kabina'], ['R', 'robot albo auto'], ['F / G', 'cios i laser, w aucie Robota pięść i kamuflaż'], ['P', 'pogoda'], ['N', 'pora dnia'], ['T', 'adres'], ['M', 'mapa'], ...(pokojKod ? [['Z', 'czat'], ['Ctrl (trzymaj)', 'mów na głos']] : []), ['U', 'menu']] : [['V', 'kabina'], ['L', 'światła'], ['Q / E', 'kierunkowskazy'], ['Y', 'klakson'], ['P', 'pogoda']])];
  const KROTKO = new Set(['jazda', 'biegi', 'trasa', 'auto jedzie samo', 'garaż', 'kabina', 'mapa', 'czat', 'menu', 'moc', 'drift', 'turbo, drugi raz: skok, w locie: skrzydła']); if (!stay && !chow.trwa()) { list.splice(0, list.length, ...list.filter(q => KROTKO.has(q[1])), ['H', 'wszystkie']); }
  b.replaceChildren(...list.map(([k, t]) => { const s = el('span', ''); s.append(el('kbd', '', k), t); return s; })); if (!stay) hintEnd = setTimeout(() => { b.hidden = true; }, 14000);
}

function drawHud(list) {
  for (const p of views) {
    const h = p.hud, c = p.racer.car;
    if (sim.track.free) { rysujNav(p, c); set(h.lap, `${c.street || 'Bydgoszcz'} · ${(p.droga ?? 0) >= 1000 ? `${((p.droga ?? 0) / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(p.droga ?? 0)} m`}`); set(h.of, c.woda === 1 ? `Pod wodą ${Math.max(1, Math.round((tafla(c.x, c.z, c.y) - c.y) / 2))} m` : c.spec?.fly || c.wings ? `Wysokość ${Math.max(0, Math.round((c.hop ?? 0) / 2))} m` : c.dmg > 0.04 ? `Uszkodzenia ${Math.round(c.dmg * 100)}%` : ''); drawMini(h.mini, c, p.nav?.trasa, p); }
    else { set(h.pos, list.indexOf(p.racer) + 1); set(h.of, `/${list.length}`); set(h.lap, `Okrążenie ${lapOf(sim, c)}/${sim.laps}`); }
    set(h.power, moc(c) ? moc(c) + (p.keys === undefined ? '' : p.keys ? ' · Enter' : ' · Spacja') : ''); h.power.dataset.p = c.power ?? (moc(c) ? 'turbo' : '');
    if (h.chow) rysujChowany(p, c);
    { const dzialko = !!c.spec?.fly && chow.szuka(p) && chow.trwa(); h.celownik.hidden = !c.robot && !dzialko; h.celownik.classList.toggle('laduje', dzialko ? r2(p.racer.chow.czeka) > 0 || p.racer.chow.zar : c.czekaL > 0 && !(c.laser > 0)); }
    if (p.touch) { document.body.classList.toggle('dron', !!c.spec?.fly); dotyk.robot(!!c.robot); document.body.classList.toggle('moce', !!c.moce); $('dpiesc').hidden = $('dkamuf').hidden = !c.moce || !!c.robot; $('dzmiana').hidden = !c.moce; set($('dzmiana'), c.robot ? 'Auto' : 'Robot'); set($('dkamuf'), c.kamuf ? 'Pokaż się' : 'Kamuflaż'); $('dkamuf').classList.toggle('laduje', c.czekaK > 0); for (const k of ['dpiesc', 'dakcja1']) $(k).classList.toggle('laduje', !!c.moce && c.czekaC > 0); $('dakcja2').classList.toggle('laduje', !!c.robot && c.czekaL > 0); }
    if (p.touch) dotyk.label(moc(c) ?? 'Moc', c.spec?.fly ? 'W dół' : c.wings ? 'Złóż' : 'Hamulec'), $('dmoc').classList.toggle('pusta', !moc(c)), $('ddrift').hidden = !!c.spec?.fly, $('dakcja1').hidden = $('dakcja2').hidden = !sim.track.free || !!c.spec?.fly || chow.trwa() && !c.robot, set($('dakcja1'), c.robot ? 'Cios' : 'Bieg −'), set($('dakcja2'), c.robot ? 'Laser' : 'Bieg +'), $('dmoc').dataset.p = c.power ?? (moc(c) ? 'turbo' : '');
    { const b = sim.track.free && !c.spec?.fly && !c.robot; h.bieg.hidden = !b; if (b) { set(h.bieg, c.speed < -2 ? 'R' : c.bieg || 'A'); h.bieg.dataset.max = c.bieg && c.speed * 1.8 > BIEGI[c.bieg] - 3 ? 1 : ''; } const mig = c.turn && clock % 0.74 < 0.4; h.lewy.classList.toggle('on', !!mig && c.turn !== 1); h.prawy.classList.toggle('on', !!mig && c.turn !== -1); h.lewy.hidden = h.prawy.hidden = !!(c.spec?.fly || c.robot); if (!!mig !== !!p.tik) { p.tik = !!mig; if (c.turn || !mig) audio.sfx.tik(p.tik); } }
    if (c.kamuf) set(h.of, `Kamuflaż ${Math.ceil(c.kamufCzas)} s`); set(h.kmh, Math.round(Math.abs(c.speed) * 1.8)); h.hp.style.setProperty('--hp', `${Math.round(100 - Math.min(1, c.dmg ?? 0) * 100)}%`); h.hp.hidden = !(c.dmg > 0.04);
    set(h.msg, isAway(p) ? 'Rozłączony' : phase === 'count' ? Math.min(3, Math.ceil(countdown)) : sim.time < 0.9 ? 'Start!' : c.finish !== null ? `Meta! ${list.indexOf(p.racer) + 1}. miejsce` : c.jam > 0 ? 'Zakłócenia' : c.fuse > 0 ? 'Auto się pali!' : p.say?.until > clock ? p.say.text : '');
    h.msg.classList.toggle('small', c.finish !== null || isAway(p) || c.fuse > 0 || p.say?.until > clock || (c.jam > 0 && phase === 'race'));
    h.cell.classList.toggle('jam', c.jam > 0); { const s = p.pkt, on = sim.track.free && s?.seria > 12; h.seria.hidden = !on; if (on) set(h.seria, `${s.co}  ${Math.round(s.seria)}${s.razy > 1 ? ` × ${s.razy}` : ''}`); }
  }
}

/** Pasek Chowanego, zasłona dla liczącego i przyciski broni na telefonie. */
function rysujChowany(p, c) {
  const q = p.hud.chow, n = chow.napisy(p); q.box.hidden = !n; if (!n) { q.kurtyna.hidden = true; if (p.touch) { $('dstrzal').hidden = $('dpojazd').hidden = true; document.body.classList.remove('wybor', 'liczy'); } return; } set(q.gora, n.gora); set(q.dol, n.dol + (n.bron && p.keys !== undefined ? `${n.dol ? ' · ' : ''}F: ${n.bron.nazwa.toLowerCase()}` : '')); q.dol.hidden = !q.dol.textContent; q.box.classList.toggle('alarm', !!n.alarm); q.kat.hidden = n.kat === null || n.kat === undefined; if (!q.kat.hidden) q.kat.style.setProperty('--kat', `${wrap(n.kat - (p.cam?.wid ?? p.cam?.a ?? c.a)).toFixed(2)}rad`);
  q.kurtyna.hidden = n.kurtyna === undefined; if (n.kurtyna !== undefined) { set(q.ile, n.kurtyna); set(q.opis, views.length > 1 ? 'Liczysz. Odwróć się od ekranu!' : 'Liczysz, a inni się chowają'); }
  if (p.touch) { $('dstrzal').hidden = !n.bron; if (n.bron) { set($('dstrzal'), n.bron.nazwa); $('dstrzal').classList.toggle('laduje', !n.bron.gotowa); } $('dpojazd').hidden = !n.wybor; document.body.classList.toggle('wybor', !!n.wybor); document.body.classList.toggle('liczy', n.kurtyna !== undefined); }
}
/** To samo dla pilota: krótki tekst, ślady na mapę i przyciski. */
function chowDlaPilota(p) { const n = chow.napisy(p), R = chow.stan(); if (!n) return { t: R.wynik?.tytul ?? 'Runda trwa, zagrasz w następnej' }; return { t: `${n.gora}. ${n.dol}`, kola: chow.slady(p).map(q => [Math.round(q.x), Math.round(q.z), Math.round(q.r)]), s: [Math.round(R.x), Math.round(R.z), STREFA], bron: n.bron ?? null, wybor: !!n.wybor }; }

const metry = m => (m >= 950 ? `${(m / 1000).toFixed(1).replace('.', ',')} km` : m < 12 ? 'Teraz' : `${m > 200 ? Math.round(m / 50) * 50 : Math.round(m / 10) * 10} m`);
function rysujNav(p, c) {
  const h = p.hud, n = p.nav, w = n?.wsk; h.nav.hidden = !w; if (!w) return; const kat = w.typ === 'cel' ? 0 : w.typ === 'zawroc' ? Math.PI : w.kat; h.nstrz.dataset.typ = w.typ === 'cel' ? 'cel' : w.typ === 'rondo' ? 'rondo' : 'strzalka'; h.nstrz.style.setProperty('--kat', `${(w.za > 400 ? 0 : kat).toFixed(2)}rad`);
  set(h.nza, metry(w.za)); set(h.ntek, w.za > 400 && w.typ !== 'cel' ? `Prosto${c.street ? `, ${c.street}` : ''}` : w.tekst + (w.ulica ? `, ${w.ulica}` : w.typ === 'cel' ? `: ${n.nazwa}` : '')); h.nuw.hidden = !w.uwaga; if (w.uwaga) { set(h.nuw, w.uwaga.tekst); h.nuw.dataset.typ = w.uwaga.typ; }
  set(h.nres, `${n.auto && !c.robot && !c.spec?.fly ? 'Auto jedzie samo' : 'Prowadzisz Ty'} · do celu ${metry(w.metry)}`);
}

/** Mapka okolicy w jeździe swobodnej: ulice i woda wokół auta, północ u góry. */
const MINI = 420, SKALA = 0.27, ZASIEG = MINI / 2 / SKALA; // piksele, piksele na jednostkę, promień w jednostkach (ok. 390 m)
/** Radar drona na minimapie: krąg zasięgu, obracający się promień i gasnące punkty. */
function rysujRadar(g, c, o) {
  const r = Math.min(RADAR.zasieg, ZASIEG); g.fillStyle = '#39ff8812'; g.strokeStyle = '#39ff8890'; g.lineWidth = 6; g.beginPath(); g.arc(c.x, c.z, r, 0, 7); g.fill(); g.stroke();
  for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(57,255,136,${0.34 - i * 0.055})`; g.beginPath(); g.moveTo(c.x, c.z); g.arc(c.x, c.z, r, o.a - (i + 1) * 0.12, o.a - i * 0.12); g.closePath(); g.fill(); }
  for (const q of o.punkty) { g.globalAlpha = Math.min(1, q.sila * 1.6); g.fillStyle = '#39ff88'; g.strokeStyle = '#04270f'; g.lineWidth = 7; g.beginPath(); g.arc(q.x, q.z, 20, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.arc(q.x, q.z, 20 + (1 - q.sila) * 46, 0, 7); g.strokeStyle = '#39ff88'; g.lineWidth = 5; g.stroke(); } g.globalAlpha = 1;
}
/** Minimapa; z radarem drona jest przybliżona i bez podpisów miejsc. */
function drawMini(cv, c, T, p = null) {
  const now = performance.now(); if (now - (cv.at ?? 0) < 120) return; cv.at = now;
  const rad = chow.radar(p), lupa = rad ? 1.9 : 1, g = cv.getContext('2d'), k = SKALA * lupa; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#20242ce0'; g.fillRect(0, 0, MINI, MINI); g.setTransform(k, 0, 0, k, MINI / 2 - c.x * k, MINI / 2 - c.z * k);
  const tiles = new Set(); for (const a of [-ZASIEG, 0, ZASIEG]) for (const b of [-ZASIEG, 0, ZASIEG]) { const t = tileAt(c.x + a, c.z + b); if (t) tiles.add(t); }
  const line = l => { for (let i = 0; i < l.length; i += 2) g[i ? 'lineTo' : 'moveTo'](l[i], l[i + 1]); };
  g.fillStyle = '#3f78a8'; for (const t of tiles) for (const p of t.water) { g.beginPath(); p.forEach(q => { line(q); g.closePath(); }); g.fill('evenodd'); }
  g.lineCap = 'round'; for (const wide of [false, true]) { g.strokeStyle = wide ? '#fff' : '#a9adb6'; g.lineWidth = wide ? 15 : 8; g.beginPath(); for (const t of tiles) for (const s of t.names) if (s.w > 14 === wide) line(s.l); g.stroke(); }
  if (T) { g.strokeStyle = '#1f9dff'; g.lineWidth = 24; g.lineJoin = 'round'; g.beginPath(); for (let i = Math.max(0, T.i); i < T.pts.length; i++) { const p = T.pts[i]; g[i === Math.max(0, T.i) ? 'moveTo' : 'lineTo'](p[0], p[1]); if (p[2] > T.s + ZASIEG * 4) break; } g.stroke(); }
  if (chow.trwa()) { const R = chow.stan(); g.strokeStyle = '#ff6a1a'; g.lineWidth = 14; g.beginPath(); g.arc(R.x, R.z, STREFA, 0, 7); g.stroke(); for (const q of chow.slady(p)) { g.beginPath(); g.arc(q.x, q.z, q.r, 0, 7); g.fillStyle = '#ffd23a4d'; g.fill(); g.strokeStyle = '#ffd23a'; g.lineWidth = 9; g.stroke(); } if (rad) rysujRadar(g, c, rad); }
  // Prawdziwe miejsca: bliskie z podpisem, dalsze jako kropki na brzegu
  g.font = '600 70px Bahnschrift, "Segoe UI", sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round'; let far = 0; const rows = [];
  for (const [d, m] of rad ? [] : ZNAKI.map(m => [Math.hypot(m.x - c.x, m.z - c.z), m]).sort((a, b) => a[0] - b[0])) {
    const R = ZASIEG - 48, out = d > R; if (out && ++far > 4) break; const q = out ? R / d : 1, x = c.x + (m.x - c.x) * q, z = c.z + (m.z - c.z) * q;
    if (out) { g.fillStyle = m.color; g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.arc(x, z, 24, 0, 7); g.fill(); g.stroke(); } else drawPin(g, x, z, 48, m);
    if (d > R * 0.75 || rows.some(r => Math.abs(r - z) < 105) || rows.length > 4) continue; rows.push(z); g.strokeStyle = '#15161c'; g.lineWidth = 16; g.strokeText(m.name, x, z + 66); g.fillStyle = '#fff'; g.fillText(m.name, x, z + 66);
  }
  for (const r of [...racers, ...(pokoj ? [...ekipa.goscie.values()].filter(q => q.color) : [])]) { if (r.car !== c && (niewidac(r.car) || chow.ukryty(p, r.car))) continue; g.fillStyle = r.color; g.strokeStyle = '#15161c'; g.lineWidth = 7; g.beginPath(); g.arc(r.car.x, r.car.z, (r.car === c ? 32 : 26) / lupa, 0, 7); g.fill(); g.stroke(); }
}

const mapBase = document.createElement('canvas'); let mapT;
function drawMapBase() {
  const tr = TRACKS[trackIx], S = 400, xs = tr.pts.map(p => p.x), zs = tr.pts.map(p => p.z), x0 = Math.min(...xs), z0 = Math.min(...zs), w = Math.max(...xs) - x0, h = Math.max(...zs) - z0, k = (S - 50) / Math.max(w, h);
  mapBase.width = $('map').width = S; mapBase.height = $('map').height = Math.round(h * k + 50); mapT = p => [(p.x - x0) * k + 25, (p.z - z0) * k + 25];
  const g = mapBase.getContext('2d'); g.lineJoin = 'round'; g.beginPath(); tr.pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...mapT(p))); g.closePath();
  g.strokeStyle = '#15161cc0'; g.lineWidth = 20; g.stroke(); g.strokeStyle = '#ffffffd0'; g.lineWidth = 9; g.stroke();
}
function drawMap() {
  const g = $('map').getContext('2d'); g.clearRect(0, 0, 999, 999); g.drawImage(mapBase, 0, 0);
  for (const r of [...racers, ...rywale()].sort((a, b) => !!a.player - !!b.player)) { g.beginPath(); g.arc(...mapT(r.car), r.player ? 14 : 9, 0, 7); g.fillStyle = r.color; g.fill(); g.lineWidth = 4; g.strokeStyle = '#15161c'; g.stroke(); }
}

function drawPanel() {
  const busy = phase === 'count' || phase === 'race';
  document.body.dataset.phase = phase; $('credit').hidden = false;
  const wynik = phase === 'results' ? chow.stan()?.wynik : null; const mecz = ranking.mecz(), tytul = phase === 'results' && mecz?.tytul || wynik?.tytul; $('wynik').hidden = !tytul; if (tytul) set($('wynik'), tytul);
  const rows = (wynik ? wynik.wiersze : phase === 'results' ? wynikWyscigu ?? [] : [...players.values()].sort((a, b) => (b.pktGry ?? 0) - (a.pktGry ?? 0)).map(p => ['', p.color, p.name, isAway(p) ? 'rozłączony' : p.pktGry ? `${p.pktGry} pkt` : 'gotowy'])).map(w => w.slice(0, 5));
  const key = JSON.stringify(rows);
  if ($('board').dataset.key !== key) {
    $('board').dataset.key = key;
    $('board').replaceChildren(...rows.map(([pos, color, name, info, pkt]) => { const li = el('li', ''), chip = el('span', 'chip'); chip.style.background = color; li.append(el('span', 'pos', pos), chip, el('span', 'name', name), el('span', 'info', info)); if (pkt !== undefined) li.append(el('span', 'pkt', `+${pkt} pkt`)); return li; }));
  }
  const n = present().length;
  $('go').disabled = busy || !ready; set($('go'), TELEFON && phase !== 'results' ? 'Graj' : !n ? 'Graj na klawiaturze' : phase === 'results' ? 'Jeszcze raz' : 'Start'); if (mecz?.faza === 'koniec' && !busy) set($('go'), 'Szukaj następnego meczu'); else if (mecz?.faza === 'zbiorka' || wspolny?.stan() && !wspolny.stan().ruszyl) { $('go').disabled = true; set($('go'), 'Czekam na innych…'); } else if (pokoj && !busy && (wybranyChowany() ? ekipa.ludzie.size > 0 : !sim.track.free)) set($('go'), phase === 'results' ? 'Jeszcze raz wszyscy' : 'Start dla wszystkich');
}

for (const [i, t] of TRACKS.entries()) {
  const l = el('label', 'track'), inp = document.createElement('input'); Object.assign(inp, { type: 'radio', name: 'track', value: i, checked: i === trackIx });
  const s = el('span', ''); s.append(el('b', '', t.name), el('small', '', t.note)); l.append(inp, s); $('tracks').append(l); l.hidden = !!t.free;
  inp.addEventListener('change', () => { if (!t.free) sessionStorage.trasa = i; loadTrack(i); });
}
for (const [min, nazwa] of Object.entries(RUNDY)) { const l = el('label', ''), inp = document.createElement('input'); Object.assign(inp, { type: 'radio', name: 'runda', value: min, checked: min === '5' }); const s = el('span', '', nazwa); s.append(el('small', '', ` ${min} min`)); l.append(inp, s); $('runda').append(l); }
for (const [k, lista] of [['pogoda', POGODY], ['pora', PORY]]) for (const [id, v] of Object.entries(lista)) { const l = el('label', ''), inp = document.createElement('input'); Object.assign(inp, { type: 'radio', name: k, value: id }); inp.addEventListener('change', () => ustawAure({ [k]: id })); l.append(inp, el('span', '', v.name ?? v)); $(k).append(l); }
// Panel wszystkich funkcji: na komputerze pod „Menu”, na telefonie razem z szybkimi przyciskami
const wykonaj = k => {
  const p = ja() ?? views[0]; if (k === 'garaz') garaz.pokaz(true); else if (k === 'trasa') otworzTrase(); else if (k === 'ulica') openUlica(); else if (k === 'mapa') showPlan(); else if (k === 'menu') wiecej(true); else if (k === 'czat') otworzCzat(); else if (k === 'glosStart') gadaj(true); else if (k === 'glosStop') gadaj(false); else if (k === 'dzwiek') $('sound').click(); else if (k === 'koniec') { wiecej(false); $('quit').click(); } else sprzet(p, k);
};
const panel = makePanel($('panel'), () => ({ ...stanPanelu(ja() ?? views[0]), nav: (ja() ?? views[0])?.nav ? { a: (ja() ?? views[0]).nav.auto } : null, cisza: audio.muted }), k => wykonaj(k), { klawisze: !TELEFON, dol: [['koniec', 'Zakończ jazdę']] }), szybkie = makeSzybkie($('szybkie'), k => wykonaj(k), ['menu', 'mapa', 'czat', 'glos', 'lewy', 'awaryjne', 'prawy', 'swiatla', 'klakson']);
setInterval(() => { if (!playing()) return; panel.rysuj(); if (TELEFON) szybkie(stanPanelu(ja() ?? views[0])); }, 180);
const wiecej = on => { panel.pokaz(on); $('wiecej').setAttribute('aria-expanded', String(on)); };
$('wiecej').addEventListener('click', () => { wiecej(!panel.otwarty()); $('wiecej').blur(); }); addEventListener('pointerdown', e => { if (!e.target.closest?.('#panel, #wiecej, #szybkie')) wiecej(false); });
// Garaż: okno z wyglądem auta, w menu i w trakcie jazdy
const ja = () => players.get('klawisze-0') ?? views.find(p => p.local) ?? [...players.values()].find(p => p.local) ?? null;
const garaz = makeGaraz($('garaz'), () => ({ auto: ja()?.auto ?? picked('auto') ?? localStorage.getItem('auto') ?? 'szybkie', garaz: ja()?.garaz ?? mojGaraz }), q => {
  const p = ja(); if (q.auto) { if (p) swapCar(p, q.auto); else document.querySelector(`[name=auto][value="${q.auto}"]`).checked = true; }
  if (q.garaz) { if (p) ustawGaraz(p, q.garaz); else { Object.assign(mojGaraz, czytajGaraz({ ...mojGaraz, ...q.garaz })); try { localStorage.garaz = JSON.stringify(mojGaraz); } catch { /* bez zapisu */ } } }
});
for (const id of ['garazmenu']) $(id).addEventListener('click', () => { garaz.pokaz(); $(id).blur(); });
// Telefon z grą: biegi albo ciosy robota nad pedałami
for (const [id, a, b] of [['dakcja1', 'cios', 'biegminus'], ['dakcja2', 'laser', 'biegplus']]) $(id).addEventListener('pointerdown', e => { e.preventDefault(); const p = players.get('dotyk'); sprzet(p, p?.racer?.car.robot ? a : b); });
for (const [id, k] of [['dzmiana', 'robot'], ['dpiesc', 'cios'], ['dkamuf', 'kamuflaz'], ['dstrzal', 'strzal'], ['dpojazd', 'nastepne']]) $(id).addEventListener('pointerdown', e => { e.preventDefault(); sprzet(players.get('dotyk'), k); });
// Trasa: skąd, dokąd i kto prowadzi
let wybrane = null;
podepnij($('skad'), MIEJSCA_NAV); podepnij($('dokad'), MIEJSCA_NAV); podepnij($('cel')); podepnij($('ulica'));
function otworzTrase(cel = null) { if (chow.trwa()) return; down.clear(); wybrane = cel; $('trasabox').hidden = false; $('trasaerr').textContent = ''; $('skad').value = ''; $('dokad').value = cel?.name ?? ''; $('trasakoniec').hidden = !ja()?.nav; (cel ? $('trasajedz') : $('dokad')).focus(); }
$('trasa').addEventListener('click', () => { otworzTrase(); $('trasa').blur(); }); $('trasanie').addEventListener('click', () => { $('trasabox').hidden = true; document.activeElement?.blur(); }); $('trasakoniec').addEventListener('click', () => { koniecTrasy(ja() ?? views[0]); $('trasabox').hidden = true; });
$('dokad').addEventListener('input', () => { wybrane = null; }); $('trasabox').addEventListener('keydown', e => { if (e.code === 'Escape') { $('trasabox').hidden = true; document.activeElement?.blur(); } });
$('trasabox').addEventListener('submit', async e => {
  e.preventDefault(); const p = ja() ?? views[0]; $('trasaerr').textContent = 'Szukam trasy…'; const why = await planuj(p, $('skad').value, $('dokad').value, $('ktoauto').checked, wybrane); $('trasaerr').textContent = why; if (why || !p.nav) return;
  $('trasabox').hidden = true; document.activeElement?.blur(); p.nav.czeka = true; const T = p.nav.trasa, sw = T.stop.length, ro = T.man.filter(q => q.typ === 'rondo').length, sk = T.man.filter(q => q.typ !== 'cel' && q.typ !== 'rondo').length, st = T.uwagi.filter(q => q.typ === 'stop').length; if (plan.isOpen()) plan.toggle(null, false); showPlan(); plan.pokazTrase();
  $('plancel').hidden = false; $('planopis').textContent = `${p.nav.od} → ${p.nav.nazwa}`; $('planile').textContent = [`${metry(T.metry)}, około ${T.minuty} min`, sk && `skręty: ${sk}`, ro && `ronda: ${ro}`, sw && `światła: ${sw}`, st && `znaki STOP: ${st}`].filter(Boolean).join(' · '); $('planjedz').textContent = p.nav.auto ? 'Auto, jedź!' : 'Ruszam'; $('plansam').textContent = p.nav.auto ? 'Poprowadzę sam' : 'Niech auto jedzie samo'; $('planjedz').focus();
});
const ruszaj = zmien => { const p = ja() ?? views[0]; if (p?.nav) { if (zmien) p.nav.auto = !p.nav.auto; p.nav.czeka = false; mow(p, `Jedziemy: ${p.nav.nazwa}`); } plan.toggle(null, false); document.activeElement?.blur(); };
$('planjedz').addEventListener('click', () => ruszaj(false)); $('plansam').addEventListener('click', () => ruszaj(true));
plan.ustawTrase(() => { const n = (ja() ?? views[0])?.nav; return n ? n.trasa : null; }, (x, z, name) => { if (!playing() || !sim.track.free || !$('plancel').hidden) return; const s = name ?? street(x, z, 60)?.name ?? 'Punkt na mapie'; otworzTrase({ name: s, x, z }); });
addEventListener('keydown', e => { if (typing(e) || e.repeat || e.ctrlKey || e.altKey || e.metaKey) return; if (e.code === 'KeyB') garaz.pokaz(); else if (e.code === 'KeyU' && playing()) wiecej(!panel.otwarty()); else if (e.code === 'Escape' && panel.otwarty()) wiecej(false); else if (e.code === 'KeyJ' && playing() && sim.track.free) { e.preventDefault(); otworzTrase(); } else if (e.code === 'Escape') $('garaz').hidden = true; });
addEventListener('keydown', e => { const co = { KeyL: 'swiatla', KeyI: 'led', KeyY: 'klakson', KeyO: 'drzwi', KeyV: 'widok', KeyR: 'robot', KeyF: 'cios', KeyG: 'laser', KeyK: 'autopilot', NumpadAdd: 'biegplus', NumpadSubtract: 'biegminus', Equal: 'biegplus', Minus: 'biegminus' }[e.code] ?? (/^(Digit|Numpad)[0-6]$/.test(e.code) ? +e.code.at(-1) : undefined); if (co !== undefined && !typing(e) && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey) sprzet(players.get('klawisze-0'), co); });
addEventListener('keydown', e => { if (typing(e) || e.repeat || e.ctrlKey || e.altKey || e.metaKey || !playing()) return; if (e.code === 'KeyP') nextPogoda(); else if (e.code === 'KeyN') nextPora(); });
AUTA.forEach(a => { const l = el('label', ''), inp = document.createElement('input'); Object.assign(inp, { type: 'radio', name: 'auto', value: a.id, checked: a.id === (localStorage.getItem('auto') ?? 'szybkie') }); const s = el('span', '', a.name); s.append(el('small', '', `${a.kmh} km/h`)); l.append(inp, s); $('auta').append(l); });
MIEJSCA.forEach(([name], i) => { const l = el('label', ''), inp = document.createElement('input'); Object.assign(inp, { type: 'radio', name: 'place', value: i, checked: !i }); l.append(inp, el('span', '', name)); $('places').append(l); inp.addEventListener('change', () => { startAt = null; $('ulica').value = ''; $('ulicawynik').textContent = ''; loadTrack(trackIx); }); });
const pominIntro = () => { $('intro').hidden = true; $('loading-tekst').hidden = false; };
$('intro-pomin').addEventListener('click', pominIntro);
$('intro').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') pominIntro(); });
$('quit').addEventListener('click', () => { if (ready) sim.track.free ? loadTrack(trackIx) : toLobby(); });
$('go').addEventListener('click', () => { dotyk?.start(); if (ranking.mecz()?.faza === 'koniec') ranking.szukaj(ranking.mecz().gra); else start(); });
try { $('imie').value = localStorage.getItem('imie') ?? ''; } catch { /* tryb prywatny */ }
$('imie').addEventListener('change', () => { try { localStorage.setItem('imie', imieMoje()); } catch { /* tryb prywatny */ } nazwijMnie(); rysujPokoj(); });
function nazwijMnie() { for (const p of players.values()) if (p.touch || (p.keys === 0 && !players.has('klawisze-1'))) p.name = imieMoje() || (p.touch ? 'Ty' : 'Gracz PC'); }
const nazwany = pytajONazwe(() => { try { localStorage.setItem('imie', imieMoje()); } catch { /* tryb prywatny */ } nazwijMnie(); }).then(() => { maImie = true; });
$('pokojnowy').addEventListener('click', () => { $('pokojblad').textContent = ''; wejdz(nowyKod()); });
$('pokojform').addEventListener('submit', e => { e.preventDefault(); const kod = czytajKod($('pokojwpis').value); $('pokojblad').textContent = kod ? '' : 'Kod ma 6 liter i cyfr.'; if (kod) { $('pokojwpis').value = ''; wejdz(kod); } });
$('pokojlink').addEventListener('click', async () => {
  const url = new URL(location.pathname, location.origin); serwer ? url.searchParams.set('serwer', serwer.id) : url.searchParams.set('pokoj', pokojKod);
  try { if (TELEFON && navigator.share) await navigator.share({ title: 'Wyścigi QR', url: url.href }); else { await navigator.clipboard.writeText(url.href); pokojStan = 'Link skopiowany.'; } } catch (e) { if (e.name !== 'AbortError') pokojStan = url.href; } rysujPokoj();
});
$('pokojkoniec').addEventListener('click', () => wyjdzZPokoju());
$('ulicanie').addEventListener('click', () => { $('ulicabox').hidden = true; $('cel').blur(); });
// Najpierw wybór trybu, potem tylko to, co do niego pasuje
const FREE_IX = TRACKS.findIndex(t => t.free);
for (const i of document.querySelectorAll('[name=tryb]')) { i.checked = (i.value === 'swobodna') === (trackIx === FREE_IX); i.addEventListener('change', zmienTryb); }
for (const i of document.querySelectorAll('[name=mini]')) i.addEventListener('change', zmienTryb);
function zmienTryb() { ranking.przestan(); if (ranking.mecz()) wyjdzZPokoju(); const ix = picked('tryb') === 'swobodna' || wybranyChowany() ? FREE_IX : +(sessionStorage.trasa ?? 0); document.querySelectorAll('[name=track]')[ix].checked = true; srodek = null; if (ix === trackIx && ready) { toLobby(); pokazPola(); } else loadTrack(ix); }
$('zmien').addEventListener('click', () => { garaz.pokaz(true); $('zmien').blur(); });
$('nadrodze').addEventListener('click', () => { naDroge(ja() ?? views[0]); $('nadrodze').blur(); });
$('pomoc').addEventListener('click', () => { hint($('hint').hidden, true); $('pomoc').blur(); });
// Wpisywanie ulicy: przed startem w panelu, w trakcie jazdy klawiszem T
const openUlica = () => { if (chow.trwa()) return; down.clear(); $('ulicabox').hidden = false; $('ulicaerr').textContent = ''; $('cel').value = ''; $('cel').focus(); };
$('jedz').addEventListener('click', openUlica);
$('ulicaform').addEventListener('submit', async e => { e.preventDefault(); const why = await teleport(null, $('ulica').value); $('ulicawynik').textContent = why || (startAt ? `Start: ${startAt.name}` : ''); });
$('ulicabox').addEventListener('submit', async e => { e.preventDefault(); const p = players.get('klawisze-0') ?? views[0], u = $('cel').value; $('ulicaerr').textContent = 'Szukam…'; const why = await teleport(p, u); $('ulicaerr').textContent = why; if (!why) { $('ulicabox').hidden = true; $('cel').blur(); } });
$('ulicabox').addEventListener('keydown', e => { if (e.code === 'Escape') { $('ulicabox').hidden = true; $('cel').blur(); } });
const showPlan = () => { for (const p of players.values()) if (p.nav?.czeka) p.nav.czeka = false; plan.toggle(() => (playing() ? [...racers, ...(pokoj ? [...ekipa.goscie.values()].filter(q => q.color && !niewidac(q.car)) : [])] : []).filter(r => !chow.ukryty(ja() ?? views[0], r.car)).map(r => ({ x: r.car.x, z: r.car.z, a: r.car.a, color: r.color, player: r.player })).concat(kolaMapy())); };
/** Strefa i podpowiedzi Chowanego na dużej mapie. */
const kolaMapy = () => chow.trwa() ? [{ ...chow.stan(), r: STREFA, strefa: true }, ...chow.slady(ja() ?? views[0])] : [];
$('mapa').addEventListener('click', showPlan);
addEventListener('keydown', e => { if (typing(e)) return; if (e.code === 'KeyH' && !e.repeat && !e.ctrlKey && !e.metaKey && playing()) hint($('hint').hidden, true); else if (e.code === 'KeyT' && !e.repeat && !e.ctrlKey && !e.metaKey && playing() && sim.track.free) { e.preventDefault(); openUlica(); } else if (e.code === 'Backspace' && playing()) { e.preventDefault(); naDroge(ja() ?? views[0]); } else if (e.code === 'KeyM' && !e.repeat && !e.ctrlKey && !e.metaKey) showPlan(); else if (e.code === 'Escape' && plan.isOpen()) plan.toggle(null, false); });
for (const i of document.querySelectorAll('[name=keyboard]')) i.addEventListener('change', () => setKeyboard(+i.value));
$('sound').addEventListener('click', () => { audio.unlock(); audio.setMuted(!audio.muted); $('sound').textContent = audio.muted ? 'Włącz dźwięk' : 'Wycisz'; $('sound').setAttribute('aria-pressed', String(audio.muted)); });
$('full').addEventListener('click', () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}));
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, audio.unlock);

/* ---------- pętla ---------- */

let last = performance.now(), acc = 0, slowTick = 0, clock = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (!ready) { last = now; acc = 0; return; }
  const raw = Math.max(0, now - last), dt = Math.min(0.1, raw / 1000); last = now; clock += dt; acc += dt; slowTick += dt;
  if (raw < 250) { const i = stage.world.info(); view.adapt(raw, i.gotowe < i.kafle); }
  if (naStart) { const q = naStart; naStart = null; if (wspolny?.stan()?.ruszyl) start({ ...q, za: Math.max(0.2, q.za - (teraz() - q.od)) }); }
  while (acc >= STEP) { tick(STEP); acc -= STEP; }
  const f = acc / STEP, mix = (a, b) => a + (b - a) * f, list = order();
  for (const c of sim.traffic?.cars ?? []) if (c.fuse > 0 && Math.random() < 0.7) fire(c.x + Math.cos(c.a) * 2.4, c.y + 1.8, c.z + Math.sin(c.a) * 2.4, c.vx, c.vz, 1.3); else if (c.wreck && c.dent > 0.45 && Math.random() < 0.12) stage.parts.spawn(c.x + Math.cos(c.a) * 2.8, c.y + 2, c.z + Math.sin(c.a) * 2.8, { color: '#4a4645', jitter: 1.5, vy: 4, life: 2, size: 0.9, grow: 3.4, alpha: 0.4, drag: 1 });
  for (const r of racers) { // rysujemy między krokami fizyki, żeby ruch był gładki na każdym monitorze
    const c = r.car, q = r.prev; r.pos = { x: mix(q.x, c.x), y: mix(q.y, c.y), z: mix(q.z, c.z) };
    if (Math.hypot(c.x - q.x, c.z - q.z) > 6) r.pos = c;
    r.model.pose({ ...c, ...r.pos, noc: stage.world.theme.noc, gaz: !!r.player?.input.gas, rusza: !!r.player?.input.brake, braking: r.player?.nav?.auto && !c.robot ? c.hamuje : r.player ? r.player.input.brake : c.slip > 9 }, q.a + wrap(c.a - q.a) * f, dt, clock);
    if (c.drzwi && Math.abs(c.speed) > 14) { c.drzwi = false; audio.sfx.drzwi(false); } if (phase !== 'count') trail(r);
    if (r.player && (phase === 'race' || phase === 'count')) c.cios = c.grzmot = false, audio.engine(r.player.id, c, !chow.trwa() || views.includes(r.player) && !(r.chow?.trzyma), 1 / Math.sqrt(views.length), r.player.auto);
  }
  slychac(); pokojKlatka(dt); if (phase === 'race') chow.klatka(dt); stage.world.ruiny?.update(dt, kurz); { const p = views.find(q => q.nav) ?? null; stage.trasa.update(p?.nav.trasa, p?.racer.car, clock); }
  const spots = (views.length ? views.map(p => p.racer.car) : [order()[Math.min(1, racers.length - 1)].car]).map(c => [c.x, c.z]);
  for (const p of views) if (p.nav?.auto) { const q = punkt(p.nav.trasa, p.nav.trasa.s + 260); if (spots.length < 5) spots.push([q.x, q.z]); }
  if (going) spots.push([going.x, going.z]);
  stage.world.update(clock, sim, spots); stage.shots.update(sim.shots); stage.parts.update(dt);
  const cams = views.length && !debugCam ? views.map(p => chase(p, p.racer.pos, dt)) : [cinematic(clock)];
  view.render(stage.scene, cams, stage.world.theme.exposure, (i, h) => {
    stage.world.focus(cams[i]); const pod = stage.world.zanurz(cams[i]); if (!i) audio.podWoda(pod); stage.parts.mat.uniforms.h.value = h;
    if (TELEFON) for (const m of [...racers.map(r => r.model), ...[...modele.values()].map(q => q.model)]) if (cams[i].position.distanceTo(m.root.position) > stage.scene.fog.far) m.root.visible = false; // całe we mgle
    racers.forEach(r => { r.model.label.visible = (r.player !== views[i] || !views.length) && cams[i].position.distanceTo(r.model.root.position) > 13 && !r.car.kamuf && !(!pod && schowane(r.car)) && !chow.ukryty(views[i], r.car); }); for (const [id, m] of modele) { const g = ekipa.goscie.get(id); if (g) m.model.label.visible = !g.car.kamuf && (pod || !schowane(g.car)) && !chow.ukryty(views[i], g.car); } // własnego imienia nad autem nie potrzeba
  });
  if (views.length) { drawHud(list); if (!sim.track.free) drawMap(); }
  if (slowTick > 0.1) { slowTick = 0; puscMysz(); if (!playing()) { readLocal(0.1); dotyk?.robot(false); } if (sim.track.free) for (const r of racers) { r.car.street = street(r.car.x, r.car.z, 26)?.name ?? ''; if (r.player && r.car.dmg > 0.04 && Math.abs(r.car.speed) < 8 && !chow.stan() && atFuel(r.car.x, r.car.z)) { remodel(r); audio.sfx.pickup(); } } sweep(); drawPanel(); rysujPokoj(); const l = order(); players.forEach(p => sendState(p, l)); }
}

try {
  const limit = (p, ms, co) => Promise.race([p, new Promise((_, odrzuc) => setTimeout(() => odrzuc(new Error(`Za długo: ${co}`)), ms))]);
  const lt = $('loading-tekst'); if (lt) lt.textContent = 'Wczytuję Bydgoszcz: dane miasta…';
  await limit(Promise.all([loadTerrain(), loadThings(), ...[loadZnaki, loadRuch, loadSklepy, loadUnilever, loadDrogi].map(f => f().catch(e => console.warn(e)))]), 45000, 'dane miasta'); // bez dodatków miasto i tak działa; limit, żeby telefon nie wisiał w nieskończoność na napisie
  setExtra(k => [...signCircles(k), ...shopWalls(k), ...mebleWalls(k), ...podworkaWalls(k)]); await loadTrack(trackIx); requestAnimationFrame(frame);
} catch (e) { console.error(e); const lt2 = $('loading-tekst'); if (lt2) { lt2.hidden = false; lt2.textContent = `Nie udało się uruchomić gry: ${e?.message ?? e}. Odśwież stronę; jeśli wraca, włącz akcelerację sprzętową (WebGL 2).`; } }
if (!TELEFON) openRoom();
nazwany.then(wejdzZLinku);
window.gra = { chow, ranking, ekipa: () => [...ekipa.goscie.values()], view, scena: () => stage.scene, sim: () => sim, gracze: () => racers, swiat: () => stage.world, info: () => ({ ...view.info(), ...stage.world.info(), phase, tor: sim.track.id, auta: racers.map(r => [r.name, +r.car.progress.toFixed(0), +r.car.speed.toFixed(0)]) }), kamera: c => { debugCam = c; } };
