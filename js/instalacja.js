// Gra jako aplikacja: rejestruje pamięć podręczną i pokazuje przycisk instalacji tam, gdzie przeglądarka na to pozwala.
let zaproszenie = null; const odswiez = new Set();
if (globalThis.window) {
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); zaproszenie = e; odswiez.forEach(f => f()); });
  addEventListener('appinstalled', () => { zaproszenie = null; odswiez.forEach(f => f()); });
  if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(r => setTimeout(() => {
    const l = [location.pathname, ...performance.getEntriesByType('resource').map(e => e.name)].map(u => new URL(u, location.href)).filter(u => u.origin === location.origin).map(u => u.origin + u.pathname); r.active?.postMessage({ t: 'zapisz', l: [...new Set(l)] }); // pierwsza wizyta wczytuje się, zanim ruszy pamięć
  }, 15000)).catch(e => console.warn('aplikacja', e));
}
export const zainstalowana = () => ['standalone', 'fullscreen', 'minimal-ui'].some(m => matchMedia(`(display-mode: ${m})`).matches && !document.fullscreenElement) || navigator.standalone === true;
export function instalacja(guzik, opis) {
  const jablko = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const rysuj = () => { guzik.hidden = zainstalowana() || !(zaproszenie || jablko); if (guzik.hidden) opis.hidden = true; };
  guzik.addEventListener('click', async () => {
    if (zaproszenie) { const z = zaproszenie; zaproszenie = null; z.prompt(); await z.userChoice; return rysuj(); }
    opis.hidden = false; opis.textContent = 'W Safari dotknij przycisku Udostępnij, a potem „Do ekranu początkowego”.';
  });
  odswiez.add(rysuj); rysuj();
}
