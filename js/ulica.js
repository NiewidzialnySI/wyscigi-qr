// Ruch uliczny: auta jeżdżą prawą stroną po prawdziwych ulicach, stają na światłach i dają się rozbić. Bez DOM i three.js.
import { bridge, height, outside, touch } from './miasto.js';
import { buses, strike } from './ruch.js';

/** Rodzaje aut: plik modelu, częstość, masa, długość i szerokość bryły w jednostkach gry. */
export const RODZAJE = [
  { body: 'sedan', n: 5, m: 1.5, len: 9.2, w: 3.6 }, { body: 'kombi', n: 5, m: 1.6, len: 9.3, w: 3.6 }, { body: 'hatchback', n: 7, m: 1.3, len: 8.2, w: 3.5 }, { body: 'suv', n: 5, m: 1.9, len: 9, w: 3.8 }, { body: 'van', n: 2.5, m: 2.6, len: 10.4, w: 4 },
  { body: 'sedan', n: 1, m: 1.5, len: 9.2, w: 3.6, taxi: true }, { body: 'kombi', n: 0.5, m: 1.6, len: 9.3, w: 3.6, police: true }, { file: 'garbage-truck', n: 0.4, m: 4.5, len: 10.5, w: 4.4 },
];
/** Rodzaj auta stojącego przy krawężniku; ta sama reguła rysuje je i pozwala rozbić. */
export const parkedKind = p => RODZAJE[[0, 1, 2, 2, 3, 1, 2, 4][Math.floor(p[3] * 4231) % 8]];
export const LAKIERY = ['#e4e4e0', '#15171a', '#8f1a1c', '#20406c', '#5d646b', '#aeb3b8', '#2f3b33', '#7a7468'];
const NEAR = 240, FAR = 620, GONE = 760, C = 200, RED = u => u >= 9; // żółte też zatrzymuje
const wrap = d => Math.atan2(Math.sin(d), Math.cos(d)), key = (x, z) => Math.floor(x / C) * 65536 + Math.floor(z / C);
let net = null;

export async function loadDrogi(read = () => fetch(new URL('../miasto/drogi.json', import.meta.url), { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(`Drogi: ${r.status}`); return r.json(); })) {
  if (net) return; const d = await read(), out = Array.from({ length: d.n }, () => []), grid = new Map();
  const edges = d.e.map(([a, b, w, one, kmh, br, q, lights], id) => {
    const p = []; let x = 0, z = 0, len = 0; for (let i = 0; i < q.length; i += 2) { x += q[i]; z += q[i + 1]; p.push([x / 5, z / 5]); if (i) len += Math.hypot(q[i] / 5, q[i + 1] / 5); }
    const e = { id, a, b, w, one, v: kmh / 1.8, br, p, len, lights }; out[a].push([e, 1]); if (!one) out[b].push([e, -1]);
    const seen = new Set(); for (const c of p) { const k = key(...c); if (!seen.has(k)) { seen.add(k); grid.has(k) ? grid.get(k).push(e) : grid.set(k, [e]); } } return e;
  });
  net = { edges, out, grid };
}
export const drogi = () => net;

const lanes = e => Math.max(1, Math.round((e.one ? e.w : e.w / 2) / 6.8));
/** Punkty pasa ruchu: oś ulicy przesunięta w prawo od kierunku jazdy, przycięta przy skrzyżowaniach. */
function lane(e, dir, n) {
  const p = dir > 0 ? e.p : [...e.p].reverse(), L = lanes(e), off = e.one ? (Math.min(n, L - 1) + 0.5 - L / 2) * e.w / L : (Math.min(n, L - 1) + 0.5) * e.w / 2 / L, o = [];
  const cut = Math.min(e.len * 0.35, e.w / 2 + 4); let run = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], h = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / h, nz = (b[0] - a[0]) / h; if (i) run += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    let [x, z] = p[i], s = run;
    if (!i || i === p.length - 1) { const q = i ? p[i - 1] : p[1], l = Math.hypot(q[0] - x, q[1] - z) || 1, k = Math.min(cut, l * 0.8) / l; x += (q[0] - x) * k; z += (q[1] - z) * k; s += (i ? -1 : 1) * k * l; }
    else if (s < cut || s > e.len - cut) continue;
    o.push([x + nx * off, z + nz * off, s]);
  }
  return o;
}

