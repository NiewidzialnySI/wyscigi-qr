// Budowa kafla Bydgoszczy w 3D: nawierzchnie, budynki, tory, zieleń, latarnie i zaparkowane auta.
import * as THREE from 'three';
import { bezOtworow, otwor } from './tunele.js';
import { GRID, RAMP, TILE, dno, height, idBudynku, inPoly, lustro, wObrysie } from './miasto.js';
import { dnoTile, podwodaKit, taflaOdSpodu } from './podwoda.js';
import { GLEB } from './woda.js';
import { FONT, box, canvasTex, merge, noiseCanvas, rng } from './models.js';
import { detale, detaleKit } from './detale.js';
import { RATUSZ_GRID, RATUSZ_SIZE, buildRatusz, drawRatusz } from './ratusz.js';
import { signKit, signTile } from './pojazdy.js';
import { TELEFON } from './telefon.js';
import { shopKit, shopTile } from './sklepy.js';
import { mebleKit, mebleTile } from './meble.js';
import { przystanki, sciezki, wewnetrzne } from './meble-dane.js';
import { linieBoisk, podworkaKit, podworkaTile } from './podworka.js';
import { podworka } from './podworka-dane.js';
import { linie } from './jezdnia.js';
import { laczniki, wstega } from './wstegi.js';
import { numerKrawedzi } from './krawedzie.js';
import { parkiKit, parkiTile } from './parki.js';
import { dachowkaMuzeum } from './muzea.js';
import { przesla } from './muzea-dane.js';
import { galerieMats, galerieTile, skoraDane, pasySciany } from './galerie.js';
import { szyldyKafla } from './sklepy.js';
import { plac, unileverTile } from './unilever.js';
import { myslecinekTile } from './myslecinek.js';
import { zawiszaTile } from './zawisza.js';
import { kafelRonda, krawezniki, nawierzchnieRonda, naWyspie, pasyPeronu, plytyWyspy, torowisko, twarde, wWezle } from './rondo-dane.js';
import { nawierzchnie, przytnij, wielokat } from './unilever-dane.js';
import { frontSciany, srodkiFrontow, wystaje } from './rynek-dane.js';
import { KAFLE_CIESZK } from './cieszkowskiego.js';
import { naSkarpie, scianaBloku } from './bloki.js';
import { mostKit, mostyTile } from './mosty.js';
import { rynekKit, rynekPlyta, rynekTile } from './rynek.js';

const R = rng(77), tile = (w, h, f) => canvasTex(w, h, f, { repeat: [1, 1] });
const over = (g, w, h, seed, k, mode = 'overlay') => { g.globalAlpha = k; g.globalCompositeOperation = mode; g.drawImage(noiseCanvas(512, seed, 7, 1.7), 0, 0, w, h); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; };

