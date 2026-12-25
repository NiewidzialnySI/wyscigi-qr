// Dźwięki. Wolne obroty silnika to nagranie prawdziwego auta (CC0), reszta powstaje raz, przy starcie, z modeli zjawisk:
// impulsów spalania, tarcia gumy, drgań blachy i szumu powietrza.
import { BIEGI } from './auta.js';
import { BRZMIENIA, brzmienie, obrotyPetli, peak, silnik } from './silniki.js';
let ac, master, buf = null, recorded = null; const engines = new Map();
export let muted = false;
const VOL = 0.8, TAU = Math.PI * 2;

/* ---------- bufory ---------- */
function fill(sec, fn) { const b = ac.createBuffer(1, Math.round(sec * ac.sampleRate), ac.sampleRate), d = b.getChannelData(0); fn(d, ac.sampleRate); let m = 1e-6; for (const v of d) m = Math.max(m, Math.abs(v)); for (let i = 0; i < d.length; i++) d[i] *= 0.9 / m; return b; }
/** Skleja koniec z początkiem, żeby pętla nie stukała. */
function loop(sec, fn, fade = 0.12) {
  const n = Math.round(sec * ac.sampleRate), f = Math.round(fade * ac.sampleRate), tmp = new Float32Array(n + f); fn(tmp, ac.sampleRate);
  return fill(sec, d => { for (let i = 0; i < n; i++) { const k = i < f ? i / f : 1; d[i] = tmp[i] * Math.sqrt(k) + (i < f ? tmp[n + i] * Math.sqrt(1 - k) : 0); } });
}
function squeal(d, sr) { // opony w poślizgu: szorowanie gumy o asfalt z ledwo słyszalnym tonem, bez świdrującego pisku
  let ph = 0, drift = 0, amp = 1; const air = peak(1500, 0.7, sr), rub = peak(520, 0.8, sr);
  for (let i = 0; i < d.length; i++) { if (i % 64 === 0) { drift = drift * 0.985 + (Math.random() - 0.5) * 14; amp += ((0.55 + Math.random() * 0.9) - amp) * 0.12; } ph += TAU * (470 + drift * 2) / sr; const n = Math.random() * 2 - 1; d[i] = amp * (Math.sin(ph) * 0.09 + Math.sin(ph * 2.01) * 0.03) + rub(n) * 0.9 + air(n) * 0.22; }
}
function air(d) { let a = 0, b = 0; for (let i = 0; i < d.length; i++) { const n = Math.random() * 2 - 1; a += (n - a) * 0.03; b += (n - b) * 0.25; d[i] = a * 3 + b * 0.25; } }
const crash = (sec, modes, thump, grit) => fill(sec, (d, sr) => { // uderzenie: głuche łupnięcie, blacha i drobne okruchy
  const lp = peak(260, 0.7, sr), hp = peak(2600, 0.8, sr);
  for (let i = 0; i < d.length; i++) { const t = i / sr, n = Math.random() * 2 - 1; let s = lp(n) * Math.exp(-t * 26) * 2.2 + Math.sin(TAU * (thump + 60 * Math.exp(-t * 40)) * t) * Math.exp(-t * 18) * 0.9 + hp(n) * Math.exp(-t * 34) * 0.9; for (const [f, k, g] of modes) s += Math.sin(TAU * f * t + f) * Math.exp(-t * k) * g; if (t > 0.05 && Math.random() < grit * Math.exp(-t * 7)) s += (Math.random() - 0.5) * 1.4; d[i] = Math.tanh(s); }
});
const blast = () => fill(1.9, (d, sr) => { let a = 0, b = 0; for (let i = 0; i < d.length; i++) { const t = i / sr, n = Math.random() * 2 - 1, k = 0.02 + 0.5 * Math.exp(-t * 16); a += (n - a) * k; b += (a - b) * 0.35; d[i] = Math.tanh((b * 5 * Math.exp(-t * 2.6) + Math.sin(TAU * (38 * t + 5 * (1 - Math.exp(-t * 14)))) * Math.exp(-t * 4) * 1.3 + n * Math.exp(-t * 70)) * 1.6); } });
const splash = () => fill(1.3, (d, sr) => { const p = [600, 1300, 2700].map(f => peak(f, 0.8, sr)); for (let i = 0; i < d.length; i++) { const t = i / sr, n = Math.random() * 2 - 1; d[i] = (p[0](n) * Math.exp(-t * 5) * 1.6 + p[1](n) * Math.exp(-t * 3.2) + p[2](n) * t * 5 * Math.exp(-t * 4.5)) * (1 - Math.exp(-t * 90)); } });

