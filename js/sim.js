// Fizyka wyścigu, moce i boty. Bez DOM i three.js.
import { SPACING, clamp, groundAt, pointAt, project } from './tracks.js';
import { krokParkingu, naParkingu } from './parking-pb.js';
import { podZiemia, sciana, tunele, wSrodku, wlaczTunele } from './tunele.js';
import { USKOK, bridge, dach, dno, domyPrzy, grunt, height, inBuilding, inWater, lustro, podBrzegiem, ramp, roof, outside, scianaDachu, scianaWody, tafla, touch, wObrysie, wallOn, wayOut } from './miasto.js';
import { strike } from './ruch.js';
import { parkedKind } from './ulica.js';
import { BIEGI } from './auta.js';
import { rozwal, stepRobot } from './burzenie.js';

export const STEP = 1 / 60;
export const POWERS = {
  turbo: 'Turbo', rakieta: 'Rakieta', olej: 'Olej', tarcza: 'Tarcza', emp: 'Zakłócacz',
};

// Jednostki: 2 = 1 metr. VMAX 57 to ok. 103 km/h.
const G = 30, VMAX = 57, ACCEL = 27, BOOST_VMAX = 74, BOOST_ACCEL = 46, BRAKE = 50;
const GRIP = 46;          // największe przyspieszenie boczne, jakie utrzymają opony
const RADIUS = 6.5;       // najciaśniejszy skręt przy małej prędkości
const CHARGE = 5;         // jazda swobodna: co tyle sekund wraca turbo
/** Osiągi zwykłego auta RC; w jeździe swobodnej wybrane auto może mieć własne (auta.js). */
const SLOW = { v: VMAX, a: ACCEL, bv: BOOST_VMAX, ba: BOOST_ACCEL, b: BRAKE, g: GRIP };
const HIT_R = 1.45, BOX_R = 2.9;
const mod = (i, n) => ((i % n) + n) % n;
const wrap = d => Math.atan2(Math.sin(d), Math.cos(d));

export function createCar(track, slot, bot = null, at = null) {
  const prog = at ? 0 : -(5 + slot * 3.2), lat = at ? 0 : (slot % 2 ? 1 : -1) * track.half * 0.42;
  const p = at ?? pointAt(track, prog, lat);
  return {
    slot, bot, x: p.x, y: height(p.x, p.z), hop: 0, z: p.z, a: p.a, vx: 0, vy: 0, vz: 0,
    steer: 0, speed: 0, slip: 0, air: false, wings: false, airTime: 0, pitch: 0, roll: 0, yaw: 0,
    progress: prog, lat, power: null, boost: 0, shield: 0, jam: 0, spin: 0, safe: 0, charge: 0, drift: 0, fuse: 0,
    finish: null, usePrev: false, botWait: 2, best: prog, stuck: 0, home: [{ ...p }, { ...p }], homeWait: 0, dmg: 0,
  };
}

export function createWorld(track, laps, rng = Math.random) {
  wlaczTunele(!!track.free);
  return {
    track, laps, rng, time: 0, cars: [], shots: [], events: [],
    boxes: track.items.map(b => ({ ...b, ...pointAt(track, b.s, b.lat), wait: 0 })),
    nextId: 0,
  };
}

export const rank = cars => [...cars].sort((a, b) =>
  (a.finish ?? Infinity) - (b.finish ?? Infinity) || b.progress - a.progress);
export const lapOf = (w, c) => clamp(Math.floor(c.progress / w.track.N) + 1, 1, w.laps);

/** Rozbijalne przeszkody: od jakiej prędkości puszczają i ile auto przy tym traci. */
const KRUCHE = { tree: [48, 0.34], lamp: [15, 0.8], sign: [8, 0.92], light: [15, 0.82],
  fence: [9, 0.92], hedge: [7, 0.84], rail: [32, 0.7], stop: [26, 0.62], bench: [8, 0.9], bin: [5, 0.96], bells: [14, 0.82], rack: [12, 0.86], bikes: [12, 0.86], charger: [14, 0.85], vend: [16, 0.8], post: [10, 0.9], clock: [18, 0.8], bollard: [16, 0.86], board: [28, 0.66], column: [30, 0.6], gate: [7, 0.94] };
/** Uderzenie w latarnię, znak albo zaparkowane auto. Zwraca true, gdy przeszkoda ustąpiła. */
export function smash(w, o, c) {
  if (o.gone) return true; if (!w.traffic) return false; const v = Math.hypot(c.vx, c.vz);
  if (o.kind === 'parked') { if (v < 7) return false; o.all.forEach(q => { q.gone = true; }); w.traffic.loosen(o.p[0], o.p[1], o.p[2] + (o.p[3] > 0.6 ? Math.PI : 0), Math.floor(o.p[3] * 7919) % 8, parkedKind(o.p)); }
  else { const [min, keep] = KRUCHE[o.kind]; if (v < min) return false; o.gone = true; c.vx *= keep; c.vz *= keep; }
  w.events.push({ type: 'smash', slot: c.slot, kind: o.kind, p: o.p, x: o.at?.[0] ?? o[0], y: height(o[0], o[1]), z: o.at?.[1] ?? o[1], vx: c.vx, vz: c.vz, power: v }); return true;
}
/** Wgniecenie: im mocniej, tym więcej uszkodzeń. (nx, nz) wskazuje od przeszkody do auta. */
export function hurt(w, c, nx, nz, power) { if (power < 12) return; c.dmg = Math.min(1, c.dmg + (power - 8) * 0.004); emit(w, 'dent', c, { power, nx, nz }); }

/** Najwyższe prędkości pod wodą. */
const WODA = { v: 27, bv: 40 };
/** Wjazd do wody i wyjazd z niej: plusk, zgaszony ogień, złożone skrzydła. */
function woda(w, c, T, zan) {
  const was = c.woda ?? 0; c.woda = zan; if (zan > 0.35 && was <= 0.35) { const p = Math.hypot(c.vx, c.vz) * 0.5 + Math.max(0, -c.vy); if (p > 5) emit(w, 'plusk', c, { y: T, power: p }); c.wings = false; }
  if (zan > 0.6) c.fuse = 0;
}

export const emit = (w, type, c, extra) => w.events.push({ type, slot: c.slot, x: c.x, y: c.y, z: c.z, ...extra });

export function hit(w, car, type) {
  if (car.safe > 0) return false;
  if (car.shield > 0) { car.shield = 0; car.safe = 0.8; emit(w, 'block', car); return false; }
  car.spin = 1.1; car.safe = 2.4; car.boost = 0;
  car.vx *= 0.3; car.vz *= 0.3;
  if (type === 'rocket') { car.vy = 5; car.air = true; }
  emit(w, type === 'rocket' ? 'boom' : 'spin', car);
  return true;
}

