// Gra na samym telefonie: wykrycie urządzenia oraz sterowanie dotykiem i przechyłem nad obrazem gry.
import { tiltSteer } from './tilt.js';
import { makeGalka, makePatrz } from './galka.js';

const q = new URLSearchParams(globalThis.location?.search ?? '');
/** Czy ekran gry jest zarazem kierownicą. ?telefon=1 włącza na próbę, ?ekran=1 wymusza tryb dużego ekranu. */
export const TELEFON = !q.has('ekran') && (q.has('telefon') || !!globalThis.matchMedia?.('(pointer: coarse)').matches);

const $ = id => document.getElementById(id);
const pamiec = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* tryb prywatny */ } } };

export function makeDotyk() {
  const input = { steer: 0, gas: false, brake: false, use: false, drift: false, mx: 0, my: 0, ra: 0, rp: 0 }, zone = $('dkier'), knob = zone.firstElementChild;
  let tilt = pamiec.get('dotyk') === 'tilt', seen = false, listening = false, finger = null, from = 0, lock = null;
  const show = () => { document.body.dataset.kier = tilt ? 'tilt' : 'palec'; for (const i of document.querySelectorAll('[name=kier]')) i.checked = (i.value === 'tilt') === tilt; };
  const steer = v => { input.steer = v; knob.style.transform = `translateX(${v * 100}%)`; };
  for (const i of document.querySelectorAll('[name=kier]')) i.addEventListener('change', () => { tilt = i.value === 'tilt'; pamiec.set('dotyk', i.value); steer(0); show(); });
  show();

  for (const [id, key] of [['dgaz', 'gas'], ['dhamulec', 'brake'], ['dmoc', 'use'], ['ddrift', 'drift']]) {
    const el = $(id), on = new Set(), set = () => { input[key] = on.size > 0; el.classList.toggle('on', input[key]); };
    el.addEventListener('pointerdown', e => { e.preventDefault(); el.setPointerCapture(e.pointerId); on.add(e.pointerId); set(); });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, e => { on.delete(e.pointerId); set(); });
  }
  // Robot: lewa strona to gałka, prawa rozglądanie; przesuwając palec z przycisku lasera też się celuje
  let robot = false; const puscGalke = makeGalka(zone, (x, y) => { if (!robot) return; input.mx = x; input.my = y; knob.style.transform = `translate(${x * 90}%, ${-y * 90}%)`; }, () => robot); makePatrz($('dpatrz'), input); makePatrz($('dakcja2'), input); makePatrz($('dstrzal'), input);
  // Kierownica zaczyna się tam, gdzie położysz kciuk
  zone.addEventListener('pointerdown', e => { if (finger !== null || tilt || robot) return; e.preventDefault(); finger = e.pointerId; from = e.clientX; zone.setPointerCapture(finger); });
  zone.addEventListener('pointermove', e => { if (e.pointerId !== finger) return; const v = (e.clientX - from) / 70; steer(Math.abs(v) < 0.08 ? 0 : Math.max(-1, Math.min(1, v))); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(ev, e => { if (e.pointerId === finger) { finger = null; steer(0); } });
  $('dotyk').addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('visibilitychange', () => { if (document.hidden) { input.gas = input.brake = input.use = input.drift = false; if (finger !== null) { finger = null; steer(0); } } else if (lock) awake(); });

  async function awake() { try { lock = await navigator.wakeLock?.request('screen'); } catch { /* opcjonalne */ } }
  const palec = () => { tilt = false; steer(0); show(); };
  return {
    input,
    /** Wołane z dotknięcia przycisku startu, bo pełny ekran i czujniki wymagają zgody użytkownika. */
    async start() {
      if (tilt && !listening) {
        const D = window.DeviceOrientationEvent;
        const ask = D?.requestPermission ? D.requestPermission().catch(() => 'denied') : Promise.resolve(D ? 'granted' : 'denied');
        ask.then(r => {
          if (r !== 'granted') return palec(); listening = true;
          addEventListener('deviceorientation', e => { if (e.beta === null || e.gamma === null) return; seen = true; if (tilt) steer(tiltSteer(e.beta, e.gamma, screen.orientation?.angle ?? window.orientation ?? 0)); });
          setTimeout(() => { if (!seen) palec(); }, 1500);
        });
      }
      awake();
      try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); await screen.orientation?.lock?.('landscape'); } catch { /* np. iPhone: zostaje zwykły widok */ }
    },
    /** Przełącza ekran między kierownicą a gałką robota. */
    robot(on) { if (on === robot) return; puscGalke(); robot = on; input.mx = input.my = 0; input.gas = input.brake = input.drift = false; finger = null; steer(0); document.body.classList.toggle('robot', on); },
    label(use, brake) { if ($('dmoc').textContent !== use) $('dmoc').textContent = use; if ($('dhamulec').textContent !== brake) $('dhamulec').textContent = brake; },
  };
}