/* ---------- nawierzchnie ---------- */
const GROUND = {
  asphalt: [18, g => { g.fillStyle = '#4b4b4f'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 9000; i++) { const v = 50 + R() * 70; g.fillStyle = `rgba(${v},${v},${v + 3},.5)`; g.fillRect(R() * 512, R() * 512, 1.6, 1.6); } over(g, 512, 512, 9, 0.2); g.fillStyle = '#3f3f43'; g.fillRect(70, 120, 130, 60); g.fillRect(330, 340, 60, 110); g.strokeStyle = '#2b2b2e'; g.lineWidth = 1.6; for (let i = 0; i < 4; i++) { let x = R() * 512, y = R() * 512; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 10; k++) g.lineTo(x += (R() - 0.5) * 50, y += (R() - 0.3) * 40); g.stroke(); } }],
  cobble: [4.2, g => { g.fillStyle = '#4e4943'; g.fillRect(0, 0, 512, 512); for (let y = 0; y < 512; y += 32) for (let x = -32; x < 512; x += 32) { const v = R() * 42; g.fillStyle = `rgb(${106 + v},${100 + v},${94 + v})`; g.beginPath(); g.roundRect(x + ((y / 32) % 2) * 16 + 1.5, y + 1.5, 28 + R() * 2, 28, 8); g.fill(); } over(g, 512, 512, 4, 0.15); }],
  walk: [8, g => { g.fillStyle = '#8b867e'; g.fillRect(0, 0, 512, 512); for (let y = 0; y < 512; y += 64) for (let x = 0; x < 512; x += 64) { const v = R() * 18; g.fillStyle = `rgb(${152 + v},${147 + v},${139 + v})`; g.fillRect(x + 1.5, y + 1.5, 61, 61); } over(g, 512, 512, 6, 0.16); }],
  path: [14, g => { g.fillStyle = '#a3978a'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 16000; i++) { const v = 118 + R() * 70; g.fillStyle = `rgba(${v + 8},${v},${v - 9},.55)`; g.fillRect(R() * 512, R() * 512, 1 + R() * 1.6, 1 + R() * 1.4); } }], // drobny żwirek zamiast dużych plam
  grass: [22, g => { g.fillStyle = '#56743a'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 16000; i++) { const v = R(); g.strokeStyle = `rgba(${60 + v * 70},${95 + v * 70},${35 + v * 40},.55)`; const x = R() * 512, y = R() * 512; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 5, y - 3 - R() * 7); g.stroke(); } over(g, 512, 512, 15, 0.25); }],
  yard: [26, g => { g.fillStyle = '#8f887a'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '96,112,66' : '120,112,100'},.2)`; g.beginPath(); g.ellipse(R() * 512, R() * 512, 20 + R() * 60, 14 + R() * 40, R() * 3, 0, 7); g.fill(); } over(g, 512, 512, 18, 0.22); }],
  gravel: [6, g => { g.fillStyle = '#6d655c'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 5000; i++) { const v = 70 + R() * 90; g.fillStyle = `rgb(${v + 6},${v},${v - 6})`; g.beginPath(); g.ellipse(R() * 512, R() * 512, 4, 3, R() * 3, 0, 7); g.fill(); } }],
};

/* ---------- elewacje: 4 osie okien na 4 piętra, kolor tynku z wierzchołków ---------- */
const each = f => { for (let i = 0; i < 16; i++) f((i % 4) * 128, ((i / 4) | 0) * 128, i); };
const LIT = [1, 6, 7, 12, 14];
let night = false, relief = false; // druga warstwa tekstur: tylko świecące okna; trzecia: wysokość elewacji (szyby najgłębiej)
const DEEP = '#0a0a0a', grey = c => (c.length === 5 || c.length === 9 ? 'transparent' : /^#(f|ece6|f2)/.test(c) ? '#e6e6e6' : /^#(3f2c|d9cd|b9b|7a7d)/.test(c) ? '#c4c4c4' : /^#3a26/.test(c) ? '#505050' : '#969696');
function pane(g, x, y, w, h, i) {
  if (relief) { g.fillStyle = DEEP; g.fillRect(x, y, w, h); return; }
  if (night) { if (LIT.includes(i % 16)) { g.fillStyle = ['#ffc983', '#ffe0ae', '#ffb668'][i % 3]; g.fillRect(x, y, w, h); } return; }
  const q = g.createLinearGradient(x, y, x + w * 0.6, y + h); q.addColorStop(0, ['#4d6070', '#3c4d5a', '#5a6a74'][i % 3]); q.addColorStop(0.5, '#25313b'); q.addColorStop(1, '#141b22'); g.fillStyle = q; g.fillRect(x, y, w, h);
  if (i % 7 === 3) { g.fillStyle = '#d8cfbc'; g.fillRect(x, y, w, h * 0.38); g.fillStyle = '#0002'; for (let k = 0; k < 7; k++) g.fillRect(x, y + h * 0.054 * k, w, 1); } // roleta
  if (i % 5 === 1) { g.fillStyle = '#ece6d6c8'; g.fillRect(x, y, w * 0.28, h); g.fillRect(x + w * 0.72, y, w * 0.28, h); }
}
const ink = (g, c) => { g.fillStyle = relief ? grey(c) : night ? '#000' : c; };
const plaster = g => { ink(g, '#e2e2e2'); g.fillRect(0, 0, 512, 512); if (!night) { over(g, 512, 512, 31, 0.1, 'multiply'); for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(70,62,52,.05)'; g.fillRect(R() * 512, R() * 512, 3 + R() * 9, 40 + R() * 90); } } };
const bricks = g => { ink(g, '#c9c2bb'); g.fillRect(0, 0, 512, 512); if (!night || relief) for (let y = 0; y < 512; y += 8) for (let x = (y % 16) - 8; x < 512; x += 18) { const v = 165 + R() * (relief ? 12 : 70); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 16.5, 6.5); } };
const frame = (g, x, y, w, h, i, m = 5) => { ink(g, '#fff'); g.fillRect(x - m, y - m, w + m * 2, h + m * 2); pane(g, x, y, w, h, i); ink(g, '#f2f2f0'); g.fillRect(x + w / 2 - 1.5, y, 3, h); };
const FACADE = {
  kamienica: g => { plaster(g); each((x, y, i) => { ink(g, '#fafafa'); g.fillRect(x + 28, y + 14, 72, 8); g.fillRect(x + 34, y + 20, 60, 92); g.fillRect(x + 28, y + 110, 72, 7); ink(g, '#0003'); g.fillRect(x + 28, y + 22, 72, 3); g.fillRect(x + 28, y + 117, 72, 3); pane(g, x + 40, y + 28, 48, 80, i); ink(g, '#fff'); g.fillRect(x + 62, y + 28, 4, 80); g.fillRect(x + 40, y + 52, 48, 4); }); for (let y = 0; y < 512; y += 128) { ink(g, '#fff9'); g.fillRect(0, y, 512, 5); ink(g, '#0002'); g.fillRect(0, y + 5, 512, 3); } },
  blok: g => { plaster(g); ink(g, '#0000001c'); for (let i = 0; i <= 4; i++) { g.fillRect(i * 128 - 1, 0, 2, 512); g.fillRect(0, i * 128 - 1, 512, 2); } each((x, y, i) => { if (i % 4 === 2) { ink(g, '#7a7d80'); g.fillRect(x + 8, y + 18, 112, 92); pane(g, x + 20, y + 24, 38, 84, i); pane(g, x + 64, y + 24, 44, 50, i + 3); ink(g, '#f3f3f1'); g.fillRect(x + 4, y + 72, 120, 40); ink(g, '#0002'); g.fillRect(x + 4, y + 110, 120, 5); } else frame(g, x + 26, y + 34, 76, 56, i, 3); }); },
  dom: g => { plaster(g); each((x, y, i) => { if (i % 4 === 3) return; frame(g, x + 34, y + 36, 60, 56, i, 6); ink(g, '#b9b4ab'); g.fillRect(x + 26, y + 98, 76, 5); }); },
  hala: g => { ink(g, '#d3d6d8'); g.fillRect(0, 0, 512, 512); if (!night || relief) for (let x = 0; x < 512; x += 16) { g.fillStyle = '#0000001f'; g.fillRect(x, 0, 5, 512); g.fillStyle = '#ffffff50'; g.fillRect(x + 6, 0, 3, 512); } each((x, y, i) => { if (i % 2 === 0) pane(g, x + 6, y + 24, 116, 26, i); }); },
  kosciol: g => { bricks(g); for (let i = 0; i < 2; i++) { const x = i * 256 + 80, arc = (m, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x - m, 440 + m); g.lineTo(x - m, 190); g.quadraticCurveTo(x, 90 - m, x + 48, 60 - m); g.quadraticCurveTo(x + 96, 90 - m, x + 96 + m, 190); g.lineTo(x + 96 + m, 440 + m); g.fill(); }; if (!night || relief) arc(14, relief ? '#d0d0d0' : '#a9a39a'); arc(0, relief ? DEEP : night ? '#8a5a2a' : '#26313c'); ink(g, '#b9b9b9'); g.fillRect(x + 45, 66, 6, 374); for (let y = 150; y < 440; y += 58) g.fillRect(x, y, 96, 4); } },
  spichlerz: g => { plaster(g); ink(g, '#3f2c1f'); for (let i = 0; i <= 4; i++) { g.fillRect(i * 128 - 6, 0, 12, 512); g.fillRect(0, i * 128 - 6, 512, 12); g.fillRect(0, i * 128 + 58, 512, 9); } g.strokeStyle = relief ? '#c4c4c4' : night ? '#000' : '#3f2c1f'; g.lineWidth = 9; each((x, y, i) => { g.beginPath(); g.moveTo(x, y + 128); g.lineTo(x + 40, y + 64); g.moveTo(x + 128, y + 128); g.lineTo(x + 88, y + 64); g.stroke(); ink(g, '#3f2c1f'); g.fillRect(x + 42, y + 14, 44, 42); pane(g, x + 47, y + 19, 34, 32, i); }); },
  opera: g => { ink(g, '#c4c2bb'); g.fillRect(0, 0, 512, 512); each((x, y, i) => { if (y === 128 || y === 384) for (const o of [6, 48, 90]) pane(g, x + o, y + 12, 32, 104, i); }); },
  ceglany: g => { bricks(g); each((x, y, i) => { ink(g, '#d9cdb8'); g.beginPath(); g.arc(x + 64, y + 42, 32, Math.PI, 0); g.fill(); g.fillRect(x + 32, y + 40, 64, 74); pane(g, x + 39, y + 40, 50, 68, i); ink(g, '#f0ebe0'); g.fillRect(x + 62, y + 20, 4, 88); }); },
  biuro: g => { ink(g, '#c4c9cd'); g.fillRect(0, 0, 512, 512); each((x, y, i) => { for (const o of [2, 66]) pane(g, x + o, y + 26, 60, 86, i + o); }); },
};
const KIND = ['kamienica', 'blok', 'dom', 'hala', 'kosciol', 'spichlerz', 'opera', 'ceglany', 'gladki', 'biuro'];
const FLOOR = [7.2, 6, 6, 9, 24, 6.5, 11, 8, 8, 7], BAY = [5, 6.4, 6, 9, 10, 5.5, 9, 6, 8, 6];
const TINT = {
  0: ['#e3c492', '#d3a07c', '#c8cbb0', '#e2d5bb', '#bcc6ca', '#d6b7a5', '#ebe0ca', '#c39272', '#b0b9a4', '#dcb869', '#cfc4b4', '#a98d7c'], 1: ['#e9e4d6', '#efe0b8', '#dfe5e2', '#e8cdb2', '#d5dfe8', '#f0ece2', '#e0d6c4'], 2: ['#f0e8d6', '#e9d6ae', '#f4f0e6', '#dcc6a4', '#e6dccb', '#d8dcd2'],
  3: ['#c3c9cd', '#a9b6c0', '#d8d6cf', '#b7bfb8'], 4: ['#b0563e', '#a34c37'], 5: ['#f1e8d6'], 6: ['#fff'], 7: ['#b2573f', '#a8503c'], 8: ['#b5aea2', '#a39d94', '#c0b6a4', '#8f8a84'], 9: ['#dfe3e6', '#c9d2d8', '#e4dfd6'],
};
import { CH, CW, KOL, RZ, rysujWitryny } from './witryny.js';
const N_SHOP = 16;
/** Partery: witryny, bramy, zwykłe okna i drzwi. Szyldy prawdziwych sklepów wiszą osobno. */
const shops = g => {
  const cols = ['#2c3a36', '#4a2a28', '#26303c', '#3d352c', '#2a2b2e', '#5a5348']; ink(g, '#cbc5bb'); g.fillRect(0, 0, 2048, 256);
  if (!night) { for (let y = 40; y < 256; y += 30) { g.fillStyle = '#0000001a'; g.fillRect(0, y, 2048, 2); } g.save(); g.scale(4, 0.5); over(g, 512, 512, 37, 0.16, 'multiply'); g.restore(); }
  ink(g, '#f2efe8'); g.fillRect(0, 4, 2048, 14); ink(g, '#0003'); g.fillRect(0, 18, 2048, 4); ink(g, '#b9b2a6'); g.fillRect(0, 236, 2048, 20);
  for (let i = 0; i < N_SHOP; i++) {
    const x = i * 128, c = cols[(i * 5) % 6], kind = i % 8;
    if (kind === 3) { ink(g, '#f2efe8'); g.beginPath(); g.moveTo(x + 18, 256); g.lineTo(x + 18, 96); g.arc(x + 64, 96, 46, Math.PI, 0); g.lineTo(x + 110, 256); g.fill(); ink(g, '#3a2618'); g.beginPath(); g.moveTo(x + 26, 256); g.lineTo(x + 26, 98); g.arc(x + 64, 98, 38, Math.PI, 0); g.lineTo(x + 102, 256); g.fill(); if (!night) { g.fillStyle = '#5a3d28'; for (const o of [32, 67]) for (const y of [112, 184]) g.fillRect(x + o, y, 29, 60); g.fillStyle = '#1a100a'; g.fillRect(x + 63, 62, 2, 194); } continue; } // brama
    if (kind === 1 || kind === 6) { for (const o of kind === 1 ? [38] : [12, 72]) { ink(g, '#fafafa'); g.fillRect(x + o - 7, 62, 58, 128); ink(g, '#0003'); g.fillRect(x + o - 9, 190, 62, 5); pane(g, x + o, 70, 44, 112, i + o); ink(g, '#fff'); g.fillRect(x + o + 20, 70, 4, 112); g.fillRect(x + o, 104, 44, 4); } continue; } // zwykłe okna
    ink(g, c); g.fillRect(x + 6, 34, 116, 206); const door = kind === 2 || kind === 5;
    pane(g, x + 13, 74, door ? 58 : 102, 148, i * 2 + 1); if (door) { pane(g, x + 78, 74, 36, 166, i * 2); ink(g, c); g.fillRect(x + 78, 150, 36, 5); } else { ink(g, c); g.fillRect(x + 62, 74, 4, 148); } ink(g, c); g.fillRect(x + 13, 98, 102, 3);
    if (!night) { // wnętrze: półki, plakaty, światło
      for (let k = 0; k < 5; k++) { g.fillStyle = ['#c9a36a66', '#e8dcc055', '#8fb0a066', '#c0705a55'][(i + k) % 4]; g.fillRect(x + 18 + R() * 40, 150 + R() * 40, 8 + R() * 16, 20 + R() * 22); } g.fillStyle = '#ffe2ae38'; g.fillRect(x + 13, 101, door ? 58 : 102, 12); if (i % 4 === 0) { g.fillStyle = '#e9e4d8'; g.fillRect(x + 20, 128, 20, 30); } }
    if (kind === 4 && !night) for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? '#e8e0cf' : c; g.fillRect(x + 6 + k * 14.5, 68, 14.5, 24); }
  }
};
/** Z rysunku wysokości robi mapę: nachylenie w x i y, wysokość oraz maska szkła. */
function reliefMap(w, h, f) {
  night = relief = true; const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); f(g); night = relief = false;
  const s = g.getImageData(0, 0, w, h).data, o = new Uint8Array(w * h * 4), at = (x, y) => s[(((y + h) % h) * w + (x + w) % w) * 4];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = ((h - 1 - y) * w + x) * 4, v = at(x, y), dx = Math.max(-90, Math.min(90, (at(x - 1, y) - at(x + 1, y)) * 0.6)), dy = Math.max(-90, Math.min(90, (at(x, y + 1) - at(x, y - 1)) * 0.6)); o[i] = 128 + dx; o[i + 1] = 128 + dy; o[i + 2] = v; o[i + 3] = v < 30 ? 255 : 0; }
  const t = new THREE.DataTexture(o, w, h); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
/** Dokłada do materiału ściany prawdziwą głębię okien, cień pod gzymsem i szyby odbijające niebo. size: ile jednostek gry zajmuje tekstura. */
function carve(m, map, size, grid, depth = 0.55) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { rel: { value: map }, relSize: { value: new THREE.Vector2(...size) }, relGrid: { value: new THREE.Vector2(...grid) }, relDepth: { value: depth } });
    s.fragmentShader = 'uniform sampler2D rel; uniform vec2 relSize, relGrid; uniform float relDepth;\n' + s.fragmentShader
      .replace('#include <map_fragment>', `
        vec3 rP = -vViewPosition, rN = normalize(vNormal) * (gl_FrontFacing ? 1. : -1.), rx = dFdx(rP), ry = dFdy(rP); vec2 gx = dFdx(vMapUv), gy = dFdy(vMapUv), rU = vMapUv;
        vec3 rT = cross(ry, rN) * gx.x + cross(rN, rx) * gy.x, rB = cross(ry, rN) * gx.y + cross(rN, rx) * gy.y; float flatWall = step(1e-12, dot(rT, rT)); rT = flatWall > 0. ? normalize(rT) : vec3(1., 0., 0.); rB = dot(rB, rB) > 1e-12 ? normalize(rB) : vec3(0., 1., 0.);
        vec3 rV = normalize(vViewPosition); float rFar = length(vViewPosition), rk = relDepth * flatWall * (1. - smoothstep(110., 200., rFar)); vec2 slip = -vec2(dot(rV, rT), dot(rV, rB)) / max(.3, dot(rV, rN)) / relSize * rk;
        float side = 0.; if (rk > .001 && textureGrad(rel, vMapUv, gx, gy).b < .55) { rU = vMapUv + slip * .5; side = smoothstep(.5, .6, textureGrad(rel, rU, gx, gy).b); }
        vec4 rel4 = textureGrad(rel, rU, gx, gy); float glass = rel4.a * flatWall;
        float lip = max(0., textureGrad(rel, rU + vec2(0., .5) / relSize, gx, gy).b - rel4.b) + .6 * max(0., textureGrad(rel, rU + vec2(.28, 0.) / relSize, gx, gy).b - rel4.b);
        vec4 sampledDiffuseColor = textureGrad(map, rU, gx, gy); diffuseColor *= sampledDiffuseColor; diffuseColor.rgb *= 1. - .45 * side; diffuseColor.rgb *= 1. - .62 * clamp(lip * 1.5, 0., 1.) * step(.0001, rk + .0001);`)
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= mix(vColor.rgb, vec3(1.), glass);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .07, glass);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(metalness, .0, glass);')
      .replace('#include <normal_fragment_maps>', `vec2 slope = (rel4.rg - .5) * 2.; vec2 cell = floor(rU * relGrid); vec2 wob = (fract(sin(vec2(dot(cell, vec2(12.9, 78.2)), dot(cell, vec2(39.3, 11.1)))) * 43758.5) - .5) * .07;
        slope = mix(slope * 1.3 * (1. - smoothstep(60., 220., rFar)), wob, glass); normal = normalize(rN + rT * slope.x + rB * slope.y);`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { float fr = .22 + .78 * pow(1. - max(0., dot(normal, normalize(vViewPosition))), 4.); reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, getIBLRadiance(normalize(vViewPosition), normal, .07) * fr * 1.5, glass); }`);
  };
  m.customProgramCacheKey = () => 'relief'; return m;
}
const roofTiles = g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256); for (let y = 0; y < 16; y++) for (let x = -1; x < 17; x++) { const v = 175 + R() * 75; g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.roundRect(x * 16 + (y % 2) * 8, y * 16, 15, 20, [0, 0, 7, 7]); g.fill(); g.strokeStyle = '#4448'; g.stroke(); } };

// Zdjęcia nawierzchni: Poly Haven, CC0. Liczba to bok zdjęcia w jednostkach gry.
const PHOTO = { asphalt: ['asfalt', 11, 1], cobble: ['bruk', 6.4, 1], walk: ['chodnik', 5, 1], yard: ['plac', 15], grass: ['trawa', 13] };
const loader = new THREE.TextureLoader(), photo = (name, srgb = true) => { const t = loader.load(new URL(`../tekstury/${name}.jpg`, import.meta.url).href); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };

