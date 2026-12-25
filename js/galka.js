// Sterowanie robotem na dotyku: gałka pod lewym kciukiem i rozglądanie prawym. Wspólne dla telefonu z grą i pilota.
/** Gałka: wychylenie od miejsca, w którym kładzie się kciuk. ustaw(w prawo, do przodu), oba od -1 do 1. */
export function makeGalka(pole, ustaw, czynna = () => true) {
  let palec = null, x0 = 0, y0 = 0; const R = 58, kon = () => { palec = null; ustaw(0, 0); };
  pole.addEventListener('pointerdown', e => { if (palec !== null || !czynna()) return; e.preventDefault(); palec = e.pointerId; x0 = e.clientX; y0 = e.clientY; pole.setPointerCapture(palec); ustaw(0, 0); });
  pole.addEventListener('pointermove', e => { if (e.pointerId !== palec) return; const x = (e.clientX - x0) / R, y = (y0 - e.clientY) / R, l = Math.hypot(x, y), k = l < 0.12 ? 0 : 1 / Math.max(1, l); if (l > 1.6) { x0 += (e.clientX - x0) * (1 - 1.6 / l); y0 += (e.clientY - y0) * (1 - 1.6 / l); } ustaw(x * k, y * k); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) pole.addEventListener(ev, e => { if (e.pointerId === palec) kon(); }); return kon;
}
/** Rozglądanie: przesunięcie palca dolicza się do o.ra (w prawo) i o.rp (w górę), w radianach. Suma, a nie zmiana, więc zgubiona wiadomość nic nie psuje. */
export function makePatrz(pole, o) {
  let palec = null, x = 0, y = 0; pole.addEventListener('pointerdown', e => { if (palec !== null) return; e.preventDefault(); palec = e.pointerId; x = e.clientX; y = e.clientY; pole.setPointerCapture(palec); });
  pole.addEventListener('pointermove', e => { if (e.pointerId !== palec) return; o.ra += (e.clientX - x) * 0.0085; o.rp -= (e.clientY - y) * 0.006; x = e.clientX; y = e.clientY; });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) pole.addEventListener(ev, e => { if (e.pointerId === palec) palec = null; });
}