function pickPower(w, car) {
  const order = rank([...w.cars, ...(w.goscie ?? [])]), n = order.length, back = n > 1 ? order.indexOf(car) / (n - 1) : 0.5;
  const table = n === 1 ? { turbo: 1 } : back === 0
    ? { olej: 4, tarcza: 4, turbo: 1 }
    : { turbo: 3, rakieta: 3 + back * 2, olej: 1.5 - back, tarcza: 1.5, emp: back * 2 };
  let r = w.rng() * Object.values(table).reduce((a, b) => a + b, 0);
  for (const [k, v] of Object.entries(table)) if ((r -= v) <= 0) return k;
  return 'turbo';
}

export function usePower(w, car) {
  const p = car.power;
  if (!p || car.spin > 0) return;
  car.power = null;
  emit(w, 'use', car, { power: p });
  if (p === 'turbo') car.boost = Math.max(car.boost, 2);
  else if (p === 'tarcza') car.shield = 8;
  else if (p === 'emp') {
    for (const o of w.cars) if (o !== car && o.finish === null) {
      if (o.shield > 0) { o.shield = 0; emit(w, 'block', o); } else { o.jam = 2.6; emit(w, 'jam', o); }
    }
  } else {
    const oil = p === 'olej', s = car.progress + (oil ? -2.6 : 2.2), pt = pointAt(w.track, s, car.lat);
    w.shots.push({ type: p, id: w.nextId = (w.nextId || 0) + 1, owner: car, s, lat: car.lat, ...pt, y: oil ? pt.y : Math.max(pt.y + 1, car.y + 0.6), life: oil ? 30 : 4.5, arm: 0.5 });
  }
}

/** Moc użyta przez gracza z innego urządzenia: olej, rakieta i zakłócacz działają też na nasze auta. */
export function cudzaMoc(w, gosc, power, progress, lat) { if (w.track.free || !['olej', 'rakieta', 'emp'].includes(power)) return; usePower(w, { ...gosc, slot: -1, power, progress, lat: clamp(lat, -w.track.half, w.track.half), spin: 0 }); }

function stepShots(w, dt) {
  const { track } = w;
  for (const o of w.shots) {
    o.life -= dt; o.arm -= dt;
    if (o.type === 'rakieta') {
      o.s += (105 * dt) / SPACING;
      let target = null, best = 45;
      for (const c of w.cars) {
        const gap = c === o.owner ? -1 : c.progress - o.s;
        if (gap > -1 && gap < best && c.finish === null) { best = gap; target = c; }
      }
      if (target) o.lat += clamp(target.lat - o.lat, -30 * dt, 30 * dt);
      const p = pointAt(track, o.s, o.lat);
      o.x = p.x; o.z = p.z; o.a = p.a;
      const wantY = target && best < 12 ? target.y + 0.8 : p.y + 1.2;
      o.y += (wantY - o.y) * Math.min(1, dt * 12);
    }
    for (const c of w.cars) {
      if ((c === o.owner && o.arm > 0) || c.finish !== null) continue;
      const r = o.type === 'olej' ? 2.6 : 2.8;
      if ((c.x - o.x) ** 2 + (c.z - o.z) ** 2 < r * r && Math.abs(c.y - o.y) < (o.type === 'olej' ? 0.7 : 3)) {
        if (o.type === 'rakieta' && c === o.owner) continue;
        hit(w, c, o.type === 'rakieta' ? 'rocket' : 'oil');
        o.life = 0; break;
      }
    }
    if (o.life <= 0 && o.type === 'rakieta') w.events.push({ type: 'fizzle', x: o.x, y: o.y, z: o.z });
  }
  w.shots = w.shots.filter(o => o.life > 0);
}

/** Samolot zaczyna w powietrzu, bo z wąskiej ulicy trudno wystartować. */
export function launch(c) {
  if (c.spec?.fly !== 'samolot') return; c.y = height(c.x, c.z) + 75; c.vx = Math.cos(c.a) * 95; c.vz = Math.sin(c.a) * 95; c.vy = 0; c.nose = 0; c.speed = 95; c.air = true; c.hop = 75; c.safe = 2;
}
/** Przenosi auto w inne miejsce miasta. */
export function moveTo(c, p) {
  Object.assign(c, { x: p.x, z: p.z, y: height(p.x, p.z), a: p.a, vx: 0, vy: 0, vz: 0, yaw: 0, speed: 0, slip: 0, hop: 0, air: false, wings: false, airTime: 0, nose: 0, pitch: 0, roll: 0, drift: 0, fuse: 0, spin: 0, boost: 0, stuck: 0, safe: 2, homeWait: 2, nad: false, naDachu: false, woda: 0 });
  c.home = [{ x: p.x, y: c.y, z: p.z, a: p.a }, { x: p.x, y: c.y, z: p.z, a: p.a }]; launch(c);
}
function respawn(w, c) {
  const s = c.progress + 2, p = w.track.free ? c.home[0] : pointAt(w.track, s, 0);
  Object.assign(c, { x: p.x, y: Math.max(p.y ?? -1e9, height(p.x, p.z)), hop: 0, z: p.z, a: p.a, vx: 0, vy: 0, vz: 0, yaw: 0, speed: 0, slip: 0, air: false, wings: false, airTime: 0, lat: 0, nose: 0, pitch: 0, drift: 0, fuse: 0, safe: 2, spin: 0, boost: 0, stuck: 0, homeWait: 2, nad: false, naDachu: false, woda: 0 });
  if (!w.track.free) c.progress = c.best = s; else launch(c);
  emit(w, 'respawn', c);
}

/** Odbicie od przeszkody o normalnej (nx, nz): auto ślizga się wzdłuż niej, trze i obraca się wokół miejsca uderzenia (e: jak daleko od środka auta). */
function bounce(w, c, nx, nz, e = 0) {
  const vn = c.vx * nx + c.vz * nz;
  if (vn >= 0) return;
  if (e) c.yaw = clamp(c.yaw + (Math.cos(c.a) * nz - Math.sin(c.a) * nx) * Math.sign(e) * Math.min(2.6, -vn * 0.09), -4, 4);
  { const vt = Math.abs(-c.vx * nz + c.vz * nx); if (vt > 9 && (w.time - (c.iskra ?? -1)) > 0.05) { c.iskra = w.time; emit(w, 'iskry', c, { nx, nz, e, power: vt }); } }
  const k = 1 - Math.min(0.45, -vn * 0.012);
  c.vx = (c.vx - nx * vn * 1.15) * k; c.vz = (c.vz - nz * vn * 1.15) * k;
  if (-vn > 7) emit(w, 'wall', c, { power: -vn });
  hurt(w, c, nx, nz, -vn);
}

/** Najszybszy skręt (rad/s) przy danej prędkości: ogranicza go promień, a potem przyczepność. */
const turnLimit = (u, g = GRIP, r = RADIUS) => Math.min(Math.abs(u) / r, g * 0.92 / Math.max(1, Math.abs(u)));