export function build(ctx) { // osobno, żeby dało się policzyć próbkę bez głośników
  ac = ctx; master = ac.createDynamicsCompressor(); Object.assign(master.threshold, { value: -16 }); master.ratio.value = 5; master.attack.value = 0.004; master.release.value = 0.18;
  const g = ac.createGain(); g.gain.value = muted ? 0 : VOL; const lagodnie = ac.createBiquadFilter(); lagodnie.type = 'highshelf'; lagodnie.frequency.value = 2600; lagodnie.gain.value = -9; const tlum = master.tlum = ac.createBiquadFilter(); tlum.frequency.value = 20000; master.connect(lagodnie).connect(tlum).connect(g).connect(ac.destination); master.out = g; // ucho męczy się głównie wysokimi tonami
  buf = { squeal: loop(1.7, squeal), air: loop(2, air), hit: crash(0.55, [[410, 22, 0.3], [673, 26, 0.24], [1190, 32, 0.16], [1840, 40, 0.1]], 75, 0.02), scrape: crash(0.32, [[520, 30, 0.2], [930, 36, 0.12]], 95, 0.01), thud: crash(0.35, [[180, 24, 0.3]], 52, 0), blast: blast(), splash: splash() };
}
/** Nagranie zapętlone z zakładką, żeby jego krótkość nie biła po uszach. */
export async function record(url = new URL('../dzwieki/silnik.wav', import.meta.url)) {
  const r = await fetch(url); if (!r.ok) throw new Error(`Dźwięk: ${r.status}`);
  const src = (await ac.decodeAudioData(await r.arrayBuffer())).getChannelData(0); recorded = loop(src.length / ac.sampleRate - 0.13, d => { for (let i = 0; i < d.length; i++) d[i] = src[i % src.length]; });
}
export function unlock() { if (!ac) { build(new AudioContext()); record().catch(e => console.warn(e)); } ac.resume(); }
export function setMuted(v) { muted = v; if (master) master.out.gain.setTargetAtTime(v ? 0 : VOL, ac.currentTime, 0.02); }
const ready = () => buf && !muted && (ac.state === 'running' || ac instanceof OfflineAudioContext);

