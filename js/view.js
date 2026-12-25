// Renderer: podzielony ekran do jednego bufora, potem wspólny bloom i korekcja barw.
import { TELEFON } from './telefon.js';
import { START, makeOstrosc } from './ostrosc.js';
import { TYLKO_CIEN } from './scal.js';
import * as THREE from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export function layout(n) { return n <= 1 ? [1, 1] : n === 2 ? [2, 1] : n <= 4 ? [2, 2] : [3, 2]; }

export function createView(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.autoClear = false;
  // Zintegrowane karty dostają lżejsze cienie i wygładzanie
  const gl = renderer.getContext(), dbg = gl.getExtension('WEBGL_debug_renderer_info'), light = /Intel|Mali|Adreno|SwiftShader|Basic Render/i.test(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : '');
  if (!/[?&]debug/.test(location.search)) renderer.debug.checkShaderErrors = false; // odpytywanie karty o błędy zatrzymuje obraz przy każdym nowym materiale
  /** Przygotowuje nowy kawałek miasta w tle: programy karty i obrazki. Zwraca funkcję, która mówi, czy już można go pokazać. */
  const znane = new WeakMap(), kamera = new THREE.PerspectiveCamera(); kamera.layers.enable(1);
  renderer.przygotuj = (root, scene) => {
    const nowe = [], tex = new Set(); root.traverse(o => { if (!o.isMesh) return; const typ = `${+!!o.isInstancedMesh}${+!!o.instanceColor}${+o.receiveShadow}${Object.keys(o.geometry.attributes).join()}`; for (const m of [o.material].flat()) { let z = znane.get(m); if (!z) znane.set(m, z = new Set()); if (!z.has(typ)) { z.add(typ); nowe.push(o); for (const v of Object.values(m)) if (v?.isTexture && !v.isRenderTargetTexture && v.image) tex.add(v); } } });
    const obrazki = [...tex], pora = performance.now(); let mat = null;
    return () => {
      if (!mat) { const was = renderer.getRenderTarget(); renderer.setRenderTarget(rt); try { mat = [...renderer.compile({ traverse: f => nowe.forEach(f), traverseVisible() {} }, kamera, scene)]; } finally { renderer.setRenderTarget(was); } return false; }
      const t = obrazki.pop(); if (t) { renderer.initTexture(t); return false; }
      return performance.now() - pora > 2500 || mat.every(m => renderer.properties.get(m).currentProgram?.isReady() !== false);
    };
  };
  renderer.shadowSize = TELEFON ? 1024 : light ? 2048 : 3072;
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: TELEFON ? 0 : light ? 2 : 4 });
  rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  // Cienie miasta (warstwa 1) rysujemy raz na kawałek drogi i zapamiętujemy, a co klatkę dochodzą do kopii tylko auta i inne ruchome rzeczy.
  const draw = renderer.shadowMap.render.bind(renderer.shadowMap), kept = []; let owner = null;
  const forgetShadows = () => { for (const k of kept) { k?.map?.depthTexture?.dispose(); k?.map?.dispose(); } kept.length = 0; };
  const copyDepth = (from, to) => { const fb = t => renderer.properties.get(t).__webglFramebuffer, S = renderer.state; S.bindFramebuffer(gl.READ_FRAMEBUFFER, fb(from)); S.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb(to)); gl.blitFramebuffer(0, 0, from.width, from.height, 0, 0, to.width, to.height, gl.DEPTH_BUFFER_BIT, gl.NEAREST); S.bindFramebuffer(gl.READ_FRAMEBUFFER, null); S.bindFramebuffer(gl.FRAMEBUFFER, fb(to)); };
  let eye = 0, frame = 0;
  // Kawałki miasta w całości poza kadrem odpadają od razu, bez sprawdzania setek ich części; na telefonie także te, które całkiem zakrywa mgła
  const stozek = new THREE.Frustum(), macierz = new THREE.Matrix4(), widac = (scene, cam) => { stozek.setFromProjectionMatrix(macierz.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const mgla = TELEFON && scene.fog ? scene.fog.far : 1e9; for (const o of scene.userData.kafle ?? []) o.visible = stozek.intersectsBox(o.userData.pudlo) && o.userData.pudlo.distanceToPoint(cam.position) < mgla; };
  renderer.shadowMap.render = (lights, scene, cam) => {
    const sun = lights.find(l => l.userData.miejsce !== undefined); if (!sun || !renderer.shadowMap.needsUpdate) return draw(lights, scene, cam);
    if (owner !== sun) { forgetShadows(); owner = sun; }
    const miasto = scene.userData.kafle ?? [], byly = miasto.map(o => o.visible), kafle = v => miasto.forEach((o, i) => { o.visible = v ?? byly[i]; }); // zapamiętany cień potrzebuje całej okolicy, bieżący tylko rzeczy ruchomych
    const sh = sun.shadow, live = sh.map, k = kept[eye] ??= { map: null, key: '', at: 0 }, key = `${sun.userData.miejsce}|${sun.userData.zmiana}`, mask = cam.layers.mask;
    if (k.key !== key || frame - k.at > 90 + eye * 7) { sh.map = k.map; cam.layers.mask = 2; kafle(true); draw(lights, scene, cam); k.map = sh.map; k.key = key; k.at = frame; renderer.shadowMap.needsUpdate = true; }
    sh.map = live; cam.layers.mask = 1 | 1 << TYLKO_CIEN; kafle(false); const clear = renderer.clear; renderer.clear = () => copyDepth(k.map, sh.map);
    try { draw(lights, scene, cam); } finally { renderer.clear = clear; cam.layers.mask = mask; kafle(); }
  };
  // Cienie w zakamarkach (SSAO) w połowie rozdzielczości: pod autami, przy ścianach, we wnękach
  const ao = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const aoQuad = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: { dep: { value: rt.depthTexture }, rect: { value: new THREE.Vector4() }, tan: { value: new THREE.Vector2() }, nf: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `varying vec2 u; uniform sampler2D dep; uniform vec4 rect; uniform vec2 tan, nf;
      float lin(vec2 p){ float d=texture2D(dep,rect.xy+clamp(p,.001,.999)*rect.zw).r*2.-1.; return 2.*nf.x*nf.y/(nf.y+nf.x-d*(nf.y-nf.x)); }
      vec3 at(vec2 p){ float z=lin(p); return vec3((p*2.-1.)*tan*z,-z); }
      void main(){
        vec3 P=at(u); float z=-P.z; if(z>240.){ gl_FragColor=vec4(1.); return; }
        vec2 e=.5*vec2(dFdx(u.x),dFdy(u.y)); vec3 l=P-at(u-vec2(e.x,0.)), r=at(u+vec2(e.x,0.))-P, b=P-at(u-vec2(0.,e.y)), t=at(u+vec2(0.,e.y))-P;
        vec3 N=normalize(cross(abs(l.z)<abs(r.z)?l:r, abs(b.z)<abs(t.z)?b:t)); float rot=6.283*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), s=0.;
        for(int i=0;i<10;i++){ float k=(float(i)+.5)/10., a=rot+float(i)*2.4, R=mix(.25,3.4,k*k); vec3 v=at(u+vec2(cos(a),sin(a))*R/(2.*tan*z))-P; float d=dot(v,v); s+=max(0.,dot(v,N)-.02-z*.0016)/(d+.12)*max(0.,1.-d/16.)*(.5+R); }
        gl_FragColor=vec4(mix(clamp(1.-s*.115,.25,1.),1.,smoothstep(130.,240.,z)));
      }`,
  }));
  // Rozmycie cieni w zakamarkach też w połowie rozdzielczości: cztery razy mniej liczenia niż na pełnym obrazie
  const ao2 = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }), aoSoft = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { ao: { value: ao.texture }, px: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 u; uniform sampler2D ao; uniform vec2 px; void main(){ float o=0.; for(int i=0;i<16;i++) o+=texture2D(ao,u+(vec2(float(i%4),float(i/4))-1.5)*px).r; gl_FragColor=vec4(o/16.); }' }));
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.14, 0.45, 2);
  const quad = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: { map: { value: rt.texture }, exposure: { value: 1 }, px: { value: new THREE.Vector2() }, ao: { value: ao2.texture }, occ: { value: 1 }, sharp: { value: 0.3 } }, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `varying vec2 u; uniform sampler2D map, ao; uniform float exposure, occ, sharp; uniform vec2 px;
      vec3 aces(vec3 v){ mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777), b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
        v=a*v; v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.432951)+.238081); return clamp(b*v,0.,1.); }
      void main(){ vec3 c=texture2D(map,u).rgb;
        vec3 n=texture2D(map,u+vec2(0.,px.y)).rgb, s=texture2D(map,u-vec2(0.,px.y)).rgb, w=texture2D(map,u-vec2(px.x,0.)).rgb, e=texture2D(map,u+vec2(px.x,0.)).rgb;
        vec3 lo=min(c,min(min(n,s),min(w,e))), hi=max(c,max(max(n,s),max(w,e))); c=clamp(c+(c*4.-n-s-w-e)*sharp*.5,lo,hi);
        if(occ>0.){ float o=texture2D(ao,u).r; c*=mix(1.,o,occ*(1.-.45*smoothstep(1.,4.,dot(c,vec3(.33))))); }
        c=c*exposure/.6; c=aces(c); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,1.12); c=mix(c,c*c*(3.-2.*c),.22);
        c=mix(12.92*c,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c)); gl_FragColor=vec4(c,1.); }`,
  }));
  // Końcowe wygładzanie krawędzi (FXAA) na gotowym obrazie
  const ldr = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
  const smooth = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: { map: { value: ldr.texture }, px: quad.material.uniforms.px }, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `varying vec2 u; uniform sampler2D map; uniform vec2 px; float L(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
      void main(){ vec3 m=texture2D(map,u).rgb; float M=L(m), a=L(texture2D(map,u+vec2(-.5,-.5)*px).rgb), b=L(texture2D(map,u+vec2(.5,-.5)*px).rgb), c=L(texture2D(map,u+vec2(-.5,.5)*px).rgb), d=L(texture2D(map,u+vec2(.5,.5)*px).rgb);
        float lo=min(M,min(min(a,b),min(c,d))), hi=max(M,max(max(a,b),max(c,d))); if(hi-lo<max(.04,hi*.1)){ gl_FragColor=vec4(m,1.); return; }
        vec2 v=vec2(-((a+b)-(c+d)),(a+c)-(b+d)); v=clamp(v/(min(abs(v.x),abs(v.y))+max((a+b+c+d)*.03125,.0078)),-8.,8.)*px;
        vec3 p=.5*(texture2D(map,u-v/6.).rgb+texture2D(map,u+v/6.).rgb), q=p*.5+.25*(texture2D(map,u-v*.5).rgb+texture2D(map,u+v*.5).rgb); float l=L(q); gl_FragColor=vec4(l<lo||l>hi?p:q,1.); }`,
  }));
  const ostrosc = makeOstrosc();
  let W = 0, H = 0, scale = TELEFON ? START : 1, rest = 240, rose = false, slow = 0, fast = 0, useBloom = !TELEFON, useAo = !TELEFON, useFxaa = true;
  // Słabsza karta graficzna liczy najwyżej ok. 1,7 mln pikseli, a obraz jest potem wyostrzany do rozmiaru ekranu
  function size() { const ceiling = Math.min(devicePixelRatio || 1, 1.5, light ? Math.max(0.75, Math.sqrt(1.7e6 / Math.max(1, canvas.clientWidth * canvas.clientHeight))) : 9);
    const w = Math.max(2, Math.round(canvas.clientWidth * ceiling * scale)), h = Math.max(2, Math.round(canvas.clientHeight * ceiling * scale));
    if (w === W && h === H) return; W = w; H = h; renderer.setSize(w, h, false); rt.setSize(w, h); bloom.setSize(w >> 1, h >> 1); ao.setSize(w >> 1, h >> 1); ao2.setSize(w >> 1, h >> 1); aoSoft.material.uniforms.px.value.set(1 / (w >> 1), 1 / (h >> 1)); ldr.setSize(w, h); quad.material.uniforms.px.value.set(1 / w, 1 / h);
  }
  return {
    renderer,
    /** Przygotowuje materiały jeszcze na ekranie ładowania, żeby nic nie zacinało się przy pierwszym pokazaniu. */
    async warm(scene) { const cam = new THREE.PerspectiveCamera(); cam.layers.enable(1); const was = renderer.getRenderTarget(); renderer.setRenderTarget(rt); let p; try { p = renderer.compileAsync(scene, cam); } finally { renderer.setRenderTarget(was); } await Promise.race([p, new Promise(r => setTimeout(r, 5000))]); },
    /** Ręczne przełączniki do porównań obrazu. */
    set: o => { if ('ao' in o) useAo = o.ao; if ('scale' in o) ostrosc.ustaw(scale = o.scale); if ('fxaa' in o) useFxaa = o.fxaa; },
    info: () => ({ W, H, scale, useBloom, useAo, calls: renderer.info.render.calls, tris: renderer.info.render.triangles }),
    /** Dopasowuje rozdzielczość do sprzętu, żeby gra pozostała płynna. */
    adapt(ms, busy = false) {
      if (TELEFON) { scale = ostrosc.klatka(ms); return; } // telefon: liczy się tylko rozdzielczość, wystarcza płynne 30 klatek
      if (busy && ms > 70) return; // doczytywanie miasta to chwilowe przycięcie, nie powód do obniżania jakości
      if (ms > 24) { slow++; fast = 0; } else { slow = Math.max(0, slow - 0.5); fast = ms < 17.5 ? fast + 1 : 0; }
      if (slow > 40) { slow = 0; rest = rose ? Math.min(7200, rest * 3) : rest; rose = false; if (scale > 0.7) scale -= 0.12; else if (useAo) useAo = false; else if (scale > 0.55) scale -= 0.12; else useBloom = false; }
      if (fast > rest) { fast = 0; if (!useBloom) useBloom = rose = true; else if (!useAo && scale > 0.65) useAo = rose = true; else if (scale < 0.95) { scale += 0.06; rose = true; } }
    },
    render(scene, cams, exposure, before) {
      size(); renderer.info.autoReset = false; renderer.info.reset();
      const [cols, rows] = layout(cams.length);
      renderer.setClearColor(0x15161c, 1); rt.scissorTest = false; rt.viewport.set(0, 0, W, H); renderer.setRenderTarget(rt); renderer.clear();
      frame++; cams.forEach((cam, i) => {
        eye = i; cam.layers.enable(1); const x = Math.round((i % cols) * W / cols), y = Math.round((rows - 1 - ((i / cols) | 0)) * H / rows), w = Math.round(W / cols), h = Math.round(H / rows);
        cam.aspect = w / h; cam.updateProjectionMatrix();
        rt.viewport.set(x, y, w, h); rt.scissor.set(x, y, w, h); rt.scissorTest = true;
        renderer.setRenderTarget(rt); before(i, h); cam.updateMatrixWorld(); widac(scene, cam); renderer.shadowMap.needsUpdate = true; renderer.render(scene, cam);
      });
      rt.scissorTest = false; rt.viewport.set(0, 0, W, H);
      if (useAo) { const U = aoQuad.material.uniforms; ao.scissorTest = true; cams.forEach((cam, i) => { const w = 1 / cols, h = 1 / rows, x = (i % cols) * w, y = (rows - 1 - ((i / cols) | 0)) * h, t = Math.tan(cam.fov * Math.PI / 360); U.rect.value.set(x, y, w, h); U.tan.value.set(t * cam.aspect, t); U.nf.value.set(cam.near, cam.far); ao.viewport.set(x * ao.width, y * ao.height, w * ao.width, h * ao.height); ao.scissor.copy(ao.viewport); renderer.setRenderTarget(ao); aoQuad.render(renderer); }); }
      if (useAo) { renderer.setRenderTarget(ao2); aoSoft.render(renderer); }
      quad.material.uniforms.occ.value = useAo ? 1 : 0;
      if (useBloom) bloom.render(renderer, null, rt, 0, false);
      renderer.setRenderTarget(useFxaa ? ldr : null); quad.material.uniforms.exposure.value = exposure; quad.render(renderer);
      if (useFxaa) { renderer.setRenderTarget(null); smooth.render(renderer); }
    },
  };
}
