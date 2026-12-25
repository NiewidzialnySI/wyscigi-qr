// Pogoda w obrazie: mokra, zaśnieżona albo oblodzona powierzchnia każdego materiału oraz krople i płatki wokół kamery.
import * as THREE from 'three';
import { TELEFON } from './telefon.js';

/** mokro, śnieg, lód, noc: jedna tablica wspólna dla wszystkich materiałów. */
export const STAN = new Float32Array(4);
for (const k of ['standard', 'physical']) {
  const L = THREE.ShaderLib[k]; L.uniforms.pogoda = { value: STAN };
  L.fragmentShader = L.fragmentShader.replace('void main() {', `uniform vec4 pogoda;
    float pgH(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
    float pgN(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(pgH(i),pgH(i+vec2(1,0)),f.x),mix(pgH(i+vec2(0,1)),pgH(i+vec2(1,1)),f.x),f.y); }
    void main() {`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
    #ifndef BEZ_POGODY
    if (pogoda.x + pogoda.y + pogoda.z > .002) {
      vec3 pgP = cameraPosition - vViewPosition * mat3(viewMatrix); float pgU = (normal * mat3(viewMatrix)).y, pgF = smoothstep(.55, .85, pgU);
      vec2 pgQ = mod(pgP.xz, 4096.); float pgA = pgN(pgQ * .11) * .65 + pgN(pgQ * .47) * .35, pgB = pgN(pgQ * 1.9);
      float pud = smoothstep(.56, .66, pgA) * smoothstep(.93, .985, pgU), wet = pogoda.x * mix(.45, 1., pgF);
      diffuseColor.rgb *= 1. - .4 * wet; roughnessFactor = mix(roughnessFactor, min(roughnessFactor, mix(.38, .05, pud)), wet); normal = normalize(mix(normal, (viewMatrix * vec4(0., 1., 0., 0.)).xyz, pud * pogoda.x));
      float ice = pogoda.z * pgF; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * .8 + vec3(.07, .1, .13), ice * (.5 + .5 * pgA)); roughnessFactor = mix(roughnessFactor, .06 + .2 * pgB * pgA, ice);
      float sn = smoothstep(.42, .72, pgU + (pgA - .5) * .4 + (pgB - .5) * .12);
      #ifdef JEZDNIA
        sn *= .3 + .6 * smoothstep(.42, .62, pgA + (pgB - .5) * .2);
      #endif
      sn *= smoothstep(1. - pogoda.y, 1.35 - pogoda.y, pgA * .6 + pgB * .4 + .35 * pogoda.y);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8, .84, .9), sn); roughnessFactor = mix(roughnessFactor, .88, sn); metalnessFactor *= 1. - sn;
    }
    #endif`);
}

/** Deszcz to kreski, śnieg to płatki; pudełko opadu jeździ z każdą kamerą. */
export function makeOpad(scene) {
  const N = TELEFON ? 700 : 2600, box = 'const vec3 B = vec3(80., 40., 80.);', time = { value: 0 }, sila = { value: 0 }, biel = { value: 0 }, noc = { value: 1 };
  const rnd = (n, k) => { const p = new Float32Array(n * k * 3), e = new Float32Array(n * k); for (let i = 0; i < n; i++) { const q = [Math.random(), Math.random(), Math.random()]; for (let j = 0; j < k; j++) { p.set(q, (i * k + j) * 3); e[i * k + j] = j; } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1)); return g; };
  const mat = (vertexShader, fragmentShader, u) => new THREE.ShaderMaterial({ uniforms: { time, noc, ...u }, vertexShader, fragmentShader, transparent: true, depthWrite: false, fog: false });
  const rain = new THREE.LineSegments(rnd(N, 2), mat(`attribute float e; uniform float time; varying float a; ${box} void main(){ vec3 q = position * B; q.y -= time * (62. + position.x * 14.); q.x += time * 7.; q = mod(q - cameraPosition, B) - B * .5 + cameraPosition; q += e * vec3(-.14, 1.25, 0.); vec4 v = viewMatrix * vec4(q, 1.); a = smoothstep(42., 12., -v.z) * smoothstep(1., 4., -v.z); gl_Position = projectionMatrix * v; }`, 'varying float a; uniform float sila, noc; void main(){ gl_FragColor = vec4(vec3(.72,.78,.86) * noc, a * .34 * sila); }', { sila }));
  const snow = new THREE.Points(rnd(N, 1), mat(`uniform float time; varying float a; ${box} void main(){ vec3 q = position * B; q.y -= time * (4.5 + position.z * 3.); q.x += time * 1.5 + sin(time * .9 + position.y * 40.) * 1.2; q.z += cos(time * .7 + position.x * 40.) * 1.2; q = mod(q - cameraPosition, B) - B * .5 + cameraPosition; vec4 v = viewMatrix * vec4(q, 1.); a = smoothstep(42., 16., -v.z) * smoothstep(.8, 2.5, -v.z); gl_Position = projectionMatrix * v; gl_PointSize = clamp(${TELEFON ? '70.' : '105.'} / -v.z, 1.5, 12.); }`, 'varying float a; uniform float biel, noc; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(1.) * noc, a * biel * smoothstep(.5, .2, d)); }', { biel }));
  for (const m of [rain, snow]) { m.frustumCulled = false; m.renderOrder = 40; m.visible = false; scene.add(m); }
  let nad = true;
  return {
    pokaz(v) { nad = v; rain.visible = nad && sila.value > 0.02; snow.visible = nad && biel.value > 0.02; }, // spod wody opadu nie widać
    update(t, deszcz, snieg, ciemno) { time.value = t % 3000; sila.value = deszcz; biel.value = snieg; noc.value = 1 - ciemno * 0.72; rain.visible = deszcz > 0.02; snow.visible = snieg > 0.02; },
    dispose() { for (const m of [rain, snow]) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); } },
  };
}
