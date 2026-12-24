import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { findAdres, findCel, findMiejsce, loadAdresy, loadUlice, podpowiedzi, rozbij } from '../js/teleport.js';
const r = k => async () => JSON.parse(readFileSync(new URL(`../miasto/${k}.json`, import.meta.url)));
await loadUlice(r('ulice')); await loadAdresy(r('adresy'));

test('adres rozbija się na ulicę i numer', () => { assert.deepEqual(rozbij('Długa 41'), { ulica: 'Długa', nr: '41' }); assert.deepEqual(rozbij('ul. Gdańska 12 A'), { ulica: 'ul. Gdańska', nr: '12a' }); assert.equal(rozbij('11 Listopada').nr, null); assert.deepEqual(rozbij('11 Listopada 5'), { ulica: '11 Listopada', nr: '5' }); assert.equal(rozbij('Gdańska').nr, null); });
test('Długa 41 to biblioteka przy Starym Rynku, a brakujący numer daje najbliższy', () => { const d = findAdres('dluga 41'); assert.equal(d.name, 'Długa 41'); assert.ok(Math.hypot(d.x - 20, d.z - 255) < 90, `${d.x}, ${d.z}`); assert.equal(d.blisko, false); const b = findAdres('Długa 9999'); assert.ok(b.blisko && b.name.startsWith('Długa ')); assert.equal(findAdres('Długa'), null); assert.ok(findCel('Gdańska').name.includes('Gdańska')); });
test('podpowiedzi: ulice, potem numery', () => { assert.ok(podpowiedzi('gda').some(q => q.n === 'Gdańska' && q.dalej)); const n = podpowiedzi('Długa '); assert.ok(n.length > 20 && n.every(q => q.nr)); assert.ok(podpowiedzi('Długa 4').every(q => q.nr.startsWith('4'))); assert.ok(podpowiedzi('Długa 41').every(q => q.nr.startsWith('41'))); assert.ok(podpowiedzi('ryn', [{ name: 'Stary Rynek' }]).some(q => q.n === 'Stary Rynek')); });
test('nawigacja też zna numery', () => { const m = findMiejsce('Fordońska 141', [{ name: 'Stary Rynek', x: 0, z: 0 }]); assert.ok(m?.dom && m.name.startsWith('Fordońska')); });
test('ulica to nie plac o tej samej nazwie, a miejscowość może stać za numerem', () => { assert.ok(findAdres('Tadeusza Kościuszki 10').name.startsWith('Tadeusza')); assert.ok(findAdres('Plac Tadeusza Kościuszki 6').name.startsWith('Plac')); assert.equal(findAdres('Długa 41, Bydgoszcz').name, 'Długa 41'); assert.equal(findAdres('Słoneczna 5, Białe Błota').ulica, 'Słoneczna'); assert.ok(findAdres('Słoneczna 5, Białe Błota').name.startsWith('Słoneczna, Białe Błota')); });
test('ulica z podpowiedzi działa też bez numeru', () => { for (const n of ['Miła, Osielsko', 'Kajakowa', 'Sadowa']) { assert.equal(findCel(n)?.name, n); assert.equal(findMiejsce(n, [])?.name, n); } });