/** Wybuch: odrzuca auta w pobliżu. */
export function blast(w, x, y, z, but = null) {
  w.events.push({ type: 'boom', x, y, z }); if (w.track.free) rozwal(w, x, y, z, 60, 7);
  for (const c of w.cars) { const dx = c.x - x, dz = c.z - z, d = Math.hypot(dx, dz) || 1; if (c === but || d > 20 || Math.abs(c.y - y) > 12) continue; const k = (1 - d / 20) * 34; c.vx += dx / d * k; c.vz += dz / d * k; c.vy = Math.max(c.vy, k * 0.45); c.y += 0.3; c.air = true; c.airTime = 0; hurt(w, c, dx / d, dz / d, k); }
  for (const o of w.traffic?.cars ?? []) { const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz) || 1; if (d < 0.5 || d > 22) continue; const k = (1 - d / 22) * 70 + 20; w.traffic.shove(o, x, z, dx / d * k, dz / d * k); }
}
/** Ląd albo tafla wody. */
const poziom = (x, z) => inWater(x, z) ? lustro(x, z) : height(x, z);
/** Lot samolotu i drona. Gaz: do przodu, moc: w górę, hamulec: w dół. */
function stepFly(w, c, input, dt) {
  const height = poziom; c.woda = 0; // nad rzeką leci się aż do tafli
  c.wings = false; const S = c.spec, plane = S.fly === 'samolot', gas = !!input.gas, up = !!input.use, down = !!input.brake, steer = clamp(+input.steer || 0, -1, 1); c.safe = Math.max(0, c.safe - dt); c.spin = 0; c.boost = 0; c.drift = 0; c.fuse = 0; c.power = null; c.usePrev = up; c.gas = gas || c.air;
  c.steer += clamp(steer - c.steer, -5 * dt, 5 * dt); const soil = height(c.x, c.z), top = roof(c.x, c.z), deck = bridge(c.x, c.z, c.y)?.y ?? -1e9, land = Math.max(soil, deck, top !== null && c.y > top - 2.5 ? top : -1e9);
  const low = c.y - land < 0.3; let u = c.vx * Math.cos(c.a) + c.vz * Math.sin(c.a), s = -c.vx * Math.sin(c.a) + c.vz * Math.cos(c.a);
  if (plane) {
    const want = gas ? S.v : low ? 0 : 88; u += clamp(want - u, -(low ? (down ? 40 : 9) : 14) * dt, S.a * dt); s *= Math.max(0, 1 - 5 * dt);
    const lift = u > 46, nose = !lift ? (low ? 0 : -0.5) : up || (low && u > 78 && !down) ? 0.55 : down ? (low ? 0 : -0.5) : 0; c.nose = (c.nose ?? 0) + (nose - (c.nose ?? 0)) * Math.min(1, dt * (lift ? 2.4 : 0.9));
    c.yaw = c.steer * (low ? Math.min(1.2, Math.abs(u) * 0.05) : 0.95); c.vy = u * Math.sin(c.nose); if (c.y - soil > 420) c.vy = Math.min(c.vy, 0);
    c.pitch = c.nose; c.roll += ((low ? 0 : c.steer * 0.95) - c.roll) * Math.min(1, dt * 4);
  } else {
    const back = down && low; u += clamp((gas ? S.v : back ? -14 : 0) - u, -34 * dt, 44 * dt); s *= Math.max(0, 1 - 2.4 * dt); c.vy += clamp((up ? 24 : down && !low ? -20 : 0) - c.vy, -52 * dt, 52 * dt); if (c.y - soil > 300) c.vy = Math.min(c.vy, 0); c.yaw = c.steer * 2.3;
    c.pitch += ((low ? 0 : -clamp(u * 0.006, -0.2, 0.36)) - c.pitch) * Math.min(1, dt * 6); c.roll += ((low ? 0 : c.steer * 0.38) - c.roll) * Math.min(1, dt * 6);
  }
  const vx = u * Math.cos(c.a) - s * Math.sin(c.a), vz = u * Math.sin(c.a) + s * Math.cos(c.a); c.a = wrap(c.a + c.yaw * dt); if (plane) { const k = Math.hypot(vx, vz) * Math.sign(u || 1); c.vx = Math.cos(c.a) * k; c.vz = Math.sin(c.a) * k; } else { c.vx = vx; c.vz = vz; }
  c.x += c.vx * dt; c.z += c.vz * dt; c.y += c.vy * dt; const crash = v => { blast(w, c.x, c.y, c.z, c); if (v > 0) respawn(w, c); };
  const floor = Math.max(height(c.x, c.z), deck, top !== null && land === top ? roof(c.x, c.z) ?? -1e9 : -1e9);
  if (c.y <= floor) { const hard = -c.vy; c.y = floor; if (plane && hard > 30) { crash(1); return; } if (hard > 9) emit(w, 'land', c, { power: hard }); c.vy = 0; if (plane && c.nose < 0) c.nose = 0; }
  const hop = c.y - Math.max(height(c.x, c.z), deck), R = plane ? 2 : 1.4;
  for (let k = 0; k < 2; k++) { const q = touch(c.x, c.z, R, hop); if (!q || (top !== null && c.y >= top - 0.5)) break; if (q.o.kind && smash(w, q.o, c)) continue; const vn = c.vx * q.nx + c.vz * q.nz; c.x += q.nx * q.deep; c.z += q.nz * q.deep; if (plane && vn < -34) { crash(1); return; } bounce(w, c, q.nx, q.nz); }
  if (hop < 3) { const q = w.traffic?.contact(c.x, c.y, c.z, R); if (q) { c.x += q.nx * q.deep; c.z += q.nz * q.deep; const vn = (c.vx - q.car.vx) * q.nx + (c.vz - q.car.vz) * q.nz; if (vn < -8) w.traffic.shove(q.car, c.x, c.z, -q.nx * -vn, -q.nz * -vn); if (plane && vn < -34) { crash(1); return; } bounce(w, c, q.nx, q.nz); } }
  if (hop < 0.4 && deck < -1e8 && inWater(c.x, c.z)) { emit(w, 'fall', c); respawn(w, c); return; } if (outside(c.x, c.z)) { respawn(w, c); return; }
  c.air = c.y - floor > 0.3; c.hop = hop; c.deck = false; c.jolt = 0; c.gap = 0; c.airTime = 0; c.speed = c.vx * Math.cos(c.a) + c.vz * Math.sin(c.a); c.slip = 0;
  if ((c.homeWait -= dt) <= 0 && !touch(c.x, c.z, 5) && !inWater(c.x, c.z)) { c.homeWait = 1.5; c.home = [c.home[1], { x: c.x, y: height(c.x, c.z), z: c.z, a: c.a }]; }
}

