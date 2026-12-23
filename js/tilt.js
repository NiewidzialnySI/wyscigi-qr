/**
 * Skręt (-1..1) z orientacji telefonu, traktowanego jak kierownica.
 * Liczymy z wektora "góra" w układzie telefonu, więc działa w pionie, w poziomie
 * (oba obroty) i niezależnie od tego, jak bardzo ekran jest odchylony od pionu.
 */
export function tiltSteer(beta, gamma, screenAngle, full = 28, dead = 2) {
  const r = Math.PI / 180, b = beta * r, g = gamma * r, a = screenAngle * r;
  const upX = -Math.cos(b) * Math.sin(g), upY = Math.sin(b);
  const side = Math.cos(a) * upX - Math.sin(a) * upY; // składowa wzdłuż prawej krawędzi obrazu
  const deg = Math.asin(Math.max(-1, Math.min(1, -side))) / r;
  const v = Math.max(0, Math.abs(deg) - dead) / (full - dead);
  return Math.sign(deg) * Math.min(1, v);
}
