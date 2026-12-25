// Wyskok z wody: jedno wciśnięcie wynosi auto łukiem na najbliższy wolny brzeg, także ponad mur nabrzeża. Bez DOM i three.js.
import { BRZEG } from './woda.js';
import { bridge, dno, height, inBuilding, inWater, lustro, outside, scianaWody, touch } from './miasto.js';
/** Jak daleko auto doleci, ile lądu może mieć pod sobą w locie i o ile przelatuje nad brzegiem. */
const ZASIEG = 60, LAD = 18, ZAPAS = 5, G = 34, PROMIENIE = 32, PLYN = 38, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
/** Od tego zanurzenia (0-1) przycisk mocy to „Wyskok”. */
export const PLYWA = 0.2;
/** Czy coś wisi nad tym miejscem na drodze lotu (most albo kładka). */
const zasloniete = (x, z, dol, gora) => { const b = bridge(x, z, 1e9); return !!b && b.y > dol + 1 && b.y < gora + 3; };
/** Woda z marginesem: na styku dwóch kafli samo inWater ma szparę. */
const mokro = (x, z) => inWater(x, z) || [[2, 0], [-2, 0], [0, 2], [0, -2]].some(([a, b]) => inWater(x + a, z + b));
/** Niski most albo kładka: woda jest pod spodem, lądu tu nie ma. */
const kladka = (x, z) => !mokro(x, z) && dno(x, z, -1e9) !== null;
/** Dokąd skoczyć: wolny ląd jak najbliżej, najchętniej przed maską. Na środku szerokiej rzeki naprzód, byle nad wodę. Pod mostem null. */
export function cel(c) {
  if (!mokro(c.x, c.z)) return null; const T = lustro(c.x, c.z), szczyt = T + BRZEG + ZAPAS; if (zasloniete(c.x, c.z, T, szczyt)) return null;
  let best = null, koszt = 1e9;
  for (let i = 0; i < PROMIENIE; i++) {
    const kat = i / PROMIENIE * Math.PI * 2, a = c.a + kat, cs = Math.cos(a), sn = Math.sin(a), kara = 12 * (1 - Math.cos(kat)); let woda = 0;
    for (let d = 2; d <= ZASIEG && d + kara < koszt; d += 2) {
      const x = c.x + cs * d, z = c.z + sn * d; if (outside(x, z) || zasloniete(x, z, height(x, z), Math.max(szczyt, height(x, z) + ZAPAS))) break;
      if (mokro(x, z) || kladka(x, z)) { woda = d; continue; } if (d - woda > LAD || inBuilding(x, z)) break;
      if (d - woda < 4 || touch(x, z, 2.4) || mokro(x + cs * 9, z + sn * 9)) continue;
      best = { x, z, y: height(x, z) }; koszt = d + kara; break;
    }
  }
  if (best) return best;
  let d = 0; while (d < 40) { const x = c.x + Math.cos(c.a) * (d + 4), z = c.z + Math.sin(c.a) * (d + 4); if (!mokro(x, z) || zasloniete(x, z, T, szczyt)) break; d += 4; }
  return { x: c.x + Math.cos(c.a) * d, z: c.z + Math.sin(c.a) * d, y: T };
}
/** Spod mostu: najbliższe miejsce pod gołym niebem, do którego da się podpłynąć prosto, bez ściany i filaru po drodze. */
function spodMostu(c) {
  let best = null, koszt = 1e9;
  for (let i = 0; i < PROMIENIE; i++) {
    const kat = i / PROMIENIE * Math.PI * 2, a = c.a + kat, kara = 6 * (1 - Math.cos(kat));
    for (let d = 2; d < 150 && d + kara < koszt; d += 2) {
      const x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d, y = dno(x, z, -1e9); if (y === null || y > c.y + 2.5 && y > lustro(x, z) - 1 || scianaWody(x, z, d < 5 ? 0.3 : 1.2, c.y)) break;
      if (inWater(x, z) && inWater(x + Math.cos(a) * 3, z + Math.sin(a) * 3) && !zasloniete(x, z, lustro(x, z), lustro(x, z) + BRZEG + ZAPAS)) { best = { x, z }; koszt = d + kara; }
    }
  }
  return best;
}
/** Zaczyna wyskok, a spod mostu najpierw wypływa. false: nie ma jak. */
export function wyskocz(c) {
  const k = cel(c); if (!k) { const p = spodMostu(c); if (!p) return false; c.wyskok = { plyn: p, t: Math.hypot(p.x - c.x, p.z - c.z) / PLYN + 0.5 }; Object.assign(c, { wings: false, drift: 0, burn: 0, spin: 0, utkWoda: 0 }); return true; }
  const T = lustro(c.x, c.z), szczyt = Math.max(k.y, T + BRZEG) + ZAPAS, vy = Math.sqrt(2 * G * Math.max(1, szczyt - c.y));
  c.wyskok = { ...k, t: vy / G + Math.sqrt(2 * (szczyt - k.y) / G) }; Object.assign(c, { vy, air: true, airTime: 0, wings: false, drift: 0, burn: 0, spin: 0, stick: false, from: [c.x, c.z], utkWoda: 0 }); return true;
}
/** Jeden krok lotu. Pod wodą auto najpierw idzie w górę wzdłuż muru, a dopiero nad nim w bok. false: lot skończony, dalej zwykła jazda. */
export function lec(c, dt, R0) {
  if (c.wyskok.plyn) {
    const { plyn: p } = c.wyskok, X = p.x - c.x, Z = p.z - c.z, L = Math.hypot(X, Z), v = Math.min(PLYN, L / dt), k = wrap(Math.atan2(Z, X) - c.a); c.vx = L ? X / L * v : 0; c.vz = L ? Z / L * v : 0; c.vy = 0; c.x += c.vx * dt; c.z += c.vz * dt; c.y = Math.max(c.y, dno(c.x, c.z, -1e9) ?? c.y); c.yaw = Math.max(-5, Math.min(5, k * 6)); c.a = wrap(c.a + c.yaw * dt); c.speed = c.vx * Math.cos(c.a) + c.vz * Math.sin(c.a); c.air = true;
    if (L > 1 && (c.wyskok.t -= dt) > 0) return true; c.wyskok = null; return !!cel(c) && wyskocz(c);
  }
  const w = c.wyskok, dx = w.x - c.x, dz = w.z - c.z, D = Math.hypot(dx, dz), v = Math.min(70, D / Math.max(dt, w.t)); w.t -= dt; c.vy -= G * dt; c.y += c.vy * dt; c.airTime += dt;
  c.vx = D ? dx / D * v : 0; c.vz = D ? dz / D * v : 0; const x = c.x + c.vx * dt, z = c.z + c.vz * dt, nos = 2.2;
  if (c.y < height(x, z) + 0.4 && c.vy > 0 && (kladka(x, z) || [0, nos, -nos].some(e => scianaWody(x + Math.cos(c.a) * e, z + Math.sin(c.a) * e, R0, c.y)))) c.vx = c.vz = 0; else { c.x = x; c.z = z; }
  if (D > 3) { const k = wrap(Math.atan2(dz, dx) - c.a); c.yaw = Math.max(-5, Math.min(5, k * 5)); c.a = wrap(c.a + c.yaw * dt); }
  c.speed = c.vx * Math.cos(c.a) + c.vz * Math.sin(c.a); c.slip = 0; c.steer = 0; c.pitch += ((c.robot ? 0 : Math.max(-0.35, Math.min(0.75, c.vy * 0.028))) - c.pitch) * Math.min(1, dt * 7); c.roll *= Math.max(0, 1 - 6 * dt);
  if (w.t > 0 && (c.vy > 0 || c.y > w.y + 0.3)) return true;
  c.wyskok = null; const V = Math.hypot(c.vx, c.vz), q = V > 4 ? 4 / V : 1; c.vx *= q; c.vz *= q; c.vy = Math.max(c.vy, -12); c.yaw = 0; return false;
}
