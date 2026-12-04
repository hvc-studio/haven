// Main street after dark: one forward walk down a miniature desert main street.
// Every shop waits dark. Each part of the story switches more of them on, and the walk
// ends at the studio's own door. Scroll drives the camera and every light; only sign
// ignition flicker and the playing screens run on wall time.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paintAnswer, AW, AH } from './answer.js?v=20261204o';

const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
// a sign or window switching on: it stutters for a moment, then holds
function ignite(x, t, seed) {
  if (x <= 0) return 0; if (x >= 1) return 1;
  const on = hash(Math.floor(t * 15) + seed * 17.31) < .2 + x * .85 ? 1 : .05;
  return Math.min(1, .3 + x) * on;
}

// ---------- textures made in code ----------
function draw(w, h, fn, color = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  fn(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (color) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// box UVs in metres, so one texture tile covers the same patch of wall on every building
function worldUV(geo, s, ox = 0, oy = 0) {
  const { width: w, height: h, depth: d } = geo.parameters, uv = geo.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * dims[f][0] / s + ox, uv.getY(k) * dims[f][1] / s + oy); }
  return geo;
}
function signTex(name, sub) {
  return draw(768, 150, (g, w, h) => {
    g.fillStyle = '#20150f'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#ffcf8f'; g.lineWidth = 5; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#fff1da'; g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = 56; g.font = `700 ${fs}px "Inter Tight"`; g.letterSpacing = '7px';
    while (g.measureText(name.toUpperCase()).width > w - 70 && fs > 30) { fs -= 2; g.font = `700 ${fs}px "Inter Tight"`; }
    g.fillText(name.toUpperCase(), w / 2, h * .43);
    g.font = '500 19px "Inter"'; g.letterSpacing = '6px'; g.globalAlpha = .75; g.fillText(sub.toUpperCase(), w / 2, h * .8);
  });
}
function interiorTex(warm) {
  return draw(256, 256, (g, w, h) => {
    const gr = g.createRadialGradient(w * .5, h * .3, 10, w * .5, h * .5, w * .8);
    gr.addColorStop(0, warm ? '#ffd9a0' : '#f2e2c8'); gr.addColorStop(.5, warm ? '#c9773e' : '#9a7a5c'); gr.addColorStop(1, '#2a160c');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(30,15,8,.55)'; for (let i = 0; i < 5; i++) g.fillRect(20 + i * 48, h * .62, 30, h * .38);
  });
}
const poolTex = () => draw(128, 128, (g, w) => {
  const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.45, 'rgba(255,255,255,.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, w);
});

