// Burzenie miasta oraz robot: chodzenie, cios, laser, przemiana i moce jego auta. Bez DOM i three.js.
import { budynekPrzy, height, roof, touch, wyburz, wytrzymalosc } from './miasto.js';
import { emit, hurt, smash } from './sim.js';
import { KAMUFLAZ, KAMUFLAZ_LAKIER, PIESZO, SKALA, SKALA_ROBOTA, auto, rozmiar } from './auta.js';

/** Uszkadza budynek w pobliżu punktu; zniszczony wali się i znika z kolizji. Zwraca true, gdy runął. */
export function rozwal(w, x, y, z, moc, r = 4) {
  if (moc <= 0) return false; const q = budynekPrzy(x, z, r); if (!q || q.b.runal) return false; const { b, t } = q, max = wytrzymalosc(b);
  if (y > height(x, z) + b.h + 14) return false; b.zycie = (b.zycie ?? max) - moc * (q.d > 0 ? 1 - 0.5 * q.d / (r + 0.01) : 1);
  if (b.zycie > 0) { w.events.push({ type: 'mur', x, y, z, power: moc, ile: b.zycie / max }); return false; }
  const cx = (b.box[0] + b.box[1]) / 2, cz = (b.box[2] + b.box[3]) / 2; wyburz(t, b); w.events.push({ type: 'zawal', x: cx, y: height(cx, cz), z: cz, b, t, dx: cx - x, dz: cz - z });
  for (const c of w.traffic?.cars ?? []) if (Math.hypot(c.x - cx, c.z - cz) < 26 && !c.wreck) w.traffic.shove(c, cx, cz, (c.x - cx) * 2, (c.z - cz) * 2); // gruz przygniata auta stojące pod ścianą
  return true;
}
/** Umiejętność na żądanie. Robot: cios i laser. Auto „Robot” (c.moce): pięść spod maski i kamuflaż. Zwraca false, gdy jeszcze się ładuje albo to nie ten pojazd. */
export function akcja(w, c, co) {
  if (c.spin > 0) return false; if (co === 'kamuflaz') return !c.robot && kamuflaz(w, c);
  if (!c.robot) return co === 'cios' && !!c.moce && piesc(w, c);
  if (co === 'laser') { if ((c.czekaL ?? 0) > 0) return false; c.laser = 1.7; c.czekaL = 2.8; emit(w, 'laser', c); return true; }
  if ((c.czekaC ?? 0) > 0) return false; c.czekaC = 0.5; c.cios = c.reka = c.reka === 1 ? 2 : 1; c.zamach = 0.15; c.celC = (cel(w, c, 15, c.patrz ?? c.a, 1) ?? { a: c.patrz ?? c.a }).a; emit(w, 'cios', c); return true;
}
/** Uderzenie przed autem albo robotem: d0 i d1 to zasięg, moc to prędkość, jaką dostaje trafiony. */
function uderz(w, c, d0, d1, r, moc) {
  const cs = Math.cos(c.a), sn = Math.sin(c.a), px = c.x + cs * d1, pz = c.z + sn * d1; let trafil = false;
  for (let k = 0; k < 6; k++) { const q = touch(px, pz, r, Math.max(0, c.hop ?? 0)); if (!q?.o.kind || !smash(w, q.o, { slot: c.slot, vx: cs * 48, vz: sn * 48 })) break; trafil = true; }
  for (let d = d0; d <= d1 + r * 0.5; d += r * 0.6) { const q = w.traffic?.contact(c.x + cs * d, c.y + 1, c.z + sn * d, r * 0.75); if (q) { w.traffic.shove(q.car, c.x, c.z, cs * moc, sn * moc); emit(w, 'crash', c, { power: moc * 0.45, x: q.car.x, z: q.car.z }); trafil = true; break; } }
  for (const o of w.cars) if (o !== c && Math.hypot(o.x - px, o.z - pz) < r + 2 && Math.abs(o.y - c.y) < 8) { o.vx += cs * moc * 0.36; o.vz += sn * moc * 0.36; o.vy = moc * 0.095; o.y += 0.4; o.air = true; o.airTime = 0; hurt(w, o, -cs, -sn, moc * 0.42); trafil = true; }
  return trafil;
}
/** Pięść spod maski: odrzuca to, co stoi tuż przed autem, a sama nie niszczy lakieru. */
function piesc(w, c) {
  if ((c.czekaC ?? 0) > 0) return false; odkryj(w, c); c.czekaC = 1.1; c.cios = 1; emit(w, 'piesc', c); uderz(w, c, 2.2, 4.6, 1.9, 74); rozwal(w, c.x + Math.cos(c.a) * 4.6, c.y + 1.5, c.z + Math.sin(c.a) * 4.6, 34, 2); return true;
}
/** Kamuflaż: auto wygląda i jest wielkie jak zwykłe auto z ulicy. Znika po czasie, przy mocnym uderzeniu, po użyciu pięści i przy przemianie. */
export const KAMUFLAZ_CZAS = 20, KAMUFLAZ_PRZERWA = 8;
function kamuflaz(w, c) {
  if (c.kamuf) { odkryj(w, c); return true; } if (!c.moce || (c.czekaK ?? 0) > 0 || c.air || touch(c.x, c.z, 1.9, Math.max(0, c.hop ?? 0))) return false;
  c.kamuf = 1 + Math.floor(w.rng() * KAMUFLAZ.length) + KAMUFLAZ.length * Math.floor(w.rng() * KAMUFLAZ_LAKIER.length); c.kamufCzas = KAMUFLAZ_CZAS; c.skala = SKALA_ROBOTA; c.wings = false; c.boost = 0; emit(w, 'kamuflaz', c, { power: 1 }); return true;
}
export function odkryj(w, c) { if (!c.kamuf) return; c.kamuf = 0; c.kamufCzas = 0; c.czekaK = KAMUFLAZ_PRZERWA; c.skala = SKALA; emit(w, 'kamuflaz', c, { power: 0 }); }
/** Przemiana w obie strony, w każdej chwili. Rozpędzone auto wyskakuje i ląduje już jako robot, z falą uderzeniową; robot w biegu zmienia się w jadące auto. */
export function przemien(w, c) {
  if (!c.moce || !w.track.free || c.spin > 0) return false; odkryj(w, c); c.robot = !c.robot; c.skala = rozmiar(c.robot); c.wings = false; c.drzwi = false; c.drift = c.burn = c.yaw = c.laser = c.zamach = 0; c.promien = null; c.slam = false;
  const wzor = auto('robot'); c.spec = c.robot ? PIESZO : wzor.spec; c.mass = c.robot ? 4 : wzor.mass;
  if (c.robot) { c.boost = 0; c.patrz = c.a; if (!c.air && c.speed > 14 && !(c.woda > 0.4)) { c.vy = 24; c.y += 0.5; c.air = true; c.airTime = 0; c.from = [c.x, c.z]; } c.slam = !!c.air; } else { const v = Math.hypot(c.vx, c.vz); if (v > 6) c.a = Math.atan2(c.vz, c.vx); }
  emit(w, 'zmiana', c, { power: c.robot ? 1 : 0 }); return true;
}
/** Lądowanie po skoku z przemianą: fala przewraca drobiazgi i odrzuca auta dookoła. */
function grzmot(w, c) {
  c.slam = false; c.grzmot = 1; c.grzmotCzas = 0.3; emit(w, 'grzmot', c); const fala = (o, r, k) => { const dx = o.x - c.x, dz = o.z - c.z, d = Math.hypot(dx, dz) || 1; return d < r && Math.abs(o.y - c.y) < 8 ? [dx / d, dz / d, (1 - d / r) * k + 14] : null; };
  for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283, q = touch(c.x + Math.cos(a) * 5, c.z + Math.sin(a) * 5, 2.6, Math.max(0, c.hop ?? 0)); if (q?.o.kind) smash(w, q.o, { slot: c.slot, vx: Math.cos(a) * 48, vz: Math.sin(a) * 48 }); }
  for (const o of w.traffic?.cars ?? []) { const q = fala(o, 19, 44); if (q) w.traffic.shove(o, c.x, c.z, q[0] * q[2], q[1] * q[2]); }
  for (const o of w.cars) if (o !== c) { const q = fala(o, 19, 26); if (!q) continue; o.vx += q[0] * q[2]; o.vz += q[1] * q[2]; o.vy = Math.max(o.vy, q[2] * 0.4); o.y += 0.3; o.air = true; o.airTime = 0; hurt(w, o, q[0], q[1], q[2]); }
}
const kat = d => Math.atan2(Math.sin(d), Math.cos(d));
/** Najbliższy cel w stożku o połowie kąta `stozek` wokół kierunku a: auta z ulicy i inni gracze. */
function cel(w, c, zasieg, a, stozek, d0 = 0, kto = [...(w.traffic?.cars ?? []), ...(w.cele ? w.cele(c) : w.cars)]) {
  let best = null, far = zasieg; for (const o of kto) { if (o === c || o.burnt) continue; const dx = o.x - c.x, dz = o.z - c.z, d = Math.hypot(dx, dz); if (d < d0 || d >= far || Math.abs(kat(Math.atan2(dz, dx) - a)) > stozek) continue; far = d; best = { o, d, a: Math.atan2(dz, dx) }; } return best;
}
/** Wysokość lufy nad stopami robota. */
const LUFA = 13.6;
/** Wiązka: idzie z działka do pierwszej przeszkody i po drodze niszczy to, w co trafi. input.cel to punkt pod celownikiem; bez niego robot celuje sam przed siebie. */
function promien(w, c, input, dt) {
  const L = 170, y0 = c.y + LUFA, P = input.cel, dl = P ? Math.max(6, Math.hypot(P[0] - c.x, P[2] - c.z)) : 0, a0 = P ? Math.atan2(P[2] - c.z, P[0] - c.x) : c.patrz ?? c.a, spad0 = P ? (y0 - P[1]) / dl : 0.02 + Math.max(0, (c.hop ?? 0) - 4) / 110;
  const obok = (q, ile) => q && P && Math.abs(Math.atan((y0 - q.o.y - 1.6) / q.d) - Math.atan(spad0)) > ile ? null : q; // lekka pomoc w celowaniu, tylko tuż przy celowniku
  const q = (w.cele && obok(cel(w, c, L, a0, 0.16, 5, w.cele(c)), 0.24)) || obok(cel(w, c, L, a0, P ? 0.07 : 0.16, 5), 0.1); // w Chowanym szukany gracz ma pierwszeństwo i większą pomoc
  const a = q ? q.a : a0, cs = Math.cos(a), sn = Math.sin(a), spad = q ? (y0 - q.o.y - 1.6) / q.d : spad0; c.celA = a; c.celP = Math.max(-1, Math.min(1, -Math.atan(spad))); let d = 4, trafil = null;
  for (; d < L; d += 1.6) {
    const x = c.x + cs * d, z = c.z + sn * d, y = y0 - spad * d; if (y < height(x, z)) { trafil = 'ziemia'; break; } if (q && d >= q.d - 1.5) { trafil = q.o; break; }
    const s = touch(x, z, 0.5, Math.max(0, y - height(x, z))); if (s?.o.kind) { if (smash(w, s.o, { slot: c.slot, vx: cs * 40, vz: sn * 40 })) continue; }
    const b = budynekPrzy(x, z, 0); if (b && y < (roof(x, z) ?? 1e9)) { trafil = b.b; break; }
  }
  const x = c.x + cs * d, z = c.z + sn * d, y = y0 - spad * d; c.promien = [x, y, z]; if (!trafil) return; c.blysk = (c.blysk ?? 0) - dt; const teraz = c.blysk <= 0; if (teraz) { c.blysk = 0.07; w.events.push({ type: 'zar', x, y, z }); }
  if (trafil === 'ziemia') return; if (trafil.r) rozwal(w, x, y, z, 210 * dt, 1); else if (trafil.kind) { if (teraz) { w.traffic.shove(trafil, x, z, cs * 26, sn * 26); if (!trafil.kind.skuter && !trafil.burnt && !trafil.fuse) trafil.fuse = 0.5; } } else if (w.trafLaser) w.trafLaser(c, trafil); else if (teraz) { trafil.vx += cs * 3; trafil.vz += sn * 3; hurt(w, trafil, -cs, -sn, 24); }
}
/** Co krok: odnawianie mocy, cios w chwili trafienia, laser i lądowanie z falą. */
export function stepRobot(w, c, input, dt) {
  for (const k of ['czekaC', 'czekaL', 'czekaK', 'grzmotCzas', 'laser']) c[k] = Math.max(0, (c[k] ?? 0) - dt);
  if (c.kamuf && (c.kamufCzas -= dt) <= 0) odkryj(w, c); if (!c.robot) return;
  if (c.zamach > 0 && (c.zamach -= dt) <= 0) { c.zamach = 0; c.a = c.celC ?? c.a; uderz(w, c, 3, 6.5, 4.2, 95); rozwal(w, c.x + Math.cos(c.a) * 6.5, c.y + 6, c.z + Math.sin(c.a) * 6.5, 78, 5); }
  if (c.laser > 0) promien(w, c, input, dt); else { c.promien = null; c.celP = 0; }
  if (c.air) { c.vy -= 10 * dt; if (c.skok && !input.use && c.vy > 22) c.vy = 22; if (c.vy < 0) c.skok = false; } else { c.skok = false; if (c.slam) grzmot(w, c); }
}
/** Chodzenie: robot idzie tam, gdzie wychylona jest gałka (input.ruch: kierunek w świecie, długość do 1), a obraca się w stronę ruchu albo celu. Bez input.ruch działa zwykły gaz, hamulec i skręt. */
export function chod(c, input, S, trzyma, dt) {
  let [x, z] = input.ruch ?? [0, 0]; if (!input.ruch) { const g = input.gas ? 1 : input.brake ? -0.45 : 0, s = Math.max(-1, Math.min(1, +input.steer || 0)), a = c.a + s * (g ? 0.9 : 1.5); if (g || Math.abs(s) > 0.2) { x = Math.cos(a) * (g || 0.3); z = Math.sin(a) * (g || 0.3); } }
  if (c.spin > 0) x = z = 0; const l = Math.hypot(x, z), m = l > 1 ? 1 / l : 1, v = S.v * (c.boost > 0 ? 1.2 : 1) * (c.zamach > 0 ? 0.35 : 1) * m, dx = x * v - c.vx, dz = z * v - c.vz, d = Math.hypot(dx, dz), k = Math.min(1, (c.air ? 40 : 105 * trzyma) * dt / (d || 1));
  if (!c.air || l > 0.05) { c.vx += dx * k; c.vz += dz * k; } c.patrz = Number.isFinite(input.patrz) ? input.patrz : c.a;
  const cel = c.zamach > 0 ? c.celC : c.laser > 0 ? c.celA ?? c.patrz : input.ruch ? (l > 0.08 ? Math.atan2(z, x) : c.a) : l > 0.08 && !input.brake ? Math.atan2(z, x) : c.a, o = kat(cel - c.a), t = (c.zamach > 0 ? 26 : 11) * dt; c.a = kat(c.a + Math.max(-t, Math.min(t, o * Math.min(1, dt * 16)))); c.yaw = 0;
}
