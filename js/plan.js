// Duży plan Bydgoszczy: prawdziwe miejsca, auta, przesuwanie i powiększanie.
import { RODZAJE, ZNAKI, drawPin } from './znaki.js';
import { clock, lineMap } from './ruch.js';

const PLAN = { x: -21200, z: -22200, k: 16 }; // róg obrazka i jednostki na piksel, z tools/plan.py
const cv = document.getElementById('plan'), g = cv.getContext('2d'), box = document.getElementById('planbox'), img = new Image();
let cam = null, cars = () => [], timer = 0;
export const isOpen = () => !box.hidden;

export function toggle(getCars, on = box.hidden) {
  if (!on) { box.hidden = true; clearInterval(timer); return; }
  if (!img.src) { img.onload = draw; img.src = new URL('../miasto/plan.jpg', import.meta.url); }
  cars = getCars; box.hidden = false; const me = cars().find(c => c.player);
  cam = me ? { x: me.x, z: me.z, s: 0.16 } : { x: 600, z: -200, s: 0.11 };
  clearInterval(timer); timer = setInterval(draw, 120); draw();
}

function draw() {
  const q = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight; if (!W) return;
  if (cv.width !== Math.round(W * q) || cv.height !== Math.round(H * q)) { cv.width = Math.round(W * q); cv.height = Math.round(H * q); }
  g.setTransform(q, 0, 0, q, 0, 0); g.fillStyle = '#d9d4c4'; g.fillRect(0, 0, W, H);
  const X = x => (x - cam.x) * cam.s + W / 2, Z = z => (z - cam.z) * cam.s + H / 2;
  if (img.complete && img.naturalWidth) g.drawImage(img, X(PLAN.x), Z(PLAN.z), img.naturalWidth * PLAN.k * cam.s, img.naturalHeight * PLAN.k * cam.s);
  const used = [], fits = b => !used.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
  g.font = '600 15px Bahnschrift, "DIN Alternate", "Segoe UI", sans-serif'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const seen = ZNAKI.map(m => ({ m, x: X(m.x), y: Z(m.z) })).filter(p => p.x > -20 && p.y > -20 && p.x < W + 20 && p.y < H + 20).sort((a, b) => a.m.rank - b.m.rank);
  for (const { m, x, y } of seen) { used.push([x - 13, y - 36, x + 13, y]); }
  for (const { m, x, y } of [...seen].sort((a, b) => b.m.rank - a.m.rank || a.y - b.y)) drawPin(g, x, y, m.rank === 1 ? 15 : 13, m);
  for (const { m, x, y } of seen) { // podpis tam, gdzie się mieści; reszta pojawia się po powiększeniu
    const w = g.measureText(m.name).width, at = [[x + 18, y - 23], [x - 18 - w, y - 23], [x - w / 2, y + 11], [x - w / 2, y - 47]].find(([a, b]) => fits([a - 2, b - 9, a + w + 2, b + 9])); if (!at) continue;
    used.push([at[0] - 2, at[1] - 9, at[0] + w + 2, at[1] + 9]); g.strokeStyle = '#fffd'; g.lineWidth = 4; g.strokeText(m.name, ...at); g.fillStyle = '#1b1d25'; g.fillText(m.name, ...at);
  }
  const now = clock(), big = cam.s > 0.05; g.textAlign = 'center'; g.font = '700 11px Bahnschrift, "DIN Alternate", "Segoe UI", sans-serif'; // autobusy i tramwaje na żywo
  for (const v of lineMap(now.t, now.day)) { const x = X(v.x), y = Z(v.z); if (x < -20 || y < -20 || x > W + 20 || y > H + 20) continue; g.fillStyle = v.bus ? '#1f3fae' : '#c3202e'; g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); if (!big) g.arc(x, y, 3.5, 0, 7); else g.roundRect(x - 13, y - 8, 26, 16, v.bus ? 4 : 8); g.fill(); g.stroke(); if (big) { g.fillStyle = '#fff'; g.fillText(v.line, x, y + 0.5, 24); } }
  g.textAlign = 'start';
  for (const c of cars()) { g.save(); g.translate(X(c.x), Z(c.z)); g.rotate(c.a); g.fillStyle = c.color; g.strokeStyle = '#15161c'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(15, 0); g.lineTo(-10, 10); g.lineTo(-5, 0); g.lineTo(-10, -10); g.closePath(); g.fill(); g.stroke(); g.restore(); }
}

const zoom = (f, x, y) => { const s = Math.max(0.018, Math.min(0.6, cam.s * f)), a = x - cv.clientWidth / 2, b = y - cv.clientHeight / 2; cam.x += a / cam.s - a / s; cam.z += b / cam.s - b / s; cam.s = s; draw(); };
cv.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * 0.0015), e.offsetX, e.offsetY); }, { passive: false });
cv.addEventListener('pointerdown', e => cv.setPointerCapture(e.pointerId));
cv.addEventListener('pointermove', e => { if (e.buttons & 1) { cam.x -= e.movementX / cam.s; cam.z -= e.movementY / cam.s; draw(); } });
for (const [id, f] of [['planplus', 1.5], ['planminus', 1 / 1.5]]) document.getElementById(id).addEventListener('click', () => zoom(f, cv.clientWidth / 2, cv.clientHeight / 2));
document.getElementById('planend').addEventListener('click', () => toggle(cars, false));
for (const [name, color] of Object.values(RODZAJE)) { const e = document.createElement('span'); e.textContent = name; e.style.setProperty('--c', color); document.getElementById('planlegend').append(e); }
for (const [name, color] of [['Autobusy', '#1f3fae'], ['Tramwaje', '#c3202e']]) { const e = document.createElement('span'); e.textContent = name; e.style.setProperty('--c', color); document.getElementById('planlegend').append(e); }