/* ---------- krótkie dźwięki ---------- */
const ostatnio = new Map(), PRZERWA = { hit: 0.12, scrape: 0.28, thud: 0.07, squeal: 0.4 }; // ocieranie o mur nie strzela jak karabin
function play(name, { vol = 1, rate = 1, at = 0, low = 0 } = {}) {
  if (!ready()) return; if (!at) { if (ac.currentTime - (ostatnio.get(name) ?? -9) < (PRZERWA[name] ?? 0)) return; ostatnio.set(name, ac.currentTime); } const t = ac.currentTime + at, s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf[name]; s.playbackRate.value = rate * (0.93 + Math.random() * 0.14); g.gain.value = vol;
  if (low) { const f = ac.createBiquadFilter(); f.frequency.value = low; s.connect(f).connect(g); } else s.connect(g); g.connect(master); s.start(t);
}
function note(f0, dur, { vol = 0.16, at = 0, to = f0 } = {}) { // miękki ton z dwiema harmonicznymi
  if (!ready()) return; const t = ac.currentTime + at, g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); g.connect(master);
  for (const [k, a] of [[1, 1], [2, 0.28], [3, 0.08]]) { const o = ac.createOscillator(), v = ac.createGain(); v.gain.value = a; o.frequency.setValueAtTime(f0 * k, t); if (to !== f0) o.frequency.exponentialRampToValueAtTime(to * k, t + dur); o.connect(v).connect(g); o.start(t); o.stop(t + dur + 0.02); }
}
function rush(f0, f1, dur, vol, q = 0.8) { // podmuch: narasta i opada
  if (!ready()) return; const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = buf.air; s.loop = true; s.playbackRate.value = 1.6; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0008, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.22); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); s.connect(f).connect(g).connect(master); s.start(t, Math.random()); s.stop(t + dur + 0.02);
}
export const sfx = {
  beep: () => note(523, 0.3, { vol: 0.2 }), go: () => { note(1047, 0.7, { vol: 0.2 }); note(784, 0.7, { vol: 0.12 }); },
  pickup: () => [784, 1175].forEach((f, i) => note(f, 0.22, { vol: 0.12, at: i * 0.07 })),
  wings: on => { rush(on ? 500 : 1800, on ? 2200 : 400, 0.35, 1.2); play('thud', { vol: 0.16, rate: 1.6 }); },
  turbo: () => { rush(180, 1100, 0.9, 0.8, 0.5); play('thud', { vol: 0.22, rate: 0.7 }); }, rakieta: () => { play('blast', { vol: 0.35, rate: 1.7 }); rush(1300, 300, 0.9, 0.8); },
  olej: () => play('splash', { vol: 0.35, rate: 0.6, low: 900 }), tarcza: () => { note(392, 0.7, { vol: 0.1 }); note(588, 0.7, { vol: 0.08, at: 0.05 }); },
  emp: () => { rush(3800, 180, 0.9, 1.3, 3); note(320, 0.8, { to: 45, vol: 0.2 }); }, boom: () => play('blast', { vol: 1 }), fall: () => play('splash', { vol: 0.8 }), plusk: p => play('splash', { vol: Math.min(0.9, 0.2 + p * 0.022), rate: 1.15 - Math.min(0.35, p * 0.01) }), spin: () => play('squeal', { vol: 0.18, rate: 0.9, low: 1600 }),
  block: () => play('hit', { vol: 0.35, rate: 1.5 }), bump: p => p > 2.5 && play(p > 16 ? 'hit' : 'scrape', { low: 1400 + p * 60, vol: Math.min(0.55, 0.05 + p * 0.016), rate: 1.12 - Math.min(0.3, p * 0.008) }),
  crash: p => { play('hit', { vol: Math.min(1, 0.3 + p * 0.016), rate: 0.95 - Math.min(0.3, p * 0.006) }); if (p > 22) play('blast', { vol: Math.min(0.35, p * 0.006), rate: 2.2 }); },
  smash: p => play('hit', { vol: Math.min(0.8, 0.2 + p * 0.012), rate: 1.35 }), klakson: id => { const [a, b, t] = { straz: [435, 580, 1.1], karetka: [466, 622, 1], policja: [494, 659, 0.9], ciezarowka: [155, 196, 0.9], traktor: [220, 277, 0.6], dostawczak: [330, 415, 0.5], monster: [175, 220, 0.9], rc: [990, 1245, 0.25], samolot: [280, 350, 0.6] }[id] ?? [392, 494, 0.5]; note(a, t, { vol: 0.13 }); note(b, t, { vol: 0.12, at: ['straz', 'karetka', 'policja'].includes(id) ? t * 0.5 : 0 }); }, horn: () => { note(415, 0.45, { vol: 0.09 }); note(523, 0.45, { vol: 0.08 }); },
  drzwi: on => play('thud', { vol: 0.22, rate: on ? 1.9 : 1.35 }), klik: () => note(1320, 0.06, { vol: 0.07 }),
  zmiana: () => { for (let i = 0; i < 6; i++) note(150 + i * 70, 0.13, { vol: 0.09, at: i * 0.13, to: 90 + i * 40 }); rush(300, 2600, 0.9, 1.1, 3); play('hit', { vol: 0.4, rate: 0.6 }); },
  bieg: gora => { play('thud', { vol: 0.2, rate: gora ? 2.1 : 1.7 }); note(gora ? 210 : 150, 0.07, { vol: 0.05 }); }, tik: on => note(on ? 820 : 640, 0.03, { vol: 0.022 }),
  cios: () => { rush(700, 200, 0.22, 1.2); play('hit', { vol: 0.5, rate: 0.75, at: 0.1 }); }, laser: () => { note(1500, 1.6, { to: 240, vol: 0.09 }); note(96, 1.6, { to: 70, vol: 0.16 }); rush(3200, 1400, 1.5, 0.9, 5); },
  piesc: () => { rush(900, 260, 0.18, 1.2); play('thud', { vol: 0.5, rate: 0.8 }); play('hit', { vol: 0.35, rate: 1.1, at: 0.08 }); }, grzmot: () => { play('blast', { vol: 0.75, rate: 0.7 }); play('thud', { vol: 0.8, rate: 0.5 }); },
  kamuflaz: on => { rush(on ? 2600 : 700, on ? 500 : 2600, 0.6, 1.4, 4); note(on ? 660 : 440, 0.35, { to: on ? 440 : 660, vol: 0.06 }); },
  woda: (k = 1) => rush(2400, 900, 1.6, 0.9 * k, 0.6), siatka: (k = 1) => { rush(600, 2200, 0.2, 1 * k); play('thud', { vol: 0.35 * k, rate: 1.5 }); }, dzialko: (k = 1) => { play('hit', { vol: 0.28 * k, rate: 1.7 }); note(240, 0.12, { vol: 0.1 * k, to: 90 }); },
  pik: () => note(1760, 0.07, { vol: 0.07 }), odzew: k => { note(1175, 0.12, { vol: 0.16 * k }); note(1568, 0.2, { vol: 0.16 * k, at: 0.14 }); }, syrena: vol => { note(494, 0.62, { vol, to: 659 }); note(659, 0.6, { vol, at: 0.62, to: 494 }); }, zlapany: () => [784, 988, 1319].forEach((f, i) => note(f, 0.3, { vol: 0.14, at: i * 0.09 })),
  mur: p => play('hit', { vol: Math.min(0.7, 0.2 + p * 0.006), rate: 0.7 }), zawal: () => { play('blast', { vol: 1, rate: 0.55 }); play('blast', { vol: 0.7, rate: 0.8, at: 0.35 }); play('splash', { vol: 0.8, rate: 0.35, low: 500, at: 0.5 }); for (let i = 0; i < 6; i++) play('hit', { vol: 0.4, rate: 0.5 + i * 0.05, at: 0.2 + i * 0.22 }); },
  land: p => play('thud', { vol: Math.min(0.7, 0.1 + p * 0.03) }), finish: () => [523, 659, 784, 1047].forEach((f, i) => note(f, i === 3 ? 0.8 : 0.3, { vol: 0.15, at: i * 0.13 })),
};

