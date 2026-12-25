// Pokój do wspólnej jazdy swobodnej: każde urządzenie ma własną grę i rozsyła stan swoich aut, a cudze dostaje i wygładza. Bez DOM i three.js.
import { AUTA } from './auta.js';
import { czytajGaraz, naLiczbe, zLiczby } from './garaz.js';

export const ZNAKI_KODU = 'abcdefghjkmnpqrstuvwxyz23456789', KOD = 6, MAX_GOSCI = 8, CISZA = 6;
export const nowyKod = () => Array.from(crypto.getRandomValues(new Uint32Array(KOD)), v => ZNAKI_KODU[v % ZNAKI_KODU.length]).join('');
/** Porządkuje wpisany kod; null, gdy to nie jest kod pokoju. */
export const czytajKod = s => { const k = String(s ?? '').toLowerCase().replace(/[\s-]/g, ''); return k.length === KOD && [...k].every(z => ZNAKI_KODU.includes(z)) ? k : null; };
const r2 = v => Math.round(v * 100) / 100, kat = d => Math.atan2(Math.sin(d), Math.cos(d)), kolo = v => Math.max(-1, Math.min(1, v));

/** Stan auta w jednej krótkiej tablicy. */
export function spakuj(imie, auto, c, hamuje) {
  const f = (c.air ? 1 : 0) | (c.wings ? 2 : 0) | (c.boost > 0 ? 4 : 0) | (hamuje ? 8 : 0) | (c.spin > 0 ? 16 : 0) | (c.fuse > 0 ? 32 : 0) | (c.drift > 0 ? 64 : 0) | (c.drzwi ? 128 : 0) | (c.robot ? 256 : 0) | (c.efekt ? 1 : 0) << 9 | (c.laser > 0 ? 4096 : 0) | (c.czekaC > 0.25 ? 8192 : 0) | (c.swiatla ?? 2) << 14 | [2, 0, 1, 3][(c.turn ?? 0) + 1] << 16 | (c.kamuf ?? 0) << 18 | (c.grzmotCzas > 0 ? 1 << 23 : 0);
  return [imie, auto, ...[c.x, c.y, c.z, c.a, c.vx, c.vy, c.vz, c.pitch, c.roll, c.steer, c.dmg ?? 0, c.slip].map(r2), f, c.efekt || 0, naLiczbe(c.lakier), naLiczbe(c.ledKolor), naLiczbe(c.nitro)];
}
/** Dane przychodzą z sieci, więc wszystko sprawdzamy; null oznacza, że wpis jest zły. */
export function rozpakuj(t) {
  if (!Array.isArray(t) || (t.length !== 15 && t.length !== 19) || !t.slice(15).every(Number.isInteger) || !t.slice(2, 14).every(v => Number.isFinite(v) && Math.abs(v) < 1e6) || !Number.isInteger(t[14]) || t[14] < 0 || t[14] >= 2 ** 24) return null;
  const [imie, auto, x, y, z, a, vx, vy, vz, pitch, roll, steer, dmg, slip, f, efekt, lak, led, nitro] = t; if (Math.hypot(vx, vy, vz) > 400) return null;
  const g = czytajGaraz({ lakier: zLiczby(lak), efekt: efekt ?? f >> 9 & 1, led: zLiczby(led), nitro: zLiczby(nitro) });
  return { imie: String(imie).slice(0, 14), auto: AUTA.some(q => q.id === auto) ? auto : 'rc', x, y, z, a: kat(a), vx, vy, vz, pitch: kolo(pitch), roll: kolo(roll), steer: kolo(steer), dmg: Math.max(0, Math.min(1, dmg)), slip, air: !!(f & 1), wings: !!(f & 2), boost: f & 4 ? 1 : 0, braking: !!(f & 8), spin: f & 16 ? 0.5 : 0, fuse: f & 32 ? 1 : 0, drift: f & 64 ? 1 : 0, drzwi: !!(f & 128), robot: !!(f & 256), efekt: g.efekt, lakier: g.lakier, ledKolor: g.led, nitro: g.nitro, kamuf: (f >> 18 & 31) % 25, wali: !!(f & 1 << 23), laser: f & 4096 ? 1 : 0, bije: !!(f & 8192), swiatla: f >> 14 & 3, turn: [0, 1, -1, 2][f >> 16 & 3] };
}