export function createTraffic(rng = Math.random, count = 40) {
  const cars = [], events = []; let id = 0, tick = 0; const total = RODZAJE.reduce((a, r) => a + r.n, 0);
  const pick = () => { let r = rng() * total; for (const k of RODZAJE) if ((r -= k.n) <= 0) return k; return RODZAJE[0]; };
  const push = (c, x, z, v) => { const l = c.path.at(-1), d = l ? l[2] + Math.hypot(x - l[0], z - l[1]) : 0; if (!l || d - l[2] > 0.05) c.path.push([x, z, d, v]); };
  /** Dokłada kolejny odcinek trasy, a skrzyżowanie wygładza łukiem. */
  function extend(c) {
    const [e, dir] = c.on, node = dir > 0 ? e.b : e.a, all = net.out[node].filter(q => q[0] !== e); if (!all.length) { if (e.one) return false; all.push([e, -dir]); }
    const T = c.path.at(-1), S = c.path.at(-2) ?? T, h = Math.atan2(T[1] - S[1], T[0] - S[0]), w = all.map(([q, d]) => { const p = d > 0 ? q.p : [q.p.at(-1), q.p.at(-2)], t = Math.abs(wrap(Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]) - h)); return (t > 2.6 ? 0.02 : t < 0.5 ? 3 : 1) * q.w; });
    let r = rng() * w.reduce((a, b) => a + b, 0), i = 0; while (i < w.length - 1 && (r -= w[i]) > 0) i++;
    const [n, d] = all[i], q = lane(n, d, c.lane), A = q[0], B = q[1], g = Math.atan2(B[1] - A[1], B[0] - A[0]), dx = A[0] - T[0], dz = A[1] - T[1], span = Math.hypot(dx, dz), turn = Math.abs(wrap(g - h));
    const m = Math.min(span * 0.55, 14), v = Math.min(e.v, n.v, turn > 0.3 ? Math.max(7, Math.sqrt(11 * span / Math.max(0.3, turn))) : 99);
    if (span > 1) for (let k = 1; k <= 7; k++) { const u = k / 8, a = (1 - u) ** 3, b = 3 * u * (1 - u) ** 2, f = 3 * u * u * (1 - u), j = u ** 3; push(c, a * T[0] + b * (T[0] + Math.cos(h) * m) + f * (A[0] - Math.cos(g) * m) + j * A[0], a * T[1] + b * (T[1] + Math.sin(h) * m) + f * (A[1] - Math.sin(g) * m) + j * A[1], v); }
    add(c, n, d, q); return true;
  }
  function add(c, e, d, q) {
    const base = c.path.length ? c.path.at(-1)[2] + Math.hypot(q[0][0] - c.path.at(-1)[0], q[0][1] - c.path.at(-1)[1]) - q[0][2] : -q[0][2];
    q.forEach((p, i) => { const a = q[i - 1], b = q[i + 1]; let v = e.v; if (a && b) { const t = Math.abs(wrap(Math.atan2(b[1] - p[1], b[0] - p[0]) - Math.atan2(p[1] - a[1], p[0] - a[0]))); if (t > 0.08) v = Math.min(v, Math.max(7, Math.sqrt(12 * Math.min(p[2] - a[2], b[2] - p[2], 30) / t))); } push(c, p[0], p[1], v); });
    for (const [s, dir, g] of e.lights) if (dir === d) c.stops.push([base + Math.max(q[0][2], Math.min(q.at(-1)[2], s)) - 3, g]);
    c.on = [e, d];
  }
  function place(c, first) {
    while (c.path.length > 2 && c.path[1][2] < c.d) c.path.shift(); const [p, q] = c.path, u = Math.min(1, (c.d - p[2]) / (q[2] - p[2] || 1)), h = Math.atan2(q[1] - p[1], q[0] - p[0]);
    c.a = first ? h : wrap(c.a + wrap(h - c.a) * Math.min(1, Math.abs(c.v) * 0.012 + 0.02)); c.x = p[0] + (q[0] - p[0]) * u - Math.sin(h) * c.shift; c.z = p[1] + (q[1] - p[1]) * u + Math.cos(h) * c.shift;
    const g = height(c.x, c.z); c.y = Math.max(g, bridge(c.x, c.z, first && c.on[0].br ? 1e9 : Math.max(g, c.y))?.y ?? -1e9);
  }
  function spawn(pts, near) {
    const p = pts[Math.floor(rng() * pts.length)], a = rng() * 6.283, r = near + (FAR - near) * Math.sqrt(rng()), list = net.grid.get(key(p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r)); if (!list) return;
    const e = list[Math.floor(rng() * list.length)]; if (e.len < 24 || rng() > e.w / 18) return;
    const dir = e.one || rng() < 0.5 ? 1 : -1, c = { id: ++id, kind: pick(), tint: Math.floor(rng() * 8), lane: Math.floor(rng() * lanes(e)), path: [], stops: [], v: e.v * 0.6, y: 0, a: 0, shift: 0, wait: 0, bold: 0, hot: 0, wreck: false, vx: 0, vz: 0, vy: 0, w: 0, tilt: 0 };
    add(c, e, dir, lane(e, dir, c.lane)); c.d = c.path[0][2] + rng() * Math.min(e.len * 0.5, 200); place(c, true);
    if (outside(c.x, c.z) || pts.some(q => Math.hypot(q[0] - c.x, q[1] - c.z) < near) || cars.some(o => Math.hypot(o.x - c.x, o.z - c.z) < 16) || buses().some(o => Math.hypot(o.x - c.x, o.z - c.z) < 24)) return; cars.push(c);
  }
  /** Jak szybko wolno jechać, żeby zdążyć zahamować na odcinku d. */
  const safe = (d, v = 0) => Math.sqrt(v * v + 2 * 13 * Math.max(0, d));
  function drive(c, dt, now, players, wide) {
    while (c.path.at(-1)[2] - c.d < 90) if (!extend(c)) { if (c.path.at(-1)[2] - c.d < 3) return false; break; }
    let want = c.path[0][3] * c.nerve, end = c.path.at(-1)[2]; for (const p of c.path) { if (p[2] > c.d + 80) break; if (p[2] > c.d) want = Math.min(want, safe(p[2] - c.d, p[3])); }
    if (net.out[c.on[1] > 0 ? c.on[0].b : c.on[0].a].length === 0) want = Math.min(want, safe(end - c.d, 4));
    c.stops = c.stops.filter(s => s[0] > c.d - 1); for (const [s, g] of c.stops) { const u = (now + g * 12) % 24, gap = s - c.d; if (RED(u) && gap < 70 && (u >= 11 || gap > c.v * c.v / 30)) want = Math.min(want, safe(gap - 1.5)); }
    const cs = Math.cos(c.a), sn = Math.sin(c.a); let who = null;
    const see = (o, player) => {
      const dx = o.x - c.x, dz = o.z - c.z, f = dx * cs + dz * sn, l = -dx * sn + dz * cs; if (f < 1 || f > 60 || Math.abs(l) > 9 || Math.abs(o.y - c.y) > 4) return;
      const same = Math.cos((o.a ?? 0) - c.a), loose = player || o.wreck, wide = loose ? 3.6 : same > 0.6 ? 2.6 : same < -0.6 ? 1.4 : 5; if (Math.abs(l) > wide) return;
      if (!loose && Math.abs(same) <= 0.6 && (c.bold > 0 || f > 20)) return;
      const ov = loose ? (o.vx * cs + o.vz * sn) : o.v * Math.max(0, same), gap = f - c.kind.len / 2 - (player ? 2 : o.kind.len / 2) - 2.2, v = safe(gap, Math.max(0, ov) * 0.9); if (v < want) { want = v; who = { player, wreck: o.wreck, f }; }
    };
    for (const o of cars) if (o !== c) see(o, false); for (const o of wide) see(o, false); for (const p of players) see(p, true);
    if ((tick + c.id) % 6 === 0) { // tramwaj: przepuść przed maską, a jadącemu tym samym torem zjedź na prawo
      c.rail = 0; for (const f of [8, 15, 24]) if (strike(c.x + cs * f, c.y + 1, c.z + sn * f, 2, true)) { c.rail = f; break; }
      c.yield = !!(strike(c.x - cs * 9, c.y + 1, c.z - sn * 9, 2.4, true) || strike(c.x - cs * 24, c.y + 1, c.z - sn * 24, 2.4, true) || strike(c.x, c.y + 1, c.z, 3.2, true));
    }
    if (c.rail && !c.yield) want = Math.min(want, safe(c.rail - 8)); c.shift += Math.max(-3 * dt, Math.min(5 * dt, (c.yield ? 4.6 : 0) - c.shift));
    c.v += Math.max(-(want < c.v - 6 ? 26 : 13) * dt, Math.min(6 * dt, want - c.v)); c.v = Math.max(0, c.v); c.brake = want < c.v - 0.5 || c.v < 0.3;
    if (c.v < 1 && who) { c.wait += dt; if (c.wait > 2.5 && !who.player && !who.wreck) { c.bold = 4; c.wait = 0; } if (who.player && c.wait > 1.6 && c.hot <= 0) { events.push({ type: 'horn', x: c.x, y: c.y, z: c.z }); c.hot = 5 + rng() * 4; } if (who.wreck && c.wait > 5) c.shift = Math.max(-7, c.shift - 6 * dt); } else if (c.v > 2) c.wait = 0;
    c.bold = Math.max(0, c.bold - dt); c.hot = Math.max(0, c.hot - dt); c.d += c.v * dt; place(c); c.vx = c.v * Math.cos(c.a); c.vz = c.v * Math.sin(c.a); return true;
  }
  /** Rozbite auto sunie, obraca się i odbija od ścian; latarnie i znaki ścina. */
  function slide(c, dt, smash) {
    const v = Math.hypot(c.vx, c.vz); c.age += dt; if (v < 0.4 && Math.abs(c.w) < 0.1 && !c.air) { c.vx = c.vz = c.w = c.v = 0; return; }
    c.x += c.vx * dt; c.z += c.vz * dt; c.a = wrap(c.a + c.w * dt);
    if (!c.air) { const k = Math.max(0, 1 - 20 * dt / Math.max(v, 0.1)); c.vx *= k; c.vz *= k; c.w -= Math.sign(c.w) * Math.min(Math.abs(c.w), 3.4 * dt); }
    const g = height(c.x, c.z), floor = Math.max(g, bridge(c.x, c.z, Math.max(g, c.y))?.y ?? -1e9); c.vy -= 30 * dt; c.y += c.vy * dt; if (c.y <= floor) { c.y = floor; c.vy = c.vy < -6 ? -c.vy * 0.25 : 0; c.air = c.vy > 0; } else c.air = c.y - floor > 0.3;
    c.tilt += ((c.air ? Math.sign(c.w) * 0.35 : 0) - c.tilt) * Math.min(1, dt * 5);
    for (const e of [c.kind.len / 3, 0, -c.kind.len / 3]) { const q = touch(c.x + Math.cos(c.a) * e, c.z + Math.sin(c.a) * e, 1.8); if (!q) continue; if (q.o.kind && smash(q.o, c)) continue; c.x += q.nx * q.deep; c.z += q.nz * q.deep; const n = c.vx * q.nx + c.vz * q.nz; if (n < 0) { c.vx -= q.nx * n * 1.3; c.vz -= q.nz * n * 1.3; c.w += (q.nx * -Math.sin(c.a) + q.nz * Math.cos(c.a)) * Math.sign(e) * -n * 0.05; } }
    c.v = Math.hypot(c.vx, c.vz);
  }
  /** Mocno rozbite auto najpierw się pali, a potem wybucha. */
  const burn = (c, dt) => { if (c.fuse > 0 && (c.fuse -= dt) <= 0) { c.burnt = true; c.dent = 1; c.vy = 10; c.y += 0.4; c.air = true; c.w = (rng() - 0.5) * 6; events.push({ type: 'boom', x: c.x, y: c.y, z: c.z }); } };
  const wreck = c => { if (!c.wreck) { c.wreck = true; c.age = 0; c.dent = 0; } };
  return {
    cars, events,
    /** Auto z pobocza zamienia się w ruchomą bryłę. */
    loosen(x, z, a, tint, kind = RODZAJE[0]) { const c = { id: ++id, kind, tint, x, z, y: height(x, z), a, v: 0, vx: 0, vz: 0, vy: 0, w: 0, tilt: 0, shift: 0, path: [], stops: [] }; wreck(c); cars.push(c); return c; },
    wreck,
    /** Uderzenie pędem (px, pz) w punkcie (x, z): auto traci panowanie. */
    shove(c, x, z, px, pz) { wreck(c); c.vx += px / c.kind.m; c.vz += pz / c.kind.m; const t = (x - c.x) * pz - (z - c.z) * px; c.w = Math.max(-5, Math.min(5, c.w + t / (c.kind.m * 14))); const p = Math.hypot(px, pz); c.dent = Math.min(1, c.dent + p * 0.012); if (!c.fuse && !c.burnt && c.dent > 0.85 && p > 40) c.fuse = 2 + rng() * 2.5; if (p > 45) { c.vy = Math.min(9, p * 0.09); c.air = true; c.y += 0.35; } },
    /** Zetknięcie koła gracza z najbliższym autem. */
    contact(x, y, z, r) {
      let best = null;
      for (const c of cars) {
        const dx = x - c.x, dz = z - c.z; if (Math.abs(dx) + Math.abs(dz) > 14 || y > c.y + 3.6 || y < c.y - 2.5) continue; const s = Math.sin(c.a), k = Math.cos(c.a), ex = c.kind.len / 2, ez = c.kind.w / 2, u = dx * k + dz * s, v = -dx * s + dz * k, qu = Math.max(-ex, Math.min(ex, u)), qv = Math.max(-ez, Math.min(ez, v));
        let nu = u - qu, nv = v - qv, d = Math.hypot(nu, nv), deep = r - d; if (d < 1e-6) { const a = ex - Math.abs(u), b = ez - Math.abs(v); if (a < b) { nu = Math.sign(u) || 1; nv = 0; deep = a + r; } else { nu = 0; nv = Math.sign(v) || 1; deep = b + r; } } else { nu /= d; nv /= d; }
        if (deep > 0 && (!best || deep > best.deep)) best = { car: c, deep, nx: nu * k - nv * s, nz: nu * s + nv * k };
      }
      return best;
    },
    /** now: ten sam zegar, według którego świecą sygnalizatory. */
    step(dt, now, players, smash = () => false) {
      if (!net || !players.length) return; tick++; const wide = buses(); const pts = players.map(p => [p.x, p.z]), max = Math.min(64, count + (pts.length - 1) * 12), run = cars.filter(c => !c.wreck).length;
      if (run < max) { const first = tick < 3; for (let i = 0; i < (first ? 900 : 5) && (!first || cars.length < max); i++) spawn(pts, first ? 70 : NEAR); }
      for (const c of cars) {
        c.nerve ??= 0.82 + rng() * 0.25;
        if (c.wreck) { slide(c, dt, smash); burn(c, dt); } else if (!drive(c, dt, now, players, wide)) c.dead = true;
        const far = Math.min(...pts.map(p => Math.hypot(p[0] - c.x, p[1] - c.z))); if (far > GONE || outside(c.x, c.z) || (c.wreck && c.age > 45 && far > 140) || (!c.wreck && c.wait > 40 && far > NEAR)) c.dead = true;
        const big = (tick + c.id) % 3 ? null : strike(c.x, c.y + 1, c.z, 1.3, !c.wreck); if (big) { if (far > 130) c.dead = true; else { const vn = (c.vx - big.vx) * big.nx + (c.vz - big.vz) * big.nz; c.x += big.nx * big.deep; c.z += big.nz * big.deep; if (vn < -2) this.shove(c, c.x - big.nx * 2, c.z - big.nz * 2, -big.nx * vn * 1.3 * c.kind.m, -big.nz * vn * 1.3 * c.kind.m); } }
      }
      for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) { // rozbite auto wpada na następne
        const a = cars[i], b = cars[j]; if (!a.wreck && !b.wreck) continue; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.01; if (d > 5.4 || Math.abs(a.y - b.y) > 3) continue; const nx = dx / d, nz = dz / d, n = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz, h = (5.4 - d) / 2;
        for (const [c, q] of [[a, -1], [b, 1]]) if (c.wreck) { c.x += nx * h * q; c.z += nz * h * q; } if (n < -5) { const J = -n * 1.2 / (1 / a.kind.m + 1 / b.kind.m); this.shove(a, a.x + nx * 2 - nz, a.z + nz * 2 + nx, -nx * J, -nz * J); this.shove(b, b.x - nx * 2 - nz, b.z - nz * 2 + nx, nx * J, nz * J); events.push({ type: 'crash', x: (a.x + b.x) / 2, y: a.y, z: (a.z + b.z) / 2, power: -n }); }
      }
      for (let i = cars.length; i--;) if (cars[i].dead) cars.splice(i, 1);
    },
  };
}
