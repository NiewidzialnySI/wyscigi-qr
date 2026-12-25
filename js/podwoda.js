// Świat pod taflą: dno z łagodnymi brzegami, rośliny i kamienie, widok tafli od spodu oraz mgła wodna dla kamery, która się zanurzy.
import * as THREE from 'three';
import { TELEFON } from './telefon.js';
import { GLEB, brzegiPrzy, dnoPod, najblizej } from './woda.js';

/** Warstwa rzeczy widocznych tylko spod wody: z góry nic nie kosztują. */
export const POD_WODA = 2, NAD_WODA = 3; // druga warstwa: podpisy miejsc, których spod wody nie widać
const zanurz = { value: 0 }, czas = { value: 0 }, kolor = { value: new THREE.Color() }, jasny = { value: new THREE.Color() }, dal = { value: TELEFON ? 62 : 80 };
const SZUM = `float pwH(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
  float pwN(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(pwH(i),pwH(i+vec2(1,0)),f.x),mix(pwH(i+vec2(0,1)),pwH(i+vec2(1,1)),f.x),f.y); }
  float pwFala(vec2 p, float t){ float a=abs(pwN(p+vec2(t*.5,t*.23))*2.-1.), b=abs(pwN(p*1.7-vec2(t*.31,t*.44))*2.-1.); return pow(1.-min(1.,a+b*.8),3.); }`;

