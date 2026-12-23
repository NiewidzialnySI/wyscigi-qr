import test from 'node:test';
import assert from 'node:assert/strict';
import { tiltSteer } from '../js/tilt.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 0.05, `${a} vs ${b}`);

test('telefon prosto = brak skrętu', () => {
  near(tiltSteer(60, 0, 0), 0);      // pion
  near(tiltSteer(0, -60, 90), 0);    // poziomo, góra telefonu w lewo
  near(tiltSteer(0, 60, 270), 0);    // poziomo, góra telefonu w prawo
  near(tiltSteer(0, 60, -90), 0);    // to samo w starszym zapisie iOS
});
test('przechył w prawo skręca w prawo w każdym ułożeniu', () => {
  assert.ok(tiltSteer(0, 20, 0) > 0.6);
  assert.ok(tiltSteer(20, -60, 90) > 0.6);   // góra telefonu (lewa strona) idzie w górę
  assert.ok(tiltSteer(-20, 60, 270) > 0.6);  // góra telefonu (prawa strona) idzie w dół
  assert.ok(tiltSteer(-20, -60, 90) < -0.6);
});
