import { AUTA } from './auta.js';
import { tiltSteer } from './tilt.js';
import { polacz } from './lacze.js';
import { loadUlice } from './teleport.js';
import { DOMYSLNY, czytajGaraz } from './garaz.js';
import { makeGaraz } from './garaz-ui.js';
import { ZNAKI } from './znaki.js';

const $ = id => document.getElementById(id);
const code = location.hash.slice(1).toLowerCase().replace(/[^a-z0-9]/g, '');
const store = { // localStorage bywa zablokowany w trybie prywatnym
  get: k => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* trudno */ } },
};
const randomId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
// Osobne ID na kartę: po odświeżeniu wracasz do swojego auta, a dwie karty to dwóch graczy.
const id = (() => { try { return sessionStorage.padId ||= randomId(); } catch { return randomId(); } })();

const input = { steer: 0, gas: false, brake: false, use: false };
const garaz = (() => { try { return czytajGaraz(JSON.parse(store.get('garaz') ?? '{}')); } catch { return { ...DOMYSLNY }; } })();
let mode = 'tilt', conn = null, peer = null, seq = 0, stateSeq = -1, lastState = 0, state = null, playing = false, connecting = false, attempt = 0;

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
  if (msg.t !== 'st' || msg.n <= stateSeq) return;
  stateSeq = msg.n;
  const before = state;
  state = msg;
  if (before?.phase === 'count' && msg.phase === 'race') navigator.vibrate?.(180);
  if (msg.hit && !before?.hit) navigator.vibrate?.([120, 50, 200]);
  else if (msg.jam && !before?.jam) navigator.vibrate?.([40, 40, 40, 40, 40]);
  else if (msg.power && !before?.power) navigator.vibrate?.(45);
  $('use').textContent = msg.powerName ?? 'Moc'; $('use').dataset.p = msg.power ?? ''; $('use').classList.toggle('empty', !msg.power);
  { const t = msg.fly ? 'W dół' : msg.wings ? 'Złóż' : 'Hamulec'; if ($('brake').textContent !== t) $('brake').textContent = t; }
  if (msg.phase === 'race') note = '';
  document.documentElement.style.setProperty('--me', msg.color);
  $('who').textContent = msg.name;
  paint();
  if (chce && (performance.now() > chce.until || msg.phase === 'count' || msg.phase === 'race')) chce = null;
  if (chce && !msg.load && conn?.open) conn.send({ t: 'start', m: chce.m }); // dotknięcie z chwili zerwanego łącza nie przepada
}
let chce = null;

function sendInput() {
  if (!conn?.open || !state || state.full) return;
  // Poza wyścigiem wystarczy podtrzymywać obecność.
  if (state.phase !== 'race' && state.phase !== 'count' && seq++ % 10) return;
  conn.send({ t: 'in', n: seq++, s: Math.round(input.steer * 100) / 100, g: input.gas ? 1 : 0, b: input.brake ? 1 : 0, u: input.use ? 1 : 0 });
}

/* ---------- widok ---------- */