export function createEkipa() {
  const ludzie = new Map(), goscie = new Map(); // urządzenia oraz auta: klucz to urządzenie i numer auta
  return {
    ludzie, goscie,
    /** Wiadomość z sieci; zwraca imię, gdy ktoś jest tu pierwszy raz. */
    przyjmij(m, teraz) {
      if (!m || typeof m.id !== 'string' || !/^[0-9a-f]{16}$/.test(m.id) || !Number.isFinite(m.n) || !Array.isArray(m.g)) return null;
      let p = ludzie.get(m.id); const nowy = !p; if (nowy) { if (ludzie.size >= MAX_GOSCI) return null; ludzie.set(m.id, p = { n: -1 }); }
      if (m.n <= p.n) return null; // ta sama wiadomość drugim serwerem albo spóźniona
      p.n = m.n; p.kiedy = teraz; p.imie = String(m.imie ?? '').slice(0, 14) || 'Gość'; p.zajety = !!m.zaj; if (m.pa) { ludzie.delete(m.id); for (const k of goscie.keys()) if (k.startsWith(m.id)) goscie.delete(k); return null; }
      const mam = new Set();
      m.g.slice(0, 6).forEach((t, i) => {
        const s = rozpakuj(t), k = m.id + i; if (!s) return; mam.add(k); let g = goscie.get(k);
        if (!g || Math.hypot(s.x - g.car.x, s.z - g.car.z) > 45) goscie.set(k, g = { ...g, car: { ...s, speed: 0, hop: 0, safe: 0, shield: 0, jam: 0, yaw: 0 } }); // daleki przeskok to przeniesienie na inną ulicę
        { const q = Array.isArray(m.p) && Array.isArray(m.p[i]) ? m.p[i] : [], ok = v => Number.isFinite(v) && Math.abs(v) < 1e6; g.car.progress = ok(q[0]) ? q[0] : 0; g.car.finish = ok(q[1]) && q[1] >= 0 ? q[1] : null; } // miejsce w wyścigu
        g.cel = s; g.kiedy = teraz; g.imie = s.imie || p.imie; g.auto = s.auto;
      });
      for (const k of goscie.keys()) if (k.startsWith(m.id) && !mam.has(k)) goscie.delete(k);
      return nowy ? p.imie : null;
    },
    /** Przesuwa cudze auta: przewiduje ruch między wiadomościami i łagodnie poprawia błąd. */
    krok(dt, teraz) {
      for (const g of goscie.values()) {
        const c = g.car, s = g.cel, w = Math.min(0.5, teraz - g.kiedy), k = Math.min(1, dt * 9);
        for (const q of ['x', 'y', 'z']) { c[q] += s['v' + q] * (teraz - g.kiedy < 0.5 ? dt : 0); c[q] += (s[q] + s['v' + q] * w - c[q]) * k; }
        c.a += kat(s.a - c.a) * Math.min(1, dt * 12); for (const q of ['pitch', 'roll', 'steer']) c[q] += (s[q] - c[q]) * Math.min(1, dt * 12);
        for (const q of ['vx', 'vy', 'vz', 'air', 'wings', 'boost', 'braking', 'spin', 'fuse', 'drift', 'dmg', 'slip', 'drzwi', 'robot', 'efekt', 'ledKolor', 'nitro', 'kamuf', 'laser']) c[q] = s[q]; if (s.bije && !c.bije) c.cios = c.reka = c.reka === 1 ? 2 : 1; c.bije = s.bije; if (s.wali && !c.wali) c.grzmot = 1; c.wali = s.wali;
        c.speed = c.vx * Math.cos(c.a) + c.vz * Math.sin(c.a);
      }
    },
    /** Usuwa tych, którzy zamilkli; zwraca ich identyfikatory i imiona. */
    sprzataj(teraz) {
      const out = []; for (const [id, p] of ludzie) if (teraz - p.kiedy > CISZA) { out.push([id, p.imie]); ludzie.delete(id); for (const k of goscie.keys()) if (k.startsWith(id)) goscie.delete(k); }
      return out;
    },
    /** Miejsce na starcie: kolejne osoby stają jedna za drugą. */
    kolejnosc: ja => [...ludzie.keys()].filter(id => id < ja).length,
  };
}
