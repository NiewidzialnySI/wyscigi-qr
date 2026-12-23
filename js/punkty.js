// Punkty za efektowną jazdę w trybie swobodnym: drift, palenie gumy, skoki i mijanie aut na styk. Bez DOM i three.js.
export const nowePunkty = () => ({ suma: 0, seria: 0, razy: 0, czas: 0, co: '', drift: 0, guma: 0, skok: 0, lot: null, obok: new Map() });
/** Jeden krok. Oddaje zdarzenia: {typ: 'bank', punkty} po udanej serii albo {typ: 'strata'} po stłuczce. */
export function licz(p, c, dt, auta = [], stluczka = false) {
  const out = [], v = Math.abs(c.speed ?? 0), add = (n, co) => { p.seria += n; p.czas = 2.6; p.co = co; }, trik = () => { p.razy = Math.min(10, p.razy + 1); };
  if (stluczka) { if (p.seria > 60) out.push({ typ: 'strata' }); p.seria = p.razy = p.czas = 0; p.drift = p.guma = 0; p.lot = null; return out; }
  if (c.spec?.fly) return out;
  if (c.drift > 0.25 && !c.air) { if (!p.drift) trik(); p.drift += dt; add((c.slip ?? 0) * 4.5 * dt, 'Drift'); } else p.drift = 0;
  if (c.burn > 0.4) { if (!p.guma) trik(); p.guma += dt; add((c.steer && Math.abs(c.steer) > 0.4 ? 70 : 35) * dt, Math.abs(c.steer) > 0.4 ? 'Bączek' : 'Palenie gumy'); } else p.guma = 0;
  if (c.air && !p.lot) p.lot = { x: c.x, z: c.z, t: 0 }; else if (c.air) p.lot.t += dt; else if (p.lot) { const m = Math.hypot(c.x - p.lot.x, c.z - p.lot.z) / 2; if (p.lot.t > 0.7 && m > 8) { trik(); add(m * 6, `Skok ${Math.round(m)} m`); p.skok = m; } p.lot = null; }
  if (v > 28 && !c.air) for (const o of auta) { // na styk: minięte auto bliżej niż metr, bez dotknięcia
    if (o.wreck) continue; const dx = o.x - c.x, dz = o.z - c.z, f = dx * Math.cos(c.a) + dz * Math.sin(c.a), l = Math.abs(-dx * Math.sin(c.a) + dz * Math.cos(c.a)), near = Math.abs(f) < 6 && l < 5.2;
    if (near) { if (!p.obok.has(o)) p.obok.set(o, 1); } else if (p.obok.has(o)) { p.obok.delete(o); if (Math.abs(f) < 20) { trik(); add(v * 1.6, 'Na styk'); } }
  } if (p.obok.size > 30) p.obok.clear();
  if (p.czas > 0 && (p.czas -= dt) <= 0) { const punkty = Math.round(p.seria * Math.max(1, p.razy)); if (punkty >= 50) { p.suma += punkty; out.push({ typ: 'bank', punkty }); } p.seria = p.razy = p.czas = 0; }
  return out;
}