/** Szybowanie na skrzydłach (jazda swobodna): nos wyznacza kierunek, turbo unosi i przyspiesza, hamulec składa skrzydła. */
function glide(c, S, dt) {
  c.yaw += (c.steer * 1.15 - c.yaw) * Math.min(1, dt * 4); c.a = wrap(c.a + c.yaw * dt);
  const cs = Math.cos(c.a), sn = Math.sin(c.a); let u = c.vx * cs + c.vz * sn, s = (-c.vx * sn + c.vz * cs) * Math.max(0, 1 - 3 * dt);
  if (c.boost > 0) u += Math.max(0, Math.max(S.bv, 85) - u) * Math.min(1, dt * 1.6); else u -= (u - 36) * 0.07 * dt;
  const high = c.y - height(c.x, c.z) > 300, want = c.boost > 0 ? (high ? 0 : 19) : -4.5 - Math.max(0, 26 - u) * 0.9;
  c.vy = c.vy > want ? Math.max(want, c.vy - G * 0.42 * dt) : Math.min(want, c.vy + 52 * dt);
  c.vx = u * cs - s * sn; c.vz = u * sn + s * cs;
}

/** Pion i spadek połaci pod autem stojącym na dachu; brzeg i wyższa ściana nie przechylają nadwozia. */
function polacPod(c, sk) {
  const n = dach(c.domy, c.x, c.z, 1) ?? { y: c.y, gx: 0, gz: 0 }, e = 1.4 * sk, os = (dx, dz) => { const k = n.gx * dx + n.gz * dz, H = f => { const p = dach(c.domy, c.x + dx * e * f, c.z + dz * e * f); return p && Math.abs(p.y - n.y) < USKOK + e * Math.max(Math.hypot(p.gx, p.gz), Math.abs(k)) ? (p.y - n.y) * f / e : k; }; return Math.atan((H(1) + H(-1)) / 2); }, cs = Math.cos(c.a), sn = Math.sin(c.a);
  return { climb: os(cs, sn), bank: os(-sn, cs), gx: n.gx, gz: n.gz, t: Math.hypot(n.gx, n.gz) };
}
/** Czy auto po zejściu z dachu styka się jeszcze z domem: stoi w jego obrysie albo tuż przy ścianie. */
const przyDomu = (c, R0, KOLA) => KOLA.some(e => { const x = c.x + Math.cos(c.a) * e, z = c.z + Math.sin(c.a) * e; return !!touch(x, z, R0, 0)?.o.dom || c.domy.some(q => wObrysie(q.r, x, z)); });

