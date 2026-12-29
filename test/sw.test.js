// Pamięć podręczna (sw.js): jeden zepsuty adres na liście nie może przerywać
// zapisywania reszty, inaczej po pierwszej wizycie gra nie działa offline.
import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs'; import vm from 'node:vm';

const laduj = fetch => {
  const sluchacze = {}, zapisane = new Map();
  const pamiec = { match: async k => zapisane.get(k), put: async (k, r) => zapisane.set(k, r) };
  const self = {
    addEventListener: (t, f) => sluchacze[t] = f,
    registration: { scope: 'https://gra.example/wyscigi-qr/' },
    skipWaiting() {}, clients: { claim: async () => {} },
  };
  const caches = { open: async () => pamiec, keys: async () => [], delete: async () => true, match: async k => zapisane.get(k) };
  vm.runInNewContext(readFileSync(new URL('../sw.js', import.meta.url), 'utf8'),
    { self, caches, fetch, location: { origin: 'https://gra.example' }, URL, console });
  return { sluchacze, zapisane };
};
const odpowiedz = () => ({ status: 200, type: 'basic', clone() { return this; } });

test('zapisywanie listy idzie dalej po błędzie pobrania i zepsutym adresie', async () => {
  const { sluchacze, zapisane } = laduj(async u => {
    if (u.includes('pada')) throw new Error('brak sieci');
    return odpowiedz();
  });
  let praca;
  sluchacze.message({
    data: { t: 'zapisz', l: [
      'https://gra.example/wyscigi-qr/pada.js',
      'to nie jest adres',
      'https://gra.example/wyscigi-qr/js/host.js',
      'https://gra.example/wyscigi-qr/index.html',
      'https://obcy.example/wyscigi-qr/js/host.js',
    ] },
    waitUntil: p => praca = p,
  });
  await praca;
  assert.deepEqual([...zapisane.keys()].sort(), [
    'https://gra.example/wyscigi-qr/',
    'https://gra.example/wyscigi-qr/js/host.js',
  ]);
});

test('kod najpierw z sieci, a bez internetu z pamięci', async () => {
  let siec = true;
  const { sluchacze, zapisane } = laduj(async () => {
    if (!siec) throw new Error('offline');
    return odpowiedz();
  });
  const pobierz = async url => {
    let wynik, praca;
    sluchacze.fetch({
      request: { url, method: 'GET', headers: new Map() },
      respondWith: p => wynik = p, waitUntil: p => praca = p,
    });
    const r = await wynik; await praca; return r;
  };
  assert.equal((await pobierz('https://gra.example/wyscigi-qr/js/host.js')).status, 200);
  assert.ok(zapisane.has('https://gra.example/wyscigi-qr/js/host.js'));
  siec = false;
  assert.equal((await pobierz('https://gra.example/wyscigi-qr/js/host.js')).status, 200);
});
