// Garaż: kolor auta, efekty LED i kolor nitro. Bez DOM i three.js.
export const KOLORY = [['Czerwony', '#ff2418'], ['Pomarańczowy', '#ff7a12'], ['Żółty', '#ffd21c'], ['Zielony', '#25e04a'], ['Turkusowy', '#14e6d2'], ['Niebieski', '#1f7dff'], ['Fioletowy', '#8a3dff'], ['Różowy', '#ff3dbb'], ['Biały', '#f4f8ff']];
export const LAKIERY_AUT = [['Czerwony', '#c8191b'], ['Pomarańczowy', '#e8641a'], ['Żółty', '#f2c012'], ['Zielony', '#1f8a4c'], ['Morski', '#138a94'], ['Niebieski', '#1f5fd8'], ['Granatowy', '#16264f'], ['Fioletowy', '#6a2fb0'], ['Różowy', '#e0559c'], ['Biały', '#eceff2'], ['Srebrny', '#9aa3ab'], ['Czarny', '#17191d']];
export const EFEKTY = ['Wyłączone', 'Stałe', 'Pulsujące', 'Migające', 'Biegnące', 'Tęcza', 'Policyjne', 'Stroboskop', 'Od prędkości'];
const HEX = /^#[0-9a-f]{6}$/i;
export const DOMYSLNY = { lakier: null, efekt: 0, led: '#1f7dff', nitro: '#1f9dff' };
/** Dane z telefonu i z pamięci przeglądarki: wszystko, co nie pasuje, wraca do ustawień domyślnych. */
export function czytajGaraz(g) {
  g = g && typeof g === 'object' ? g : {}; const hex = (v, d) => (typeof v === 'string' && HEX.test(v) ? v.toLowerCase() : d);
  return { lakier: hex(g.lakier, null), efekt: Number.isInteger(g.efekt) && g.efekt >= 0 && g.efekt < EFEKTY.length ? g.efekt : 0, led: hex(g.led, DOMYSLNY.led), nitro: hex(g.nitro, DOMYSLNY.nitro) };
}
export const naLiczbe = h => (h ? parseInt(h.slice(1), 16) : -1);
export const zLiczby = n => (Number.isInteger(n) && n >= 0 && n <= 0xffffff ? `#${n.toString(16).padStart(6, '0')}` : null);
const tecza = h => [0, 8, 4].map(n => { const k = (n + h * 12) % 12; return 0.5 - 0.5 * Math.max(-1, Math.min(k - 3, 9 - k, 1)); });
const rgb = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
const pamiec = new Map(), kolor = h => { if (!pamiec.has(h)) pamiec.set(h, rgb(h)); return pamiec.get(h); };
/** Kolor listwy LED w punkcie auta: wzdluz -1 (tył) do 1 (przód), bok -1 albo 1, v: prędkość. */
export function ledKolor(efekt, hex, t, wzdluz, bok, v = 0) {
  const c = kolor(hex), m = k => c.map(q => q * k); switch (efekt) {
    case 1: return c;
    case 2: return m(0.12 + 0.88 * (0.5 - 0.5 * Math.cos(t * 2.6)) ** 1.6);
    case 3: return m(t % 0.7 < 0.35 ? 1 : 0.02);
    case 4: { const p = Math.sin(t * 3.4), d = Math.abs(wzdluz - p); return m(0.04 + Math.exp(-d * d * 9) * 1.25); }
    case 5: return tecza(((t * 0.22 + wzdluz * 0.22 + bok * 0.06) % 1 + 1) % 1);
    case 6: { const f = t % 0.9, lewo = f < 0.45, b = (f % 0.45) % 0.15 < 0.09; return (bok < 0) === lewo && b ? (bok < 0 ? [1, 0.01, 0.01] : [0.01, 0.06, 1]) : [0, 0, 0.004]; }
    case 7: return m(t % 0.11 < 0.035 ? 1.7 : 0);
    case 8: { const k = Math.min(1, Math.abs(v) / 75); return tecza(0.6 - 0.6 * k).map(q => q * (0.5 + 0.7 * k)); }
    default: return [0, 0, 0];
  }
}