function stepCar(w, c, input, dt) {
  if (w.track.free && c.spec?.fly) return stepFly(w, c, input, dt);
  const { track } = w, sk = track.free ? c.skala ?? 1 : 1, R0 = sk > 1 ? 1.72 : 0.95, E0 = sk > 1 ? 2.8 : 0.95, KOLA = sk > 1 ? [E0, -E0, 1.4, -1.4, 0] : [E0, 0, -E0];
  let base = (track.free && c.spec) || SLOW; if (track.free && c.bieg !== undefined && !c.robot) base = { ...base, a: base.a * 0.46, b: base.b * 0.68, g: base.g * 0.82, ba: base.ba * 0.62 }; // spokojniej, jak prawdziwe auto
  const bieg = track.free && c.bieg && !c.robot ? BIEGI[c.bieg] / 1.8 : Infinity, W = w.warunki?.grip ?? 1, S = W < 1 ? { ...base, g: base.g * W, a: base.a * (0.35 + 0.65 * W), b: base.b * W ** 0.85, ba: base.ba * (0.5 + 0.5 * W) } : { ...base }; // na mokrym, śniegu i lodzie opony trzymają słabiej
  for (const k of ['boost', 'shield', 'jam', 'spin', 'safe']) c[k] = Math.max(0, c[k] - dt);
  c.trzyma = W;
  const free = c.spin <= 0, reczny = free && !c.air && !!input.drift, brake = !!input.brake || reczny, gas = free && (!!input.gas || !!input.drift); // przycisk „Drift” na telefonie: gaz i ręczny pod jednym palcem
  c.gas = gas && (!brake || reczny); c.hamuje = !!input.brake; // dla dźwięku silnika i świateł
  let steer = free ? clamp(+input.steer || 0, -1, 1) : 0;
  if (c.jam > 0) steer = clamp(steer * 0.55 + Math.sin(w.time * 9 + c.slot) * 0.35, -1, 1);
  c.steer += clamp(steer - c.steer, -7 * dt, 7 * dt);

  const maks = () => (c.boost > 0 ? Math.min(S.bv, bieg * 1.45 + 6) : Math.min(S.v, bieg)) * (c.jam > 0 ? 0.62 : 1) * (c.pace ?? 1) * (track.free ? 1 - c.dmg * 0.35 : 1);
  let u = c.vx * Math.cos(c.a) + c.vz * Math.sin(c.a), s = -c.vx * Math.sin(c.a) + c.vz * Math.cos(c.a);
  const before = u, cx = Math.cos(c.a) * 1.4 * sk, cz = Math.sin(c.a) * 1.4 * sk;
  const T = track.free ? tafla(c.x, c.z, c.y) : null, zan = T === null ? 0 : clamp((T - c.y) / (1.5 * sk), 0, 1); woda(w, c, T, zan);
  // Pochylenie ulicy: wzdłuż auta i w poprzek
  const soil = (x, z) => { let t = track.free ? grunt(x, z, c.y) : height(x, z); if (T !== null || c.woda > 0) t = t > c.y + 3.5 ? c.y : Math.max(t, c.y - 2.5); return (track.free && bridge(x, z, Math.max(t, c.y))?.y) || t; };
  const D = c.naDachu && !c.air ? polacPod(c, sk) : null, strome = D ? clamp((D.t - 0.35) / 0.65, 0, 1) : 0; if (strome) { S.a *= 1 - 0.75 * strome; S.ba *= 1 - 0.6 * strome; S.b *= 1 - 0.6 * strome; S.g = S.g * (1 - strome) ** 2 + 2; } // na stromej połaci opony trzymają i ciągną słabiej
  if (zan) { S.v += (WODA.v - S.v) * zan; S.bv += (WODA.bv - S.bv) * zan; S.a *= 1 - 0.35 * zan; S.ba *= 1 - 0.45 * zan; S.g *= 1 - 0.45 * zan; S.b *= 1 - 0.3 * zan; } // woda stawia opór
  const climb = D ? D.climb : Math.atan((soil(c.x + cx, c.z + cz) - soil(c.x - cx, c.z - cz)) / (2.8 * sk)), bank = D ? D.bank : Math.atan((soil(c.x - cz, c.z + cx) - soil(c.x + cz, c.z - cx)) / (2.8 * sk));
  const vmax = maks(); if (c.air && zan) { const k = Math.max(0, 1 - 1.6 * zan * dt); c.vx *= k; c.vz *= k; }
  if (!c.air) {
    // Hamulec w ciasnym skręcie przy prędkości zrywa tył, jak ręczny
    const me = !c.bot && c.finish === null && free, angle = Math.atan2(Math.abs(s), Math.max(1, u));
    if (me && !c.drift && gas && brake && (reczny ? Math.abs(c.steer) > 0.12 && u > 11 : Math.abs(c.steer) > 0.3 && u > 16)) { c.drift = 0.01; c.yaw += Math.sign(c.steer) * 1.1; }
    if (c.drift) { // drift trwa, dopóki auto jedzie bokiem; długi nagradza krótkim turbo
      c.drift += dt; if (!me || u < 9 || (c.drift > 0.5 && angle < 0.09) || (brake && !gas && c.drift > 0.55)) { if (c.drift > 1.1 && me && u > 12) { c.boost = Math.max(c.boost, c.drift > 2.4 ? 1.3 : 0.65); emit(w, 'drift', c, { power: c.drift }); } c.drift = 0; }
    }
    // Gaz z hamulcem na postoju: koła buksują, a skręt kręci bączki; po puszczeniu hamulca auto wystrzeliwuje
    const burn = track.free && me && !c.drift && gas && brake && Math.abs(u) < 12; if (burn) c.burn = (c.burn ?? 0) + dt; else { if (c.burn > 0.7 && gas && !brake) c.boost = Math.max(c.boost, Math.min(1.1, 0.35 + c.burn * 0.25)); c.burn = 0; }
    const slide = c.drift > 0, grip = !free ? 14 : slide ? S.g * 0.4 : S.g;
    if (burn) { const to = Math.abs(c.steer) > 0.2 ? 6.5 : 0; u += clamp(to - u, -34 * W * dt, 16 * dt); } else if (c.boost > 0 || (gas && (!brake || slide || reczny))) u += (c.boost > 0 ? S.ba : S.a) * (1 - (Math.max(0, u) / vmax) ** 2) * dt;
    else if (brake && !slide) u = u > 0.5 ? Math.max(0, u - S.b * dt) : Math.max(-16, u - 16 * (0.4 + 0.6 * W) * dt);
    else u -= Math.sign(u) * Math.min(Math.abs(u), (2.5 + Math.abs(u) * 0.16) * dt);
    if (gas || Math.abs(u) > 1.5) u -= 13 * Math.sin(climb) * dt; // pod górę ciężej, z góry szybciej
    if (u > vmax) u -= (u - vmax) * (1.4 + 2.6 * zan) * dt;
    const yaw = burn ? c.steer * 3.4 * Math.min(1, c.burn * 2) : c.steer * turnLimit(u, base.g * W ** 0.6, c.robot ? 3 : sk > 1 ? 10.5 : RADIUS) * (slide ? (angle > 0.72 && Math.sign(c.steer) === -Math.sign(s) ? 0.35 : 1.7) : 1) * Math.sign(u);
    c.yaw += (yaw - c.yaw) * Math.min(1, dt * 12);
    // Obrót nosa, potem opony ściągają prędkość z powrotem w kierunku jazdy
    const cs = Math.cos(c.a), sn = Math.sin(c.a), vx = u * cs - s * sn, vz = u * sn + s * cs;
    c.a = wrap(c.a + c.yaw * dt);
    const c2 = Math.cos(c.a), s2 = Math.sin(c.a);
    u = vx * c2 + vz * s2; s = -vx * s2 + vz * c2; { const q = clamp(s, -grip * dt, grip * dt); s -= q; if (slide) u += Math.abs(q) * 0.62; } // w drifcie auto prawie nie traci prędkości
    c.vx = u * c2 - s * s2; c.vz = u * s2 + s * c2;
    if (strome) { const k = G * strome / Math.sqrt(1 + D.t * D.t) * dt; c.vx -= D.gx * k; c.vz -= D.gz * k; } // ze stromego dachu auto się zsuwa
  }
  else if (c.wings) { if (brake) { c.wings = false; emit(w, 'wings', c, { power: 0 }); } else glide(c, S, dt); }
  else if (!c.bot) { c.yaw += (c.steer * 1.7 - c.yaw) * Math.min(1, dt * 5); c.a = wrap(c.a + c.yaw * dt); } // w locie można obrócić auto i wylądować bokiem
  const push = clamp((u - before) / dt / 60, -1, 1);
  const px = c.x, pz = c.z; c.x += c.vx * dt; c.z += c.vz * dt;
  const dol = track.free && podZiemia(px, pz, c.y); // w przejściu podziemnym: nic z powierzchni nas nie dotyczy
  const pod = T !== null && podBrzegiem(c.x, c.z, c.y); // poniżej brzegu: mosty i barierki są nad głową
  if (track.free && !dol && !pod && Math.abs(c.vx) + Math.abs(c.vz) > 30) { const f = wallOn(px, pz, c.x, c.z, Math.max(0, c.y - height(c.x, c.z)), !!c.nad); if (f !== null) { const k = Math.max(0, f - 0.3); c.x = px + (c.x - px) * k; c.z = pz + (c.z - pz) * k; } } // szybkie auto nie przeskakuje przez ścianę

  let naDachu = null, ziemia = null, hop = 0, land = track.free ? grunt(c.x, c.z, c.y) : height(c.x, c.z); // wysokość skoczni nad ulicą i samej ulicy
  if (track.free) {
    for (let k = 0; k < 2; k++) for (const e of KOLA) { const q = sciana(c.x + Math.cos(c.a) * e, c.z + Math.sin(c.a) * e, R0, c.y); if (!q) continue; c.x += q.nx * q.deep; c.z += q.nz * q.deep; bounce(w, c, q.nx, q.nz); c.a = wrap(c.a + (Math.cos(c.a) * q.nz - Math.sin(c.a) * q.nx) * Math.sign(e) * Math.min(0.05, q.deep * 0.3)); }
    if (dol) { land = grunt(c.x, c.z, c.y); if (c.vy > 0 && wSrodku(c.x, c.z) && (land < tunele.podloga + 0.1 && c.y > land + 3.4 || c.y > land + 4.4 && naParkingu(c.x, c.z, c.y))) c.vy = -2; }
    if (T !== null) { // mury nabrzeża i filary; gdy auto jakoś wyjedzie poza wodę, wraca
      for (let k = 0; k < 3; k++) { let q = null, f = 0; for (const e of KOLA) { const m = scianaWody(c.x + Math.cos(c.a) * e, c.z + Math.sin(c.a) * e, R0, c.y + Math.tan(climb) * e); if (m && (!q || m.deep > q.deep)) { q = m; f = e; } } if (!q) break; c.x += q.nx * q.deep; c.z += q.nz * q.deep; bounce(w, c, q.nx, q.nz, f); }
      land = grunt(c.x, c.z, c.y); if (land > c.y + 2) { c.x = px; c.z = pz; c.vx *= -0.2; c.vz *= -0.2; land = grunt(px, pz, c.y); }
    }
    const d = pod ? null : bridge(c.x, c.z, c.y), high = d && d.y - land > 1.5;
    if (d) {
      const over = Math.abs(d.lat) - d.half + (sk > 1 ? 2 : 1); land = Math.max(land, d.y);
      if (high && over > 0 && c.y < d.y + 2) { const e = Math.sign(d.lat); c.x -= d.nx * e * over; c.z -= d.nz * e * over; bounce(w, c, -d.nx * e, -d.nz * e); } // bariera na moście
    } else hop = dol ? 0 : ramp(c.x, c.z);
    if (hop - c.hop > 0.6 && !c.air) hop = Math.min(hop, c.hop);
    c.deck = !!high;
    // Nad dachami (c.nad) liczą się narysowane połacie i ściany, a nie obrys domu ze stałą wysokością nad ulicą. Z ulicy wchodzi się tu tylko lotem.
    if (dol || high) c.nad = c.naDachu = false; else if (pod) c.nad = false; else if (!c.nad && c.air && c.y - land > 1.2) { c.nad = true; c.utkn = 0; }
    if (c.nad) { c.domy = domyPrzy(c.x, c.z, 10); if (!c.naDachu && c.domy.some(q => q.brama && c.y < height(c.x, c.z) + q.h - 3 && KOLA.some(e => wObrysie(q.r, c.x + Math.cos(c.a) * e, c.z + Math.sin(c.a) * e)))) c.nad = false; } let polac = null; ziemia = land; // przez bramę wjeżdża się na parking
    let luz = 10 * dt; // przy dachach wypychamy płynnie, bez przeskoku
    if (!high && !dol && !pod) for (let k = 0; k < 3; k++) { // dwa koła: przód i tył auta
      let hit = null;
      for (const e of KOLA) { const X = c.x + Math.cos(c.a) * e, Z = c.z + Math.sin(c.a) * e; let q = touch(X, Z, R0, Math.max(0, c.y - height(c.x, c.z)), !!c.nad); if (c.nad) { const m = scianaDachu(c.domy, X, Z, R0, c.y + (D ? Math.tan(climb) * e : 0)); if (m && (!q || m.deep > q.deep)) q = m; } if (q && (!hit || q.deep > hit.deep)) hit = { ...q, e }; }
      if (!hit) break;
      if (hit.o.kind && smash(w, hit.o, c)) continue;
      if (c.nad) { luz += Math.max(0, -c.vx * hit.nx - c.vz * hit.nz) * dt; hit.deep = Math.min(hit.deep, luz); luz -= hit.deep; } c.x += hit.nx * hit.deep; c.z += hit.nz * hit.deep; { const vn = -(c.vx * hit.nx + c.vz * hit.nz); if (hit.o.dom && vn > 20) rozwal(w, c.x + Math.cos(c.a) * hit.e - hit.nx * R0, c.y + 2, c.z + Math.sin(c.a) * hit.e - hit.nz * R0, (vn - 14) * (c.mass ?? 1) * (c.robot ? 0.6 : 0.9), 3); if (hit.o.dom?.runal) { c.vx *= 0.6; c.vz *= 0.6; continue; } } bounce(w, c, hit.nx, hit.nz, hit.e);
      c.a = wrap(c.a + (Math.cos(c.a) * hit.nz - Math.sin(c.a) * hit.nx) * Math.sign(hit.e || 1) * (hit.e ? 1 : 0) * Math.min(0.05, hit.deep * 0.3));
    }
    if (c.nad) {
      const v = Math.hypot(c.vx, c.vz), lim = p => USKOK + Math.min(1.6, Math.hypot(p.gx, p.gz)) * v * dt + Math.max(0, -c.vy * dt * 2); let p = dach(c.domy, c.x, c.z, 1);
      if (p && c.y < p.y - lim(p)) { const o = dach(c.domy, px, pz, 1); if (!o || c.y >= o.y - lim(o)) { c.x = px; c.z = pz; const t = Math.hypot(p.gx, p.gz); if (t > 1) bounce(w, c, -p.gx / t, -p.gz / t); else if (v > 0.1) bounce(w, c, -c.vx / v, -c.vz / v); p = o; } else p = null; } // za stromo albo za wysoko: połać działa jak ściana
      if (p && p.y > land) { polac = p; land = p.y; }
      if (!polac && !c.air && c.y < ziemia + 1) { // zjechało na ziemię: ulica wraca, gdy auto odsunie się od domu
        if (!przyDomu(c, R0, KOLA)) c.nad = false; else if ((c.utkn = gas && v < 3 ? (c.utkn ?? 0) + dt : Math.max(0, (c.utkn ?? 0) - dt)) > 5) { c.utkn = 0; respawn(w, c); return; } // zamknięte podwórko
      } naDachu = polac;
    }
    if (!high && !dol && !pod && !c.nad && inBuilding(c.x, c.z)) { const y = roof(c.x, c.z); if (y !== null && c.y < y - 1.6) { const ok = !inBuilding(px, pz) ? [px, pz] : wayOut(c.x, c.z); if (!ok) { respawn(w, c); return; } c.x = ok[0]; c.z = ok[1]; c.vx *= -0.2; c.vz *= -0.2; } } // auto nigdy nie zostaje w środku budynku
    for (const e of w.traffic ? KOLA : []) { // auta z ulicy i te już rozbite
      const q = w.traffic.contact(c.x + Math.cos(c.a) * e, c.y, c.z + Math.sin(c.a) * e, R0); if (!q) continue; const o = q.car, M = c.mass ?? 1, m = o.kind.m;
      const vn = (c.vx - o.vx) * q.nx + (c.vz - o.vz) * q.nz; c.x += q.nx * q.deep; c.z += q.nz * q.deep; if (vn >= 0) continue;
      const J = -vn * 1.25 / (1 / M + 1 / m); c.vx += q.nx * J / M; c.vz += q.nz * J / M; if (e) c.yaw = clamp(c.yaw + (Math.cos(c.a) * q.nz - Math.sin(c.a) * q.nx) * Math.sign(e) * Math.min(2.4, J / M * 0.07), -4, 4);
      if (vn < -6 || o.wreck) w.traffic.shove(o, c.x - q.nx, c.z - q.nz, -q.nx * J * 1.4, -q.nz * J * 1.4); // auto z miasta leci trochę dalej, niż powinno
      if (vn < -6) { emit(w, 'crash', c, { power: -vn }); hurt(w, c, q.nx, q.nz, -vn); } if (vn < -45) c.spin = Math.max(c.spin, 0.7);
    }
    const big = [0, E0, -E0].map(e => strike(c.x + Math.cos(c.a) * e, c.y, c.z + Math.sin(c.a) * e, R0 + 0.3)).filter(Boolean).sort((a, b) => b.deep - a.deep)[0]; // tramwaj, pociąg albo samolot
    if (big) {
      c.x += big.nx * big.deep; c.z += big.nz * big.deep; const vn = (c.vx - big.vx) * big.nx + (c.vz - big.vz) * big.nz;
      if (vn < 0) {
        c.vx -= big.nx * vn * 1.35; c.vz -= big.nz * vn * 1.35; if (vn < -6) emit(w, 'bump', c, { power: -vn }); hurt(w, c, big.nx, big.nz, -vn);
        if (vn < -24 && !c.air) { c.spin = Math.max(c.spin, 1.1); c.vy = Math.min(11, -vn * 0.16); c.y += 0.5; c.air = true; c.airTime = 0; } // mocne uderzenie wyrzuca auto
      }
    }
    if (!high && !dol && c.hop < 0.5 && inWater(c.x, c.z) && dno(c.x, c.z, c.y) === null) { emit(w, 'fall', c); respawn(w, c); return; } // kafel bez danych o dnie
    if (outside(c.x, c.z)) { respawn(w, c); return; }
    if ((c.homeWait -= dt) <= 0 && Math.abs(u) > 6 && !c.nad && !(T !== null && c.y < T + 4) && !touch(c.x, c.z, 2.4)) { c.homeWait = 1.2; c.home = [c.home[1], { x: c.x, y: c.y, z: c.z, a: c.a }]; }
  } else {
    let pr = project(track, c.x, c.z, c.progress);
    const lim = track.half - 0.95 - Math.abs(Math.sin(c.a - pr.p.a)) * 0.85;
    if (Math.abs(pr.lat) > lim) {
      const side = Math.sign(pr.lat), over = Math.abs(pr.lat) - lim, nx = pr.p.s * side, nz = -pr.p.c * side;
      c.x += nx * over; c.z += nz * over; bounce(w, c, nx, nz);
      if (Math.abs(u) > 4) { const along = Math.cos(c.a - pr.p.a) >= 0 ? pr.p.a : pr.p.a + Math.PI; c.a = wrap(c.a + wrap(along - c.a) * Math.min(1, dt * 5)); }
      pr = project(track, c.x, c.z, c.progress);
    }
    hop = groundAt(track, pr.s, pr.lat);
    if (hop - c.hop > 0.5 && !c.air) hop = c.hop; // bok skoczni: auto przejeżdża obok, nie wskakuje
    c.progress = pr.s; c.lat = pr.lat;
  }

  // Auto ma własny ruch w pionie. Na garbie lub krawędzi odrywa się, gdy ziemia ucieka szybciej, niż ono spada.
  // Do 0.4 jednostki koła jeszcze sięgają ziemi (skok zawieszenia), powyżej to już lot bez przyczepności.
  const wjazd = naDachu ? Math.max(0, naDachu.gx * c.vx + naDachu.gz * c.vz) : 0, g = naDachu ? Math.min(land, c.y + (wjazd + 12) * dt) : land + hop, lekko = 1 - 0.55 * zan, y = c.y + c.vy * dt - (c.wings ? 0 : G * lekko * dt * dt / 2); c.jolt = 0; c.gap = Math.max(0, y - g);
  if (y > g) {
    if (!c.wings) c.vy -= G * (c.air ? (track.free && !c.bot ? 0.72 : 1) : 1.7) * lekko * dt; if (zan) c.vy += (clamp(c.vy, -11, 9) - c.vy) * Math.min(1, 7 * zan * dt); c.y = y; // sprężyny dociskają koła, zanim auto naprawdę wyleci
    if (c.air) c.airTime += dt;
    if (!c.air && c.gap > 0.4) { c.air = true; c.airTime = 0; 
      const kick = !c.bot && (c.lastHop ?? 0) > 0.8; c.vy = kick ? Math.max(c.vy, clamp(c.speed * (track.free ? 0.46 : 0.17), track.free ? 9 : 5, track.free ? 48 : 12)) : Math.min(c.vy, track.free ? 20 : 11); c.from = [c.x, c.z]; emit(w, 'jump', c, { power: c.vy }); } // skocznia wyrzuca tym wyżej, im szybciej jedzie auto
  } else {
    if (c.air && c.airTime > 0.2) emit(w, 'land', c, { power: (g - c.y) / dt - c.vy, time: c.airTime, far: c.from ? Math.hypot(c.x - c.from[0], c.z - c.from[1]) / 2 : 0 });
    const v = clamp((g - c.y) / dt, -25, naDachu ? Math.min(25, wjazd + 1) : 25); c.jolt = v - c.vy; c.vy = c.stick ? v : 0; c.stick = true; c.y = g; c.air = false; c.airTime = 0; c.wings = false;
  }
  const lift = c.air ? 0 : (hop - (c.lastHop ?? 0)) / dt; c.lastHop = hop; c.hop = c.y - (c.nad ? ziemia : land); c.naDachu = !!naDachu && !c.air;

  c.speed = c.vx * Math.cos(c.a) + c.vz * Math.sin(c.a);
  c.slip = Math.abs(-c.vx * Math.sin(c.a) + c.vz * Math.cos(c.a));
  // Nadwozie: nurkuje przy hamowaniu, przysiada przy gazie, przechyla się w zakręcie
  const pitch = c.wings ? clamp(c.vy * 0.018, -0.2, 0.34) : c.air ? clamp(c.vy * 0.025, -0.16, 0.16) : climb + clamp(lift * 0.018, 0, 0.18) + push * 0.05, roll = c.wings ? c.steer * 0.6 : clamp(-c.yaw * c.speed * 0.0011, -0.06, 0.06) - (c.air ? 0 : bank);
  c.pitch += (pitch - c.pitch) * Math.min(1, dt * 9); c.roll += (roll - c.roll) * Math.min(1, dt * 9);

  for (const b of track.boosts) {
    const ds = mod(c.progress - b.s + track.N / 2, track.N) - track.N / 2;
    if (!c.air && Math.abs(ds) < 2.4 && Math.abs(c.lat - b.lat) < 2.4) { if (c.boost < 0.5) emit(w, 'pad', c); c.boost = Math.max(c.boost, 0.8); }
  }
  if (!c.power && c.finish === null) for (const b of w.boxes) {
    if (b.wait <= 0 && (c.x - b.x) ** 2 + (c.z - b.z) ** 2 < BOX_R ** 2) { b.wait = 4; c.power = pickPower(w, c); emit(w, 'pickup', c, { power: c.power }); break; }
  }
  if (track.free && c.dmg >= 0.98 && !c.fuse && !(c.woda > 0.6)) c.fuse = 4; // rozbite auto płonie i wybucha, potem gracz dostaje nowe
  if (c.fuse > 0 && (c.fuse -= dt) <= 0) { c.fuse = 0; c.dmg = 0; blast(w, c.x, c.y, c.z, c); emit(w, 'nowe', c); respawn(w, c); return; }
  if (track.free && !c.power && (c.charge -= dt * (c.wings ? 1.5 : 1)) <= 0) c.power = 'turbo';
  if (c.robot) { stepRobot(w, c, input, dt); if (input.use && !c.usePrev && free && !c.air) { c.vy = 25; c.y += 0.5; c.air = true; c.airTime = 0; c.from = [c.x, c.z]; emit(w, 'jump', c, { power: c.vy }); } }
  else if (track.free && !c.bot && input.use && !c.usePrev && free && c.air && !c.wings) { c.wings = true; c.safe = 0; if (!brake) emit(w, 'wings', c, { power: 1 }); } // w powietrzu: najpierw skrzydła, potem turbo
  else if (track.free && !c.bot && input.use && !c.usePrev && free && !c.air && c.boost > 0 && c.speed > 14) { c.vy = clamp(14 + c.speed * 0.16, 15, 32); c.y += 0.5; c.air = true; c.airTime = 0; c.from = [c.x, c.z]; emit(w, 'jump', c, { power: c.vy }); } // drugie wciśnięcie w trakcie turbo: skok z miejsca
  else if (input.use && !c.usePrev && c.finish === null) { usePower(w, c); if (!c.power) c.charge = CHARGE; }
  c.usePrev = !!input.use;
  if (track.free) return;
  if (c.finish === null && c.progress >= w.laps * track.N) { c.finish = w.time; emit(w, 'finish', c); }
  // Kto długo nie posuwa się naprzód, wraca na środek toru
  if (c.progress > c.best + 1) { c.best = c.progress; c.stuck = 0; } else if (gas || c.bot) c.stuck += dt;
  if (c.stuck > 5) respawn(w, c);
}

