// Pamięć podręczna aplikacji. Kod i mapa: najpierw sieć, więc po aktualizacji od razu jest nowa wersja, a bez internetu ostatnio wczytana. Modele, dźwięki i biblioteki: od razu z pamięci, odświeżane w tle.
const PAMIEC = 'wyscigi-4', STALE = /\/(modele|tekstury|dzwieki|vendor|ikony)\//;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('wyscigi-') && k !== PAMIEC).map(k => caches.delete(k)))).then(() => self.clients.claim())));
const klucz = u => { const q = new URL(u); return q.origin + q.pathname.replace(/\/index\.html$/, '/'); };
const zapisz = async (k, r) => { if (r.status === 200 && r.type === 'basic') try { await (await caches.open(PAMIEC)).put(k, r); } catch { /* brak miejsca: gra działa dalej z sieci */ } };
// Jeden zepsuty adres albo chwilowy brak sieci nie może przerywać zapisywania reszty listy:
// bez tego pierwsza wizyta mogła zostawić pamięć podręczną pustą i gra nie działała offline.
self.addEventListener('message', e => { if (e.data?.t === 'zapisz' && Array.isArray(e.data.l)) e.waitUntil((async () => { const c = await caches.open(PAMIEC); for (const u of e.data.l) { try { const k = klucz(u); if (!k.startsWith(self.registration.scope) || await c.match(k)) continue; await zapisz(k, await fetch(u)); } catch { /* pomiń ten jeden plik i zapisuj dalej */ } } })()); });
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET' || u.origin !== location.origin || q.headers.has('range')) return;
  const k = klucz(q.url), para = fetch(q).then(r => [r, r.status === 200 ? r.clone() : null]), siec = para.then(p => p[0]);
  e.waitUntil(para.then(([, r]) => r && zapisz(k, r)).catch(() => {}));
  if (STALE.test(u.pathname)) e.respondWith(caches.match(k).then(r => { siec.catch(() => {}); return r ?? siec; }));
  else e.respondWith(siec.catch(async b => { const r = await caches.match(k); if (r) return r; throw b; }));
});
