// Zapasowe łącze przez publiczny serwer MQTT, gdy telefon i ekran są w różnych sieciach i nie widzą się bezpośrednio.
// Serwer widzi tylko zaszyfrowane dane: klucz powstaje z kodu pokoju, a kod jest wyłącznie w kodzie QR.
// Gra łączy się ze wszystkimi naraz, więc wystarczy, że działa jeden. Własny serwer MQTT (wss) dopisuje się tu na początku, a te darmowe zostają jako zapas.
const SERWERY = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const enc = new TextEncoder(), dec = new TextDecoder();
const hex = b => Array.from(new Uint8Array(b), v => v.toString(16).padStart(2, '0')).join('');
const losowe = () => hex(crypto.getRandomValues(new Uint8Array(8)));

const tekst = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
/** Składa pakiet MQTT 3.1.1: typ, długość, treść. */
export function pakiet(typ, tresc) {
  const len = []; let n = tresc.length; do { len.push(n % 128 + (n > 127 ? 128 : 0)); n = Math.floor(n / 128); } while (n);
  const o = new Uint8Array(1 + len.length + tresc.length); o[0] = typ; o.set(len, 1); o.set(tresc, 1 + len.length); return o;
}
/** Wyjmuje z bufora pełne pakiety; zwraca [pakiety, reszta]. */
export function rozbierz(buf) {
  const out = []; let i = 0;
  while (i + 2 <= buf.length) {
    let len = 0, k = 1, j = i + 1, b; do { if (j >= buf.length) return [out, buf.slice(i)]; b = buf[j++]; len += (b & 127) * k; k *= 128; } while (b & 128);
    if (j + len > buf.length) break; out.push([buf[i], buf.slice(j, j + len)]); i = j + len;
  }
  return [out, buf.slice(i)];
}
function mqtt(url, temat, { gotowe, wiadomosc, koniec }) {
  let ws, bufor = new Uint8Array(0), ping = 0, dead = false; const stop = () => { if (dead) return; dead = true; clearInterval(ping); try { ws?.close(); } catch { /* już zamknięte */ } koniec(); };
  try { ws = new WebSocket(url, 'mqtt'); } catch { setTimeout(stop); return { wyslij() {}, stop }; }
  ws.binaryType = 'arraybuffer'; ws.onclose = ws.onerror = stop;
  ws.onopen = () => ws.send(pakiet(0x10, [...tekst('MQTT'), 4, 2, 0, 45, ...tekst('wqr' + losowe())]));
  ws.onmessage = e => {
    const all = new Uint8Array(bufor.length + e.data.byteLength); all.set(bufor); all.set(new Uint8Array(e.data), bufor.length); const [list, rest] = rozbierz(all); bufor = rest;
    for (const [typ, d] of list) {
      if (typ >> 4 === 2) { if (d[1]) return stop(); ws.send(pakiet(0x82, [0, 1, ...tekst(temat), 0])); ping = setInterval(() => ws.readyState === 1 && ws.send(pakiet(0xc0, [])), 20000); }
      else if (typ >> 4 === 9) gotowe();
      else if (typ >> 4 === 3) { const n = d[0] * 256 + d[1]; wiadomosc(dec.decode(d.subarray(2, 2 + n)), d.subarray(2 + n)); }
    }
  };
  return { stop, wyslij(t, dane) { if (ws.readyState !== 1 || ws.bufferedAmount > 20000) return; const a = tekst(t), o = new Uint8Array(a.length + dane.length); o.set(a); o.set(dane, a.length); ws.send(pakiet(0x30, o)); } };
}
async function szyfr(kod) {
  const skrot = s => crypto.subtle.digest('SHA-256', enc.encode(s)), key = await crypto.subtle.importKey('raw', await skrot('wyscigi-qr klucz ' + kod), 'AES-GCM', false, ['encrypt', 'decrypt']);
  return {
    pokoj: 'wyscigi-qr/' + hex(await skrot('wyscigi-qr pokoj ' + kod)).slice(0, 32),
    async pakuj(o) { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(o)))), r = new Uint8Array(12 + c.length); r.set(iv); r.set(c, 12); return r; },
    async otworz(b) { try { return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, key, b.slice(12)))); } catch { return null; } },
  };
}
/** Połączenie o takim samym kształcie jak w PeerJS: on, send, close, open. */
function lacze(wyslij, zamknij) {
  const f = {}; return { open: true, posrednik: true, on(k, g) { (f[k] ??= []).push(g); }, daj(k, v) { f[k]?.forEach(g => g(v)); }, send(m) { if (this.open) wyslij(m); }, close() { if (!this.open) return; this.open = false; zamknij?.(); this.daj('close'); } };
}
/** Duży ekran: słucha na obu serwerach i zgłasza każdy telefon przez `przyjmij`. */
export async function nasluchuj(kod, przyjmij) {
  if (!crypto.subtle) return () => {}; const S = await szyfr(kod), polaczenia = new Map(), kanaly = []; let stop = false;
  const otworz = (url, i) => {
    let c = null; if (stop) return;
    c = kanaly[i] = mqtt(url, `${S.pokoj}/ekran`, {
      gotowe() {}, koniec() { if (!stop) setTimeout(() => otworz(url, i), 6000); },
      async wiadomosc(_, b) {
        const m = await S.otworz(b); if (!m || typeof m.od !== 'string' || !/^[0-9a-f]{16}$/.test(m.od)) return; const id = m.od; let p = polaczenia.get(id); // jeden telefon to jedno połączenie, odpowiadamy tą drogą, którą ostatnio pisał
        if (!p) { if (polaczenia.size > 40) polaczenia.clear(); let ost = 0; p = lacze(async v => { const t = performance.now(); if (v.t === 'st' && t - ost < 90) return; ost = t; kanaly[p.droga].wyslij(`${S.pokoj}/${id}`, await S.pakuj(v)); }, () => polaczenia.delete(id)); polaczenia.set(id, p); p.droga = i; przyjmij(p); }
        p.droga = i;
        p.daj('data', m.m);
      },
    });
  };
  SERWERY.forEach(otworz); return () => { stop = true; kanaly.forEach(k => k?.stop()); };
}
/** Telefon: próbuje obu serwerów naraz i zostaje przy tym, na którym odezwie się ekran. */
export async function polacz(kod, powitanie, naOtwarcie, naDane) {
  if (!crypto.subtle) return () => {}; const S = await szyfr(kod), od = losowe(), kanaly = []; let wybrany = null, stop = false, ost = 0, stary = '';
  SERWERY.forEach((url, i) => {
    const witaj = async () => { if (!stop && !wybrany) kanaly[i].wyslij(`${S.pokoj}/ekran`, await S.pakuj({ od, m: powitanie() })); };
    kanaly[i] = mqtt(url, `${S.pokoj}/${od}`, {
      gotowe: witaj, koniec() {},
      async wiadomosc(_, b) {
        const m = await S.otworz(b); if (!m || stop) return;
        if (!wybrany) { wybrany = kanaly[i]; kanaly.forEach(k => k !== wybrany && k?.stop()); naOtwarcie(lacze(async v => { const t = performance.now(), { n, ...bez } = v, tresc = JSON.stringify(bez); if (v.t === 'in' && (t - ost < 45 || (tresc === stary && t - ost < 250))) return; ost = t; stary = tresc; wybrany.wyslij(`${S.pokoj}/ekran`, await S.pakuj({ od, m: v })); }, () => wybrany.stop())); }
        if (wybrany === kanaly[i]) naDane(m);
      },
    });
  });
  return () => { stop = true; kanaly.forEach(k => k?.stop()); };
}
/** Pokój wspólnej jazdy: każdy wysyła do wszystkich, na obu serwerach naraz. `stan` mówi, czy jest połączenie. */
export async function grupa(kod, dane, stan) {
  if (!crypto.subtle) throw new Error('brak szyfrowania'); const S = await szyfr('ekipa ' + kod), id = losowe(), temat = `${S.pokoj}/ekipa`, kanaly = [], zywe = new Set(); let stop = false, n = 0, echo = performance.now(); // echo: kiedy ostatnio wróciła do nas własna wiadomość
  const otworz = (url, i) => { if (stop) return; const k = kanaly[i] = mqtt(url, temat, { gotowe() { zywe.add(k); stan(true); }, koniec() { zywe.delete(k); if (stop) return; stan(zywe.size > 0); setTimeout(() => otworz(url, i), 5000); }, async wiadomosc(_, b) { const m = await S.otworz(b); if (m?.id === id) echo = performance.now(); else if (m && !stop) dane(m); } }); };
  SERWERY.forEach(otworz);
  const wyslij = async o => { if (!zywe.size) return; const b = await S.pakuj({ ...o, id, n: ++n }); zywe.forEach(k => k.wyslij(temat, b)); };
  return { id, wyslij, /** Od ilu sekund sieć nas nie słyszy. */ cisza: () => (performance.now() - echo) / 1000, async wyjdz() { await wyslij({ g: [], pa: 1 }); stop = true; kanaly.forEach(k => k?.stop()); } };
}