/** Bot: hamuje przed zakrętem według jego promienia i omija innych. */
export function botInput(w, c, dt = STEP) {
  const { track } = w, slisko = w.warunki?.grip ?? 1, u = Math.max(1, Math.abs(c.speed)), wide = track.half - 2.6;
  let lat = clamp((c.bot?.lane ?? 0) * 4, -3.5, 3.5);
  const ahead = track.pts[mod(Math.round(c.progress + 8 + u * 0.3), track.N)].curv;
  lat += clamp(ahead * 90, -2.5, 2.5); // ścina zakręt od środka
  if (!c.power) for (const b of w.boxes) { const ds = mod(b.s - c.progress, track.N); if (b.wait <= 0 && ds > 3 && ds < 32 && Math.abs(b.lat - c.lat) < 3) { lat = b.lat; break; } }
  for (const r of track.ramps) { const ds = mod(r.s0 - c.progress, track.N); if (ds < 40 || ds > track.N - 6) lat = Math.min(lat, r.lat - r.half - 1.6); }
  for (const o of w.shots) { const ds = o.type === 'olej' ? o.s - c.progress : -1; if (ds > 0 && ds < 26 && Math.abs(o.lat - lat) < 3.4) lat = o.lat + (o.lat > 0 ? -4 : 4); }
  for (const o of w.cars) if (o !== c) { const ds = o.progress - c.progress; if (ds > 0 && ds < 7 && o.speed < c.speed + 2 && Math.abs(o.lat - lat) < 2.6) lat = o.lat + (o.lat > c.lat ? -3.2 : 3.2); }
  const B = c.tok ??= { lat: c.lat, ster: 0, gaz: true, ham: false }; lat = clamp(lat, -wide, wide); B.lat += clamp((lat - B.lat) * 2.2, -7, 7) * dt; lat = B.lat; // zmienia tor płynnie, nie szarpie kierownicą

  const look = (5 + u * 0.2) / SPACING, p = pointAt(track, c.progress + look, lat), d = wrap(Math.atan2(p.z - c.z, p.x - c.x) - c.a);
  const kier = clamp(2 * u * Math.sin(d) / (look * SPACING) / turnLimit(u, GRIP * slisko ** 0.6), -1, 1); B.ster += clamp(kier - B.ster, -4 * dt, 4 * dt); const steer = B.ster;
  let want = 99;
  for (let k = 1; k < 45; k += 2) { const q = Math.abs(track.pts[mod(Math.round(c.progress) + k, track.N)].curv); if (q > 0.004) want = Math.min(want, Math.sqrt(GRIP * slisko * 0.72 / q + 2 * 34 * slisko ** 0.85 * k * SPACING * 0.8)); }

  let use = false;
  if (c.power && (c.botWait -= dt) <= 0 && (c.power !== 'turbo' || want > 80)) { use = true; c.botWait = 1.5 + w.rng() * 4; }
  B.ham = u > want + (B.ham ? 0.3 : 2.5); B.gaz = !B.ham && u < want + (B.gaz ? 0.4 : -1.2); return { steer, gas: B.gaz, brake: B.ham, use };
}