/** Materiały i kształty wspólne dla wszystkich kafli. */
export function cityKit(std) {
  const lit = []; // materiały, które świecą po zmroku
  const detail = new THREE.CanvasTexture(noiseCanvas(512, 21, 6, 1.5)); detail.wrapS = detail.wrapT = THREE.RepeatWrapping; detail.anisotropy = 4;
  const flat = (map, k, o = {}) => { // nawierzchnie leżą w jednej płaszczyźnie: niższe (małe k) są odrobinę cofnięte w głąb, więc karta graficzna od razu pomija to, co zakryte
    const m = std({ map, roughness: 0.92, polygonOffset: true, polygonOffsetFactor: (8 - k) * 0.25, polygonOffsetUnits: (8 - k) * 3, ...o });
    if (map) m.onBeforeCompile = s => { s.uniforms.det = { value: detail }; s.fragmentShader = 'uniform sampler2D det;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= .93 + .14 * (texture2D(det, vMapUv * .083).r * .6 + texture2D(det, vMapUv * .019).r * .4);'); };
    return m;
  };
  const G = Object.fromEntries(Object.entries(GROUND).map(([k, [s, f]]) => [k, PHOTO[k] ? [PHOTO[k][1], photo(PHOTO[k][0]), PHOTO[k][2] ? photo(PHOTO[k][0] + '_n', false) : null] : [s, tile(512, 512, f), null]]));
  const bump = k => (G[k][2] ? { normalMap: G[k][2] } : {});
  const noca = (m, power) => { lit.push([m, power]); return m; };
  const wall = (k, w, h, f, o) => { night = false; const Z = TELEFON ? 1 : 2, big = q => { q.scale(Z, Z); f(q); }, map = tile(w * Z, h * Z, big); night = true; const q = TELEFON ? 0.5 : 1, e = { emissiveMap: tile(w * q, h * q, g => { g.scale(q, q); f(g); }), emissive: '#fff', emissiveIntensity: 0 }; night = false; return noca(carve(std({ map, vertexColors: true, ...e, ...o }), reliefMap(w, h, f), k === 's' ? [80, 7.6] : [BAY[KIND.indexOf(k)] * 4, FLOOR[KIND.indexOf(k)] * (k === 'kosciol' ? 1 : 4)], k === 's' ? [16, 1] : [4, 4], k === 's' ? 0.8 : 0.6), 0.9); };
  const townHall = () => { // własna elewacja ratusza: ta sama głębia okien co w reszcie miasta
    const draw = (mode, k) => g => { night = mode === 'noc'; relief = mode === 'relief'; g.scale(k, k); drawRatusz(g, mode, pane); night = relief = false; }, map = TELEFON ? tile(1536, 615, draw('kolor', 0.6)) : tile(3072, 1229, draw('kolor', 1.2)); const e = { emissiveMap: tile(1280, 512, draw('noc', 0.5)), emissive: '#fff', emissiveIntensity: 0 };
    return noca(carve(std({ map, vertexColors: true, roughness: 0.85, ...e }), reliefMap(1280, 512, draw('relief', 0.5)), RATUSZ_SIZE, RATUSZ_GRID, 0.7), 0.9);
  };
  const det = detaleKit(std), mats = {
    ...Object.fromEntries(Object.entries(FACADE).map(([k, f]) => [k, wall(k, 512, 512, f, { roughness: k === 'biuro' ? 0.35 : 0.85 })])),
    ...galerieMats(std, noca, TELEFON ? 0.5 : 1), ratusz: townHall(), sklepy: wall('s', 2048, 256, shops, { roughness: 0.6 }), witryny: (() => { const W = KOL * CW, H = RZ * CH, k = TELEFON ? 0.5 : 1, map = tile(W * k, H * k, g => { g.scale(k, k); rysujWitryny(g); }), swiatlo = tile(W / 2, H / 2, g => { g.scale(0.5, 0.5); rysujWitryny(g, true); }); for (const t of [map, swiatlo]) t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return noca(std({ map, vertexColors: true, roughness: 0.45, emissiveMap: swiatlo, emissive: '#fff', emissiveIntensity: 0 }), 0.9); })(), gladki: std({ vertexColors: true }), dachowka: std({ map: photo('dachowka'), normalMap: photo('dachowka_n', false), vertexColors: true, side: THREE.DoubleSide }), papa: std({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide, map: tile(512, 512, g => { g.fillStyle = '#e4e4e4'; g.fillRect(0, 0, 512, 512); over(g, 512, 512, 23, 0.1, 'multiply'); for (let x = 0; x < 512; x += 64) { g.fillStyle = '#0002'; g.fillRect(x, 0, 3, 512); g.fillStyle = '#fff5'; g.fillRect(x + 3, 0, 2, 512); } for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(40,40,40,.10)'; g.beginPath(); g.ellipse(R() * 512, R() * 512, 20 + R() * 50, 12 + R() * 30, R() * 3, 0, 7); g.fill(); } }) }),
  };
  for (const m of Object.values(mats)) m.shadowSide = THREE.DoubleSide;
  const water = std({ defines: { STANDARD: '', BEZ_POGODY: 1 }, color: '#34514a', roughness: 0.16, metalness: 0.3, bumpMap: detail.clone(), bumpScale: 0.7 }); water.bumpMap.needsUpdate = true;
  // Korona: gałązki zebrane w kilka kęp, w środku i od dołu ciemniejsze; pień rozchodzi się w konary
  const rr = rng(41), V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const leafy = (cards, mid, shade) => { const g = merge(cards), p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3), v = V3(0, 0, 0); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).sub(mid); const s = shade(v); v.normalize(); n.setXYZ(i, v.x, v.y * 0.6 + 0.35, v.z); c.set([s, s, s], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
  const limb = (a, b, r0, r1) => { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r1, r0, d.length(), 6, 1, true).translate(0, d.length() / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize())); return g.translate(a.x, a.y, a.z); };
  const clumps = Array.from({ length: 9 }, (_, i) => { const a = i * 2.4, y = i / 8; return V3(Math.cos(a) * 2.9 * Math.sin(0.5 + y * 2.3), 7.6 + y * 6.6, Math.sin(a) * 2.9 * Math.sin(0.5 + y * 2.3)); });
  const crown = leafy(clumps.flatMap(c => Array.from({ length: 9 }, () => { const a = rr() * 6.283, y = rr() * 2 - 1, q = Math.sqrt(1 - y * y), d = 0.7 + rr() * 1.1, k = 2.3 + rr() * 1.1; return new THREE.PlaneGeometry(k, k).rotateZ(rr() * 6).rotateX((rr() - 0.5) * 2.4).rotateY(rr() * 6.283).translate(c.x + Math.cos(a) * q * d, c.y + y * d * 0.9, c.z + Math.sin(a) * q * d); })), V3(0, 10.4, 0), v => Math.max(0.6, Math.min(1, 0.52 + v.length() * 0.09 + v.y * 0.03)));
  const trunk = merge([limb(V3(0, -0.4, 0), V3(0.1, 3.4, 0), 0.5, 0.36), limb(V3(0.1, 3.3, 0), V3(-0.1, 9.5, 0.1), 0.36, 0.16), ...clumps.slice(0, 7).map((c, i) => limb(V3(0, 3.2 + i * 0.75, 0), c, 0.2, 0.05))]);
  // Sosna: wysoki pień i piętra gałęzi dopiero u góry
  const pine = leafy(Array.from({ length: 46 }, (_, i) => { const y = i / 45, a = i * 2.4, d = (1 - y * 0.75) * (0.5 + rr() * 0.6) * 2.5, k = (1 - y * 0.45) * (2.6 + rr()); return new THREE.PlaneGeometry(k * 1.3, k).rotateX(-1.2 + rr() * 0.8).rotateY(-a + 1.57 + (rr() - 0.5)).translate(Math.cos(a) * d, 9.6 + y * 8.6, Math.sin(a) * d); }), V3(0, 12, 0), v => Math.max(0.48, Math.min(0.95, 0.42 + Math.hypot(v.x, v.z) * 0.2 + v.y * 0.05)));
  // Świerk: gęste piętra gałęzi od samej ziemi po czubek
  const spruce = leafy(Array.from({ length: 60 }, (_, i) => { const y = i / 59, a = i * 2.4, d = (1 - y) * (0.5 + rr() * 0.5) * 3.3, k = 1.1 + (1 - y) * 2.6; return new THREE.PlaneGeometry(k * 1.2, k).rotateX(-1.05 + rr() * 0.5).rotateY(-a + 1.57 + (rr() - 0.5) * 0.6).translate(Math.cos(a) * d, 1.6 + y * 16, Math.sin(a) * d); }), V3(0, 7, 0), v => Math.max(0.45, Math.min(0.95, 0.42 + Math.hypot(v.x, v.z) * 0.17 + v.y * 0.02)));
  const cross = merge([0, Math.PI / 2].map(a => { const g = new THREE.PlaneGeometry(10, 19).translate(0, 9.3, 0).rotateY(a), n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, n.getX(i) * 0.4, 0.85, n.getZ(i) * 0.4); return g; }));
  const upright = m => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);'); }; m.customProgramCacheKey = () => 'plansza'; return m; };
  const far = pin => upright(std({ color: '#bccb9c', side: THREE.DoubleSide, alphaTest: 0.4, roughness: 0.95, map: canvasTex(128, 256, g => { // 10 × 19 jednostek na 128 × 256 punktów
    g.strokeStyle = '#6b5a48'; g.lineCap = 'round'; const line = (x, y, u, v, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(u, v); g.stroke(); }; line(64, 256, 64, pin ? 20 : 120, pin ? 5 : 8);
    if (!pin) for (const [u, v] of [[34, 120], [92, 112], [48, 90], [80, 80]]) line(64, 205, u, v, 3);
    const blobs = pin === 2 ? Array.from({ length: 19 }, (_, i) => [64 + (i % 2 ? 1 : -1) * (20 - i) * 0.9, 232 - i * 12, 34 - i * 1.65, 10]) : pin ? Array.from({ length: 10 }, (_, i) => [64 + (i % 2 ? 1 : -1) * (30 - i * 2.4) * (0.4 + R() * 0.6), 118 - i * 11.5, 21 - i * 1.3, 9]) : [[32, 140, 23, 19], [96, 136, 24, 20], [62, 128, 26, 24], [26, 108, 18, 18], [101, 102, 19, 18], [44, 88, 23, 20], [82, 82, 23, 20], [62, 60, 21, 17], [64, 102, 27, 24]];
    for (const [bx, by, rx, ry] of blobs) for (let i = 0; i < 150; i++) { const a = R() * 6.283, d = Math.sqrt(R()) * 1.12, x = bx + Math.cos(a) * d * rx, y = by + Math.sin(a) * d * ry, v = (105 + R() * 75) * (1.12 - (y - 40) / 260 - Math.max(0, Math.sin(a) * d) * 0.28); g.fillStyle = `rgb(${v},${v},${v * 0.86})`; g.beginPath(); g.ellipse(x, y, pin ? 5 : 3.4, pin ? 1.4 : 2, a, 0, 7); g.fill(); }
  }) }));
  const sprig = pin => canvasTex(256, 256, g => { // gałązka: cienkie patyki, na nich liście albo igły
    for (let k = 0; k < (pin ? 11 : 13); k++) { let a = R() * 6.283, x = 128 + Math.cos(a) * 12, y = 128 + Math.sin(a) * 12; const n = pin ? 15 : 9; for (let i = 0; i < n; i++) { const x1 = x + Math.cos(a) * (pin ? 7 : 11), y1 = y + Math.sin(a) * (pin ? 7 : 11); g.strokeStyle = '#6a5a48'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x1, y1); g.stroke(); x = x1; y = y1; a += (R() - 0.5) * 0.5;
      for (const s of pin ? [-1, 1, -0.6, 0.6] : [-1, 1, 0.4]) { const v = 120 + R() * 125, b = a + s * (0.8 + R() * 0.5); g.fillStyle = `rgb(${v},${v},${v * 0.84})`; g.save(); g.translate(x, y); g.rotate(b); g.beginPath(); if (pin) g.rect(0, -1.2, 17, 2.4); else { g.moveTo(0, 0); g.quadraticCurveTo(9, -8, 21, 0); g.quadraticCurveTo(9, 8, 0, 0); } g.fill(); if (!pin) { g.fillStyle = '#0002'; g.fillRect(2, -0.5, 16, 1); } g.restore(); } } }
  }), leaf = sprig(false), needle = sprig(true);
  // Liście prześwitują, gdy słońce jest za drzewem
  const live = (map, o) => { const m = std({ map, color: '#cbd6a6', roughness: 0.9, alphaTest: 0.36, side: THREE.DoubleSide, vertexColors: true, ...o }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
    #if NUM_DIR_LIGHTS > 0
    reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1., 1.05, .55) * directionalLights[0].color * .035 * pow(max(0., dot(-normalize(vViewPosition), directionalLights[0].direction)), 3.);
    #endif`); }; m.customProgramCacheKey = () => 'lisc'; return m; };
  const barkTex = tile(128, 256, g => { g.fillStyle = '#8a7a68'; g.fillRect(0, 0, 128, 256); for (let i = 0; i < 420; i++) { const v = 50 + R() * 100; g.fillStyle = `rgba(${v},${v * 0.88},${v * 0.74},.5)`; g.fillRect(R() * 128, R() * 256, 1 + R() * 4, 12 + R() * 40); } });
  return { det,
    G, mats, water, detail, flat: { land: flat(G.yard[1], 0), plaza: flat(G.walk[1], 0, { color: '#cfc6b8' }), lawn: flat(G.grass[1], 0, { color: '#b9e88c' }), green: flat(G.grass[1], 1, { color: '#b9e88c' }), path: flat(G.path[1], 2), forest: flat(G.grass[1], 1.5, { color: '#8a9a62' }), walk: flat(G.walk[1], 3, bump('walk')), curb: flat(null, 4, { color: '#b9b5ac' }), cobble: flat(G.cobble[1], 5, bump('cobble')), granit: flat(G.cobble[1], 6.6, { ...bump('cobble'), color: '#c08e84' }), rAsfalt: flat(G.asphalt[1], 6.5, { ...bump('asphalt'), defines: { STANDARD: '', JEZDNIA: 1 } }), rPobocze: flat(G.walk[1], 6.25, { color: '#c6cacd' }), rBruk: flat(G.walk[1], 7, { color: '#d9d6cf' }), rMurawa: flat(G.grass[1], 7, { color: '#b9e88c' }), rRogi: flat(G.grass[1], 7.6, { color: '#b9e88c' }), rPlyty: flat(G.walk[1], 7.6, { color: '#e3dccb' }), rTory: flat(null, 7.6, { color: '#a89d87' }), rPodsypka: flat(null, 7.6, { color: '#6d5849' }), rLinia: flat(null, 7.9, { color: '#d9a92a' }), rPlac: flat(G.walk[1], 3.9, { color: '#c6cacd' }), rTrawa: flat(G.grass[1], 4.9, { color: '#b9e88c' }), tor: flat(G.asphalt[1], 4, { color: new THREE.Color(1.5, 1.46, 1.36) }), rTor: flat(G.asphalt[1], 5, { color: new THREE.Color(1.5, 1.46, 1.36) }), asphalt: flat(G.asphalt[1], 6, { ...bump('asphalt'), defines: { STANDARD: '', JEZDNIA: 1 } }), gravel: flat(G.gravel[1], 6), paint: flat(null, 7, { color: '#dedbd0' }), yellow: flat(null, 7, { color: '#d9a92a' }), uBeton: flat(null, 6.5, { color: '#a8a294', roughness: 0.95, bumpMap: detail, bumpScale: 0.12 }), uAsfalt: flat(G.asphalt[1], 6.6, { color: '#aeb0b0' }), uTrawa: flat(G.grass[1], 6.7, { color: '#b9e88c' }), uFarba: flat(null, 7, { color: '#dedbd0' }), lot: flat(G.asphalt[1], 5.6, { color: '#d6d2c8' }), servEdge: flat(null, 6.2, { color: '#4a4947' }), serv: flat(G.asphalt[1], 6.4, { color: '#c9c4b8' }), cycleEdge: flat(null, 6.2, { color: '#b9b5ac' }), cycle: flat(G.asphalt[1], 6.4, { color: new THREE.Color(2.5, 0.8, 0.6) }), sBrzeg: flat(null, 5.6, { color: '#8f8a80' }), sPiesi: flat(G.walk[1], 5.7, { color: '#cfcbc2' }), sRower: flat(G.asphalt[1], 5.8, { color: new THREE.Color(2.5, 0.8, 0.6) }), sFarba: flat(null, 5.9, { color: '#dedbd0' }), steel: flat(null, 8.6, { color: '#8d8f94', metalness: 0.8, roughness: 0.35 }),
      cmentarz: flat(G.path[1], 1.7, { color: '#c9c3b4' }), piach: flat(G.path[1], 1.8, { color: '#ffe9bf' }), guma: flat(G.asphalt[1], 1.8, { color: '#c96a4e' }), murawa: flat(G.grass[1], 1.8, { color: '#a5dc72' }), tartan: flat(G.asphalt[1], 1.8, { color: '#5f9c84' }), beton: flat(G.asphalt[1], 1.8, { color: '#e2ddd0' }), plyty: flat(G.walk[1], 1.8, { color: '#d8d2c4' }), kostka: flat(G.cobble[1], 1.8, { color: '#d9cfc2' }), pKolo: flat(null, 6.3, { color: '#c9c4b8' }), pObrzeze: flat(G.walk[1], 5.3, { color: '#a5a298' }), pZwir: flat(G.path[1], 5.5, { color: '#dccbab' }), pPlac: flat(G.walk[1], 5.7, { color: '#b9b6ad' }), pPlytki: flat(G.walk[1], 5.5, { color: '#b9b6ad' }), trawnik: flat(G.grass[1], 1.9, { color: '#a9bd78' }), zwir: flat(G.gravel[1], 1.8, { color: '#d6cfc0' }) },
    road: std({ map: G.asphalt[1], normalMap: G.asphalt[2] }), stone: std({ color: '#b3aea4', side: THREE.DoubleSide }), kerb: std({ color: '#a9a69e', roughness: 0.9, side: THREE.DoubleSide, flatShading: true }), tread: box(1, 0.5, 1, 0, -0.25, 0), pillar: new THREE.CylinderGeometry(1, 1, 1, 12).translate(0, 0.5, 0),
    ramp: std({ side: THREE.DoubleSide, roughness: 0.6, map: canvasTex(128, 128, g => { g.fillStyle = '#23252e'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#ffc531'; for (const y of [-64, 0, 64, 128]) { g.beginPath(); g.moveTo(0, y + 45); g.lineTo(64, y); g.lineTo(128, y + 45); g.lineTo(128, y + 75); g.lineTo(64, y + 30); g.lineTo(0, y + 75); g.fill(); } }, { repeat: [1, 1] }) }),
    quay: std({ map: G.walk[1], color: '#b5aa9c', side: THREE.DoubleSide }), crown, trunk, leaf: live(leaf), bark: std({ map: barkTex, color: '#b5a594', roughness: 0.95 }), pine, mast: new THREE.CylinderGeometry(0.22, 0.42, 15, 6).translate(0, 7.4, 0), needle: live(needle), cross, farLeaf: far(false), farPine: far(true), spruce, farSpruce: far(2), birch: std({ roughness: 0.9, map: tile(128, 256, g => { g.fillStyle = '#e4e0d6'; g.fillRect(0, 0, 128, 256); for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(40,36,32,${0.3 + R() * 0.6})`; g.fillRect(R() * 128, R() * 256, 6 + R() * 26, 1 + R() * 5); } }) }),
    lamp: merge([new THREE.CylinderGeometry(0.13, 0.22, 13, 7).translate(0, 6.5, 0), box(0.16, 0.16, 3, 0, 13, 1.4)]), head: box(0.5, 0.2, 1.3, 0, 12.95, 2.7), pole: std({ color: '#4a4e55', metalness: 0.6, roughness: 0.45 }),
    fence: std({ color: '#565c64', metalness: 0.4, roughness: 0.5, side: THREE.DoubleSide }), glow: noca(std({ color: '#dfe2e4', roughness: 0.3, emissive: new THREE.Color(1, 0.7, 0.4), emissiveIntensity: 0 }), 6),
    pool: new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, g => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#fff'); r.addColorStop(0.45, '#666'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }), color: new THREE.Color('#ffb870').multiplyScalar(0.42), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -10, polygonOffsetUnits: -40 }),
    /** Okna, latarnie i plamy światła: 0 w dzień, 1 w nocy. */
    noc(k) { for (const [m, p] of lit) m.emissiveIntensity = p * k; this.pool.visible = k > 0.15; this.pool.color.set('#ffb870').multiplyScalar(0.42 * k); },
    signs: signKit(std), shops: shopKit(std), meble: mebleKit(std), podworka: podworkaKit(std), rynek: rynekKit(std, noca, TELEFON), podwoda: podwodaKit(std, G), parki: parkiKit(std), ...mostKit(std), std,
    poolGeo: new THREE.PlaneGeometry(30, 30).rotateX(-Math.PI / 2).translate(0, 0.03, 3),
  };
}

const pairs = r => { const o = []; for (let i = 0; i < r.length; i += 2) o.push(new THREE.Vector2(r[i], r[i + 1])); return o; };

/** Buduje kafel po kawałku (generator), żeby jazda nie zacinała się przy wczytywaniu. */
export function* buildTile(t, kit, { many, mat4, parked, clear, props }) {
  const cells = [], root = new THREE.Group(), cx = t.ox + TILE / 2, cz = t.oz + TILE / 2; root.position.set(cx, 0, cz);
  const mesh = function* (v, idx, mat, { uv, color, normal, order = 0, cast = false, lim = 0 } = {}) { // lim: z jakiej odległości drobiazg przestaje być widoczny
    if (!idx.length) return;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (color) g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    g.setIndex(idx); if (normal) g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); else g.computeVertexNormals(); const duza = idx.length > 9000; if (duza) yield;
    // Duża siatka idzie w czterech kawałkach o wspólnych wierzchołkach: to, co za plecami, w ogóle nie trafia do karty
    const n = idx.length > 18000 ? 2 : 1, part = Array.from({ length: n * n }, () => []), at = u => Math.max(0, Math.min(n - 1, Math.floor((u / TILE + 0.5) * n)));
    if (n === 1) part[0] = idx; else for (let i = 0; i < idx.length; i += 3) { const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3; part[at((v[a] + v[b] + v[c]) / 3) * n + at((v[a + 2] + v[b + 2] + v[c + 2]) / 3)].push(idx[i], idx[i + 1], idx[i + 2]); }
    for (const p of part) {
      if (!p.length) continue; const q = n === 1 ? g : new THREE.BufferGeometry(); if (n > 1) { for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(p); const B = new THREE.Box3(), P = new THREE.Vector3(); for (const i of p) B.expandByPoint(P.set(v[i * 3], v[i * 3 + 1], v[i * 3 + 2])); q.boundingBox = B; q.boundingSphere = B.getBoundingSphere(new THREE.Sphere()); }
      const m = new THREE.Mesh(q, mat); m.renderOrder = order; m.castShadow = cast; m.receiveShadow = true; if (lim) m.userData = { at: [q.boundingSphere?.center.x + cx || cx, q.boundingSphere?.center.z + cz || cz, n > 1 ? TILE / 4 : TILE / 2], lim }, cells.push(m); root.add(m); if (duza) yield;
    }
  };
  // Wszystkie nawierzchnie leżą na tej samej siatce terenu: każdy trójkąt tniemy po liniach siatki
  // (x, z oraz ukośnej), więc każdy kawałek jest płaski i warstwy dokładnie się pokrywają.
  const FAM = [p => p[0], p => p[1], p => p[0] + p[1]];
  const drape = (poly, out, f = 0) => {
    if (f === 3) { out.push(poly); return; }
    let lo = Infinity, hi = -Infinity; for (const p of poly) { const v = f === 0 ? p[0] : f === 1 ? p[1] : p[0] + p[1]; if (v < lo) lo = v; if (v > hi) hi = v; } let k = Math.floor(lo / GRID + 1e-6) + 1, rest = poly;
    for (; k * GRID < hi - 1e-3 && rest.length > 2; k++) {
      const at = k * GRID, a = [], b = [];
      for (let i = 0; i < rest.length; i++) { const p = rest[i], q = rest[(i + 1) % rest.length], u = (f === 0 ? p[0] : f === 1 ? p[1] : p[0] + p[1]) - at, v = (f === 0 ? q[0] : f === 1 ? q[1] : q[0] + q[1]) - at; if (u <= 0) a.push(p); if (u >= 0) b.push(p); if (u * v < 0) { const t = u / (u - v), m = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; a.push(m); b.push(m); } }
      if (a.length > 2) drape(a, out, f + 1); rest = b;
    }
    if (rest.length > 2) drape(rest, out, f + 1);
  };
  const grunt = height, DUCHY = t.duchy.flatMap(([r]) => { const q = pairs(r), kr = THREE.ShapeUtils.isClockWise(q) ? -1 : 1, n = q.length, o = q.map((p, i) => { const a = q[(i + n - 1) % n], b = q[(i + 1) % n], u = p.clone().sub(a).normalize(), w = b.clone().sub(p).normalize(), k = 1.8 * kr / Math.max(0.5, 1 + u.dot(w)); return new THREE.Vector2(p.x + (u.y + w.y) * k, p.y - (u.x + w.x) * k); }); return THREE.ShapeUtils.triangulateShape(o, []).map(f => f.map(i => [o[i].x, o[i].y])); }); // zdjęte pomosty: nawierzchnie nad nimi też znikają
  const bezDuchow = p => { let L = [p]; for (const d of DUCHY) { if (!d.some(q => p.some(w => Math.abs(q[0] - w[0]) < 400 && Math.abs(q[1] - w[1]) < 400))) continue; const zn = Math.sign((d[1][0] - d[0][0]) * (d[2][1] - d[0][1]) - (d[1][1] - d[0][1]) * (d[2][0] - d[0][0])); L = L.flatMap(w => { const o = []; let r = w; if (d.some((a, i) => { const b = d[(i + 1) % 3]; return w.every(q => ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0])) * zn <= 0); })) return [w];
    for (let i = 0; i < 3 && r.length > 2; i++) { const a = d[i], b = d[(i + 1) % 3], f = q => ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0])) * zn, on = [], poza = []; for (let k = 0; k < r.length; k++) { const q = r[k], e = r[(k + 1) % r.length], s = f(q), u = f(e); if (s >= 0) on.push(q); if (s <= 0) poza.push(q); if (s * u < 0) { const c = s / (s - u), m = [q[0] + (e[0] - q[0]) * c, q[1] + (e[1] - q[1]) * c]; on.push(m); poza.push(m); } } if (poza.length > 2) o.push(poza); r = on; } return o; }); } return L; };
  // Nawierzchnia dużego kafla to setki trójkątów, więc oddaje sterowanie co kawałek i nie zatrzymuje obrazu
  const ground = function* (polys, mat, order, scale = 0, y = 0, height = grunt) { // polys: wypukłe wielokąty [[x, z], …]
    let ile = 0;
    const v = [], nr = [], uv = [], idx = [], parts = [], byly = new Map(); // wspólne narożniki liczymy i rysujemy raz
    let byl = 0; for (const q of polys) { for (const p of bezOtworow(q)) if (DUCHY.length && height === grunt) for (const w of bezDuchow(p)) drape(w, parts); else drape(p, parts); if (++ile % 60 === 0 || parts.length - byl > 1500) { byl = parts.length; yield; } }
    yield;
    for (const p of parts) {
      if (++ile % 300 === 0) yield;
      let area = 0; const q = [];
      for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; area += a[0] * b[1] - b[0] * a[1]; }
      if (Math.abs(area) < 1e-4) continue; if (area > 0) p.reverse();
      for (const [x, z] of p) {
        const k = Math.round((x - cx) * 200 + 2e6) * 4194304 + Math.round((z - cz) * 200 + 2e6), stary = byly.get(k); if (stary !== undefined) { q.push(stary); continue; } const n = v.length / 3; byly.set(k, n); q.push(n);
        v.push(x - cx, height(x, z) + y, z - cz); if (scale) uv.push((x - t.ox) / scale, (z - t.oz) / scale);
        const gx = (height(x + 20, z) - height(x - 20, z)) / 40, gz = (height(x, z + 20) - height(x, z - 20)) / 40, l = Math.sqrt(gx * gx + 1 + gz * gz); nr.push(-gx / l, 1 / l, -gz / l);
      }
      for (let i = 1; i + 1 < p.length; i++) idx.push(q[0], q[i], q[i + 1]);
    }
    if (idx.length > 6000) yield;
    yield* mesh(v, idx, mat, { uv: scale ? uv : null, order: 1 - order / 100, normal: nr }); // po budynkach, od wierzchniej warstwy do spodniej
  };
  const surface = function* (list, mat, order, scale, y, wys) {
    const tri = []; let punkty = 0;
    for (const p of list) {
      const [o, ...h] = p.map(pairs);
      if (THREE.ShapeUtils.isClockWise(o)) o.reverse(); h.forEach(q => { if (!THREE.ShapeUtils.isClockWise(q)) q.reverse(); });
      const all = [o, ...h].flat();
      for (const f of THREE.ShapeUtils.triangulateShape(o, h)) tri.push(f.map(i => [all[i].x, all[i].y]));
      if ((punkty += all.length) > 300) { punkty = 0; yield; }
    }
    yield; yield* ground(tri, mat, order, scale, y, wys);
  };
  const ribbon = function* (ls, off, w, mat, order, dash = 0) { yield* ground(wstega(ls, off, w, dash), mat, order); };
  /** Rower malowany na ścieżce co kilkadziesiąt metrów. */
  const rowerki = (ls, off, co = 110) => {
    const q = []; for (const l of ls) { let s = co * 0.4; for (let i = 0; i + 3 < l.length; i += 2) { const dx = l[i + 2] - l[i], dz = l[i + 3] - l[i + 1], d = Math.hypot(dx, dz); if (d < 0.05) continue; const ux = dx / d, uz = dz / d; for (; s < d; s += co) {
      const X = l[i] + ux * s - uz * off, Z = l[i + 1] + uz * s + ux * off, P = (a, b) => [X - uz * a + ux * b, Z + ux * a + uz * b], kr = (a, b, c, e) => { const n = Math.hypot(c - a, e - b), nx = -(e - b) / n * 0.09, ny = (c - a) / n * 0.09; q.push([P(a + nx, b + ny), P(c + nx, e + ny), P(c - nx, e - ny), P(a - nx, b - ny)]); };
      for (const c of [-0.85, 0.85]) for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283, b = (k + 1) / 7 * 6.283; kr(c + Math.cos(a) * 0.55, Math.sin(a) * 0.55, c + Math.cos(b) * 0.55, Math.sin(b) * 0.55); }
      kr(-0.85, 0, -0.35, 1); kr(-0.35, 1, 0.55, 1); kr(-0.35, 1, 0, 0); kr(0, 0, 0.55, 1); kr(-0.85, 0, 0, 0); kr(0.85, 0, 0.5, 1.35); kr(0.5, 1.35, 0.9, 1.4); kr(-0.6, 1.2, -0.1, 1.2); } s -= d; } } return q;
  };
  /** Dzieli łamaną na odcinki kończące się na liniach siatki terenu: [ax, ay, az, bx, by, bz]. */
  const along = l => {
    const o = [];
    for (let i = 0; i + 3 < l.length; i += 2) {
      const a = [l[i], l[i + 1]], b = [l[i + 2], l[i + 3]], ts = [0, 1];
      for (const f of FAM) { const u = f(a), v = f(b); for (let k = Math.floor(Math.min(u, v) / GRID) + 1; k * GRID < Math.max(u, v); k++) ts.push((k * GRID - u) / (v - u)); }
      ts.sort((p, q) => p - q); const at = t => { const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; return [x, height(x, z), z]; };
      for (let k = 1; k < ts.length; k++) if (ts[k] - ts[k - 1] > 1e-4) o.push([...at(ts[k - 1]), ...at(ts[k])]);
    }
    return o;
  };
  /** Krawężnik wystający ponad jezdnię: bok, wierzch, bok. */
  const kerb = function* (ls) {
    const v = [], idx = [], H = 0.2, W = 0.24; let ile = 0;
    for (const l of ls) { if (++ile % 250 === 0) yield; for (const [ax, ay, az, bx, by, bz] of along(l)) { const d = Math.hypot(bx - ax, bz - az); if (d < 0.05) continue; const nx = -(bz - az) / d * W, nz = (bx - ax) / d * W, n = v.length / 3; if (otwor((ax + bx) / 2, (az + bz) / 2) || t.duchy.some(p => wObrysie(p[0], (ax + bx) / 2, (az + bz) / 2))) continue; for (const [e, h] of [[1, -0.05], [0.9, H], [-0.9, H], [-1, -0.05]]) v.push(ax + nx * e - cx, ay + h, az + nz * e - cz, bx + nx * e - cx, by + h, bz + nz * e - cz); for (let k = 0; k < 6; k += 2) idx.push(n + k, n + k + 1, n + k + 3, n + k, n + k + 3, n + k + 2); } }
    yield* mesh(v, idx, kit.kerb, { lim: 260 });
  };
  const F = kit.flat, S = k => kit.G[k][0], town = Math.hypot(cx - 200, cz + 900) < 2600;
  const plaza = Math.hypot(cx - 100, cz + 300) < 1300; yield* surface(t.land, plaza ? F.plaza : town ? F.land : F.lawn, -20, S(plaza ? 'walk' : town ? 'yard' : 'grass')); const przed = root.children.length; yield* surface(t.water, kit.water, -19, 60, 0, lustro); taflaOdSpodu(root, przed, kit.podwoda);
  yield* dnoTile(t, cx, cz, kit.podwoda, TILE, { mokro: (x, z) => t.water.some(p => inPoly(p, x, z)), height, lustro, mesh, many, mat4, root, cells });
  { // nabrzeża: mur od brzegu aż pod wodę
    const v = [], uv = [], idx = [], ziemny = [];
    for (const l of t.quay) { let u = 0; for (const [ax, ay, az, bx, by, bz] of along(l)) { const n = v.length / 3, e = Math.hypot(bx - ax, bz - az) / 8, mx = (ax + bx) / 2, mz = (az + bz) / 2, lagodny = [1, -1].some(e => { const X = mx - (bz - az) / Math.hypot(bx - ax, bz - az) * e, Z = mz + (bx - ax) / Math.hypot(bx - ax, bz - az) * e, d = dno(X, Z, -1e9); return d !== null && d > lustro(X, Z) + 0.5; }), da = lagodny ? 1.2 : ay - lustro(ax, az) + GLEB + 1.5, db = lagodny ? 1.2 : by - lustro(bx, bz) + GLEB + 1.5; if (lagodny) { ziemny.push([ax, ay, az, bx, by, bz]); continue; } v.push(ax - cx, ay, az - cz, bx - cx, by, bz - cz, bx - cx, by - db, bz - cz, ax - cx, ay - da, az - cz); uv.push(u, 0, u + e, 0, u + e, db / 8, u, da / 8); u += e; idx.push(n, n + 1, n + 2, n, n + 2, n + 3); } }
    yield* mesh(v, idx, kit.quay, { uv });
    { const v = [], col = [], uv = [], idx = []; for (const [ax, ay, az, bx, by, bz] of ziemny) { const n = v.length / 3; v.push(ax - cx, ay, az - cz, bx - cx, by, bz - cz, bx - cx, by - 1.6, bz - cz, ax - cx, ay - 1.6, az - cz); for (let i = 0; i < 4; i++) { col.push(0.6, 0.62, 0.42); uv.push(i % 3 ? 0.4 : 0, i > 1 ? 0.2 : 0); } idx.push(n, n + 1, n + 2, n, n + 2, n + 3); } yield* mesh(v, idx, kit.podwoda.dno, { uv, color: col }); } // darń na skraju łagodnego brzegu
  }
  yield;
  // Zakład Unilever: jeden plac z betonu i asfaltu bez krawężników, na nim trawniki i malowane linie
  const Z = t.builds.some(b => b.orto) ? nawierzchnie() : null, obrys = Z && pairs(plac()).map(p => [p.x, p.y]), naPlacu = (x, z) => !!Z && (wielokat(obrys, x, z) || Z.asfalt.some(r => wielokat(r, x, z))), kafel = l => l.map(r => przytnij(r, t.ox, t.oz, TILE)).filter(Boolean).map(r => [r.flat()]);
  if (Z) { t.zaklad = kafel(Z.asfalt); t.beton = (x, z) => naPlacu(x, z) && !Z.trawa.some(r => wielokat(r, x, z)); yield* surface(kafel([obrys]), F.uBeton, -12.1, S('asphalt')); yield* surface(t.zaklad, F.uAsfalt, -12.2, S('asphalt')); yield* surface(kafel(Z.trawa), F.uTrawa, -12.3, S('grass')); yield* surface(kafel(Z.linie), F.uFarba, -12.4); yield* surface(kafel(Z.zolte), F.yellow, -12.5); }
  yield* surface(t.green, F.green, -17, S('grass')); yield* surface(t.wood, F.forest, -16.5, S('grass')); { const P = podworka(t.key)?.pow; if (P) for (const [i, [n, s]] of [['cmentarz', 'path'], ['piach', 'path'], ['guma', 'asphalt'], ['murawa', 'grass'], ['tartan', 'asphalt'], ['beton', 'asphalt'], ['plyty', 'walk'], ['kostka', 'cobble'], ['trawnik', 'grass'], ['zwir', 'gravel']].entries()) if (P[i]) yield* surface(P[i], F[n], i === 8 ? -16.2 : -16.3, S(s)); }
  yield* surface(t.paths, F.path, -16, S('path')); yield* ground(linieBoisk(t.key), F.paint, -15.9); yield* surface(t.walk, F.walk, -15, S('walk'));
  yield;
  const edge = r => { const o = []; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const on = (a, b, s) => Math.abs(a - s) < 0.3 && Math.abs(b - s) < 0.3; if (on(r[i], r[j], t.ox) || on(r[i], r[j], t.ox + TILE) || on(r[i + 1], r[j + 1], t.oz) || on(r[i + 1], r[j + 1], t.oz + TILE)) continue; o.push([r[j], r[j + 1], r[i], r[i + 1]]); } return o; };
  const RONDO = kafelRonda(t.tx, t.tz), blisko = l => RONDO && [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]].some(([a, b]) => wWezle((l[0] + l[2]) / 2 + a, (l[1] + l[3]) / 2 + b));
  yield* kerb(t.asphalt.flat().flatMap(edge).filter(l => !naPlacu((l[0] + l[2]) / 2, (l[1] + l[3]) / 2) && !blisko(l))); { const R = kafelRonda(t.tx, t.tz) ? nawierzchnieRonda() : null, poza = p => !R || !naWyspie(p[0].filter((_, i) => i % 2 === 0).reduce((s, v) => s + v, 0) * 2 / p[0].length, p[0].filter((_, i) => i % 2).reduce((s, v) => s + v, 0) * 2 / p[0].length), utnij = l => l.map(r => przytnij(r, t.ox, t.oz, TILE)).filter(Boolean).map(r => [r.flat()]);
    yield* ribbon(t.tram, 0, 5.6, R ? F.rTor : F.tor, -14); // torowisko z płyt widać tam, gdzie tory biegną poza jezdnią
    if (R) { t.beton ??= twarde; t.cobble = t.cobble.filter(poza); yield* surface(utnij(R.plac), F.rPlac, -14.6, S('walk')); yield* surface(utnij(R.trawa), F.rTrawa, -14.4, S('grass')); yield* kerb([...utnij(R.perony).flatMap(([r]) => edge(r)), ...krawezniki().filter(l => Math.floor((l[0] + l[2]) / 2 / TILE) === t.tx && Math.floor((l[1] + l[3]) / 2 / TILE) === t.tz)]);
      yield* surface(utnij(R.pobocze), F.rPobocze, -12.05, S('walk')); yield* surface(utnij(R.jezdnia), F.rAsfalt, -12.1, S('asphalt')); yield* surface(utnij(R.bruk), F.rBruk, -12.15, S('walk')); yield* surface(utnij(R.murawa), F.rMurawa, -12.15, S('grass')); yield* surface(utnij(R.rogi), F.rRogi, -12.2, S('grass')); yield* surface(utnij(R.perony), F.rPlyty, -12.2, S('walk')); yield* surface(utnij(pasyPeronu()), F.rLinia, -12.3);
      const tory = { plyty: [], podsypka: [] }; for (const l of t.tram) for (let i = 0; i + 3 < l.length; i += 2) { const n = Math.max(1, Math.ceil(Math.hypot(l[i + 2] - l[i], l[i + 3] - l[i + 1]) / 1.5)), P = k => [l[i] + (l[i + 2] - l[i]) * k / n, l[i + 1] + (l[i + 3] - l[i + 1]) * k / n]; for (let k = 0; k < n; k++) { const a = P(k), b = P(k + 1); tory[torowisko((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)]?.push([...a, ...b]); } }
      yield* surface(plytyWyspy(t.tram).map(q => [q.flat()]), F.rTory, -12.25); yield* ribbon(tory.plyty, 0, 7, F.rTory, -12.25); yield* ribbon(tory.podsypka, 0, 6, F.rPodsypka, -12.25);  } }
  yield* surface(t.cobble, F.cobble, -13, S('cobble')); yield* surface(t.kostka, F.kostka, -13, S('cobble')); yield* surface(t.place, F.lot, -12.5, S('asphalt')); yield* surface(t.asphalt, F.asphalt, -12, S('asphalt')); yield* rynekPlyta(t, kit.rynek, ground); if (KAFLE_CIESZK.has(t.key)) yield* ground(wstega(t.names.filter(s => s.name === 'Augusta Cieszkowskiego').map(s => s.l), 0, 12.4), F.granit, -11.9, S('cobble')); // czerwony granit na jezdni
  yield;
  { const q = []; for (const [x, z, a] of t.stalls) { const c = Math.cos(a), s = Math.sin(a), P = (u, v) => [x + c * u - s * v, z + s * u + c * v]; for (const e of [-2.5, 2.5]) q.push([P(-4.6, e - 0.11), P(4.6, e - 0.11), P(4.6, e + 0.11), P(-4.6, e + 0.11)]); } yield* ground(q, F.paint, -11.2); }
  yield* ribbon(t.train, 0, 6, F.gravel, -11.5); 
  // Drogi w firmach i na parkingach: osobna, jaśniejsza nawierzchnia z ciemnym brzegiem, więc nie zlewają się w jedną plamę
  { const w = !Z ? wewnetrzne(t.key) : wewnetrzne(t.key).flatMap(l => { const o = []; for (let i = 0; i + 3 < l.length; i += 2) if (!naPlacu((l[i] + l[i + 2]) / 2, (l[i + 1] + l[i + 3]) / 2)) o.push(l.slice(i, i + 4)); return o; }); yield* ribbon(w, 0, 7.6, F.servEdge, -11.9); yield* ribbon(w, 0, 6.8, F.serv, -11.8); }
  { // Ścieżki leżą pod jezdnią, więc nigdy na nią nie zachodzą; przejazdy i pasy są malowane na jezdni
    const [c, o, r, x, p, h, u] = ['cycle', 'wspol', 'razem', 'przejazd', 'pasr', 'chodnik', 'dukt'].map(k => sciezki(t.key, k)); yield* ribbon(u, 0, 3.2, F.path, -12.45);
    yield* ground([...wstega(c, 0, 5.1), ...wstega(o, 0, 8.6), ...wstega(r, 0, 6.6), ...wstega(h, 0, 4.5)], F.sBrzeg, -12.4); yield* ground([...wstega(o, -2.05, 4), ...wstega(r, 0, 6), ...wstega(h, 0, 4)], F.sPiesi, -12.35, 8); yield* ground([...wstega(c, 0, 4.5), ...wstega(o, 2.05, 4)], F.sRower, -12.3);
    yield* ground([...wstega(c, 0, 0.16, 2.4), ...wstega(c, -2.05, 0.16), ...wstega(c, 2.05, 0.16), ...wstega(o, 0, 0.18), ...rowerki(c, 1.1), ...rowerki(o, 2.05), ...rowerki(r, 0)], F.sFarba, -12.25);
    { // końcówki urwane w danych kilka metrów od siebie (skrzyżowania, granice kafli) łączymy krótką wstęgą
      const konce = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const k of ['cycle', 'wspol', 'razem', 'chodnik']) for (const l of sciezki(`${t.tx + a}_${t.tz + b}`, k)) if (l.length > 3) konce.push([l[0], l[1]], [l.at(-2), l.at(-1)]);
      const wolne = (x, z) => x >= t.ox && x < t.ox + TILE && z >= t.oz && z < t.oz + TILE && ![t.asphalt, t.cobble, t.kostka, t.water].some(l => l.some(p => inPoly(p, x, z))) && !t.builds.some(bd => inPoly([bd.r], x, z));
      const lac = laczniki(konce, wolne); yield* ground(wstega(lac, 0, 4.2), F.sBrzeg, -12.42); yield* ground(wstega(lac, 0, 3.6), F.sPiesi, -12.38, 8); }
    // Przejazd obok przejścia dla pieszych, a nie pod nim: oba rozsuwają się na boki
    const cz = [], bi = []; t.zebraObok = t.zebra.map(q => q.slice()); for (const l of x) { let off = 0; const n = l.length, dx = l[n - 2] - l[0], dz = l[n - 1] - l[1], d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d;
      t.zebra.forEach(([zx, zz, a], i) => { const px = zx - l[0], pz = zz - l[1], u = px * ux + pz * uz, lat = -px * uz + pz * ux; if (u < -3 || u > d + 3 || Math.abs(lat) > 5.4 || Math.abs(ux * Math.cos(a) + uz * Math.sin(a)) > 0.5) return; const s = lat > 1.5 ? 1 : -1, cel = s * Math.max(Math.abs(lat), 2.7); t.zebraObok[i][0] = zx - uz * (cel - lat); t.zebraObok[i][1] = zz + ux * (cel - lat); off = cel - s * 5.3; });
      const w = off ? 3.8 : 4.6; cz.push(...wstega([l], off, w)); bi.push(...wstega([l], off - w / 2 - 0.35, 0.5, 1), ...wstega([l], off + w / 2 + 0.35, 0.5, 1)); }
    yield* ground(cz, F.cycle, -11.6); yield* ground([...bi, ...wstega(p, -1.7, 0.3, 2), ...rowerki(p, 0, 70)], F.paint, -11.05); }
  yield;
  { const l = linie(t.tx, t.tz); if (l) yield* ground(Z ? l.filter(q => !naPlacu(q[0][0], q[0][1])) : l, F.paint, -11); else yield* ribbon(t.dash, 0, 0.26, F.paint, -11, 4); }
  { const q = []; for (const [x, z, a] of przystanki(t.key).filter(p => !RONDO || Math.hypot(p[0] - 1012, p[1] + 272) > 200)) { const c = Math.cos(a), s = Math.sin(a), P = (u, v) => [x + c * u - s * v, z + s * u + c * v]; for (let i = 0; i < 10; i++) { const v = i * 3 - 15, e = i % 2 ? 0.9 : -0.9; q.push([P(e, v), P(-e, v + 3), P(-e + 0.3, v + 3), P(e + 0.3, v)]); } } yield* ground(q, F.yellow, -10.95); }
  yield;
  { const q = []; for (const [x, z, a, w] of t.zebraObok ?? t.zebra) for (let e = -w / 2 + 0.7; e < w / 2 - 0.5; e += 2) { const c = Math.cos(a), s = Math.sin(a); q.push([[-2.4, e], [2.4, e], [2.4, e + 1], [-2.4, e + 1]].map(([p, r]) => [x + c * p - s * r, z + s * p + c * r])); } yield* ground(q, F.paint, -11); }
  for (const o of [-1.45, 1.45]) { yield* ribbon(t.tram, o, 0.15, F.steel, -10.9); yield* ribbon(t.train, o, 0.22, F.steel, -10.9); }
  yield;

  /* budynki */
  const B = {}, C = new THREE.Color(), bk = k => (B[k] ??= { v: [], uv: [], c: [], i: [] });
  const quad = (k, a, b, c, d, uv, col) => { const q = bk(k), n = q.v.length / 3; for (const p of [a, b, c, d]) q.v.push(p[0] - cx, p[1], p[2] - cz); q.uv.push(...uv); for (let j = 0; j < 4; j++) q.c.push(col.r, col.g, col.b); q.i.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  const Z8 = [0, 0, 0, 0, 0, 0, 0, 0];
  const block = (k, x, z, a, w, d, y0, y1, col, uv = [0, 0, w / 20, 0, w / 20, (y1 - y0) / 24, 0, (y1 - y0) / 24]) => { const c = Math.cos(a), s = Math.sin(a), p = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([u, v]) => [x + (c * u - s * v) / 2, z + (s * u + c * v) / 2]); p.forEach((q, i) => { const r = p[(i + 1) % 4]; quad(k, [r[0], y0, r[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [r[0], y1, r[1]], uv, col); }); return p; };
  let count = 0; const SC = [], DA = [], fronty = new Map(); // fronty: ściany Starego Rynku, które dostają własną elewację
  const naFront = (a, c, base, dom) => { const f = frontSciany(a.x, a.y, c.x, c.y); if (f) wystaje(a.x, a.y, c.x, c.y); if (f) for (const q of srodkiFrontow(a.x, a.y, c.x, c.y)) if (!fronty.has(q)) fronty.set(q, [base, idBudynku(dom)]); return f; };
  /** Budynek z prawdziwego modelu 3D: połacie z pomiaru lotniczego, ściany opuszczone od ich krawędzi. */
  const solid = (b, base, low, shop, kind, key, tint, seed) => {
    const edges = new Map(), id = numerKrawedzi(b.parts[0]?.[0] ?? [0, 0]);
    for (const p of b.parts) p.forEach((a, i) => { const k = id(a, p[(i + 1) % p.length]); edges.set(k, (edges.get(k) ?? 0) + 1); });
    const real = b.tint !== undefined ? new THREE.Color().setRGB((b.tint >> 8) / 15, (b.tint >> 4 & 15) / 15, (b.tint & 15) / 15, THREE.SRGBColorSpace) : new THREE.Color(kind === 4 ? '#7d3b2c' : ['#a04a32', '#8c4030', '#6f4338', '#5b5552'][seed % 4]), warm = b.tint === undefined || (b.tint >> 8) - (b.tint & 15) > 2;
    let top = null;
    for (const p of b.parts) {
      let nx = 0, ny = 0, nz = 0; p.forEach((a, i) => { const c = p[(i + 1) % p.length]; nx += (a[2] - c[2]) * (a[1] + c[1]); ny += (a[1] - c[1]) * (a[0] + c[0]); nz += (a[0] - c[0]) * (a[2] + c[2]); });
      const l = Math.hypot(nx, ny, nz); if (l < 0.5) continue; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; } if (ny / l < 0.05) continue;
      const pts = p.map(a => new THREE.Vector2(a[0], a[1])), y = p.map(a => a[2]); if (THREE.ShapeUtils.isClockWise(pts)) { pts.reverse(); y.reverse(); }
      const steep = ny / l < 0.985, dm = dachowkaMuzeum(b.skora), k = steep && (dm || !b.skora && !b.orto && (warm || b.ratusz)) ? 'dachowka' : 'papa', q = bk(k), m = q.v.length / 3, h = Math.hypot(nx, nz) || 1, ux = nx / h, uz = nz / h; C.copy(real); if (b.orto) C.set('#bfc4c7'); if (b.ratusz) C.set('#5b4a40'); if (b.skora === 'mcdonalds' || b.skora === 'kfc') C.set(skoraDane(b.skora)[3]); if (dm || b.skora === 'mczerwony') C.set(skoraDane(b.skora)[3]); if (k === 'dachowka') C.multiplyScalar(1.25);
      pts.forEach((a, i) => { q.v.push(a.x - cx, base + y[i], a.y - cz); if (k === 'papa') q.uv.push(a.x / 24, a.y / 24); else q.uv.push((-a.x * uz + a.y * ux) / 5, -(a.x * ux + a.y * uz) / 5 * l / ny); q.c.push(C.r, C.g, C.b); });
      const TR = THREE.ShapeUtils.triangulateShape(pts, []); for (const [e, f, g] of TR) q.i.push(m + e, m + g, m + f);
      if (!steep && !b.ratusz) { let bA = 0, bT; for (const f of TR) { const [u, w, v] = f.map(i => pts[i]), A = Math.abs((w.x - u.x) * (v.y - u.y) - (v.x - u.x) * (w.y - u.y)) / 2; if (A > bA) { bA = A; bT = f; } } if (bA > 40) DA.push([bT.reduce((s, i) => s + pts[i].x / 3, 0), base + bT.reduce((s, i) => s + y[i] / 3, 0), bT.reduce((s, i) => s + pts[i].y / 3, 0), bA, kind, seed]); }
      if (steep && kind < 3 && l > 80 && (!top || l > top[3])) { const e = p.reduce((s, a) => [s[0] + a[0] / p.length, s[1] + a[1] / p.length, s[2] + a[2] / p.length], [0, 0, 0]); if (wObrysie(p.flatMap(a => [a[0], a[1]]), e[0], e[1])) top = [...e, l]; }
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], c = pts[(i + 1) % pts.length], ya = y[i], yc = y[(i + 1) % pts.length], len = a.distanceTo(c); if (len < 0.1 || b.ratusz || edges.get(id([a.x, a.y, ya], [c.x, c.y, yc])) > 1) continue;
        const e = Math.min(ya, yc), gf = shop && e > shop + 3 ? shop : 0, fl = Math.max(1, Math.round((e - gf) / FLOOR[kind])), bays = len < 3 ? 0 : Math.max(1, Math.round(len / BAY[kind])), o = (seed + i) % 4, SO = (seed * 3 + i * 5) % 16, u0 = o / 4 + 0.004, u1 = bays ? (o + bays) / 4 + 0.004 : u0, v0 = kind === 4 ? 0 : (seed % 4) / 4, v1 = v0 + (kind === 4 ? 1 : fl / 4);
        if (e < 0.4) continue;
        if (b.skora) { const [W, H, cok] = skoraDane(b.skora), m = przesla(b.skora, len), s0 = m ? m[0] : (i % 4) * 0.25, s1 = m ? m[1] : s0 + len / W; quad('g_' + b.skora, [c.x, base, c.y], [a.x, base, a.y], [a.x, base + ya, a.y], [c.x, base + yc, c.y], [s0, 0, s1, 0, s1, ya / H, s0, yc / H], C.set('#fff')); if (base - low > 0.05) quad('gladki', [c.x, low - 0.5, c.y], [a.x, low - 0.5, a.y], [a.x, base, a.y], [c.x, base, c.y], Z8, C.set(cok)); continue; }
        if (b.blok) { const f = scianaBloku(b.blok, c.x, c.y, a.x, a.y, e, b.parts); if (f.h > f.y0) fronty.set(f, [base, idBudynku(b)]); if (!f.wneka) quad('gladki', [c.x, low - 0.5, c.y], [a.x, low - 0.5, a.y], [a.x, base + ya, a.y], [c.x, base + yc, c.y], Z8, C.set(f.kolor)); continue; }
        const wl = naFront(a, c, base, b); if (wl) { if (wl.s !== 'parkB') quad('gladki', [c.x, low - 0.5, c.y], [a.x, low - 0.5, a.y], [a.x, base + ya, a.y], [c.x, base + yc, c.y], Z8, C.set(wl.kolor)); continue; }
        quad(key, [c.x, base + gf, c.y], [a.x, base + gf, a.y], [a.x, base + e, a.y], [c.x, base + e, c.y], [u0, v0, u1, v0, u1, v1, u0, v1], tint);
        SC.push([a.x, a.y, c.x, c.y, base + gf, base + e, bays, fl, kind, seed, o, 0, gf, base]);
        if (gf) parter(c, a, base, base + gf, bays, seed + i);
        if (Math.abs(ya - yc) > 0.05) quad('gladki', [c.x, base + e, c.y], [a.x, base + e, a.y], [a.x, base + ya, a.y], [c.x, base + yc, c.y], Z8, tint);
        if (base - low > 0.05) quad('gladki', [c.x, low - 0.5, c.y], [a.x, low - 0.5, a.y], [a.x, base, a.y], [c.x, base, c.y], Z8, C.set('#8d857a'));
      }
    }
    if (top && !b.ratusz && !b.skora) block('gladki', top[0], top[1], 0, 1.4, 1.1, base + top[2] - 1, base + top[2] + 3.4, C.set('#8a5a48'));
  };
  /** Parter kamienicy: okna i najwyżej jedna brama na ścianę. Witryny dokłada sklepy.js, tylko tam, gdzie na mapie jest sklep. */
  function parter(q, p, y0, y1, bays, seed) {
    const n = Math.max(1, bays), gate = bays > 2 ? seed % bays : -1, at = f => [q.x + (p.x - q.x) * f, q.y + (p.y - q.y) * f];
    for (let j = 0; j < n; j++) {
      const [ax, az] = at(j / n), [bx, bz] = at((j + 1) / n), u = bays ? (j === gate ? [3, 11] : [1, 6, 9, 14])[(seed + (j === gate ? 0 : seed >> 2)) % (j === gate ? 2 : 4)] / 16 : 0.002, w = bays ? 1 / 16 : 0;
      quad('sklepy', [ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], [u, 0, u + w, 0, u + w, 1, u, 1], C.set('#fff'));
    }
  }
  for (const b of t.builds) {
    if (++count % 8 === 0) yield;
    const pts = pairs(b.r); if (THREE.ShapeUtils.isClockWise(pts)) pts.reverse();
    const seed = Math.abs(Math.round(b.r[0] * 7 + b.r[1] * 13)), kind = b.kind, key = KIND[kind], tint = new THREE.Color(b.tynk ? b.tynk : b.orto && kind !== 1 ? '#e9ebec' : TINT[kind][seed % TINT[kind].length]);
    // Budynek stoi na średniej wysokości gruntu, a cokół schodzi do najniższego rogu
    let low = 1e9, base = 0; for (const p of pts) { const y = height(p.x, p.y); low = Math.min(low, y); base += y / pts.length; } const h = base + b.h;
    const shop = kind === 0 && b.h > 13 && Math.hypot(b.r[0] - 150, b.r[1] + 700) < 1500 ? 7.6 : 0, gf = base + shop, floors = Math.max(1, Math.round((b.h - shop) / FLOOR[kind])), n = pts.length;
    if (b.ratusz) buildRatusz({ quad, block, base, low, color: c => new THREE.Color(c) });
    if (b.parts) { solid(b, base, low, shop, kind, key, tint, seed); continue; }
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n], len = Math.hypot(q.x - p.x, q.y - p.y); if (len < 0.05) continue;
      if (b.skora) {
        for (const [sk, a, e, kolor] of pasySciany(b, q.x, q.y)) { // `a` i `e` liczone od lewego końca (q)
          const x0 = q.x + (p.x - q.x) * a, z0 = q.y + (p.y - q.y) * a, x1 = q.x + (p.x - q.x) * e, z1 = q.y + (p.y - q.y) * e, [W, H, cok] = kolor ? [1, 1, kolor] : skoraDane(sk), pas = !kolor && /^miedz/.test(sk), m = kolor ? null : przesla(sk, len * (e - a)), s0 = pas || m ? 0 : (i % 4) * 0.25, u = m ? m[1] : pas ? Math.max(1, Math.round(len * (e - a) / W)) : len * (e - a) / W;
          quad(kolor ? sk : 'g_' + sk, [x0, base, z0], [x1, base, z1], [x1, h, z1], [x0, h, z0], [s0, 0, s0 + u, 0, s0 + u, b.h / H, s0, b.h / H], C.set(kolor ?? '#fff'));
          quad('gladki', [x0, low - 0.5, z0], [x1, low - 0.5, z1], [x1, base, z1], [x0, base, z0], Z8, C.set(cok));
        }
        continue;
      }
      const wl = naFront(p, q, base, b); if (wl) { if (wl.s !== 'parkB') quad('gladki', [q.x, low - 0.5, q.y], [p.x, low - 0.5, p.y], [p.x, h, p.y], [q.x, h, q.y], Z8, C.set(wl.kolor)); continue; }
      const bays = len < 3 ? 0 : Math.max(1, Math.round(len / BAY[kind])), o = (seed + i) % 4, SO = (seed * 3 + i * 5) % 16, u0 = o / 4 + 0.004, u1 = bays ? (o + bays) / 4 + 0.004 : u0, v0 = kind === 4 ? 0 : (seed % 4) / 4, v1 = v0 + (kind === 4 ? 1 : floors / 4);
      quad(key, [q.x, gf, q.y], [p.x, gf, p.y], [p.x, h, p.y], [q.x, h, q.y], [u0, v0, u1, v0, u1, v1, u0, v1], tint);
      if (base - low > 0.05) quad('gladki', [q.x, low - 0.5, q.y], [p.x, low - 0.5, p.y], [p.x, base, p.y], [q.x, base, q.y], Z8, C.set('#8d857a'));
      SC.push([p.x, p.y, q.x, q.y, gf, h, bays, floors, kind, seed, o, 0, shop, base]);
      if (shop) parter(q, p, base, gf, bays, seed + i);
      const e = kind === 0 ? 0.55 : kind === 6 ? 1.6 : kind === 1 || kind === 7 ? 0.25 : 0;
      if (e) { const nx = (q.y - p.y) / len * e, nz = -(q.x - p.x) / len * e, w = C.set(kind === 0 ? '#ded6c6' : kind === 6 ? '#cbc9c2' : '#b9b3a8'), y = h - (kind === 6 ? 2.4 : 0.9);
        for (const [y0, y1] of kind === 6 ? [[base + b.h * 0.48, base + b.h * 0.48 + 2], [y, h + 0.6]] : [[y, h + 0.15]]) { quad('gladki', [q.x + nx, y0, q.y + nz], [p.x + nx, y0, p.y + nz], [p.x + nx, y1, p.y + nz], [q.x + nx, y1, q.y + nz], Z8, w); quad('gladki', [q.x, y0, q.y], [p.x, y0, p.y], [p.x + nx, y0, p.y + nz], [q.x + nx, y0, q.y + nz], Z8, w); quad('gladki', [q.x + nx, y1, q.y + nz], [p.x + nx, y1, p.y + nz], [p.x, y1, p.y], [q.x, y1, q.y], Z8, w); } }
    }
    const real = b.tint !== undefined && kind !== 4 && new THREE.Color().setRGB((b.tint >> 8) / 15, (b.tint >> 4 & 15) / 15, (b.tint & 15) / 15, THREE.SRGBColorSpace), red = b.tint === undefined || (b.tint >> 8) - (b.tint & 15) > 3;
    const roofCol = real || new THREE.Color(kind === 4 ? '#7d3b2c' : ['#a04a32', '#8c4030', '#a9583e', '#6f4338', '#5b5552'][seed % 5]);
    if (b.roof) { // dach dwuspadowy z kalenicą wzdłuż dłuższego boku
      let r = pairs(b.roof); if (r[0].distanceTo(r[1]) < r[1].distanceTo(r[2])) r = [r[1], r[2], r[3], r[0]];
      const L = r[0].distanceTo(r[1]), D = r[1].distanceTo(r[2]), a = Math.atan2(r[1].y - r[0].y, r[1].x - r[0].x), mx = (r[0].x + r[2].x) / 2, mz = (r[0].y + r[2].y) / 2, up = Math.min(D / 2 * (kind === 4 ? 1.5 : kind === 5 ? 1.1 : 0.75), kind === 4 ? 26 : 13), c = Math.cos(a), s = Math.sin(a), at = (u, v, y) => [mx + c * u - s * v, y, mz + s * u + c * v], o = 0.7, l = L / 2 + o * 0.6, d = D / 2 + o, drop = h - up * o / (D / 2), U = L / 5;
      const k = red || kind === 4 ? 'dachowka' : 'papa';
      for (const e of [1, -1]) {
        quad(k, at(-l * e, d * e, drop), at(l * e, d * e, drop), at(l * e, 0, h + up), at(-l * e, 0, h + up), [0, 0, U, 0, U, D / 8, 0, D / 8], roofCol);
for (const f of [1, -1]) quad('gladki', at(L / 2 * e, -D / 2 * f, h), at(L / 2 * e, D / 2 * f, h), at(L / 2 * e, 0, h + up), at(L / 2 * e, 0, h + up), Z8, tint); // szczyt
      }
      if (kind < 3) for (const e of seed % 2 ? [0.25] : [-0.3, 0.2]) { const p = at(L * e, D * 0.12, 0); block('gladki', p[0], p[2], a, 1.3, 1, h + up * 0.4, h + up + 2, C.set('#8a5a48')); }
      if (kind === 4 && L > 24) { // wieża z hełmem
        const w = Math.min(D * 0.5, 13), e = seed % 2 ? 1 : -1, p = at((L / 2 - w * 0.35) * e, 0, 0), y = h + up + w * 1.1, q = block('kosciol', p[0], p[2], a, w, w, low - 0.5, y, tint, [0, 0, 0.5, 0, 0.5, 1, 0, 1]);
        q.forEach((v, i) => { const z = q[(i + 1) % 4]; quad('gladki', [z[0], y, z[1]], [v[0], y, v[1]], [p[0], y + w * 2.1, p[2]], [p[0], y + w * 2.1, p[2]], Z8, C.set('#5d8a78')); });
      }
    } else {
      const q = bk('papa'), m = q.v.length / 3; C.set(kind === 6 ? '#b9bcbc' : kind === 3 ? '#a4a7a6' : ['#6d6964', '#7c7771', '#5f5c59'][seed % 3]); if (real) C.copy(real); if (b.orto) C.set('#bfc4c7');
      for (const p of pts) { q.v.push(p.x - cx, h + 0.1, p.y - cz); q.uv.push(p.x / 24, p.y / 24); q.c.push(C.r, C.g, C.b); }
      for (const [x, y, z] of THREE.ShapeUtils.triangulateShape(pts, [])) q.i.push(m + x, m + z, m + y);
      if (kind === 1 && b.h > 20 && b.box[1] - b.box[0] > 14) { // nadbudówka na dachu: cała musi stać w obrysie, a nie obok bloku w kształcie litery L
        const r = b.r, n = r.length, S = []; for (let i = 0; i < n; i += 2) for (const d of [4, 6, 8]) S.push([(r[i] + r[(i + d) % n]) / 2, (r[i + 1] + r[(i + d + 1) % n]) / 2]);
        const s = S.find(([x, z]) => [[-2.4, -2.4], [2.4, -2.4], [-2.4, 2.4], [2.4, 2.4]].every(([a, c]) => wObrysie(r, x + a, z + c))); if (s) block('gladki', s[0], s[1], 0, 4, 4, h, h + 4, C.set('#c9c4b9')); }
    }
  }
  yield* mostyTile(t, cx, cz, kit, { mesh, along, drape, pairs }); yield;
  { const wall = (V, I, a, b, c, d) => { const n = V.length / 3; V.push(...a, ...b, ...c, ...d); I.push(n, n + 1, n + 2, n, n + 2, n + 3); };
    /* schody: prawdziwe stopnie co 35 cm, przy dłuższych poręcze */
    const tr = [], hv = [], hi = [], mv = [], mi = [];
    for (const { l, w } of t.steps) for (let i = 0; i + 3 < l.length; i += 2) {
      const [ax, az, bx, bz] = l.slice(i, i + 4), L = Math.hypot(bx - ax, bz - az), a = Math.atan2(bz - az, bx - ax), k = Math.max(1, Math.round(L / 0.75)), at = u => [ax + (bx - ax) * u, az + (bz - az) * u]; if (L < 0.4) continue;
      const up = height(bx, bz) >= height(ax, az);
      for (let j = 0; j < k; j++) { const [x, z] = at((j + 0.5) / k), hi2 = height(...at((up ? j + 1 : j) / k)); tr.push(mat4(x, hi2 + 0.12, z, -a, [L / k + 0.02, 1.4, w])); }
      const skarpa = naSkarpie(ax, az); if (skarpa) for (const s of [-1, 1]) { const e0 = s * w / 2, e1 = s * (w / 2 + 0.45), k2 = Math.max(1, Math.ceil(L / 3)); for (let j = 0; j < k2; j++) { const p = at(j / k2), q = at((j + 1) / k2), B = (o, e, d) => [o[0] - Math.sin(a) * e - cx, height(...o) + d, o[1] + Math.cos(a) * e - cz], A = (o, e, d) => s > 0 ? B(o, e, d) : B(o, e, d); wall(mv, mi, A(p, e0, 0.5), A(q, e0, 0.5), A(q, e1, 0.5), A(p, e1, 0.5)); wall(mv, mi, A(p, e1, -1), A(q, e1, -1), A(q, e1, 0.5), A(p, e1, 0.5)); wall(mv, mi, A(p, e0, -0.6), A(q, e0, -0.6), A(q, e0, 0.5), A(p, e0, 0.5)); if (!j) wall(mv, mi, A(p, e0, -1), A(p, e1, -1), A(p, e1, 0.5), A(p, e0, 0.5)); if (j === k2 - 1) wall(mv, mi, A(q, e0, -1), A(q, e1, -1), A(q, e1, 0.5), A(q, e0, 0.5)); } } // betonowe murki po bokach
      if (L > (skarpa ? 3 : 9)) for (const e of [-w / 2, w / 2]) { const nx = -Math.sin(a) * e, nz = Math.cos(a) * e, m = Math.ceil(L / 6); for (let j = 0; j < m; j++) { const p = at(j / m), q = at((j + 1) / m), A = (o, d) => [o[0] + nx - cx, height(...o) + d, o[1] + nz - cz]; wall(hv, hi, A(p, 1.85), A(q, 1.85), A(q, 2.05), A(p, 2.05)); if (skarpa) wall(hv, hi, A(p, 1.15), A(q, 1.15), A(q, 1.27), A(p, 1.27)); const r2 = [p[0] + Math.cos(a) * 0.16, p[1] + Math.sin(a) * 0.16]; wall(hv, hi, A(p, 0), A(r2, 0), A(r2, 2), A(p, 2)); } }
    }
    yield* mesh(hv, hi, kit.fence); if (mi.length) yield* mesh(mv, mi, kit.stone, { cast: true });
    /* skocznie */
    const rv = [], ru = [], ri = [], qv = [], qi = [];
    for (const r of t.ramps) for (let k = 0; k < 10; k++) {
      const c = Math.cos(r.a), s = Math.sin(r.a), P = (j, e, y) => { const u = j / 10 * RAMP.len, x = r.x + c * u - s * e, z = r.z + s * u + c * e; return [x - cx, height(x, z) + (y ?? RAMP.h * (j / 10) ** 1.35 + 0.04), z - cz]; }, H = RAMP.half, n = rv.length / 3;
      rv.push(...P(k, -H), ...P(k + 1, -H), ...P(k + 1, H), ...P(k, H)); ru.push(0, k / 5, 0, (k + 1) / 5, 1, (k + 1) / 5, 1, k / 5); ri.push(n, n + 2, n + 1, n, n + 3, n + 2);
      for (const e of [-H, H]) wall(qv, qi, P(k, e), P(k + 1, e), P(k + 1, e, -0.3), P(k, e, -0.3)); if (k === 9) wall(qv, qi, P(10, -H), P(10, H), P(10, H, -0.3), P(10, -H, -0.3));
    }
    yield* mesh(rv, ri, kit.ramp, { uv: ru, cast: true }); yield* mesh(qv, qi, kit.stone, { cast: true });
    const g = new THREE.Group(); g.position.set(-cx, 0, -cz); root.add(g); many(kit.tread, kit.stone, tr, { parent: g });
  }
  yield;
  for (const [k, q] of Object.entries(B)) { yield* mesh(q.v, q.i, kit.mats[k], { uv: q.uv, color: q.c, cast: true }); yield; }
  yield;

  /* zieleń, latarnie, auta: cztery ćwiartki, dalekie są pomijane */
  for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const g = new THREE.Group(), x0 = t.ox + a * TILE / 2, z0 = t.oz + b * TILE / 2, here = p => p[0] >= x0 && p[0] < x0 + TILE / 2 && p[1] >= z0 && p[1] < z0 + TILE / 2 && clear(p[0], p[1]), o = { parent: g };
    g.position.set(-cx, 0, -cz);
    const lit = t.lamps.filter(p => !p.retro && here(p)), la = lit.map(p => mat4(p[0], height(p[0], p[1]), p[1], -p[2] + Math.PI));
    props?.inst(many(kit.lamp, kit.pole, la, o), lit); props?.inst(many(kit.head, kit.glow, la, { ...o, cast: false }), lit); if (kit.pool) props?.inst(many(kit.poolGeo, kit.pool, la, { ...o, cast: false, receive: false }), lit, 1, true);
    for (const c of parked(t.parked.filter(here), o)) { root.add(c); cells.push(c); }
    g.userData.at = [x0 + TILE / 4, z0 + TILE / 4, TILE / 4]; root.add(g); cells.push(g);
    yield;
  }
  yield* signTile(t.key, root, cx, cz, kit.signs, { many, mat4, clear, props }); yield;
  { const g = new THREE.Group(); g.position.set(-cx, 0, -cz); yield* detale(SC, DA, kit.det, t, { many, mat4, root, parent: g, cells, szyldy: szyldyKafla(t.key, t), lekko: TELEFON }); }
  yield* shopTile(t.key, root, cx, cz, kit.shops, kit.std, t, kit.mats.witryny, { many, mat4, clear }); yield;
  yield* galerieTile(t, root, cx, cz, kit.std, kit.mats, TELEFON); yield* unileverTile(t, root, cx, cz, kit.std, kit.mats.papa); yield* myslecinekTile(t, root, cx, cz, kit.std); yield* zawiszaTile(t, root, cx, cz, kit.std); yield;
  yield* rynekTile(t, root, cx, cz, kit, fronty, { many, mat4, clear, props }); yield;
  yield* mebleTile(t.key, t, root, cx, cz, kit.meble, { many, mat4, clear, props }, cells);
  yield* parkiTile(t, root, cx, cz, kit, { many, mat4, clear, props, ground, wstega }, cells);
  yield* podworkaTile(t, root, cx, cz, kit.podworka, { many, mat4, clear, props }, cells);
  /* drzewa w kratkach 5 × 5: z bliska pełne korony i pnie, z daleka lekkie plansze */
  const W = TILE / 5, bins = Array.from({ length: 25 }, () => []);
  for (const p of t.trees) if (clear(p[0], p[1])) bins[Math.min(4, Math.floor((p[0] - t.ox) / W)) * 5 + Math.min(4, Math.floor((p[1] - t.oz) / W))]?.push(p);
  for (let k = 0; k < 25; k++) {
    if (!bins[k].length) continue; const g = new THREE.Group(), near = new THREE.Group(), far = new THREE.Group(); g.position.set(-cx, 0, -cz); g.add(near, far);
    const put = (list, crown, leaf, trunk, flat, cols, bark = kit.bark) => { const m = list.map((p, i) => mat4(p[0], height(p[0], p[1]), p[1], i * 1.7, [p[2], p[4] ?? p[2] * (0.88 + (i % 5) * 0.08), p[2]])); props?.inst(many(crown, leaf, m, { parent: near, colors: cols }), list); props?.inst(many(trunk, bark, trunk === kit.mast ? list.map((p, i) => mat4(p[0], height(p[0], p[1]), p[1], i * 1.7, [p[2] * 0.55, p[4] ?? p[2] * (0.88 + (i % 5) * 0.08), p[2] * 0.55])) : m, { parent: near }), list); props?.inst(many(kit.cross, flat, m, { parent: far, cast: false, receive: false, colors: cols }), list, 1, true); };
    const kind = (...n) => bins[k].filter(p => n.includes(p[3] ?? 1));
    put(kind(3), kit.spruce, kit.needle, kit.mast, kit.farSpruce, ['#3f6140', '#47694a', '#38583a']); put(kind(4), kit.crown, kit.leaf, kit.trunk, kit.farLeaf, ['#8fb452', '#9abb5c', '#86aa4c'], kit.birch); put(kind(5), kit.crown, kit.leaf, kit.trunk, kit.farLeaf, ['#4f7a34', '#587f3a', '#47702f']);
    put(kind(1, 6), kit.crown, kit.leaf, kit.trunk, kit.farLeaf, ['#66903c', '#739a45', '#547f38', '#83a04a', '#5f8a45']); put(kind(2), kit.pine, kit.needle, kit.mast, kit.farPine, ['#4d6f3c', '#567a42', '#456538', '#5f8048']);
    near.visible = false; g.userData = { at: [t.ox + (Math.floor(k / 5) + 0.5) * W, t.oz + (k % 5 + 0.5) * W, W / 2], near, far }; root.add(g); cells.push(g); yield;
  }
  root.userData.cells = cells; root.updateMatrixWorld(true); root.traverse(q => { q.matrixAutoUpdate = false; });
  return root;
}
