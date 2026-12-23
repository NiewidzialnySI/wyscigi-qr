// Podgląd auta z gry: ten sam model co na torze, z nazwami części i uwagami.
import * as THREE from 'three';
import { makeCar } from './fx.js';

const $ = id => document.getElementById(id), stage = $('stage'), canvas = $('c');
const COLORS = ['#e8301f', '#1f74f0', '#ffc21f', '#17b978', '#f06ab8', '#eceff2'];
const VIEWS = { Skos: [0.75, 1.2, 7.5], Przód: [0, 1.4, 6.5], Bok: [Math.PI / 2, 1.45, 6.5], Tył: [Math.PI, 1.4, 6.5], Góra: [Math.PI / 2, 0.02, 7.5], Koło: [1.15, 1.35, 2.6, 1.08, 0.42, 0.84] };

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, 0.05, 100);
scene.background = new THREE.Color('#59616d');

{ // studio: jasny sufit i dwa panele, żeby lakier i chrom miały co odbijać
  const room = new THREE.Scene(), panel = (c, k, w, h, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
  };
  room.background = new THREE.Color('#4a5058');
  panel('#fff', 7, 7, 5, 0, 9, 0); panel('#ffe9cf', 5, 4, 7, 9, 4, 5); panel('#cfe2ff', 4, 4, 7, -8, 4, -6); panel('#2a2c30', 1, 40, 40, 0, -5, 0);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(room, 0.03).texture;
}
const sun = new THREE.DirectionalLight('#fff', 1.8); sun.position.set(4, 8, 5); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02;
Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 }); scene.add(sun);
const floor = new THREE.Mesh(new THREE.CircleGeometry(60, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#59616d', roughness: 0.9, envMapIntensity: 0.4 }));
floor.receiveShadow = true; scene.add(floor);

let car, color = COLORS[0], steer = 0, turbo = false, drive = false;
function build() {
  if (car) { scene.remove(car.root); car.dispose(); }
  car = makeCar(color, '', 7); car.label.visible = car.beam.visible = false; scene.add(car.root);
}

/* ---------- kamera ---------- */
const target = new THREE.Vector3(), goal = { a: 0, p: 1, d: 6, t: new THREE.Vector3() }, now = { a: 0.75, p: 1.2, d: 9 };
function view(name) {
  const [a, p, d, x = 0, y = 0.6, z = 0] = VIEWS[name];
  Object.assign(goal, { a, p, d }); goal.t.set(x, y, z);
}
const touches = new Map(); let moved = 0, pinch = 0;
const spread = () => { const [a, b] = [...touches.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
const zoom = k => { goal.d = Math.min(14, Math.max(1.2, goal.d * k)); };
canvas.addEventListener('pointerdown', e => {
  canvas.setPointerCapture(e.pointerId); if (!touches.size) moved = 0;
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (touches.size === 2) { pinch = spread(); moved = 99; }
});
canvas.addEventListener('pointermove', e => {
  const o = touches.get(e.pointerId); if (!o) return;
  const dx = e.clientX - o.x, dy = e.clientY - o.y; o.x = e.clientX; o.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
  if (touches.size === 1) { goal.a -= dx * 0.008; goal.p = Math.min(1.75, Math.max(0.02, goal.p - dy * 0.008)); }
  else if (touches.size === 2) { const s = spread(); zoom(pinch / s); pinch = s; }
});
canvas.addEventListener('pointerup', e => { touches.delete(e.pointerId); if (moved < 8) pick(e); });
canvas.addEventListener('pointercancel', e => touches.delete(e.pointerId));
canvas.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(e.deltaY * 0.001)); }, { passive: false });

/* ---------- części i uwagi ---------- */
const ray = new THREE.Raycaster(), glow = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#ffc531', transparent: true, opacity: 0.55, depthTest: false }));
glow.raycast = () => {};
let chosen = null, notes = [];
try { notes = JSON.parse(localStorage.uwagi || '[]'); } catch { /* bez pamięci przeglądarki uwagi znikną po odświeżeniu */ }

function pick(e) {
  const r = canvas.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera);
  const hit = ray.intersectObject(car.root, true).find(h => { for (let o = h.object; o; o = o.parent) if (!o.visible) return false; return true; });
  glow.removeFromParent(); chosen = null;
  if (hit) {
    const v = hit.faceIndex * 3, part = hit.object.geometry.userData.parts?.find(p => v < p.end);
    const p = car.root.worldToLocal(hit.point.clone());
    chosen = { name: part?.name || hit.object.name || 'część bez nazwy', at: p.toArray().map(n => +n.toFixed(2)) };
    glow.geometry = hit.object.geometry.clone();
    if (part) { glow.geometry.setIndex(null); glow.geometry.setDrawRange(part.start, part.end - part.start); }
    hit.object.add(glow);
  }
  $('part').textContent = chosen ? chosen.name : 'Dotknij części auta';
}

