import { tiltSteer } from './tilt.js';
import { makeGalka, makePatrz } from './galka.js';
import { polacz } from './lacze.js';
import { makePanel, makeSzybkie } from './funkcje.js';
import { czytajKod } from './ekipa.js';
import { podepnij } from './podpowiedz.js';
import { DOMYSLNY, czytajGaraz } from './garaz.js';
import { makeGaraz } from './garaz-ui.js';
import { ZNAKI } from './znaki.js';
import { instalacja } from './instalacja.js';

const $ = id => document.getElementById(id);
const code = location.hash.slice(1).toLowerCase().replace(/[^a-z0-9]/g, '');
const store = { // localStorage bywa zablokowany w trybie prywatnym
  get: k => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* trudno */ } },
};
const randomId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
// Osobne ID na kartę: po odświeżeniu wracasz do swojego auta, a dwie karty to dwóch graczy.
const id = (() => { try { return sessionStorage.padId ||= randomId(); } catch { return randomId(); } })();

const input = { steer: 0, gas: false, brake: false, use: false, drift: false, mx: 0, my: 0, ra: 0, rp: 0 };
const garaz = (() => { try { return czytajGaraz(JSON.parse(store.get('garaz') ?? '{}')); } catch { return { ...DOMYSLNY }; } })();
let mode = 'tilt', conn = null, peer = null, seq = 0, stateSeq = -1, lastState = 0, state = null, playing = false, connecting = false, attempt = 0;

instalacja($('instaluj'), $('instalujopis'));
$('name').value = store.get('imie') || '';
if (store.get('tryb') === 'touch') document.querySelector('[value=touch]').checked = true;
if (!code) {
  $('msg').textContent = 'Brakuje kodu pokoju. Zeskanuj kod QR z dużego ekranu.';
  document.querySelector('#join button').disabled = true;
}

/* ---------- dołączanie ---------- */

$('join').addEventListener('submit', async e => {
  e.preventDefault();
  if (!code || playing) return;
  playing = true;
  const name = $('name').value.trim();
  mode = document.querySelector('[name=mode]:checked').value;
  store.set('imie', name); store.set('tryb', mode);
  $('name').blur();
  if (mode === 'tilt') await enableTilt(); // iOS wymaga pytania o zgodę w trakcie dotknięcia
  document.body.dataset.mode = mode;
  document.body.dataset.view = 'pad';
  $('who').textContent = name;
  keepAwake();
  fullscreen(); // bez czekania: niektóre przeglądarki nigdy nie odpowiadają na tę prośbę
  connect();
  setInterval(watch, 1000);
  setInterval(sendInput, 33);
});

async function fullscreen() {
  try {
    await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
    await screen.orientation?.lock?.('landscape');
  } catch { /* np. iPhone: zostaje zwykły widok */ }
}

async function enableTilt() {
  const toTouch = why => { mode = 'touch'; document.body.dataset.mode = 'touch'; note = why; paint(); };
  try {
    const ask = window.DeviceOrientationEvent?.requestPermission;
    if (ask && (await ask.call(DeviceOrientationEvent)) !== 'granted') return toTouch('Brak zgody na czujniki. Steruj palcem.');
  } catch { return toTouch('Czujniki niedostępne. Steruj palcem.'); }
  let got = false;
  addEventListener('deviceorientation', e => {
    if (e.beta === null || e.gamma === null) return;
    got = true;
    if (mode === 'tilt') setSteer(tiltSteer(e.beta, e.gamma, screen.orientation?.angle ?? window.orientation ?? 0));
  });
  setTimeout(() => { if (!got) toTouch('Nie wykryto czujnika przechyłu. Steruj palcem.'); }, 1500);
}
let note = '';

async function keepAwake() {
  try { await navigator.wakeLock?.request('screen'); } catch { /* opcjonalne */ }
}

/* ---------- połączenie ---------- */