/** Materiały pod wodą; G to zdjęcia nawierzchni z js/city.js. */
export function podwodaKit(std, G) {
  const dno = std({ map: G.gravel[1], vertexColors: true, roughness: 0.95, side: THREE.DoubleSide, defines: { STANDARD: '', BEZ_POGODY: 1 } });
  dno.onBeforeCompile = s => { // siatka światła falującego na dnie, tylko gdy patrzymy spod wody
    Object.assign(s.uniforms, { zanurz, czasW: czas, kolorW: kolor });
    s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform float zanurz, czasW; uniform vec3 kolorW; ${SZUM}\nvoid main() {`).replace('#include <opaque_fragment>', `if (zanurz > .5) { vec3 pwP = cameraPosition - vViewPosition * mat3(viewMatrix); outgoingLight = outgoingLight * (.85 + 2.2 * pwFala(mod(pwP.xz, 4096.) * .32, czasW)) + diffuseColor.rgb * kolorW * .9; }\n #include <opaque_fragment>`);
  };
  dno.customProgramCacheKey = () => 'dno';
  const spod = new THREE.ShaderMaterial({
    side: THREE.BackSide, uniforms: { czas, kolor, jasny, dal }, vertexShader: 'varying vec3 p; void main(){ vec4 w = modelMatrix * vec4(position, 1.); p = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 p; uniform float czas, dal; uniform vec3 kolor, jasny; ${SZUM}
      void main(){ vec3 d = p - cameraPosition; float L = length(d), f = pwFala(mod(p.xz, 4096.) * .3, czas), n = pwN(mod(p.xz, 4096.) * .5 + czas * .6);
        vec3 c = mix(kolor * 1.25, jasny, smoothstep(.42, .8, d.y / L + (n - .5) * .3)) + jasny * f * .35;
        gl_FragColor = vec4(mix(c, kolor, smoothstep(-6., dal, L)), 1.); }`,
  });
  const roslina = std({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide, defines: { STANDARD: '', BEZ_POGODY: 1 } });
  roslina.onBeforeCompile = s => { s.uniforms.czasW = czas; s.vertexShader = s.vertexShader.replace('void main() {', 'uniform float czasW;\nvoid main() {').replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n float pwK = position.y * position.y * .05; transformed.x += sin(czasW * 1.1 + instanceMatrix[3].x * .3 + position.y) * pwK; transformed.z += cos(czasW * .9 + instanceMatrix[3].z * .3) * pwK;\n#endif'); };
  roslina.customProgramCacheKey = () => 'wodorost';
  const v = [], c = []; for (let i = 0; i < 9; i++) { // kępa wstęg
    const a = i * 2.4, r = 0.25 + (i % 3) * 0.3, h = 2.2 + (i * 7 % 5) * 0.55, x = Math.cos(a) * r, z = Math.sin(a) * r, dx = Math.cos(a + 1.2) * 0.17, dz = Math.sin(a + 1.2) * 0.17, ox = Math.cos(a) * 0.35, oz = Math.sin(a) * 0.35, m = h * 0.55;
    const P = [[x - dx, 0, z - dz], [x + dx, 0, z + dz], [x + ox * 0.5 + dx, m, z + oz * 0.5 + dz], [x + ox * 0.5 - dx, m, z + oz * 0.5 - dz], [x + ox, h, z + oz]]; for (const q of [0, 1, 2, 0, 2, 3, 3, 2, 4]) { v.push(...P[q]); const j = 0.35 + P[q][1] * 0.2; c.push(0.13 * j, 0.24 * j, 0.09 * j); }
  }
  const kepa = new THREE.BufferGeometry(); kepa.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); kepa.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); kepa.computeVertexNormals();
  const kamien = new THREE.IcosahedronGeometry(1, 1); { const p = kamien.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + Math.sin(p.getX(i) * 5 + p.getZ(i) * 3) * 0.14; p.setXYZ(i, p.getX(i) * k * 1.2, p.getY(i) * k * 0.7, p.getZ(i) * k); } kamien.computeVertexNormals(); }
  return { dno, spod, roslina, kepa, kamien, skala: std({ color: '#5f625a', roughness: 0.95, flatShading: true, defines: { STANDARD: '', BEZ_POGODY: 1 } }) };
}
export const podwodaBin = k => [k.dno, k.spod, k.roslina, k.skala];
export const podwodaShared = k => [k.kepa, k.kamien];

const TON = [[3.2, 0.62, 0.66, 0.42], [0.9, 0.7, 0.64, 0.46], [-0.4, 0.52, 0.47, 0.34], [-3, 0.36, 0.36, 0.27], [-GLEB, 0.27, 0.3, 0.23]]; // trawa, piasek, mokry piasek, muł
const ton = (h, o) => { let i = 0; while (i + 2 < TON.length && h < TON[i + 1][0]) i++; const a = TON[i], b = TON[i + 1], k = Math.max(0, Math.min(1, (h - a[0]) / (b[0] - a[0]))); for (let j = 1; j < 4; j++) o.push(a[j] + (b[j] - a[j]) * k); };
/** Dno kafla. mokro(x, z): czy punkt leży w wodzie; height i lustro z js/miasto.js. Wierzchołki przy brzegu są dosunięte do linii brzegu. */
export function* dnoTile(t, cx, cz, kit, TILE, { mokro, height, lustro, mesh, many, mat4, root, cells }) {
  const b = t.brzegi; if (!b || !t.water.length) return; const S = 10, N = TILE / S, v = [], uv = [], col = [], idx = [], nr = new Map(), mokre = new Map(), M = (i, j) => { const k = i * 1024 + j; let q = mokre.get(k); if (q === undefined) mokre.set(k, q = mokro(t.ox + i * 5, t.oz + j * 5)); return q; };
  const wierzch = (i, j) => { // numery w siatce co 5 jednostek
    const k = i * 1024 + j; let n = nr.get(k); if (n !== undefined) return n; let x = t.ox + i * 5, z = t.oz + j * 5; const q = najblizej(b, x, z, 2.7); if (q) { x = q.x; z = q.z; } const w = lustro(x, z), e = {}, y = Math.min(height(x, z), dnoPod(b, x, z, w, e));
    n = v.length / 3; nr.set(k, n); v.push(x - cx, y - 0.02, z - cz); uv.push((x - t.ox) / 7, (z - t.oz) / 7); if (e.e?.zjazd) { const j = y > w ? 1.75 : 1.1; col.push(j, j * 0.97, j * 0.9); } else ton(y - w, col); return n;
  };
  const oczko = (i, j, s) => { if (!M(i, j) && !M(i + s, j) && !M(i, j + s) && !M(i + s, j + s) && !(s === 1 && (najblizej(b, t.ox + (i + 0.5) * 5, t.oz + (j + 0.5) * 5, 3.6)))) return; const a = wierzch(i, j), c = wierzch(i + s, j), d = wierzch(i + s, j + s), e = wierzch(i, j + s); idx.push(a, d, c, a, e, d); };
  for (let i = 0; i < N; i++) { for (let j = 0; j < N; j++) { const x = t.ox + i * S + 5, z = t.oz + j * S + 5; if (brzegiPrzy(b, x, z).length || brzegiPrzy(b, x - 5, z - 5).length || brzegiPrzy(b, x + 5, z + 5).length) for (const [p, q] of [[0, 0], [1, 0], [0, 1], [1, 1]]) oczko(i * 2 + p, j * 2 + q, 1); else oczko(i * 2, j * 2, 2); } if (i % 6 === 5) yield; }
  yield* mesh(v, idx, kit.dno, { uv, color: col, order: 1.18 }); yield;
  // Rośliny i kamienie w kratkach 250 × 250: tylko w głębszej wodzie i tylko w pobliżu
  const los = (a, c) => { const s = Math.sin(a * 127.1 + c * 311.7) * 43758.5453; return s - Math.floor(s); }, W = TILE / 4, krok = TELEFON ? 15 : 10;
  for (let q = 0; q < 16; q++) {
    const x0 = t.ox + (q >> 2) * W, z0 = t.oz + (q & 3) * W, R = [], K = [];
    for (let x = x0; x < x0 + W; x += krok) for (let z = z0; z < z0 + W; z += krok) { const p = los(x, z); if (p > 0.55) continue; const X = x + los(z, x) * krok, Z = z + los(x + 7, z) * krok; if (!mokro(X, Z)) continue; const w = lustro(X, Z), y = dnoPod(b, X, Z, w); if (w - y < 4.5 || y > height(X, Z)) continue; const s = 0.45 + los(z + 3, x) * 0.7; if (p < 0.42) R.push(mat4(X, y, Z, p * 40, [s * 1.3, s, s * 1.3])); else K.push(mat4(X, y - 0.1, Z, p * 90, s * 0.9)); }
    for (const [g, m, l] of [[kit.kepa, kit.roslina, R], [kit.kamien, kit.skala, K]]) { const o = many(g, m, l, { cast: false, parent: root }); if (!o) continue; o.position.set(-cx, 0, -cz); o.layers.set(POD_WODA); o.userData = { at: [x0 + W / 2, z0 + W / 2, W / 2], lim: 90 }; cells.push(o); }
    if (q % 4 === 3) yield;
  }
}
/** Drugi raz ta sama tafla, oglądana od spodu. */
export function taflaOdSpodu(root, od, kit) { for (const m of root.children.slice(od)) { const s = new THREE.Mesh(m.geometry, kit.spod); s.layers.set(POD_WODA); s.renderOrder = 1.5; root.add(s); } }

/** Przełącza scenę na widok spod wody dla jednej kamery. */
export function makeZanurzenie(scene, niebo, opad) {
  const zwykla = scene.fog, wodna = new THREE.Fog('#000', -14, dal.value), baza = new THREE.Color('#1f5a4e'), jasna = new THREE.Color('#a9d8c6'), bialy = new THREE.Color();
  return {
    mgla: zwykla, krok(t) { czas.value = t % 3000; },
    ustaw(cam, pod) {
      zanurz.value = niebo.pod.value.w = pod ? 1 : 0; scene.fog = pod ? wodna : zwykla; opad.pokaz(!pod); if (!pod) { cam.layers.disable(POD_WODA); cam.layers.enable(NAD_WODA); return; }
      cam.layers.enable(POD_WODA); cam.layers.disable(NAD_WODA); bialy.copy(zwykla.color); const k = Math.max(0.16, Math.min(1, bialy.r * 0.3 + bialy.g * 0.55 + bialy.b * 0.15)); wodna.color.copy(baza).multiplyScalar(k); kolor.value.copy(wodna.color); jasny.value.copy(jasna).multiplyScalar(k); niebo.pod.value.set(wodna.color.r, wodna.color.g, wodna.color.b, 1);
    },
  };
}