function draw() {
  $('list').replaceChildren(...notes.map((n, i) => {
    const li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('span'), x = document.createElement('button');
    b.textContent = i + 1; s.textContent = `${n.name}: ${n.text}`; x.textContent = 'Usuń'; x.setAttribute('aria-label', `Usuń uwagę ${i + 1}`);
    x.onclick = () => { notes.splice(i, 1); draw(); }; li.append(b, s, x); return li;
  }));
  $('pins').replaceChildren(...notes.map((n, i) => Object.assign(document.createElement('b'), { textContent: i + 1, hidden: !n.at })));
  $('copy').hidden = !notes.length; $('copy').textContent = 'Kopiuj uwagi do czatu';
  try { localStorage.uwagi = JSON.stringify(notes); } catch { /* jw. */ }
}
$('add').onclick = () => {
  const text = $('note').value.trim(); if (!text) return $('note').focus();
  notes.push({ name: chosen?.name || 'całe auto', at: chosen?.at, text }); $('note').value = ''; draw();
};
$('copy').onclick = async () => {
  const text = 'Uwagi do modelu auta:\n' + notes.map((n, i) => `${i + 1}. ${n.name}${n.at ? ` (${n.at.join(', ')})` : ''}: ${n.text}`).join('\n');
  try { await navigator.clipboard.writeText(text); $('copy').textContent = 'Skopiowane, wklej na czacie'; }
  catch { $('note').value = text; $('note').select(); $('copy').textContent = 'Skopiuj zaznaczony tekst ręcznie'; }
};

/* ---------- przyciski ---------- */
const button = (box, text, fn) => { const b = document.createElement('button'); b.textContent = text; b.onclick = () => fn(b); $(box).append(b); return b; };
const toggle = (text, fn) => button('tools', text, b => b.setAttribute('aria-pressed', fn())).setAttribute('aria-pressed', false);
for (const v of Object.keys(VIEWS)) button('views', v, () => view(v));
const paints = COLORS.map((c, i) => {
  const b = button('tools', '', () => { color = c; glow.removeFromParent(); build(); paints.forEach(p => p.setAttribute('aria-pressed', p === b)); });
  b.className = 'paint'; b.style.background = c; b.setAttribute('aria-label', `Kolor ${i + 1}`); b.setAttribute('aria-pressed', !i); return b;
});
toggle('Jazda', () => drive = !drive); toggle('Skręt', () => !!(steer = steer ? 0 : 1)); toggle('Turbo', () => turbo = !turbo);

/* ---------- pętla ---------- */
build(); view('Skos'); draw(); $('err').hidden = true;
const v3 = new THREE.Vector3(); let last = performance.now(), w = 0, h = 0;
renderer.setAnimationLoop(t => {
  const dt = Math.min(0.05, Math.max(0, t - last) / 1000), k = 1 - Math.exp(-dt * 10); last = t;
  if (stage.clientWidth !== w || stage.clientHeight !== h) { w = stage.clientWidth; h = stage.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  now.a += (goal.a - now.a) * k; now.p += (goal.p - now.p) * k; now.d += (goal.d - now.d) * k; target.lerp(goal.t, k);
  const d = now.d * Math.max(1, 1.25 / camera.aspect);
  camera.position.set(target.x + d * Math.sin(now.p) * Math.cos(now.a), Math.max(0.08, target.y + d * Math.cos(now.p)), target.z + d * Math.sin(now.p) * Math.sin(now.a)); camera.lookAt(target);
  car.pose({ x: 0, y: 0, z: 0, vy: 0, roll: 0, pitch: 0, speed: drive ? 14 : 0, steer, boost: turbo ? 1 : 0, shield: 0, safe: 0, spin: 0, slip: 0, air: false }, 0, dt, t / 1000); car.beam.visible = false;
  renderer.render(scene, camera);
  notes.forEach((n, i) => { if (!n.at) return; v3.set(...n.at).applyMatrix4(car.root.matrixWorld).project(camera); $('pins').children[i].style.transform = `translate(${(v3.x + 1) / 2 * w}px,${(1 - v3.y) / 2 * h}px)`; });
});
window.warsztat = { goal, view };