let relayStop = null, relayTimer = 0, relayOnly = false; // gdy raz zadziałał tylko pośrednik, przy ponownym łączeniu zaczynamy od niego
function connect() {
  connecting = true;
  const mine = ++attempt;
  const old = peer;
  conn = null; stateSeq = -1; lastState = performance.now();
  old?.destroy(); relayStop?.(); relayStop = null; clearTimeout(relayTimer);
  const hello = () => ({ t: 'hello', id, name: $('name').value, g: garaz });
  relayTimer = setTimeout(() => { if (mine !== attempt || conn) return; info('Łączę przez internet…'); polacz(code, hello, c => { if (mine !== attempt || conn) return c.close(); conn = c; connecting = false; relayOnly = true; lastState = performance.now(); c.on('close', () => { if (conn === c) conn = null; }); }, msg => { if (mine === attempt && conn?.posrednik) receive(msg); }).then(f => { if (mine === attempt && (!conn || conn.posrednik)) relayStop = f; else f(); }, e => console.warn(e)); }, relayOnly ? 0 : 3500);
  const p = peer = new Peer();
  p.on('open', () => {
    if (mine !== attempt) return;
    const c = p.connect(`wyscigi-qr-${code}`, { serialization: 'json', reliable: false });
    c.on('open', () => {
      if (mine !== attempt || conn) return c.close();
      relayStop?.(); relayStop = null; clearTimeout(relayTimer); relayOnly = false; conn = c; connecting = false; lastState = performance.now();
      c.send(hello());
    });
    c.on('data', msg => { if (mine === attempt && conn === c) receive(msg); });
  });
  p.on('error', e => {
    if (mine !== attempt || conn) return;
    console.warn('peer', e.type); if (connecting && performance.now() - lastState < 11000) return; // pośrednik jeszcze próbuje
    info(e.type === 'peer-unavailable' ? 'Nie ma takiego pokoju. Zeskanuj kod jeszcze raz.' : 'Brak połączenia, próbuję ponownie…');
    connecting = false; lastState = performance.now() - 1000;
  });
}

function watch() {
  const quiet = performance.now() - lastState;
  if (state?.full) return;
  if (quiet > (connecting ? 12000 : 4000)) { state = null; info('Łączę ponownie…'); connect(); }
}

function receive(msg) {
  lastState = performance.now();
  if (msg.t === 'full') { state = { full: true }; return info('Pokój jest pełny (6 graczy).'); }
  if (msg.t === 'opcje') { opcje = msg.l; return rysujUst(); }
  if (msg.t !== 'st' || msg.n <= stateSeq) return;
  stateSeq = msg.n;
  const before = state;
  state = msg;
  if (before?.phase === 'count' && msg.phase === 'race') navigator.vibrate?.(180);
  if (['lobby', 'results'].includes(before?.phase) && ['count', 'race'].includes(msg.phase)) okno.pokaz(false); // garaż nie może zasłonić pedałów na starcie
  if (msg.hit && !before?.hit) navigator.vibrate?.([120, 50, 200]);
  else if (msg.jam && !before?.jam) navigator.vibrate?.([40, 40, 40, 40, 40]);
  else if (msg.power && !before?.power) navigator.vibrate?.(45);
  $('use').textContent = msg.powerName ?? 'Moc'; $('use').dataset.p = msg.power ?? ''; $('use').classList.toggle('empty', !msg.power);
  { const t = msg.fly ? 'W dół' : msg.wings ? 'Złóż' : 'Hamulec'; if ($('brake').textContent !== t) $('brake').textContent = t; }
  $('pad').classList.toggle('lata', !!msg.fly);
  if (msg.phase === 'race') note = '';
  document.documentElement.style.setProperty('--me', msg.color);
  $('who').textContent = msg.name;
  paint();
  if (chce && (performance.now() > chce.until || msg.phase === 'count' || msg.phase === 'race')) chce = null;
  if (chce && !msg.load && conn?.open) conn.send({ t: 'start', m: chce.m }); // dotknięcie z chwili zerwanego łącza nie przepada
}
let chce = null;

const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
function sendInput() {
  if (!conn?.open || !state || state.full) return;
  // Poza wyścigiem wystarczy podtrzymywać obecność.
  if (state.phase !== 'race' && state.phase !== 'count' && seq++ % 10) return;
  conn.send({ t: 'in', n: seq++, s: Math.round(input.steer * 100) / 100, g: input.gas ? 1 : 0, b: input.brake ? 1 : 0, u: input.use ? 1 : 0, d: input.drift ? 1 : 0, ...(state.maRob || state.fly ? { x: r2(input.mx), y: r2(input.my), a: r3(input.ra), p: r3(input.rp) } : {}) });
}