/** inputs: Map(slot -> sterowanie); auta z botem i te po mecie prowadzi komputer */
export function step(w, inputs, dt = STEP) {
  const { track } = w;
  w.time += dt;
  if (track.free) krokParkingu(dt, w.goscie ? [...w.cars, ...w.goscie] : w.cars);
  for (const b of w.boxes) b.wait = Math.max(0, b.wait - dt);
  const lead = Math.max(...w.cars.filter(c => !c.bot).map(c => c.progress), -Infinity);
  for (const c of w.cars) {
    c.pace = c.bot ? c.bot.skill * (Number.isFinite(lead) ? 1 + clamp((lead - c.progress) / 1200, -0.09, 0.07) : 1) : 1;
    const n = track.free ? Math.max(1, Math.ceil(Math.hypot(c.vx, c.vz) * dt / 0.9)) : 1; // szybkie auto liczymy gęściej, żeby nie przeskakiwało ścian
    for (let i = 0; i < n; i++) stepCar(w, c, track.free && c.bot ? {} : c.bot || c.finish !== null ? botInput(w, c, dt) : inputs.get(c.slot) ?? {}, dt / n);
  }
  for (let i = 0; i < w.cars.length; i++) for (let j = i + 1; j < w.cars.length; j++) collide(w, w.cars[i], w.cars[j]);
  w.traffic?.step(dt, w.now ?? w.time, w.cars, (o, c) => smash(w, o, c)); if (w.traffic) for (const e of w.traffic.events.splice(0)) e.type === 'boom' ? blast(w, e.x, e.y, e.z) : w.events.push(e);
  stepShots(w, dt);
}

