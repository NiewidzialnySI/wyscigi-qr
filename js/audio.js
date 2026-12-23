// Dźwięki. Wolne obroty silnika to nagranie prawdziwego auta (CC0), reszta powstaje raz, przy starcie, z modeli zjawisk:
// impulsów spalania, tarcia gumy, drgań blachy i szumu powietrza.
import { BIEGI } from './auta.js';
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
const peak = (f, q, sr) => { const w = TAU * f / sr, a = Math.sin(w) / (2 * q), c = Math.cos(w); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; return x => { const y = (a * x - a * x2 + 2 * c * y1 - (1 - a) * y2) / (1 + a); x2 = x1; x1 = x; y2 = y1; y1 = y; return y; }; };

const FIRE = 120; // zapłony na sekundę w wyliczonej pętli: czterocylindrowy silnik przy 3600 obr./min
function combustion(d, sr) {
  const pulse = new Float32Array(d.length), cyl = [1, 0.84, 1.08, 0.9]; let t = 0;
  for (let k = 0; t < d.length; k++) { // każdy cylinder i każdy zapłon trochę inny, stąd chropowatość
    const p = cyl[k % 4] * (0.9 + Math.random() * 0.2), len = sr * 0.0055;
    for (let i = 0; i < len && t + i < d.length; i++) { const u = i / len; pulse[Math.floor(t + i)] += p * (Math.exp(-u * 5) * Math.sin(Math.PI * Math.min(1, u * 5)) - 0.35 * Math.exp(-((u - 0.55) ** 2) * 30) + (Math.random() - 0.5) * 0.5 * Math.exp(-u * 4)); }
    t += sr / FIRE * (1 + (Math.random() - 0.5) * 0.012);
  }
  const pipe = [[95, 2.2, 1.5], [210, 3, 1.1], [430, 3.5, 0.7], [880, 3, 0.42], [1700, 2.5, 0.22], [3100, 2, 0.1]].map(([f, q, g]) => [peak(f, q, sr), g]);
  for (let i = 0; i < d.length; i++) { let s = pulse[i] * 0.3; for (const [f, g] of pipe) s += f(pulse[i]) * g; d[i] = Math.tanh(s * 1.3); }
}
function squeal(d, sr) { // pisk opon: guma przykleja się i puszcza około 900 razy na sekundę
  let ph = 0, drift = 0, amp = 1; const air = peak(2300, 1.2, sr), rub = peak(950, 1.6, sr);
  for (let i = 0; i < d.length; i++) { if (i % 64 === 0) { drift = drift * 0.985 + (Math.random() - 0.5) * 14; amp += ((0.55 + Math.random() * 0.9) - amp) * 0.12; } ph += TAU * (870 + drift) / sr; const n = Math.random() * 2 - 1; d[i] = amp * (Math.sin(ph) * 0.34 + Math.sin(ph * 2.01) * 0.16 + Math.sin(ph * 3.02) * 0.07) + rub(n) * 0.75 + air(n) * 0.4; }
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
  const g = ac.createGain(); g.gain.value = muted ? 0 : VOL; master.connect(g).connect(ac.destination); master.out = g;
  buf = { motor: loop(2.4, combustion), squeal: loop(1.7, squeal), air: loop(2, air), hit: crash(0.55, [[410, 22, 0.3], [673, 26, 0.24], [1190, 32, 0.16], [1840, 40, 0.1]], 75, 0.02), scrape: crash(0.32, [[520, 30, 0.2], [930, 36, 0.12]], 95, 0.01), thud: crash(0.35, [[180, 24, 0.3]], 52, 0), blast: blast(), splash: splash() };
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
function play(name, { vol = 1, rate = 1, at = 0, low = 0 } = {}) {
  if (!ready()) return; const t = ac.currentTime + at, s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf[name]; s.playbackRate.value = rate * (0.93 + Math.random() * 0.14); g.gain.value = vol;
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
  turbo: () => { rush(350, 3200, 1, 1.5); play('thud', { vol: 0.3, rate: 0.8 }); }, rakieta: () => { play('blast', { vol: 0.35, rate: 1.7 }); rush(2400, 500, 0.9, 1.4); },
  olej: () => play('splash', { vol: 0.35, rate: 0.6, low: 900 }), tarcza: () => { note(392, 0.7, { vol: 0.1 }); note(588, 0.7, { vol: 0.08, at: 0.05 }); },
  emp: () => { rush(3800, 180, 0.9, 1.3, 3); note(320, 0.8, { to: 45, vol: 0.2 }); }, boom: () => play('blast', { vol: 1 }), fall: () => play('splash', { vol: 0.8 }), spin: () => play('squeal', { vol: 0.3, rate: 0.92 }),
  block: () => play('hit', { vol: 0.35, rate: 1.5 }), bump: p => play(p > 16 ? 'hit' : 'scrape', { vol: Math.min(0.9, 0.12 + p * 0.022), rate: 1.12 - Math.min(0.3, p * 0.008) }),
  crash: p => { play('hit', { vol: Math.min(1, 0.3 + p * 0.016), rate: 0.95 - Math.min(0.3, p * 0.006) }); if (p > 22) play('blast', { vol: Math.min(0.35, p * 0.006), rate: 2.2 }); },
  smash: p => play('hit', { vol: Math.min(0.8, 0.2 + p * 0.012), rate: 1.35 }), horn: () => { note(415, 0.45, { vol: 0.09 }); note(523, 0.45, { vol: 0.08 }); },
  drzwi: on => play('thud', { vol: 0.22, rate: on ? 1.9 : 1.35 }), klik: () => note(1320, 0.06, { vol: 0.07 }),
  zmiana: () => { for (let i = 0; i < 6; i++) note(150 + i * 70, 0.13, { vol: 0.09, at: i * 0.13, to: 90 + i * 40 }); rush(300, 2600, 0.9, 1.1, 3); play('hit', { vol: 0.4, rate: 0.6 }); },
  bieg: gora => { play('thud', { vol: 0.2, rate: gora ? 2.1 : 1.7 }); note(gora ? 210 : 150, 0.07, { vol: 0.05 }); }, tik: on => note(on ? 1900 : 1450, 0.025, { vol: 0.035 }),
  cios: () => { rush(700, 200, 0.22, 1.2); play('hit', { vol: 0.5, rate: 0.75, at: 0.1 }); }, laser: () => { note(1500, 1.6, { to: 240, vol: 0.09 }); note(96, 1.6, { to: 70, vol: 0.16 }); rush(3200, 1400, 1.5, 0.9, 5); },
  mur: p => play('hit', { vol: Math.min(0.7, 0.2 + p * 0.006), rate: 0.7 }), zawal: () => { play('blast', { vol: 1, rate: 0.55 }); play('blast', { vol: 0.7, rate: 0.8, at: 0.35 }); play('splash', { vol: 0.8, rate: 0.35, low: 500, at: 0.5 }); for (let i = 0; i < 6; i++) play('hit', { vol: 0.4, rate: 0.5 + i * 0.05, at: 0.2 + i * 0.22 }); },
  land: p => play('thud', { vol: Math.min(0.7, 0.1 + p * 0.03) }), finish: () => [523, 659, 784, 1047].forEach((f, i) => note(f, i === 3 ? 0.8 : 0.3, { vol: 0.15, at: i * 0.13 })),
};

/* ---------- silnik, opony i pęd powietrza: jeden zestaw na gracza ---------- */
const SPOKOJ = BIEGI.slice(1, 6).map(k => k / 1.8), WYSCIG = [13, 24, 36, 48, 80]; // najwyższa prędkość biegu: jazda swobodna i małe auta w wyścigu
function rig() {
  const src = (b, t) => { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g); s.start(0, Math.random() * b.duration); return { s, g, t }; };
  const e = { motor: src(buf.motor), idle: recorded && src(recorded), tyre: src(buf.squeal), wind: src(buf.air), tone: ac.createBiquadFilter(), out: ac.createGain(), gear: 0, rpm: 900, load: 0, cut: 0, v: 0, at: ac.currentTime };
  e.tone.type = 'lowpass'; e.tone.Q.value = 0.6; e.out.gain.value = 0; e.motor.g.connect(e.tone); e.idle?.g.connect(e.tone); e.tone.connect(e.out); e.tyre.g.connect(e.out); e.wind.g.connect(e.out); e.out.connect(master);
  return e;
}
/** c: auto z fizyki (speed, slip, gas, boost, air, spin). */
export function engine(key, c, on, share = 1) {
  if (!buf) return; let e = engines.get(key);
  if (e && !e.idle && recorded) { e.out.disconnect(); for (const k of ['motor', 'tyre', 'wind']) e[k].s.stop(); engines.delete(key); e = null; }
  if (!e) { if (!on) return; engines.set(key, e = rig()); }
  const t = ac.currentTime, dt = Math.min(0.1, Math.max(0, t - e.at)); e.at = t; const set = (p, v, k = 0.04) => p.setTargetAtTime(v, t, k);
  if (!on) { set(e.out.gain, 0, 0.12); return; }
  const GEARS = c.skala > 1 ? SPOKOJ : WYSCIG, TOP = c.bieg ? Math.min(4, c.bieg - 1) : 4; if (e.gear > TOP) e.gear = TOP;
  const v = Math.abs(c.speed), gas = c.gas || c.boost > 0 ? 1 : 0; e.cut = Math.max(0, e.cut - dt);
  if (v > GEARS[e.gear] && e.gear < TOP && !c.air) { e.gear++; e.cut = 0.16; } else if (e.gear && v < GEARS[e.gear - 1] * 0.72) e.gear--;
  const lo = e.gear ? 2300 : 900, rev = lo + (6300 - lo) * Math.min(1.08, e.gear ? (v - GEARS[e.gear - 1] * 0.72) / (GEARS[e.gear] - GEARS[e.gear - 1] * 0.72) : v / GEARS[0]);
  const want = Math.max(900, c.air && gas ? 6500 : v < 2 && gas ? 3000 : rev); e.rpm += (want - e.rpm) * Math.min(1, dt * (e.cut ? 14 : 9));
  e.load += ((e.cut ? 0.1 : gas) - e.load) * Math.min(1, dt * 12);
  const fire = e.rpm / 30, mix = Math.max(0, Math.min(1, (e.rpm - 1300) / 1500)), wob = 1 + Math.sin(t * 9.1) * 0.004 + Math.sin(t * 23.7) * 0.003;
  set(e.motor.s.playbackRate, fire / FIRE * wob); set(e.motor.g.gain, (e.idle ? Math.sqrt(mix) : 1) * (0.3 + e.load * 0.34)); set(e.tone.frequency, 480 + e.rpm * 0.16 + e.load * (900 + e.rpm * 0.42), 0.06);
  if (e.idle) { set(e.idle.s.playbackRate, fire / 42.8 * wob); set(e.idle.g.gain, Math.sqrt(1 - mix) * (0.3 + e.load * 0.2)); }
  const skid = c.air ? 0 : Math.min(1, Math.max(0, (Math.max(c.slip, c.spin > 0 ? 14 : 0, c.burn > 0.1 ? 19 : 0) - 6) / 14)); set(e.tyre.g.gain, skid * 0.3 * (c.trzyma ?? 1) ** 1.6, 0.05); set(e.tyre.s.playbackRate, 0.86 + Math.min(0.3, v * 0.004));
  set(e.wind.g.gain, Math.min(0.4, (v / 74) ** 2 * 0.34) * (c.air ? 1.3 : 1), 0.1); set(e.wind.s.playbackRate, 0.7 + v * 0.012);
  set(e.out.gain, 0.62 * share, 0.08);
}
let ulewa = null;
/** Szum deszczu, dopóki pada. */
export function deszcz(on) {
  if (!buf || (!ulewa && !on)) return; if (!ulewa) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = buf.air; s.loop = true; s.playbackRate.value = 1.9; f.type = 'highpass'; f.frequency.value = 1100; g.gain.value = 0; s.connect(f).connect(g).connect(master); s.start(); ulewa = { g, on: false }; }
  if (ulewa.on !== on) { ulewa.on = on; ulewa.g.gain.setTargetAtTime(on ? 0.16 : 0, ac.currentTime, 0.6); }
}
export const quiet = () => engines.forEach((_, k) => engine(k, null, false));
