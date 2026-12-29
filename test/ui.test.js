// Wygoda gry na ekranach: cele dotykowe, focus i orientacja aplikacji.
// Pilnuje ustaleń z analizy ekranów, żeby drobne poprawki CSS ich nie cofnęły.
import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const plik = n => readFileSync(new URL(`../${n}`, import.meta.url), 'utf8');

test('manifest nie wymusza poziomu: menu i pilot działają też w pionie', () => {
  assert.equal(JSON.parse(plik('manifest.webmanifest')).orientation, 'any');
});

test('każdy arkusz stylów pokazuje focus klawiatury', () => {
  for (const css of ['host.css', 'pad.css', 'panel.css']) assert.match(plik(css), /:focus-visible/, css);
});

test('przyciski ekranu gry i pilota mają co najmniej 44 px wysokości', () => {
  assert.match(plik('host.css'), /\.tools button, #bar button, #plantools button \{ min-height: 44px; \}/);
  assert.match(plik('pad.css'), /header #ustbtn \{ width: 48px; height: 48px;/);
  assert.match(plik('panel.css'), /\.podp button \{ min-height: 48px; \}/);
});

test('pola tekstowe nie powodują zoomu iOS, a ładowanie ma wskaźnik', () => {
  assert.match(plik('host.css'), /input\[type=text\], input\[type=password\] \{ font-size: max\(16px, 1em\); \}/);
  assert.match(plik('host.css'), /#loading-tekst::before/);
  assert.match(plik('host.css'), /prefers-reduced-motion: reduce\) \{ #loading-tekst::before \{ animation: none; \} \}/);
});

test('limit nazwy gracza jest taki sam na ekranie gry i pilocie', () => {
  assert.match(plik('index.html'), /id="imie"[^>]*maxlength="14"/);
  assert.match(plik('pad.html'), /id="name" maxlength="14"/);
  assert.match(plik('js/host.js'), /trim\(\)\.slice\(0, 14\)/);
});