/** Zderzenie z autem z innego urządzenia: tu zmienia się tylko nasze, tamto liczy u siebie jego gracz. */
export function zderz(w, c, gosc) { if (c.safe <= 0) collide(w, c, { ...gosc, slot: -1 }); }
function collide(w, a, b) {
  const big = (a.skala ?? 1) > 1, min = big ? 3.44 : HIT_R * 2; if (Math.abs(a.y - b.y) > (big ? 3 : 1.7) || Math.hypot(b.x - a.x, b.z - a.z) > (big ? 10 : min)) return;
  let dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.01;
  if (big) for (const i of [2.8, 0, -2.8]) for (const j of [2.8, 0, -2.8]) { const x = b.x + Math.cos(b.a) * j - a.x - Math.cos(a.a) * i, z = b.z + Math.sin(b.a) * j - a.z - Math.sin(a.a) * i, q = Math.hypot(x, z) || 0.01; if (q < d) { d = q; dx = x; dz = z; } } // pełny obrys, nie jedno koło
  if (d >= min) return;
  const nx = dx / d, nz = dz / d, push = (min - d) / 2;
  a.x -= nx * push; a.z -= nz * push; b.x += nx * push; b.z += nz * push;
  const rel = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
  if (rel < 0) {
    const j = -rel * 0.62;
    a.vx -= nx * j; a.vz -= nz * j; b.vx += nx * j; b.vz += nz * j;
    if (rel < -7) emit(w, 'bump', a, { power: -rel }); hurt(w, a, -nx, -nz, -rel); hurt(w, b, nx, nz, -rel);
  }
}
