// Kierunkowskazy w aucie gracza. Bez DOM i three.js.
/** Kierunkowskazy: ręczne (-1 lewy, 1 prawy, 2 awaryjne) albo same, gdy auto wolno skręca. Prostują się po skręcie. */
export function migacz(c, dt, recznie) {
  const m = c.mig ??= { w: 0, sam: false, t: 0, skret: false }, st = Math.abs(c.steer) > 0.35 ? Math.sign(c.steer) : 0;
  if (recznie !== undefined && recznie !== null) { m.w = m.w === recznie && !m.sam ? 0 : recznie; m.sam = m.skret = false; m.t = 0; }
  if (m.w === 0) { const slow = Math.abs(c.speed) > 1.5 && Math.abs(c.speed) < 25 && !c.air; m.t = st && slow ? m.t + dt : 0; if (m.t > 0.25) { m.w = st; m.sam = m.skret = true; m.t = 0; } } else if (m.w !== 2) {
    if (st === m.w) { m.skret = true; m.t = 0; } else if (m.skret) { m.t += dt; if (m.t > 0.7) { m.w = 0; m.t = 0; } }
  }
  c.turn = m.w;
}