/* ---------- widok ---------- */

const info = text => { if ($('info').textContent !== text) $('info').textContent = text; };
function paint() {
  const s = state;
  if (!s || s.full) return;
  const jade = s.phase === 'race' && !s.waiting || s.phase === 'count'; $('szybkie').hidden = !jade; if (jade) szybkie(s); else { panel.pokaz(false); mapa(false); if (!s.free) $('ulicabox').hidden = $('trasabox').hidden = true; }
  { const bieg = jade && s.free && !s.fly && !s.rob && !s.chow, bron = jade ? s.chow?.bron : null, wybor = jade && !!s.chow?.wybor; $('chow').hidden = !bron && !wybor; $('pad').classList.toggle('chow', !!(bron || wybor)); $('pstrzal').hidden = !bron; if (bron) { $('pstrzal').textContent = bron.nazwa; $('pstrzal').classList.toggle('laduje', !bron.gotowa); } $('ppojazd').hidden = !wybor; $('skrzynia').hidden = !bieg; $('bieg').textContent = s.bieg || 'A'; const rob = jade && !!s.rob; if (rob !== !$('robot').hidden) { puscGalke(); for (const k of ['gas', 'brake', 'use', 'drift']) input[k] = false; if (mode !== 'tilt') setSteer(0); } $('robot').hidden = !rob; $('pad').classList.toggle('robot', rob); const moce = jade && !!s.maRob && !rob; $('moce').hidden = !moce; $('pad').classList.toggle('moce', moce); $('mkamuf').textContent = s.kam ? 'Pokaż się' : 'Kamuflaż'; $('mkamuf').classList.toggle('laduje', !s.gotK); for (const k of ['mpiesc', 'rcios']) $(k).classList.toggle('laduje', !s.gotC); $('rlaser').classList.toggle('laduje', !s.gotL); } panel.rysuj(); rysujUst();
  const menu = s.phase === 'lobby' || s.phase === 'results'; const R = s.rank, szuka = menu && !!R?.szuka; $('wybor').hidden = !menu || szuka; $('ustbtn').hidden = !menu; $('rankstop').hidden = !szuka; $('pad').classList.toggle('szuka', szuka); if (menu && R) { $('rankwyscig').lastElementChild.textContent = R.w; $('rankchowany').lastElementChild.textContent = R.c; } if (!menu) { $('ust').hidden = true; $('wyborGlowny').hidden = false; $('wyborMini').hidden = true; }
  for (const k of ['swobodna', 'wyscig', 'chowany', 'rankwyscig', 'rankchowany']) $(k).disabled = !!s.load;
  if (s.load) return info('Wczytuję Bydgoszcz…');
  if (note && s.phase !== 'race') return info(note);
  if (menu && R?.opis) return info(R.opis);
  if (s.phase === 'results' && R?.wynik) return info(R.wynik);
  if (s.chow && s.phase !== 'lobby') return info(s.phase === 'race' && s.msg || s.chow.t);
  if (s.free && s.phase === 'race' && !s.waiting) return info(s.msg || (s.nav ? `${s.nav.za > 900 ? `${(s.nav.za / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(s.nav.za / 10) * 10} m`}: ${s.nav.t}${s.nav.u ? `, ${s.nav.u}` : ''}` : s.street) || 'Bydgoszcz');
  if (s.waiting) return info(s.phase === 'results' ? 'Możesz zacząć nowy wyścig' : 'Wyścig trwa, zagrasz w następnym');
  if (s.phase === 'lobby') return info(s.pkt ? `Wybierz, co robimy. Masz ${s.pkt} pkt` : 'Wybierz, co robimy');
  if (s.phase === 'count') return info(`Start za ${s.count}`);
  if (s.time !== null) return info(`Meta: ${s.pos}. miejsce, ${s.time.toFixed(1)} s`);
  if (s.phase === 'results') return info('Koniec wyścigu');
  if (s.jam) return info('Zakłócenia sygnału!');
  info(`${s.pos}. z ${s.of}, okrążenie ${s.lap}/${s.laps}`);
}
const wyslij = m => { if (conn?.open) conn.send(m); };
$('bminus').addEventListener('click', () => wyslij({ t: 'sprzet', k: 'biegminus' })); $('bplus').addEventListener('click', () => wyslij({ t: 'sprzet', k: 'biegplus' }));
const okno = makeGaraz($('garaz'), () => ({ auto: state?.auto ?? 'szybkie', garaz }), q => { if (q.auto) { wyslij({ t: 'auto', k: q.auto }); store.set('auto', q.auto); if (state) state.auto = q.auto; } if (q.garaz) { Object.assign(garaz, czytajGaraz({ ...garaz, ...q.garaz })); store.set('garaz', JSON.stringify(garaz)); wyslij({ t: 'garaz', g: garaz }); } });
// Wszystkie funkcje: pod „Menu” komplet, a najczęstsze zawsze pod ręką
const wykonaj = k => {
  if (k === 'menu') panel.pokaz(true); else if (k === 'garaz') okno.pokaz(true); else if (k === 'mapa') mapa(true); else if (k === 'koniec') koniec();
  else if (k === 'ulica') { $('ulicabox').hidden = false; $('cel').value = ''; $('cel').focus(); } else if (k === 'trasa' || k === 'autopilot' && !state?.nav) { panel.pokaz(false); $('trasabox').hidden = false; $('trasastop').hidden = !state?.nav; $('dokad').value = $('skad').value = ''; $('dokad').focus(); }
  else wyslij({ t: 'sprzet', k });
};
const panel = makePanel($('panel'), () => state && !state.full ? state : null, wykonaj, { dol: [['koniec', 'Zakończ jazdę']] }), szybkie = makeSzybkie($('szybkie'), wykonaj, ['menu', 'mapa', 'lewy', 'awaryjne', 'prawy', 'swiatla', 'klakson']);
const miejsca = ZNAKI.map(m => ({ name: m.name, x: m.x, z: m.z })); podepnij($('cel')); podepnij($('dokad'), miejsca); podepnij($('skad'), miejsca); podepnij($('startadres'));
$('ulicabox').addEventListener('submit', e => { e.preventDefault(); const n = $('cel').value.trim(); if (!n) return $('cel').focus(); wyslij({ t: 'ulica', n }); $('ulicabox').hidden = true; $('cel').blur(); });
$('zamknij').addEventListener('click', () => { $('ulicabox').hidden = true; $('cel').blur(); });
const jedz = a => { const d = $('dokad').value.trim(); if (!d) return $('dokad').focus(); wyslij({ t: 'trasa', z: $('skad').value.trim(), d, a }); $('trasabox').hidden = true; document.activeElement?.blur(); };
$('trasabox').addEventListener('submit', e => { e.preventDefault(); jedz(true); }); $('trasasam').addEventListener('click', () => jedz(false)); $('trasanie').addEventListener('click', () => { $('trasabox').hidden = true; }); $('trasastop').addEventListener('click', () => { wyslij({ t: 'sprzet', k: 'trasastop' }); $('trasabox').hidden = true; });
// Mapa na telefonie: widać auta na żywo, a dotknięcie wybiera cel
let plan = null, celMapy = null;
async function mapa(on) {
  if (!on) { if (plan?.isOpen()) plan.toggle(null, false); return; } if (!state?.poz) return;
  plan ??= await import('./plan.js'); plan.ustawTrase(() => null, (x, z, nazwa) => { if (!state?.free || state.chow) return; celMapy = { x, z, n: nazwa ?? 'Punkt na mapie' }; $('planopis').textContent = `Cel: ${celMapy.n}`; $('plancel').hidden = false; });
  $('plancel').hidden = true; plan.toggle(() => (state?.poz ?? []).map(([x, z, a, color, player]) => ({ x, z, a, color, player })).concat(state?.chow?.s ? [{ x: state.chow.s[0], z: state.chow.s[1], r: state.chow.s[2], strefa: true }, ...state.chow.kola.map(([x, z, r]) => ({ x, z, r }))] : []), true);
}
const naCel = a => { if (celMapy) wyslij({ t: 'trasa', z: '', d: celMapy.n, x: celMapy.x, y: celMapy.z, a }); mapa(false); };
$('planjedz').addEventListener('click', () => naCel(true)); $('plansam').addEventListener('click', () => naCel(false)); $('plannie').addEventListener('click', () => { $('plancel').hidden = true; });
// Ustawienia przed jazdą: to samo, co w menu na dużym ekranie
let opcje = null, pytam = 0; const NAZWY = { track: 'Trasa wyścigu', laps: 'Okrążenia', bots: 'Boty', runda: 'Czas szukania w Chowanym', pogoda: 'Pogoda', pora: 'Pora dnia', place: 'Miejsce startu w jeździe swobodnej i w Chowanym' };
function rysujUst() {
  if ($('ust').hidden) return; const s = state; if (s?.msg) $('startwynik').textContent = s.msg; if (s?.pokojblad) $('kodblad').textContent = s.pokojblad; $('pokojopis').replaceChildren(...(s?.pokoj ? ['Twój pokój: ', Object.assign(document.createElement('b'), { textContent: s.pokoj })] : [])); $('pokojnowy').hidden = $('pokojform').hidden = !!s?.pokoj; $('pokojwyjdz').hidden = !s?.pokoj;
  if (!opcje) { if (performance.now() - pytam > 1200) { pytam = performance.now(); wyslij({ t: 'opcje' }); } return; }
  if (!$('ustlista').children.length) for (const [k, l] of Object.entries(opcje)) { const f = document.createElement('section'), h = document.createElement('h3'), g = document.createElement('div'); h.textContent = NAZWY[k] ?? k; g.className = 'wybory'; for (const [v, n] of l) { const b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.dataset.k = k; b.dataset.v = v; b.addEventListener('click', () => { wyslij({ t: 'ustaw', k, v }); if (state?.ust) state.ust[k] = v; rysujUst(); }); g.append(b); } f.append(h, g); $('ustlista').append(f); }
  for (const b of $('ustlista').querySelectorAll('button')) { b.setAttribute('aria-pressed', String(s?.ust?.[b.dataset.k] === b.dataset.v)); b.disabled = !!s?.load; }
}
$('minigry').addEventListener('click', () => { $('wyborGlowny').hidden = true; $('wyborMini').hidden = false; }); $('miniwstecz').addEventListener('click', () => { $('wyborMini').hidden = true; $('wyborGlowny').hidden = false; });
$('ustbtn').addEventListener('click', () => { $('ust').hidden = false; rysujUst(); }); $('ustkoniec').addEventListener('click', () => { $('ust').hidden = true; }); $('ustgaraz').addEventListener('click', () => okno.pokaz(true));
$('startform').addEventListener('submit', e => { e.preventDefault(); const n = $('startadres').value.trim(); if (!n) return; $('startwynik').textContent = 'Szukam adresu…'; wyslij({ t: 'start0', n }); $('startadres').blur(); });
$('pokojnowy').addEventListener('click', () => wyslij({ t: 'pokoj', co: 'nowy' })); $('pokojwyjdz').addEventListener('click', () => wyslij({ t: 'pokoj', co: 'wyjdz' })); $('pokojform').addEventListener('submit', e => { e.preventDefault(); const kod = czytajKod($('pokojkod').value); $('kodblad').textContent = kod ? '' : 'Kod ma 6 liter i cyfr.'; if (!kod) return; wyslij({ t: 'pokoj', kod }); $('pokojkod').blur(); });
for (const m of ['swobodna', 'wyscig', 'chowany']) $(m).addEventListener('click', () => { note = ''; chce = { m, until: performance.now() + 15000 }; conn?.open && conn.send({ t: 'start', m }); info('Startuję…'); });
for (const g of ['wyscig', 'chowany']) $(`rank${g}`).addEventListener('click', () => { note = ''; chce = null; wyslij({ t: 'ranking', g }); }); $('rankstop').addEventListener('click', () => wyslij({ t: 'ranking', g: null }));
// Koniec jazdy dotyczy wszystkich graczy, więc trzeba stuknąć dwa razy
let sureEnd = 0;
function sure(on) { clearTimeout(sureEnd); sureEnd = on ? setTimeout(() => sure(false), 3000) : 0; $('panel').querySelector('.pkoniec').textContent = on ? 'Na pewno? Dotknij jeszcze raz' : 'Zakończ jazdę'; }
function koniec() { if (!sureEnd) return sure(true); sure(false); panel.pokaz(false); wyslij({ t: 'koniec' }); }

/* ---------- sterowanie ---------- */

function setSteer(v) {
  input.steer = v;
  $('gauge').firstElementChild.style.left = `calc(${50 + v * 50}% - ${22 + v * 22}px)`;
  $('steer').firstElementChild.style.left = `calc(${50 + v * 50}% - ${42 + v * 42}px)`;
}

for (const key of ['gas', 'brake', 'use', 'drift']) {
  const el = $(key), fingers = new Set();
  const set = () => { input[key] = fingers.size > 0; el.classList.toggle('on', input[key]); };
  el.addEventListener('pointerdown', e => { e.preventDefault(); el.setPointerCapture(e.pointerId); fingers.add(e.pointerId); set(); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, e => { fingers.delete(e.pointerId); set(); });
}

{
  const el = $('steer');
  let finger = null;
  const move = e => {
    const r = el.getBoundingClientRect(), v = ((e.clientX - r.left) / r.width - 0.5) * 2 / 0.75;
    setSteer(Math.abs(v) < 0.08 ? 0 : Math.max(-1, Math.min(1, v)));
  };
  el.addEventListener('pointerdown', e => { if (finger !== null) return; e.preventDefault(); finger = e.pointerId; el.setPointerCapture(finger); move(e); });
  el.addEventListener('pointermove', e => { if (e.pointerId === finger) move(e); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, e => { if (e.pointerId === finger) { finger = null; setSteer(0); } });
}

// Robot: gałka, rozglądanie i przyciski; przesuwając palec z przycisku lasera też się celuje
const puscGalke = makeGalka($('rgalka'), (x, y) => { input.mx = x; input.my = y; $('rgalka').firstElementChild.style.transform = `translate(${x * 58}px, ${-y * 58}px)`; });
makePatrz($('rpatrz'), input); makePatrz($('rlaser'), input); makePatrz($('dronpatrz'), input); makePatrz($('pstrzal'), input);
for (const [id, k] of [['rcios', 'cios'], ['rlaser', 'laser'], ['rauto', 'robot'], ['mrobot', 'robot'], ['mpiesc', 'cios'], ['mkamuf', 'kamuflaz'], ['pstrzal', 'strzal'], ['ppojazd', 'nastepne']]) $(id).addEventListener('pointerdown', e => { e.preventDefault(); $(id).classList.add('on'); wyslij({ t: 'sprzet', k }); navigator.vibrate?.(20); });
for (const id of ['rcios', 'rlaser', 'rauto', 'mrobot', 'mpiesc', 'mkamuf', 'pstrzal', 'ppojazd']) for (const ev of ['pointerup', 'pointercancel']) $(id).addEventListener(ev, () => $(id).classList.remove('on'));
for (const [ev, on] of [['pointerdown', true], ['pointerup', false], ['pointercancel', false]]) $('rskok').addEventListener(ev, e => { e.preventDefault(); if (on) $('rskok').setPointerCapture(e.pointerId); input.use = on; $('rskok').classList.toggle('on', on); });

// Strzałki i spacja (moc), żeby dało się grać także z komputera
const keys = new Set();
const onKey = down => e => {
  if (document.body.dataset.view !== 'pad' || (down ? ['ulicabox', 'trasabox', 'garaz', 'panel', 'ust', 'planbox'].some(k => !$(k).hidden) : !keys.has(e.key)) || !(e.key.startsWith('Arrow') || e.key === ' ')) return;
  e.preventDefault();
  down ? keys.add(e.key) : keys.delete(e.key);
  input.gas = keys.has('ArrowUp'); input.brake = keys.has('ArrowDown'); input.use = keys.has(' ');
  setSteer(keys.has('ArrowRight') - keys.has('ArrowLeft')); input.mx = input.steer; input.my = input.gas - input.brake;
};
addEventListener('keydown', onKey(true));
addEventListener('keyup', onKey(false));

addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { input.gas = input.brake = input.use = input.drift = false; puscGalke(); keys.clear(); }
  else if (playing) keepAwake();
});
addEventListener('pagehide', () => conn?.open && conn.send({ t: 'bye' }));
