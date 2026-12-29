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

test('ładowanie pokazuje pasek postępu z etapami kafli miasta', () => {
  assert.match(plik('index.html'), /id="loading-pasek" role="progressbar"/);
  assert.match(plik('js/world3d.js'), /postep\?\.\(\{ etap: 'pobieranie'/);
  assert.match(plik('js/world3d.js'), /postep\?\.\(\{ etap: 'budowanie'/);
  assert.match(plik('js/host.js'), /Pobieram miasto: \$\{zrobione\}\/\$\{razem\} kafli/);
});

test('menu zwija ustawienia drugorzędne, start i auto zostają na wierzchu', () => {
  const html = plik('index.html');
  assert.match(html, /<details id="wiecejust"><summary>Więcej ustawień/);
  assert.match(html, /<details id="wiecejwyscig"><summary>Więcej ustawień wyścigu/);
  assert.ok(html.indexOf('id="auta"') > html.indexOf('</details>'), 'wybór auta poza zwijaną sekcją');
  assert.match(plik('js/host.js'), /\$\('wiecejwyscig'\)\.hidden = free && !ch/);
});

test('rekord driftu zapisuje się lokalnie i jest ogłaszany', () => {
  assert.match(plik('js/host.js'), /rekordy\.drift = e\.power/);
  assert.match(plik('js/host.js'), /Rekord driftu! /);
});

test('ładowanie nie wywala się na starym index.html z cache i ma limit czasu', () => {
  const host = plik('js/host.js');
  assert.match(host, /const el = \$\('loading-pasek'\); if \(el\?\./); // brak paska w starym HTML nie blokuje startu
  assert.match(host, /45000, 'dane miasta'/); // telefon nie wisi w nieskończoność na napisie ładowania
  assert.match(plik('sw.js'), /PAMIEC = 'wyscigi-4'/); // nowa pamięć: stary cache nie miesza się z nowym kodem
  assert.doesNotMatch(host, /; st = p\.pkt/); // brak deklaracji = ReferenceError w module
});

test('galeria garażu nie wywala startu, zanim powstanie lista aut', () => {
  const host = plik('js/host.js');
  assert.match(host, /:checked`\)\?\.value/); // picked() bez zaznaczonego radio zwraca undefined, nie rzuca
  assert.match(host, /picked\('auto'\) \?\? localStorage\.getItem\('auto'\) \?\? 'szybkie'/); // garaż ma zapasowe auto na starcie
  assert.match(plik('index.html'), /Błąd uruchamiania gry/); // błąd startu widać na ekranie ładowania
});