const petle = new Map(); // pętla silnika powstaje przy pierwszym użyciu danego auta
const petla = id => { if (!petle.has(id)) petle.set(id, loop(1.6, (d, sr) => silnik(d, sr, BRZMIENIA[id]))); return petle.get(id); };

/* ---------- silnik, opony i pęd powietrza: jeden zestaw na gracza ---------- */
const SPOKOJ = BIEGI.slice(1, 6).map(k => k / 1.8), WYSCIG = [13, 24, 36, 48, 80]; // najwyższa prędkość biegu: jazda swobodna i małe auta w wyścigu
function rig(id) {
  const b = BRZMIENIA[id];
  const src = (b, t) => { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g); s.start(0, Math.random() * b.duration); return { s, g, t }; };
  const e = { id, b, motor: src(petla(id)), idle: b.nagranie && recorded && src(recorded), gwizd: b.turbo ? ac.createOscillator() : null, gwizdG: ac.createGain(), tyre: src(buf.squeal), wind: src(buf.air), tone: ac.createBiquadFilter(), guma: ac.createBiquadFilter(), out: ac.createGain(), gear: 0, rpm: 900, load: 0, cut: 0, v: 0, at: ac.currentTime };
  e.tone.type = 'lowpass'; e.tone.Q.value = 0.6; e.out.gain.value = 0; e.motor.g.connect(e.tone); e.idle?.g.connect(e.tone); e.tone.connect(e.out); e.guma.type = 'lowpass'; e.guma.frequency.value = 1500; e.tyre.g.connect(e.guma).connect(e.out); e.wind.g.connect(e.out); e.gwizdG.gain.value = 0; if (e.gwizd) { e.gwizd.frequency.value = 900; e.gwizd.connect(e.gwizdG).connect(e.out); e.gwizd.start(); } e.out.connect(master);
  return e;
}
/** Strzał z wydechu. */
const strzal = (share, at = 0) => play('thud', { vol: 0.09 * share, rate: 1.5 + Math.random() * 0.5, at: at + 0.001 });
/** c: auto z fizyki (speed, slip, gas, boost, air, spin); auto: który model, bo każdy brzmi inaczej. */
export function engine(key, c, on, share = 1, auto = 'sedan') {
  if (!buf) return; let e = engines.get(key); const id = on ? brzmienie(auto, c.robot) : e?.id;
  if (e && (e.id !== id || (e.b.nagranie && !e.idle && recorded))) { e.out.disconnect(); for (const k of ['motor', 'tyre', 'wind']) e[k].s.stop(); e.idle?.s.stop(); e.gwizd?.stop(); engines.delete(key); e = null; }
  if (!e) { if (!on) return; engines.set(key, e = rig(id)); }
  const t = ac.currentTime, dt = Math.min(0.1, Math.max(0, t - e.at)); e.at = t; const set = (p, v, k = 0.04) => p.setTargetAtTime(v, t, k);
  if (!on) { set(e.out.gain, 0, 0.12); return; }
  const B = e.b, GEARS = c.bieg !== undefined ? SPOKOJ : WYSCIG, TOP = c.bieg ? Math.min(4, c.bieg - 1) : 4; if (e.gear > TOP) e.gear = TOP;
  const v = Math.abs(c.speed), gas = c.gas || c.boost > 0 ? 1 : 0, byl = e.byl ?? 0, jalowe = B.jalowe ?? 900; e.byl = gas; e.cut = Math.max(0, e.cut - dt);
  let want;
  if (B.typ) want = B.typ === 'prad' ? Math.max(jalowe, B.max * Math.min(1.1, v / (c.robot ? 45 : 110)) + (gas ? B.max * 0.05 : 0)) : jalowe + (B.max - jalowe) * Math.min(1, gas * 0.7 + v / 170 * 0.35 + (c.air ? 0.12 : 0)); // prąd i śmigła: bez biegów
  else {
    if (v > GEARS[e.gear] && e.gear < TOP && !c.air) { e.gear++; e.cut = 0.16; if (B.turbo && share > 0.4) rush(1500, 600, 0.25, 0.05 * B.turbo, 1); if (B.strzal && Math.random() < B.strzal) strzal(share); } else if (e.gear && v < GEARS[e.gear - 1] * 0.72) e.gear--;
    const lo = e.gear ? jalowe + (B.max - jalowe) * 0.26 : jalowe, rev = lo + (B.max - lo) * Math.min(1.08, e.gear ? (v - GEARS[e.gear - 1] * 0.72) / (GEARS[e.gear] - GEARS[e.gear - 1] * 0.72) : v / GEARS[0]);
    want = Math.max(jalowe, c.air && gas ? B.max * 1.03 : v < 2 && gas ? jalowe + (B.max - jalowe) * 0.4 : rev); if (B.strzal && byl && !gas && e.rpm > B.max * 0.6) for (let i = 0; i < 3; i++) if (Math.random() < B.strzal) strzal(share, 0.05 + i * 0.09 + Math.random() * 0.05);
  }
  e.rpm += (want - e.rpm) * Math.min(1, dt * (e.cut ? 14 : 9));
  const pcha = Math.min(1, Math.max(0, (v - (e.v ?? v)) / Math.max(dt, 0.004) / 12)); e.v = v; e.pcha = (e.pcha ?? 1) + (pcha - (e.pcha ?? 1)) * Math.min(1, dt * 2.5); /* równa jazda jest cicha, silnik odzywa się przy przyspieszaniu */ e.load += ((e.cut ? 0.1 : gas * (0.3 + 0.7 * e.pcha)) - e.load) * Math.min(1, dt * 7);
  const u = Math.min(1, e.rpm / B.max), mix = Math.max(0, Math.min(1, (e.rpm - 1300) / 1500)), wob = 1 + Math.sin(t * 9.1) * 0.004 + Math.sin(t * 23.7) * 0.003, G = B.glos ?? 1, cicho = B.typ === 'prad' ? Math.min(1, e.rpm / (B.max * 0.08)) : 1;
  set(e.motor.s.playbackRate, Math.max(0.02, (e.rpm / obrotyPetli(B)) ** 0.85) * wob); set(e.motor.g.gain, (e.idle ? Math.sqrt(mix) : 1) * (0.15 + e.load * 0.25) * G * cicho, 0.09); set(e.tone.frequency, B.typ ? 700 + u * 900 + e.load * 700 : (340 + u * 420 + e.load * (420 + u * 900)) * (0.6 + 0.4 * (B.rura ?? 1)), 0.09);
  if (e.idle) { set(e.idle.s.playbackRate, e.rpm / 1284 * wob); set(e.idle.g.gain, Math.sqrt(1 - mix) * (0.3 + e.load * 0.2)); }
  if (e.gwizd) { set(e.gwizd.frequency, 700 + u * 1300, 0.2); set(e.gwizdG.gain, 0.005 * B.turbo * e.load * u, 0.2); }
  const skid = c.air ? 0 : Math.min(1, Math.max(0, (Math.max(c.slip, c.spin > 0 ? 14 : 0, c.burn > 0.1 ? 19 : 0) - 8) / 16)); set(e.tyre.g.gain, skid * 0.2 * (c.trzyma ?? 1) ** 1.6, 0.12); set(e.tyre.s.playbackRate, 0.86 + Math.min(0.3, v * 0.004));
  set(e.wind.g.gain, Math.min(0.2, (v / 74) ** 2 * 0.15) * (c.air ? 1.3 : 1), 0.1); set(e.wind.s.playbackRate, 0.7 + v * 0.012);
  set(e.out.gain, 0.62 * share, 0.08);
}
let pod = false;
/** Pod wodą wszystko słychać głucho. */
export function podWoda(on) { if (!master || on === pod) return; pod = on; master.tlum.frequency.setTargetAtTime(on ? 420 : 20000, ac.currentTime, on ? 0.05 : 0.12); }
let ulewa = null;
/** Szum deszczu, dopóki pada. */
export function deszcz(on) {
  if (!buf || (!ulewa && !on)) return; if (!ulewa) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = buf.air; s.loop = true; s.playbackRate.value = 1.9; f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.4; g.gain.value = 0; s.connect(f).connect(g).connect(master); s.start(); ulewa = { g, on: false }; }
  if (ulewa.on !== on) { ulewa.on = on; ulewa.g.gain.setTargetAtTime(on ? 0.12 : 0, ac.currentTime, 0.8); }
}
export const quiet = () => engines.forEach((_, k) => engine(k, null, false));