const info = text => { if ($('info').textContent !== text) $('info').textContent = text; };
function paint() {
  const s = state;
  if (!s || s.full) return;
  $('auto').hidden = !s.free && s.phase !== 'lobby'; if (s.auto && document.activeElement !== $('auto')) $('auto').value = s.auto;
  $('gdzie').hidden = !(s.free && s.phase === 'race' && !s.waiting);
  $('wiecej').hidden = s.phase !== 'race' || s.waiting; if ($('wiecej').hidden) $('wiecejbox').hidden = true;
  { const jade = s.free && s.phase === 'race' && !s.waiting; $('trasa').hidden = !jade; for (const k of ['bminus', 'bplus']) $(k).hidden = !jade || !!s.fly; $('bieg').hidden = !jade || !!s.fly || !!s.rob; $('bieg').textContent = s.bieg || 'A'; $('bminus').textContent = s.rob ? 'Cios' : '−'; $('bplus').textContent = s.rob ? 'Laser' : '+'; }
  const menu = s.phase === 'lobby' || s.phase === 'results'; $('wybor').hidden = !menu;
  for (const k of ['swobodna', 'wyscig']) $(k).disabled = !!s.load;
  $('koniec').hidden = !(s.free && s.phase === 'race'); if ($('koniec').hidden) sure(false);
  if (s.load) return info('Wczytuję Bydgoszcz…');
  if (note && s.phase !== 'race') return info(note);
  if (s.free && s.phase === 'race' && !s.waiting) return info(s.msg || (s.nav ? `${s.nav.za > 900 ? `${(s.nav.za / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(s.nav.za / 10) * 10} m`}: ${s.nav.t}${s.nav.u ? `, ${s.nav.u}` : ''}` : s.street) || 'Bydgoszcz');
  if (s.waiting) return info(s.phase === 'results' ? 'Możesz zacząć nowy wyścig' : 'Wyścig trwa, zagrasz w następnym');
  if (s.phase === 'lobby') return info('Wybierz, co robimy');
  if (s.phase === 'count') return info(`Start za ${s.count}`);
  if (s.time !== null) return info(`Meta: ${s.pos}. miejsce, ${s.time.toFixed(1)} s`);
  if (s.phase === 'results') return info('Koniec wyścigu');
  if (s.jam) return info('Zakłócenia sygnału!');
  info(`${s.pos}. z ${s.of}, okrążenie ${s.lap}/${s.laps}`);
}
$('auto').append(...AUTA.map(a => new Option(`${a.name}, ${a.kmh} km/h`, a.id)));
$('auto').addEventListener('change', () => { conn?.open && conn.send({ t: 'auto', k: $('auto').value }); $('auto').blur(); });
$('gdzie').addEventListener('click', () => { $('ulicabox').hidden = false; $('cel').value = ''; $('cel').focus(); loadUlice().then(l => { if (!$('ulice').children.length) $('ulice').append(...l.map(n => new Option('', n))); }).catch(e => console.warn(e)); });
$('ulicabox').addEventListener('submit', e => { e.preventDefault(); const n = $('cel').value.trim(); if (n && conn?.open) conn.send({ t: 'ulica', n }); $('ulicabox').hidden = true; $('cel').blur(); });
$('wiecej').addEventListener('click', () => { $('wiecejbox').hidden = !$('wiecejbox').hidden; });
for (const b of document.querySelectorAll('[data-k]')) b.addEventListener('click', () => { conn?.open && conn.send({ t: 'sprzet', k: b.dataset.k }); });
const wyslij = m => { if (conn?.open) conn.send(m); };
$('bminus').addEventListener('click', () => wyslij({ t: 'sprzet', k: state?.rob ? 'cios' : 'biegminus' })); $('bplus').addEventListener('click', () => wyslij({ t: 'sprzet', k: state?.rob ? 'laser' : 'biegplus' }));
const okno = makeGaraz($('garaz'), () => ({ auto: state?.auto ?? 'szybkie', garaz }), q => { if (q.auto) { wyslij({ t: 'auto', k: q.auto }); if (state) state.auto = q.auto; } if (q.garaz) { Object.assign(garaz, czytajGaraz({ ...garaz, ...q.garaz })); store.set('garaz', JSON.stringify(garaz)); wyslij({ t: 'garaz', g: garaz }); } });
$('garazbtn').addEventListener('click', () => { $('wiecejbox').hidden = true; okno.pokaz(true); });
$('trasa').addEventListener('click', () => { $('trasabox').hidden = false; $('dokad').value = $('skad').value = ''; loadUlice().catch(() => []).then(l => { if (!$('miejsca').children.length) $('miejsca').append(...ZNAKI.map(m => new Option('', m.name)), ...l.map(n => new Option('', n))); }); });
const jedz = a => { const d = $('dokad').value.trim(); if (!d) return $('dokad').focus(); wyslij({ t: 'trasa', z: $('skad').value.trim(), d, a }); $('trasabox').hidden = true; document.activeElement?.blur(); };
$('trasabox').addEventListener('submit', e => { e.preventDefault(); jedz(true); }); $('trasasam').addEventListener('click', () => jedz(false)); $('trasanie').addEventListener('click', () => { $('trasabox').hidden = true; }); $('trasastop').addEventListener('click', () => { wyslij({ t: 'sprzet', k: 'trasastop' }); $('trasabox').hidden = true; });
$('zamknij').addEventListener('click', () => { $('ulicabox').hidden = true; $('cel').blur(); });
for (const m of ['swobodna', 'wyscig']) $(m).addEventListener('click', () => { note = ''; chce = { m, until: performance.now() + 15000 }; conn?.open && conn.send({ t: 'start', m }); info('Startuję…'); });
// Koniec jazdy dotyczy wszystkich graczy, więc trzeba stuknąć dwa razy
let sureEnd = 0;
function sure(on) { clearTimeout(sureEnd); sureEnd = on ? setTimeout(() => sure(false), 3000) : 0; $('koniec').textContent = on ? 'Na pewno?' : 'Zakończ'; }
$('koniec').addEventListener('click', () => { if (!sureEnd) return sure(true); sure(false); conn?.open && conn.send({ t: 'koniec' }); });

/* ---------- sterowanie ---------- */

function setSteer(v) {
  input.steer = v;
  $('gauge').firstElementChild.style.left = `calc(${50 + v * 50}% - ${22 + v * 22}px)`;
  $('steer').firstElementChild.style.left = `calc(${50 + v * 50}% - ${42 + v * 42}px)`;
}

for (const key of ['gas', 'brake', 'use']) {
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

// Strzałki i spacja (moc), żeby dało się grać także z komputera
const keys = new Set();
const onKey = down => e => {
  if (document.body.dataset.view !== 'pad' || !$('ulicabox').hidden || !$('trasabox').hidden || !$('garaz').hidden || !(e.key.startsWith('Arrow') || e.key === ' ')) return;
  e.preventDefault();
  down ? keys.add(e.key) : keys.delete(e.key);
  input.gas = keys.has('ArrowUp'); input.brake = keys.has('ArrowDown'); input.use = keys.has(' ');
  setSteer(keys.has('ArrowRight') - keys.has('ArrowLeft'));
};
addEventListener('keydown', onKey(true));
addEventListener('keyup', onKey(false));

addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { input.gas = input.brake = input.use = false; keys.clear(); }
  else if (playing) keepAwake();
});
addEventListener('pagehide', () => conn?.open && conn.send({ t: 'bye' }));