// miniature lens: everything outside a horizontal band goes soft (opening shot only)
const FocusBand = {
  uniforms: { tDiffuse: { value: null }, center: { value: .5 }, width: { value: .14 }, amount: { value: 0 }, res: { value: new THREE.Vector2(1, 1) } },
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse;uniform float center,width,amount;uniform vec2 res;varying vec2 vUv;
  void main(){float d=max(0.,abs(vUv.y-center)-width);float r=clamp(d*amount,0.,1.)*2.2;
  if(r<.02){gl_FragColor=texture2D(tDiffuse,vUv);return;}
  vec4 c=vec4(0.);float n=0.;
  for(int i=-3;i<=3;i++){for(int j=-3;j<=3;j++){vec2 o=vec2(float(i),float(j))*r*1.3/res;float wgt=1.-length(vec2(i,j))/4.6;if(wgt>0.){c+=texture2D(tDiffuse,vUv+o)*wgt;n+=wgt;}}}
  gl_FragColor=c/n;}`,
};

export function startStreet(opts) {
  const { canvas, getP, phone, sites = [], reels = [], holder, onFrame } = opts;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene();
  const FOG_DUSK = new THREE.Color(0x7d4f63), FOG_NIGHT = new THREE.Color(0x2b1c33);
  scene.fog = new THREE.Fog(FOG_DUSK.clone(), 70, 520);
  scene.background = new THREE.Color(0x1a1730);
  const camera = new THREE.PerspectiveCamera(36, innerWidth / innerHeight, .05, 4000);

  const rt = new THREE.WebGLRenderTarget(innerWidth * dpr, innerHeight * dpr, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(dpr); composer.setSize(innerWidth, innerHeight);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), .6, .55, .78);
  composer.addPass(bloom);
  const focus = new ShaderPass(FocusBand); focus.uniforms.res.value.set(innerWidth * dpr, innerHeight * dpr);
  composer.addPass(focus);
  composer.addPass(new OutputPass());

  const lit = [];   // everything that switches on: { a, b, seed, set(v) }
  const onAt = (a, b, set, seed = lit.length) => lit.push({ a, b, set, seed, v: -1 });

  // ---------- sky: dusk that deepens to night as the street lights up ----------
  const skyU = { night: { value: 0 } };
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(1500, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, fog: false, depthWrite: false, uniforms: skyU,
    vertexShader: 'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 vP;uniform float night;
    void main(){
      vec3 c0=mix(vec3(1.0,.62,.36),vec3(.55,.27,.30),night), c1=mix(vec3(.80,.42,.46),vec3(.34,.17,.30),night),
           c2=mix(vec3(.24,.22,.40),vec3(.10,.09,.21),night), c3=mix(vec3(.05,.07,.16),vec3(.015,.02,.05),night);
      float h=clamp(vP.y,0.,1.);vec3 c=mix(c0,c1,smoothstep(0.,.06,h));c=mix(c,c2,smoothstep(.05,.22,h));c=mix(c,c3,smoothstep(.2,.6,h));
      float sun=pow(max(0.,dot(normalize(vec3(.15,.02,-1.)),vP)),18.);c+=vec3(1.,.55,.25)*sun*mix(.55,.18,night);
      if(vP.y<0.)c=c0*.6;gl_FragColor=vec4(c,1.);}`,
  })));
  const ranges = [];
  function range(z, h, col, seed) {
    const pts = [], w = 1800, n = 90; let r = seed;
    const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280;
    for (let i = 0; i <= n; i++) { const x = -w / 2 + w * i / n; pts.push(new THREE.Vector2(x, h * (.35 + .65 * Math.abs(Math.sin(i * .21 + seed)) * (.6 + .4 * rnd())))); }
    const sh = new THREE.Shape(); sh.moveTo(-w / 2, -20); pts.forEach(p => sh.lineTo(p.x, p.y)); sh.lineTo(w / 2, -20);
    const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: col, fog: false }));
    m.position.set(0, -2, z); scene.add(m); ranges.push({ m, dusk: new THREE.Color(col), night: new THREE.Color(col).multiplyScalar(.42) });
  }
  range(-1100, 120, 0x5c3a52, 3); range(-900, 80, 0x3f2a42, 7); range(-700, 46, 0x2a1d30, 11);

  // ---------- light ----------
  const hemi = new THREE.HemisphereLight(0x8c96d0, 0x4a2c1c, 1.1); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffa86a, 2.2);
  sun.target.position.set(0, 0, -50); sun.position.set(30, 18, -140).sub(new THREE.Vector3(0, 0, -20)).normalize().multiplyScalar(160).add(sun.target.position);
  sun.castShadow = true; sun.shadow.mapSize.set(phone ? 1024 : 2048, phone ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 80, bottom: -80, near: 1, far: 420 }); sun.shadow.bias = -.0005; sun.shadow.normalBias = .02;
  scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight(0x6f7fd0, .35); fill.position.set(-20, 30, 40); scene.add(fill);
  const streetLights = [];
  for (let zz = -8; zz > -100; zz -= 30) { const l = new THREE.PointLight(0xffb878, 0, 16, 2); l.position.set(0, 4.6, zz); scene.add(l); streetLights.push(l); }

  // ---------- ground ----------
  const road = new THREE.Mesh(new THREE.PlaneGeometry(10, 260), new THREE.MeshStandardMaterial({ color: 0x262224, roughness: .92 }));
  road.rotation.x = -Math.PI / 2; road.position.set(0, 0, -60); road.receiveShadow = true; scene.add(road);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), new THREE.MeshStandardMaterial({ color: 0x8a5e45, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -.02; ground.receiveShadow = true; scene.add(ground);
  {
    const dashes = new THREE.InstancedMesh(new THREE.PlaneGeometry(.14, 2.2), new THREE.MeshBasicMaterial({ color: 0xc9a24a }), 30);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)); let i = 0;
    for (let z = 20; z > -102 && i < 30; z -= 5) dashes.setMatrixAt(i++, m.compose(new THREE.Vector3(0, .01, z), q, new THREE.Vector3(1, 1, 1)));
    dashes.count = i; scene.add(dashes);
    const cw = new THREE.InstancedMesh(new THREE.PlaneGeometry(.6, 3), new THREE.MeshBasicMaterial({ color: 0x8c8580 }), 9);
    for (let k = -4; k <= 4; k++) cw.setMatrixAt(k + 4, m.compose(new THREE.Vector3(k * 1.05, .012, -104), q, new THREE.Vector3(1, 1, 1)));
    scene.add(cw);
  }
  const walkM = new THREE.MeshStandardMaterial({ color: 0xa28f7e, roughness: .95 });
  for (const s of [-1, 1]) { const w = new THREE.Mesh(worldUV(new THREE.BoxGeometry(3, .18, 160), 2.4, s * .37), walkM); w.position.set(s * 6.5, .09, -50); w.receiveShadow = true; scene.add(w); }

  // warm pools of light on the pavement, added in when a shop or lamp is on
  const PT = poolTex();
  function pool(x, z, r, y, col = 0xffa860) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: PT, color: col, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.renderOrder = 2; scene.add(m); return m;
  }

  // ---------- video screens (the work, playing inside the world) ----------
  const loader = new THREE.TextureLoader();
  const vids = [];
  function screenSource(src, poster) {
    const v = document.createElement('video');
    v.muted = true; v.defaultMuted = true; v.loop = true; v.playsInline = true; v.preload = 'none';
    v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
    holder && holder.appendChild(v);
    const pt = loader.load(poster, t => (window.requestIdleCallback || setTimeout)(() => renderer.initTexture(t))); pt.colorSpace = THREE.SRGBColorSpace;
    const vt = new THREE.VideoTexture(v); vt.colorSpace = THREE.SRGBColorSpace;
    const S = { v, src, pt, vt, mats: [], on: false, live: false };
    v.addEventListener('playing', () => { if (S.live) return; S.live = true; S.mats.forEach(m => { m.map = vt; }); });
    S.load = () => { if (!v.getAttribute('src')) { v.src = src; v.preload = 'auto'; } };
    S.play = on => { if (on === S.on) return; S.on = on; if (on) { S.load(); v.play().catch(() => {}); } else v.pause(); };
    vids.push(S); return S;
  }
  function screenMat(S) { const m = new THREE.MeshBasicMaterial({ map: S.pt, toneMapped: false, color: 0x000000 }); S.mats.push(m); return m; }
  // a light page blooms to white under the night grade: bring each site down to the same apparent brightness
  const SITE_GAIN = { 'Demaris Parker': .58 };
  const reelSrc = reels.map(r => screenSource(r.src, r.poster));
  const siteSrc = sites.map(s => screenSource(s.src, s.poster));

  // ---------- shops ----------
  const INTERIOR = [interiorTex(true), interiorTex(false)];
  const wallMs = [], awnMs = [], interiorMs = [];   // filled in when the surface textures arrive
  const darkGlass = () => new THREE.MeshStandardMaterial({ color: 0x0c0d12, roughness: .14, metalness: .7, emissive: 0xffffff, emissiveMap: INTERIOR[0], emissiveIntensity: 0 });
  const shops = {};
  function shop({ id, side, z, w, h, d = 7, col, awn, awnI, tile, name, sub, tv, sites: showSites }) {
    const g = new THREE.Group();
    const wallM = new THREE.MeshStandardMaterial({ color: col, roughness: .95 }); wallMs.push(wallM);
    const ox = hash(z * 3.1), oy = hash(z * 7.7), WU = 3;
    const body = new THREE.Mesh(worldUV(new THREE.BoxGeometry(w, h, d), WU, ox, oy), wallM); body.position.set(0, h / 2, -d / 2); body.castShadow = body.receiveShadow = true; g.add(body);
    const par = new THREE.Mesh(worldUV(new THREE.BoxGeometry(w * .46, 1.1, .5), WU, ox + .3, oy + (h + .55) / WU), wallM); par.position.set(0, h + .55, -.25); par.castShadow = true; g.add(par);
    const par2 = new THREE.Mesh(worldUV(new THREE.BoxGeometry(w * .22, .6, .5), WU, ox + .6, oy + (h + 1.4) / WU), wallM); par2.position.set(0, h + 1.4, -.25); g.add(par2);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(w + .2, .22, .3), new THREE.MeshStandardMaterial({ color: new THREE.Color(col).multiplyScalar(.62), roughness: .9 })); trim.position.set(0, h - .1, .1); g.add(trim);
    const big = !!showSites;
    const ww = big ? w * .7 : w * .56, wh = big ? 2.9 : Math.min(2.4, h * .42), wx = big ? -w * .08 : -w * .12, wy = (big ? .75 : 1.0) + wh / 2;
    const winM = darkGlass(); winM.emissiveMap = INTERIOR[big ? 1 : 0];
    const win = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), winM); win.position.set(wx, wy, .03); g.add(win);
    const fr = new THREE.MeshStandardMaterial({ color: 0x1b1714, roughness: .6, metalness: .3 });
    for (const [sx, sy, px, py] of [[ww + .16, .1, 0, -wh / 2], [ww + .16, .1, 0, wh / 2], [.1, wh, -ww / 2, 0], [.1, wh, ww / 2, 0]]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, .12), fr); b.position.set(wx + px, wy + py, .06); g.add(b);
    }
    const doorM = new THREE.MeshStandardMaterial({ color: 0x15110f, roughness: .4, metalness: .4, emissive: 0xffffff, emissiveMap: INTERIOR[0], emissiveIntensity: 0 });
    const door = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 2.2), doorM); door.position.set(w * .36, 1.1, .03); g.add(door);
    interiorMs.push({ m: winM, tile, a: ww / wh }, { m: doorM, tile, a: 1 / 2.2 });
    // canvas awning: a sloped sheet with a scalloped front edge once its texture lands; stripes in metres
    const awnT = draw(256, 64, (c, W, H) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? awn[0] : awn[1]; c.fillRect(i * W / 8, 0, W / 8, H); } });
    const awG = new THREE.PlaneGeometry(w * .92, 1.5); { const uv = awG.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setX(k, uv.getX(k) * w * .92 / 4.5); }
    const awM = new THREE.MeshStandardMaterial({ map: awnT, roughness: .9, side: THREE.DoubleSide }); awnMs.push({ m: awM, i: awnI });
    const aw = new THREE.Mesh(awG, awM);
    aw.position.set(0, wy + wh / 2 + .55, .7); aw.rotation.x = -Math.PI / 2 + .32; aw.castShadow = true; g.add(aw);
    const st = signTex(name, sub);
    const signM = new THREE.MeshStandardMaterial({ map: st, color: 0x4a4038, roughness: .8, emissive: 0xffffff, emissiveMap: st, emissiveIntensity: 0 });
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(w * .72, w * .72 * 150 / 768), signM); sg.position.set(0, h - .9, .05); g.add(sg);
    const bulbM = new THREE.MeshBasicMaterial({ color: 0x4a3a2c, toneMapped: false });
    for (const sx of [-w * .46, w * .46]) { const b = new THREE.Mesh(new THREE.SphereGeometry(.09, 12, 8), bulbM); b.position.set(sx, h - 1.9, .2); g.add(b); }

    // reels on a screen inside the window
    let tvM = null;
    if (tv) {
      tvM = screenMat(tv);
      const th = wh * .78, tw = th * .8;
      const bez = new THREE.Mesh(new THREE.BoxGeometry(tw + .1, th + .1, .05), new THREE.MeshStandardMaterial({ color: 0x080808, roughness: .5 })); bez.position.set(wx - ww * .18, wy, .07); g.add(bez);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(tw, th), tvM); scr.position.set(wx - ww * .18, wy, .1); g.add(scr);
    }
    // the client websites, standing in the window like phones on display, turned toward the walk
    const siteMs = [];
    if (big) {
      const n = showSites.length, sh = wh * .8, swd = sh * 480 / 1040, gap = swd * 1.45;
      showSites.forEach((S, i) => {
        const p = new THREE.Group();
        const bez = new THREE.Mesh(new THREE.BoxGeometry(swd + .12, sh + .14, .07), new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: .35, metalness: .5 })); p.add(bez);
        const m = screenMat(S); m.userData.gain = SITE_GAIN[sites[i] && sites[i].name] ?? 1; siteMs.push(m);
        const scr = new THREE.Mesh(new THREE.PlaneGeometry(swd, sh), m); scr.position.z = .04; p.add(scr);
        p.position.set(wx + (i - (n - 1) / 2) * gap, wy, .16); p.rotation.y = .38; g.add(p);
      });
    }
    g.position.set(side * 8, 0, z);
    g.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    scene.add(g);
    const pl = pool(side * 6.3, z, 3.4, .185);
    const set = v => {
      winM.emissiveIntensity = v * (big ? .38 : 1.25); winM.color.setHex(v > .02 ? 0x1a1208 : 0x0c0d12);
      doorM.emissiveIntensity = v * .9;
      signM.emissiveIntensity = v * 1.35;
      bulbM.color.setHex(0xffd39a).multiplyScalar(lerp(.12, 3, v));
      pl.material.opacity = v * .5;
      if (tvM) tvM.color.setScalar(v * 1.05);
      siteMs.forEach(m => m.color.setScalar(v * 1.15 * m.userData.gain));
    };
    set(0);
    g.updateMatrixWorld(true);
    const worldWin = new THREE.Vector3(wx, wy, 0).applyMatrix4(g.matrixWorld);
    shops[id] = { g, set, z, w, worldWin };
    return shops[id];
  }

  // what each window shows inside: 0 café, 1 barber, 2 gym, 3 florist, 4 bakery, 5 office; the rest rotate
  const TILE = { L1: 0, L3: 0, L8: 0, R3: 0, L9: 1, L5: 1, R0: 2, L2: 2, R6: 2, L4: 3, R2: 4, R4: 5, R1: 5, R8: 5 };
  const STUCCO = [0xc58a66, 0xd8b98f, 0xb0674c, 0xe3cfb0, 0xa9794f, 0xcf9e76, 0xbfa07e];
  const AWN = [['#2f4a3c', '#e9dcc4'], ['#8c3b2a', '#efe3cf'], ['#1e2a3a', '#d9cbb3'], ['#6b4a2b', '#e7d6b8']];
  const LEFT = [
    ['L0', 'Copper State Auto', 'Repair · tires', 8], ['L1', 'Mesa Taquería', 'Open late', 9], ['L2', 'Ocotillo Yoga', 'Classes daily', 10],
    ['L3', 'Casa Verde Café', 'Coffee · breakfast', 8], ['L4', 'Desert Bloom', 'Florist', 9], ['L5', 'Cholla Nails', 'Walk-ins welcome', 10],
    ['L6', 'Agave Tailor', 'Alterations', 8], ['L7', 'Palo Verde Books', 'Used · new', 9], ['L8', 'Javelina Pizza', 'By the slice', 8],
    ['L9', 'Saguaro Barber Co.', 'Fades · shaves · walk-ins', 10], ['L10', 'Sunset Cleaners', 'Same-day', 9],
  ];
  const RIGHT = [
    ['R0', 'Ironwood Fitness', 'Open 5 am', 8.5], ['R1', 'Sonoran Dental', 'Family dentistry', 9.5], ['R2', 'Prickly Pear Bakery', 'Fresh daily', 7.5],
    ['R3', 'Mesquite Grill', 'Patio · late', 8.5], ['R4', 'Red Rock Realty', 'Homes · rentals', 10], ['R5', 'Cactus Wren Pets', 'Grooming', 7.5],
    ['R6', 'Sol Pilates', 'Small classes', 8.5], ['R7', 'Gila Hardware', 'Keys cut', 9.5], ['R8', 'Dry Wash Insurance', 'Home · auto', 7.5],
    ['R9', 'Tumbleweed Thrift', 'Vintage', 8.5], ['R10', 'Bluebird Laundry', 'Wash · fold', 9.5],
  ];
  let z = 4;
  LEFT.forEach(([id, name, sub, w], i) => {
    z -= w / 2 + .2;
    shop({ id, side: -1, z, w, h: 5.2 + (i % 2) * 1.2, col: STUCCO[i % 7], awn: AWN[i % 4], awnI: i % 4, tile: TILE[id] ?? i % 6, name, sub, tv: id === 'L1' ? reelSrc[0] : id === 'L2' ? reelSrc[2] : null });
    z -= w / 2 + .2;
  });
  z = 2;
  RIGHT.forEach(([id, name, sub, w], i) => {
    z -= w / 2 + .2;
    shop({ id, side: 1, z, w, h: 5 + ((i + 1) % 2) * 1.4, col: STUCCO[(i + 3) % 7], awn: AWN[(i + 2) % 4], awnI: (i + 2) % 4, tile: TILE[id] ?? (i + 3) % 6, name, sub, tv: id === 'R0' ? reelSrc[1] : null, sites: id === 'R4' ? siteSrc : null });
    z -= w / 2 + .2;
  });

  // ---------- the studio's own storefront closes the street ----------
  const HAVEN_Z = -112;
  const haven = {};
  {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(14, 7.5, 6), new THREE.MeshStandardMaterial({ color: 0x141414, roughness: .55, metalness: .1 }));
    body.position.set(0, 3.75, -3); body.castShadow = body.receiveShadow = true; g.add(body);
    const word = draw(1024, 220, (c, W, H) => { c.fillStyle = '#000'; c.fillRect(0, 0, W, H); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 150px "Inter Tight"'; c.letterSpacing = '42px'; c.fillText('HAVEN', W / 2 + 20, H / 2 + 6); });
    const wm = new THREE.Mesh(new THREE.PlaneGeometry(8, 8 * 220 / 1024), new THREE.MeshBasicMaterial({ map: word, toneMapped: false })); wm.material.color.setScalar(1.5); wm.position.set(0, 6.0, .03); g.add(wm);
    const doorT = draw(400, 880, (c, W, H) => {
      const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#fff3dc'); gr.addColorStop(1, '#ffb867'); c.fillStyle = gr; c.fillRect(0, 0, W, H);
      c.fillStyle = '#0a0a0a'; c.textAlign = 'center'; c.font = '700 64px "Inter Tight"'; c.letterSpacing = '6px'; c.fillText('FREE', W / 2, H * .34); c.fillText('AUDIT', W / 2, H * .34 + 70);
      c.font = '600 24px "Inter"'; c.letterSpacing = '5px'; c.fillText('COME IN', W / 2, H * .34 + 128);
      c.fillRect(W * .82, H * .5, 10, 70);
    });
    const doorM = new THREE.MeshBasicMaterial({ map: doorT, toneMapped: false }); doorM.color.setScalar(1.2);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 3.5), doorM); door.position.set(0, 1.75, .03); g.add(door);
    const winMs = [];
    for (const sx of [-4.2, 4.2]) { const m = darkGlass(); m.emissiveMap = INTERIOR[1]; winMs.push(m); interiorMs.push({ m, tile: 5, a: 4.6 / 3 }); const wn = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3), m); wn.position.set(sx, 2.0, .03); g.add(wn); }
    const pl = new THREE.PointLight(0xffc27a, 30, 14, 2); pl.position.set(0, 2, 2.5); g.add(pl);
    g.position.set(0, 0, HAVEN_Z); scene.add(g);
    const dp = pool(0, HAVEN_Z + 2.2, 4.2, .014, 0xffb060); dp.material.opacity = .35;
    Object.assign(haven, { doorM, winMs, pl, dp });
  }
  for (let i = 0; i < 14; i++) { const w = 8 + (i * 37 % 7), h = 4 + (i * 13 % 5); const bm = new THREE.MeshStandardMaterial({ color: STUCCO[i % 7], roughness: 1 }); wallMs.push(bm); const b = new THREE.Mesh(worldUV(new THREE.BoxGeometry(w, h, 8), 3, hash(i)), bm); b.position.set(-60 + i * 9.5, h / 2, -128 - (i % 3) * 6); b.castShadow = true; scene.add(b); }

  // ---------- desert plants ----------
  const cactusM = new THREE.MeshStandardMaterial({ color: 0x3f5a3a, roughness: .85 });
  function saguaro(x, z, h = 6) {
    const parts = [];
    const add = (geo, px, py, rz = 0) => { geo.rotateZ(rz); geo.translate(px, py, 0); parts.push(geo); };
    add(new THREE.CapsuleGeometry(.32, h, 6, 14), 0, h / 2 + .3);
    for (const [s, y, l] of [[1, h * .45, h * .35], [-1, h * .6, h * .25]]) {
      add(new THREE.CapsuleGeometry(.22, .7, 4, 10), s * .55, y, Math.PI / 2);
      add(new THREE.CapsuleGeometry(.22, l, 4, 10), s * .95, y + l / 2);
    }
    const m = new THREE.Mesh(mergeGeometries(parts), cactusM); m.castShadow = true; m.position.set(x, 0, z); scene.add(m);
  }
  const palmT = new THREE.MeshStandardMaterial({ color: 0x5a4636, roughness: 1 });
  const frondM = new THREE.MeshStandardMaterial({ color: 0x2e4a2c, roughness: .9, side: THREE.DoubleSide });
  const leaf = new THREE.Shape(); leaf.moveTo(0, 0); leaf.quadraticCurveTo(.5, .9, 0, 3.2); leaf.quadraticCurveTo(-.5, .9, 0, 0);
  function palm(x, z, h = 13) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(.16, .3, h, 10), palmT); t.position.set(x, h / 2, z); t.castShadow = true; scene.add(t);
    const fr = [];
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * Math.PI * 2 + (i % 2) * .2;
      const geo = new THREE.ShapeGeometry(leaf, 6); geo.rotateX(-(.55 + (i % 3) * .28)); geo.rotateY(a); geo.translate(0, h, 0); fr.push(geo);
    }
    const f = new THREE.Mesh(mergeGeometries(fr), frondM); f.castShadow = true; f.position.set(x, 0, z); scene.add(f);
    const crown = new THREE.Mesh(new THREE.SphereGeometry(.38, 10, 8), palmT); crown.position.set(x, h - .1, z); scene.add(crown);
  }
  const agaveM = new THREE.MeshStandardMaterial({ color: 0x6f8a7a, roughness: .7 }), potM = new THREE.MeshStandardMaterial({ color: 0x9b5a3c, roughness: .9 });
  function agave(x, z) {
    const ls = [];
    for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2; const geo = new THREE.ConeGeometry(.12, 1.2, 4); geo.rotateZ(-Math.cos(a) * .7); geo.rotateX(Math.sin(a) * .7); geo.translate(Math.cos(a) * .25, .5, Math.sin(a) * .25); ls.push(geo); }
    const m = new THREE.Mesh(mergeGeometries(ls), agaveM); m.position.set(x, .18, z); m.castShadow = true; scene.add(m);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(.55, .45, .6, 16), potM); pot.position.set(x, .48, z); pot.castShadow = true; scene.add(pot);
  }
  for (const [x, z, h] of [[-5.6, -18, 5.5], [5.6, -30, 6.5], [-5.6, -62, 6], [5.6, -86, 5]]) saguaro(x, z, h);
  for (const [x, z] of [[7.4, -12], [-7.4, -34], [7.4, -64], [-7.4, -80], [7.4, -96], [-16, -116], [16, -116]]) palm(x, z, 12 + (Math.abs(z) % 4));
  for (const [x, z] of [[-5.4, -4], [5.4, -22], [-5.4, -46], [5.4, -74], [-5.4, -92], [5.4, -6]]) agave(x, z);

  // ---------- street lamps: they come on first, as evening falls ----------
  const poleM = new THREE.MeshStandardMaterial({ color: 0x1a1816, roughness: .5, metalness: .6 });
  const lampM = new THREE.MeshBasicMaterial({ color: 0xffc98a, toneMapped: false });
  const lampPools = [];
  const webZ = shops.R4.z;
  for (let zz = 0; zz > -110; zz -= 16) for (const s of [-1, 1]) {
    const zl = zz - (s > 0 ? 8 : 0);
    if (s > 0 && (Math.abs(zl - webZ) < 4 || Math.abs(zl + 56) < 3)) continue; // keep poles out of the shop window and the phone's spot
    const p = new THREE.Mesh(new THREE.CylinderGeometry(.07, .1, 5.2, 8), poleM); p.position.set(s * 5.3, 2.6, zl); p.castShadow = true; scene.add(p);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(.8, .06, .06), poleM); arm.position.set(s * 4.95, 5.1, zl); scene.add(arm);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(.16, 12, 8), lampM); bulb.position.set(s * 4.6, 4.98, zl); scene.add(bulb);
    lampPools.push(pool(s * 4.2, zl, 3.2, .013, 0xffb070));
  }

  // ---------- the billboard above the rooftops ----------
  const bill = {};
  {
    const g = new THREE.Group();
    for (const sx of [-5, 5]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, 13, 10), poleM); p.position.set(sx, 6.5, -.6); p.castShadow = true; g.add(p); }
    const frame = new THREE.Mesh(new THREE.BoxGeometry(17, 6.6, .5), poleM); frame.position.set(0, 14.5, -.5); frame.castShadow = true; g.add(frame);
    const backM = new THREE.MeshStandardMaterial({ color: 0x3a3440, roughness: .35, metalness: .5, emissive: 0x060606, emissiveIntensity: 0 });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(16.4, 6), backM); back.position.set(0, 14.5, -.22); g.add(back);
    const ms = reelSrc.slice(0, 3).map((S, i) => {
      const m = screenMat(S); const hh = 5.4, ww = hh * .8;
      const sc = new THREE.Mesh(new THREE.PlaneGeometry(ww, hh), m); sc.position.set((i - 1) * 5.3, 14.5, -.18); g.add(sc); return m;
    });
    const lampB = new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false });
    for (const sx of [-6, 0, 6]) { const l = new THREE.Mesh(new THREE.BoxGeometry(.9, .12, .3), lampB); l.position.set(sx, 18, .1); g.add(l); }
    g.position.set(-15.5, 0, -36); g.rotation.y = .6; scene.add(g);
    g.updateMatrixWorld(true);
    bill.center = new THREE.Vector3(0, 14.5, 0).applyMatrix4(g.matrixWorld);
    bill.set = v => { backM.color.setHex(0x3a3440).lerp(new THREE.Color(0x0b0b0e), v); ms.forEach(m => m.color.setScalar(v * 1.1)); lampB.color.setHex(0xfff0d8).multiplyScalar(v * 2.5); backM.emissiveIntensity = v; };
    bill.set(0);
  }

  // ---------- a phone held up on the street, an assistant's answer on its screen ----------
  const AI_Z = -57;
  const aiCam = { pos: new THREE.Vector3(4.7, 1.86, AI_Z), look: new THREE.Vector3(1.6, 1.5, AI_Z - 36) };
  const answerC = document.createElement('canvas'); answerC.width = AW; answerC.height = AH;
  const answerCtx = answerC.getContext('2d');
  const answerT = new THREE.CanvasTexture(answerC); answerT.colorSpace = THREE.SRGBColorSpace; answerT.anisotropy = 8;
  let answerK = -1;
  const paintK = k => { k = Math.round(k * 60) / 60; if (k === answerK) return false; answerK = k; paintAnswer(answerCtx, k); answerT.needsUpdate = true; return true; };
  paintK(0); renderer.initTexture(answerT);
  const person = {};
  {
    const o = new THREE.Object3D(); o.position.copy(aiCam.pos); o.lookAt(aiCam.look); o.updateMatrixWorld(true);
    // three.js cameras look down -z, Object3D.lookAt points +z at the target: flip to camera space
    o.rotateY(Math.PI); o.updateMatrixWorld(true);
    const C = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(o.matrixWorld);
    const ph = new THREE.Group();
    ph.add(new THREE.Mesh(new THREE.BoxGeometry(.088, .182, .009), new THREE.MeshStandardMaterial({ color: 0x050505, roughness: .3, metalness: .6 })));
    ph.add(new THREE.Mesh(new THREE.BoxGeometry(.0905, .1845, .0075), new THREE.MeshStandardMaterial({ color: 0x8a8580, roughness: .25, metalness: .9 }))); // thin metal edge
    const scrM = new THREE.MeshBasicMaterial({ map: answerT, toneMapped: false }); scrM.color.setScalar(.85);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(.081, .1665), scrM); scr.position.z = .0047; ph.add(scr);
    ph.position.copy(C(.15, -.02, -.5)); ph.quaternion.copy(o.quaternion); ph.rotateX(-.18); ph.rotateY(-.22); ph.rotateZ(.05);
    scene.add(ph);
    person.phone = ph.position.clone();
    person.normal = new THREE.Vector3(0, 0, 1).applyQuaternion(ph.quaternion);
    person.fwd = aiCam.look.clone().sub(aiCam.pos).normalize();
    const under = pool(ph.position.x, ph.position.z, .9, .19, 0x9fb6ff); person.under = under;
    // the screen's own light on the pavement below, so the phone sits in the street
    const glow = new THREE.PointLight(0xbfd2ff, 0, 1.4, 2); glow.position.copy(C(.12, -.42, -.5)); scene.add(glow); person.glow = glow;
  }

  // ---------- the camera: one walk, start to door ----------
  let keys, posCurve, lookCurve, tall = false;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  function buildKeys() {
    tall = innerWidth / innerHeight < .8;
    const web = shops.R4.worldWin, bc = bill.center;
    const phoneAt = person.phone, f = person.fwd;
    keys = !tall ? [
      { p: 0,   pos: V(-2.5, 8.5, 24),          look: V(2.5, 2.2, -80),               fov: 30, cx: .70, cy: .54 },
      { p: .12, pos: V(-.6, 4.4, 9),            look: V(0, 3.0, -70),                 fov: 34, cx: .62, cy: .50 },
      { p: .22, pos: V(1.8, 2.5, -5),           look: V(bc.x, bc.y - 3.2, bc.z),     fov: 40, cx: .62, cy: .44 },
      { p: .32, pos: V(1.6, 2.45, -9.5),        look: V(bc.x, bc.y - 3.4, bc.z),     fov: 40, cx: .62, cy: .44 },
      { p: .44, pos: V(-.4, 2.0, web.z + 9.6),  look: V(web.x, web.y + .5, web.z + .4), fov: 40, cx: .64, cy: .50 },
      { p: .54, pos: V(.4, 2.0, web.z + 8.0),   look: V(web.x, web.y + .5, web.z + .2), fov: 40, cx: .64, cy: .50 },
      { p: .66, pos: aiCam.pos.clone(),          look: aiCam.look.clone(),            fov: 40, cx: .37, cy: .5 },
      { p: .76, pos: aiCam.pos.clone().addScaledVector(f, .14), look: aiCam.look.clone(), fov: 40, cx: .37, cy: .5 },
      { p: .85, pos: V(2.2, 3.7, AI_Z - 9),     look: V(0, 2.4, HAVEN_Z),             fov: 38, cx: .56, cy: .48 },
      { p: .93, pos: V(.5, 2.5, -86),           look: V(0, 2.8, HAVEN_Z),             fov: 40, cx: .62, cy: .50 },
      { p: 1,   pos: V(0, 2.3, -93),            look: V(0, 3.0, HAVEN_Z),             fov: 40, cx: .64, cy: .52 },
    ] : [
      { p: 0,   pos: V(-1.5, 14, 34),           look: V(1, 1, -80),                   fov: 30, cx: .5, cy: .72 },
      { p: .12, pos: V(-.4, 5.6, 14),           look: V(0, 3.0, -70),                 fov: 44, cx: .5, cy: .40 },
      { p: .22, pos: V(2.6, 2.6, 6),            look: V(bc.x + 1.5, bc.y - 1.5, bc.z), fov: 52, cx: .5, cy: .34 },
      { p: .32, pos: V(2.4, 2.55, 2),           look: V(bc.x + 1.5, bc.y - 1.6, bc.z), fov: 52, cx: .5, cy: .34 },
      { p: .44, pos: V(-.8, 2.1, web.z + 10.5), look: V(web.x, web.y + .6, web.z + .6), fov: 54, cx: .5, cy: .40 },
      { p: .54, pos: V(-.2, 2.1, web.z + 8.8),  look: V(web.x, web.y + .6, web.z + .4), fov: 54, cx: .5, cy: .40 },
      { p: .66, pos: phoneAt.clone().addScaledVector(person.normal, .46).add(V(0, .05, 0)), look: phoneAt.clone(), fov: 52, cx: .5, cy: .42 },
      { p: .76, pos: phoneAt.clone().addScaledVector(person.normal, .41).add(V(0, .05, 0)), look: phoneAt.clone(), fov: 52, cx: .5, cy: .42 },
      { p: .85, pos: V(2.2, 4.0, AI_Z - 9),     look: V(0, 2.6, HAVEN_Z),             fov: 50, cx: .5, cy: .38 },
      { p: .93, pos: V(.4, 2.6, -84),           look: V(0, 3.0, HAVEN_Z),             fov: 50, cx: .5, cy: .34 },
      { p: 1,   pos: V(0, 2.4, -89),            look: V(0, 3.2, HAVEN_Z),             fov: 50, cx: .5, cy: .34 },
    ];
    posCurve = new THREE.CatmullRomCurve3(keys.map(k => k.pos), false, 'centripetal');
    lookCurve = new THREE.CatmullRomCurve3(keys.map(k => k.look), false, 'centripetal');
  }
  buildKeys();
  const tmpLook = new THREE.Vector3();
  function placeCamera(p) {
    let i = 0; while (i < keys.length - 2 && p > keys[i + 1].p) i++;
    const a = keys[i], b = keys[i + 1], f = cl((p - a.p) / (b.p - a.p));
    const e = f * .35 + (f * f * (3 - 2 * f)) * .65;   // slows into each beat without stopping dead
    const u = (i + e) / (keys.length - 1);
    posCurve.getPoint(u, camera.position); lookCurve.getPoint(u, tmpLook);
    camera.lookAt(tmpLook);
    camera.fov = lerp(a.fov, b.fov, e); camera.aspect = innerWidth / innerHeight;
    const cx = lerp(a.cx, b.cx, e), cy = lerp(a.cy, b.cy, e);
    camera.setViewOffset(innerWidth, innerHeight, (.5 - cx) * innerWidth, (.5 - cy) * innerHeight, innerWidth, innerHeight);
    camera.updateProjectionMatrix();
    return { cx, cy };
  }

  // ---------- what lights when ----------
  const S = shops;
  onAt(.06, .12, v => { const k = lerp(.22, 1, v); lampM.color.setHex(0xffc98a).multiplyScalar(lerp(.6, 2.6, v)); lampPools.forEach(m => m.material.opacity = k * .42); streetLights.forEach(l => l.intensity = 12 * k); }, 1);
  // 01 content: the billboard and the first screens
  onAt(.15, .19, v => bill.set(v), 2);
  onAt(.17, .20, v => S.L1.set(v), 3); onAt(.185, .215, v => S.R0.set(v), 4); onAt(.20, .23, v => S.L2.set(v), 5); onAt(.215, .245, v => S.R1.set(v), 6);
  // 02 websites: the realty window shows the sites, then the neighbours
  onAt(.39, .42, v => S.R4.set(v), 7);
  onAt(.43, .46, v => S.R3.set(v), 8); onAt(.445, .475, v => S.L3.set(v), 9); onAt(.46, .49, v => S.R2.set(v), 10); onAt(.475, .505, v => S.L4.set(v), 11);
  // 03 AI search: the answer names the barber, and the barber's sign comes on
  onAt(.62, .65, v => S.R5.set(v), 12); onAt(.635, .665, v => S.R6.set(v), 13); onAt(.65, .68, v => S.L5.set(v), 14);
  onAt(.70, .725, v => S.L9.set(v), 15);
  // 04 the door: the rest of the street, then the studio's windows
  [['L0', .80], ['R7', .815], ['L6', .83], ['L7', .845], ['L8', .86], ['R8', .875], ['R9', .89], ['L10', .90], ['R10', .91]]
    .forEach(([id, a], i) => onAt(a, a + .03, v => S[id].set(v), 20 + i));
  onAt(.92, .96, v => { haven.winMs.forEach(m => { m.emissiveIntensity = v * .9; }); haven.doorM.color.setScalar(lerp(1.15, 1.35, v)); haven.dp.material.opacity = lerp(.35, .7, v); }, 40);

  // ---------- frame ----------
  let visible = true, stopped = false, lastP = -1, lastSize = '', raf = 0;
  const shadowsReady = () => { renderer.shadowMap.needsUpdate = true; };
  shadowsReady();

  // ---------- surface textures: plain colour first, the real grain a moment later ----------
  // walls, road, walks, ground, awnings and the far range load at once; window interiors and
  // plant skins follow when the main thread is idle, since they only matter once shops switch on
  const TEX = 'assets/tex/';
  const get = (name, srgb = true, wrap = THREE.RepeatWrapping) => new Promise(res => loader.load(TEX + name + '.webp', t => {
    if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = wrap; t.anisotropy = phone ? 4 : 8;
    res(t); }, undefined, () => res(null)));
  const setMaps = (m, o) => { Object.assign(m, o); m.needsUpdate = true; };
  const redraw = shadows => { if (shadows) shadowsReady(); lastP = -1; };
  let mtnM = null;
  const GRAIN_WALL = 2.4, GRAIN_ROAD = 1.6;   // the source normals are shallow; this is where the grain reads at dusk
  const awnTex = img => {
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const src = g.getImageData(0, 0, c.width, c.height).data;
    const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    return AWN.map(([a, b]) => {
      const A = hex(a), B = hex(b), out = g.createImageData(c.width, c.height), d = out.data;
      for (let i = 0; i < src.length; i += 4) {
        const L = src[i] / 255, k = cl((L - .45) / .45), grain = .9 + .1 * cl((L - .45) / .5);
        for (let j = 0; j < 3; j++) d[i + j] = (A[j] + (B[j] - A[j]) * k) * grain;
        d[i + 3] = src[i + 3];
      }
      const cc = document.createElement('canvas'); cc.width = c.width; cc.height = c.height; cc.getContext('2d').putImageData(out, 0, 0);
      const t = new THREE.CanvasTexture(cc); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t;
    });
  };
  (async () => {
    const [sa, sn, sr, aa, an, wa, ga, mt, cv] = await Promise.all([
      get('stucco_albedo'), get('stucco_normal', false), get('stucco_rough', false), get('asphalt_albedo'), get('asphalt_normal', false),
      get('sidewalk_albedo'), get('ground_albedo'), get('mountains', true, THREE.ClampToEdgeWrapping), get('awning_canvas')]);
    if (stopped) return;
    if (sa && sn && sr) { const ns = new THREE.Vector2(GRAIN_WALL, GRAIN_WALL); wallMs.forEach(m => setMaps(m, { map: sa, normalMap: sn, roughnessMap: sr, normalScale: ns })); }
    if (aa && an) { aa.repeat.set(10 / 4, 260 / 4); an.repeat.copy(aa.repeat); road.material.color.setHex(0xe6e2e4); setMaps(road.material, { map: aa, normalMap: an, normalScale: new THREE.Vector2(GRAIN_ROAD, GRAIN_ROAD) }); }
    if (wa) { walkM.color.setHex(0xe9ddd0); setMaps(walkM, { map: wa }); }
    if (ga) { ga.repeat.set(2000 / 3.5, 2000 / 3.5); ground.material.color.setHex(0xc8957a); setMaps(ground.material, { map: ga }); }
    if (mt) {
      // the far range: one painted backdrop, its tallest peak about eight degrees above the street's horizon
      const H = 300, W = 2000;
      mtnM = new THREE.MeshBasicMaterial({ map: mt, transparent: true, depthWrite: false, fog: false });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(W, H), mtnM); m.position.set(0, H / 2 - 40, -950); scene.add(m);
      ranges.forEach(r => { r.m.visible = false; });
    }
    if (cv) { const T = awnTex(cv.image); awnMs.forEach(({ m, i }) => setMaps(m, { map: T[i], alphaTest: .5 })); }
    redraw(true);
    // second wave, when the thread is quiet
    await new Promise(r => setTimeout(() => (window.requestIdleCallback || (f => setTimeout(f, 1)))(r, { timeout: 2000 }), 900));
    const [it, pb, cs] = await Promise.all([get('interiors', true, THREE.ClampToEdgeWrapping), get('palm_bark'), get('cactus_skin')]);
    if (stopped) return;
    if (it) {
      const TW = 1 / 3, TH = 1 / 2, ta = (it.image.width / 3) / (it.image.height / 2);
      interiorMs.forEach(({ m, tile, a }) => {
        const t = it.clone(); let rw = TW * .96, rh = TH * .96;
        if (a > ta) rh *= ta / a; else rw *= a / ta;
        const col = tile % 3, row = tile < 3 ? 1 : 0;   // the top row of the sheet sits at v .5 to 1
        t.repeat.set(rw, rh); t.offset.set(col * TW + (TW - rw) / 2, row * TH + (TH - rh) / 2);
        setMaps(m, { emissiveMap: t });
      });
    }
    if (pb) { pb.repeat.set(1, 8); palmT.color.setHex(0xa08f80); setMaps(palmT, { map: pb }); }
    if (cs) { cs.repeat.set(3, 4); cactusM.color.setHex(0xa9b8a2); setMaps(cactusM, { map: cs }); }
    redraw(false);
  })();
  function update(p, t) {
    let busy = false;
    for (const L of lit) {
      const x = ss(L.a, L.b, p), v = ignite(x, t, L.seed);
      if (x > 0 && x < 1) busy = true;
      if (v !== L.v) { L.v = v; L.set(v); }
    }
    const night = ss(.04, .95, p);
    skyU.night.value = night;
    scene.fog.color.copy(FOG_DUSK).lerp(FOG_NIGHT, night);
    ranges.forEach(r => r.m.material.color.copy(r.dusk).lerp(r.night, night));
    if (mtnM) mtnM.color.setRGB(lerp(.74, .3, night), lerp(.66, .26, night), lerp(.8, .42, night));
    hemi.intensity = lerp(1.1, .42, night); sun.intensity = lerp(2.2, .55, night);
    bloom.strength = lerp(.6, .8, night);
    const fa = 2.2 * (1 - ss(.0, .07, p));
    focus.enabled = fa > .01; focus.uniforms.amount.value = fa;
    focus.uniforms.center.value = tall ? .26 : .5; focus.uniforms.width.value = tall ? .1 : .14;
    // the phone's answer types itself as the reader arrives
    const k = ss(.6, .74, p);
    if (paintK(k)) busy = true;
    person.glow.intensity = .25 + k * .3; person.under.material.opacity = .12 + k * .22;
    // screens play only around their own part of the story
    reelSrc.forEach(s => s.play(p > .1 && p < .42));
    siteSrc.forEach(s => s.play(p > .33 && p < .62));
    if (vids.some(s => s.on && !s.v.paused)) busy = true;
    return busy;
  }
  function frame(now, force) {
    const p = getP(), t = now / 1000, size = innerWidth + 'x' + innerHeight;
    if (size !== lastSize) { resize(); lastSize = size; force = true; }
    const busy = update(p, t);
    if (!force && !busy && Math.abs(p - lastP) < 1e-5) return;
    lastP = p;
    const c = placeCamera(p);
    composer.render();
    onFrame && onFrame(c);
  }
  function loop(now) {
    if (stopped) return;
    raf = requestAnimationFrame(loop);
    if (!visible) return;
    frame(now, false);
  }
  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    composer.setSize(innerWidth, innerHeight);
    focus.uniforms.res.value.set(innerWidth * dpr, innerHeight * dpr);
    buildKeys();
  }
  lastSize = innerWidth + 'x' + innerHeight;
  // compile every shader and the shadow map before the first visible frame
  placeCamera(getP());
  renderer.compile(scene, camera);
  frame(performance.now(), true);
  raf = requestAnimationFrame(loop);
  // prepare the screen clips one at a time while the visitor reads the opening, never mid-scroll
  const idle = window.requestIdleCallback || (f => setTimeout(f, 1));
  [...reelSrc, ...siteSrc].forEach((S, i) => setTimeout(() => idle(() => S.load(), { timeout: 1500 }), 1200 + i * 450));

  return {
    setVisible(v) { if (v && !visible) lastP = -1; visible = v; },
    stop() { stopped = true; cancelAnimationFrame(raf); vids.forEach(s => s.play(false)); renderer.dispose(); },
    render() { frame(performance.now(), true); },
    renderer,
  };
}
