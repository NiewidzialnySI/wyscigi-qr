// Zdjęcia z gry bez otwierania okna: node tools/patrol/foto.mjs plik.jpg "x,z,a;x,z,a" ["kod wykonany przed zdjęciem"]
import { chromium } from 'playwright-core'; import { serwer } from './serwer.mjs';
const [plik, gdzie, kod = ''] = process.argv.slice(2), s = await serwer('.'), b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.on('pageerror', e => console.log('BŁĄD', e.stack.slice(0, 400)));
  await p.addInitScript(() => { localStorage.imie = 'Patrol'; }); await p.goto(`${s.url}/index.html`); await p.waitForFunction(() => window.gra && document.getElementById('loading').hidden, null, { timeout: 60000 }); await p.evaluate(() => { gra.view.adapt = () => {}; document.querySelector('[name=tryb][value=swobodna]').click(); });
  await p.waitForTimeout(400); await p.waitForFunction(() => document.getElementById('loading').hidden && !document.getElementById('go').disabled, null, { timeout: 60000 }); await p.click('#go'); await p.waitForFunction(() => document.body.dataset.phase === 'race', null, { timeout: 30000 });
  for (const [i, m] of gdzie.split(';').entries()) {
    const [x, z, a = 0] = m.split(',').map(Number); await p.evaluate(async ([x, z, a]) => { const { moveTo } = await import('./js/sim.js'); await gra.swiat().ready?.([[x, z]], 330); moveTo(gra.gracze()[0].car, { x, z, a }); }, [x, z, a]); if (kod) await p.evaluate(kod);
    await p.waitForTimeout(6000); const f = plik.replace('.jpg', `${i}.jpg`); await p.screenshot({ path: f, type: 'jpeg', quality: 80 }); console.log(f);
  }
} finally { await b.close(); s.stop(); }
