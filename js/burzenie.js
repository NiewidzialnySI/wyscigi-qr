// Burzenie miasta oraz umiejętności robota: cios, laser i lot. Bez DOM i three.js.
import { budynekPrzy, height, roof, touch, wyburz, wytrzymalosc } from './miasto.js';
import { emit, hurt, smash } from './sim.js';

/** Uszkadza budynek w pobliżu punktu; zniszczony wali się i znika z kolizji. Zwraca true, gdy runął. */
export function rozwal(w, x, y, z, moc, r = 4) {
  if (moc <= 0) return false; const q = budynekPrzy(x, z, r); if (!q || q.b.runal) return false; const { b, t } = q, max = wytrzymalosc(b);
  if (y > height(x, z) + b.h + 14) return false; b.zycie = (b.zycie ?? max) - moc * (q.d > 0 ? 1 - 0.5 * q.d / (r + 0.01) : 1);
  if (b.zycie > 0) { w.events.push({ type: 'mur', x, y, z, power: moc, ile: b.zycie / max }); return false; }
  const cx = (b.box[0] + b.box[1]) / 2, cz = (b.box[2] + b.box[3]) / 2; wyburz(t, b); w.events.push({ type: 'zawal', x: cx, y: height(cx, cz), z: cz, b, t, dx: cx - x, dz: cz - z });
  for (const c of w.traffic?.cars ?? []) if (Math.hypot(c.x - cx, c.z - cz) < 26 && !c.wreck) w.traffic.shove(c, cx, cz, (c.x - cx) * 2, (c.z - cz) * 2); // gruz przygniata auta stojące pod ścianą
  return true;
}
/** Umiejętność na żądanie: cios albo laser. Zwraca false, gdy jeszcze się ładuje. */
export function akcja(w, c, co) {
  if (!c.robot || c.spin > 0) return false;
  if (co === 'laser') { if ((c.czekaL ?? 0) > 0) return false; c.laser = 1.7; c.czekaL = 2.8; emit(w, 'laser', c); return true; }
  if ((c.czekaC ?? 0) > 0) return false; c.czekaC = 0.5; c.cios = c.reka = c.reka === 1 ? 2 : 1; const cs = Math.cos(c.a), sn = Math.sin(c.a), px = c.x + cs * 6.5, pz = c.z + sn * 6.5; emit(w, 'cios', c);
  for (let k = 0; k < 6; k++) { const q = touch(px, pz, 4.2, Math.max(0, c.hop ?? 0)); if (!q?.o.kind || !smash(w, q.o, { slot: c.slot, vx: cs * 48, vz: sn * 48 })) break; }
  for (let k = 0; k < 3; k++) { const q = w.traffic?.contact(c.x + cs * (3 + k * 2.6), c.y + 1, c.z + sn * (3 + k * 2.6), 3.2); if (q) { w.traffic.shove(q.car, c.x, c.z, cs * 95, sn * 95); emit(w, 'crash', c, { power: 42, x: q.car.x, z: q.car.z }); break; } }
  for (const o of w.cars) if (o !== c && Math.hypot(o.x - px, o.z - pz) < 6 && Math.abs(o.y - c.y) < 8) { o.vx += cs * 34; o.vz += sn * 34; o.vy = 9; o.y += 0.4; o.air = true; o.airTime = 0; hurt(w, o, -cs, -sn, 40); }
  rozwal(w, px, c.y + 6, pz, 78, 5); return true;
}
/** Najbliższy cel w wąskim stożku przed robotem: auta z ulicy i inni gracze. */
function cel(w, c, zasieg) {
  let best = null, far = zasieg; for (const o of [...(w.traffic?.cars ?? []), ...w.cars]) { if (o === c || o.burnt) continue; const dx = o.x - c.x, dz = o.z - c.z, d = Math.hypot(dx, dz); if (d < 5 || d >= far) continue; const k = Math.atan2(Math.sin(Math.atan2(dz, dx) - c.a), Math.cos(Math.atan2(dz, dx) - c.a)); if (Math.abs(k) > 0.16) continue; far = d; best = { o, d, k }; } return best;
}
/** Wiązka: idzie od oczu do pierwszej przeszkody i po drodze niszczy to, w co trafi. */
function promien(w, c, dt) {
  const L = 170, q = cel(w, c, L), a = c.a + (q ? q.k : 0), cs = Math.cos(a), sn = Math.sin(a), y0 = c.y + 14.6, spad = q ? (y0 - q.o.y - 1.6) / q.d : 0.02 + Math.max(0, (c.hop ?? 0) - 4) / 110; let d = 4, trafil = null;
  for (; d < L; d += 1.6) {
    const x = c.x + cs * d, z = c.z + sn * d, y = y0 - spad * d; if (y < height(x, z)) { trafil = 'ziemia'; break; } if (q && d >= q.d - 1.5) { trafil = q.o; break; }
    const s = touch(x, z, 0.5, Math.max(0, y - height(x, z))); if (s?.o.kind) { if (smash(w, s.o, { slot: c.slot, vx: cs * 40, vz: sn * 40 })) continue; }
    const b = budynekPrzy(x, z, 0); if (b && y < (roof(x, z) ?? 1e9)) { trafil = b.b; break; }
  }
  const x = c.x + cs * d, z = c.z + sn * d, y = y0 - spad * d; c.promien = [x, y, z]; if (!trafil) return; c.blysk = (c.blysk ?? 0) - dt; const teraz = c.blysk <= 0; if (teraz) { c.blysk = 0.07; w.events.push({ type: 'zar', x, y, z }); }
  if (trafil === 'ziemia') return; if (trafil.r) rozwal(w, x, y, z, 210 * dt, 1); else if (trafil.kind) { if (teraz) { w.traffic.shove(trafil, x, z, cs * 26, sn * 26); if (!trafil.kind.skuter && !trafil.burnt && !trafil.fuse) trafil.fuse = 0.5; } } else if (teraz) { trafil.vx += cs * 3; trafil.vz += sn * 3; hurt(w, trafil, -cs, -sn, 24); }
}
/** Co krok: odnawianie ciosów, laser oraz lot na silnikach, dopóki trzymasz moc w powietrzu. */
export function stepRobot(w, c, input, dt) {
  c.czekaC = Math.max(0, (c.czekaC ?? 0) - dt); c.czekaL = Math.max(0, (c.czekaL ?? 0) - dt); c.laser = Math.max(0, (c.laser ?? 0) - dt); if (c.laser > 0) promien(w, c, dt); else c.promien = null;
  if (!c.air) { c.leci = c.lot = false; return; } c.leci = !!input.use && c.airTime > 0.22; if (c.leci) c.lot = true;
  const cs = Math.cos(c.a), sn = Math.sin(c.a); let u = c.vx * cs + c.vz * sn, s = (-c.vx * sn + c.vz * cs) * Math.max(0, 1 - 2.5 * dt); const wys = c.hop ?? 0;
  if (c.leci) { c.vy += ((wys > 260 ? 0 : 21) - c.vy) * Math.min(1, dt * 4) + 21.6 * dt; } else if (wys > 7) c.vy = Math.max(c.vy, -15); // bez silników opada, ale nie spada jak kamień
  const cel = input.gas ? (c.lot ? 78 : 46) : input.brake ? -10 : 0; u += Math.max(-46 * dt, Math.min(46 * dt, cel - u)); c.vx = u * cs - s * sn; c.vz = u * sn + s * cs;
}
