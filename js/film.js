// Real-time film: one phone, one hard light, a camera that pushes into the glass.
// Monochrome stage, crushed blacks; the screen's warm glow is the only colour.
import * as THREE from 'three';
import { SW, SH, paint } from './screens.js';

const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

// phone dimensions (world units)
const PW = 0.76, PH = 1.6, PD = 0.075, PR = 0.115, BEZ = 0.02;
const SCW = PW - BEZ * 2, SCH = SCW * SH / SW;

function rrShape(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
  s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  return s;
}
function planeUV(geo, w, h) {
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5);
  uv.needsUpdate = true; return geo;
}
// fine horizontal brushing, made in code (replaced by the delivered maps when present)
function brushed() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#5a5a5a'; x.fillRect(0, 0, 512, 128);
  for (let i = 0; i < 900; i++) { const g = 70 + Math.random() * 40 | 0; x.fillStyle = `rgba(${g},${g},${g},.35)`; x.fillRect(Math.random() * 512, Math.random() * 128, 40 + Math.random() * 300, 1); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 1); return t;
}

// a black studio: long overhead softbox, thin left strip, faint low bounce
function studioEnv(renderer) {
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.BoxGeometry(24, 14, 24), new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide })));
  const card = (w, h, v, pos, look, roll = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v, v), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(...look); m.rotateZ(roll); env.add(m);
  };
  card(10, 1.6, 7, [0, 6.4, 1.5], [0, 0, 0]);       // overhead key, long
  card(7, 1.1, 3, [0, 5.6, -4], [0, 0, 0]);         // second overhead, behind
  card(.22, 14, 9, [-9, 0.5, 5.5], [0, 0, 0], .32);       // left strip: the streak down the glass and the left edge
  card(0.6, 8, 3.5, [9.5, 0.5, -2], [0, 0, 0]);     // thin right-back rim
  card(3.5, 2, .35, [8, -4, 5], [0, 0, 0]);         // grey bounce, low right
  card(6, 3, .08, [0, 0, 11], [0, 0, 0]);           // the faintest front card for the glass
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(env, 0.015); pm.dispose(); return rt.texture;
}

export function startFilm(opts) {
  const { canvas, getP, getTrade, video, onFrame, isPhone } = opts;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(dpr);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  scene.environment = studioEnv(renderer);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 50);
  const key = new THREE.DirectionalLight(0xffffff, 3); key.position.set(-3, 5, 4); scene.add(key);

  // ---------- the phone, built in code ----------
  const phone = new THREE.Group(); scene.add(phone);
  const bodyGeo = new THREE.ExtrudeGeometry(rrShape(PW - .02, PH - .02, PR - .01), { depth: PD - .02, bevelEnabled: true, bevelThickness: .01, bevelSize: .01, bevelSegments: 6, curveSegments: 28 });
  bodyGeo.translate(0, 0, -(PD - .02) / 2);
  const rough = brushed();
  const frameMat = new THREE.MeshPhysicalMaterial({ color: 0x8c8c92, metalness: 1, roughness: .3, roughnessMap: rough, envMapIntensity: 1.25 });
  const faceMat = new THREE.MeshPhysicalMaterial({ color: 0x050506, metalness: 0, roughness: .08, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1 });
  phone.add(new THREE.Mesh(bodyGeo, [faceMat, frameMat]));

  // back glass + camera plate (generic)
  const backMat = new THREE.MeshPhysicalMaterial({ color: 0x0d0d0f, roughness: .55, metalness: 0, envMapIntensity: .9 });
  const back = new THREE.Mesh(planeUV(new THREE.ShapeGeometry(rrShape(PW - .03, PH - .03, PR - .015), 24), PW, PH), backMat);
  back.rotation.y = Math.PI; back.position.z = -PD / 2 - .0006; phone.add(back);
  const plate = new THREE.Mesh(new THREE.ExtrudeGeometry(rrShape(.24, .24, .06), { depth: .008, bevelEnabled: true, bevelThickness: .004, bevelSize: .004, bevelSegments: 3 }), faceMat);
  plate.position.set(.2, .6, -PD / 2 - .012); phone.add(plate);
  const lensGeo = new THREE.CylinderGeometry(.045, .045, .014, 32); lensGeo.rotateX(Math.PI / 2);
  [[.15, .65], [.15, .55]].forEach(([x, y]) => { const l = new THREE.Mesh(lensGeo, frameMat); l.position.set(x + .05, y, -PD / 2 - .02); phone.add(l); });
  // side buttons
  const btnGeo = new THREE.BoxGeometry(.012, 1, .028);
  [[-1, .38, .1], [-1, .2, .16], [-1, .0, .16], [1, .25, .22]].forEach(([s, y, h]) => { const b = new THREE.Mesh(btnGeo, frameMat); b.scale.y = h; b.position.set(s * (PW / 2 + .002), y, 0); phone.add(b); });

  // screen: a 2D canvas painted every frame it changes
  const sc = document.createElement('canvas'); sc.width = SW; sc.height = SH; const sctx = sc.getContext('2d');
  const screenTex = new THREE.CanvasTexture(sc); screenTex.colorSpace = THREE.SRGBColorSpace;
  screenTex.generateMipmaps = false; screenTex.minFilter = THREE.LinearFilter; screenTex.anisotropy = 4;
  const screenMat = new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false });
  const screenGeo = planeUV(new THREE.ShapeGeometry(rrShape(SCW, SCH, PR - BEZ - .005), 24), SCW, SCH);
  const screen = new THREE.Mesh(screenGeo, screenMat); screen.position.z = PD / 2 + .0007; phone.add(screen);
  // glass reflections only: additive over the screen
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: .05, metalness: 0, clearcoat: 1, clearcoatRoughness: .03, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, envMapIntensity: 1 });
  const glass = new THREE.Mesh(screenGeo, glassMat); glass.position.z = PD / 2 + .0012; phone.add(glass);

  // ---------- optional delivered textures (manifest written by tools/prep-textures.sh) ----------
  const small = isPhone || Math.min(window.screen.width, window.screen.height) < 700;
  fetch('assets/tex/manifest.json').then(r => r.ok ? r.json() : {}).then(m => {
    const L = new THREE.TextureLoader(); const pick = n => m[n] ? 'assets/tex/' + (small && m[n].small ? m[n].small : m[n].file) : null;
    const load = (n, fn, srgb) => { const u = pick(n); if (!u) return; L.load(u, t => { if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; fn(t); }, undefined, () => {}); };
    load('studio_hdri', t => { t.mapping = THREE.EquirectangularReflectionMapping; const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(t).texture; pm.dispose(); t.dispose();
      // an 8-bit panorama clips its softboxes at 1.0; lift it back toward the code light's punch
      scene.environmentIntensity = 5; }, true);
    load('frame_basecolor', t => { t.repeat.set(4, 1); frameMat.map = t; frameMat.color.set(0xffffff); frameMat.needsUpdate = true; }, true);
    load('frame_roughness', t => { t.repeat.set(4, 1); frameMat.roughnessMap = t; frameMat.roughness = 1; frameMat.needsUpdate = true; });
    load('frame_normal', t => { t.repeat.set(4, 1); frameMat.normalMap = t; frameMat.normalScale.set(.3, .3); frameMat.needsUpdate = true; });
    load('back_basecolor', t => { backMat.map = t; backMat.color.set(0xffffff); backMat.needsUpdate = true; }, true);
    load('back_roughness', t => { backMat.roughnessMap = t; backMat.roughness = 1; backMat.needsUpdate = true; });
    load('screen_smudge', t => { glassMat.clearcoatRoughnessMap = t; glassMat.needsUpdate = true; });
  }).catch(() => {});

  // ---------- layout boxes: where the phone sits on screen ----------
  const BOX = {
    wide: {
      hero: { cx: .71, cy: .54, h: .78, w: .5, rx: .1, ry: -.55, rz: .06, glare: .4 },
      screen: { cx: .66, cy: .535, h: .84, w: .6, rx: 0, ry: 0, rz: 0, glare: .35 },
      side: { cx: .7, cy: .535, h: .84, w: .5, rx: 0, ry: 0, rz: -Math.PI / 2, glare: .35 },
      offer: { cx: .76, cy: .54, h: .72, w: .4, rx: .07, ry: -.42, rz: .05, glare: .4 },
    },
    tall: {
      hero: { cx: .5, cy: .96, h: .38, w: .8, rx: .1, ry: -.5, rz: .06, glare: .4 },
      screen: { cx: .5, cy: .345, h: .6, w: .86, rx: 0, ry: 0, rz: 0, glare: .3 },
      side: { cx: .5, cy: .33, h: .6, w: .94, rx: 0, ry: 0, rz: -Math.PI / 2, glare: .3 },
      offer: { cx: .5, cy: .3, h: .44, w: .7, rx: .07, ry: -.42, rz: .05, glare: .4 },
    },
  };
  const KEYS = [[0, 'hero'], [.09, 'screen'], [.63, 'screen'], [.66, 'side'], [.72, 'side'], [.75, 'screen'], [.88, 'screen'], [.97, 'offer'], [1, 'offer']];
  const FIELDS = ['cx', 'cy', 'h', 'w', 'rx', 'ry', 'rz', 'glare'];
  function stateAt(p, set) {
    let i = 0; while (i < KEYS.length - 2 && p > KEYS[i + 1][0]) i++;
    const [a, ka] = KEYS[i], [b, kb] = KEYS[i + 1], t = ss(a, b, p), A = set[ka], B = set[kb], o = {};
    FIELDS.forEach(f => o[f] = lerp(A[f], B[f], t)); return o;
  }

  // ---------- what plays on the glass ----------
  const SCHED = [
    { s: 'lock', a: 0, b: .1, clock: '8:41' },
    { s: 'search', a: .1, b: .24, clock: '8:41' },
    { s: 'ai', a: .24, b: .38, clock: '8:44' },
    { s: 'reel', a: .38, b: .54, clock: '8:52', v: 'reel', v2: 'game' },
    { s: 'site', a: .54, b: .66, clock: '8:58', v: 'demaris', v2: 'taxmom' },
    { s: 'wide', a: .66, b: .75, clock: '9:01', v: 'bidslabs' },
    { s: 'call', a: .75, b: .86, clock: '9:07' },
    { s: 'lock', a: .86, b: 1.01, clock: '9:07', missed: true },
  ];
  const TR = .014;
  function stateFor(e, p) {
    const st = { scene: e.s, clock: e.clock, trade: getTrade(), t: cl((p - e.a) / (e.b - e.a - TR)), missed: e.missed };
    if (e.v) st.video = video(e.v);
    if (e.v2) { st.video2 = video(e.v2); st.swipe = ss(.5, .58, st.t); if (st.swipe >= 1) { st.video = st.video2; st.swipe = 0; } }
    return st;
  }
  const playing = new Set(), warm = new Set();
  function manageVideos(p) {
    const want = new Set();
    SCHED.forEach(e => {
      [e.v, e.v2].forEach(n => { if (!n) return;
        if (p > e.a - .1 && p < e.b + .02 && !warm.has(n)) { warm.add(n); // warm up ahead of the beat, off the scroll path
          (window.requestIdleCallback || setTimeout)(() => { const v = video(n, true); v._poster.decode && v._poster.decode().catch(() => {}); }, { timeout: 400 }); }
        if (p >= e.a - .01 && p < e.b + .01) want.add(n); });
    });
    want.forEach(n => { if (!playing.has(n)) { const v = video(n, true); v.play().catch(() => {}); playing.add(n); } });
    playing.forEach(n => { if (!want.has(n)) { video(n).pause(); playing.delete(n); } });
    return want.size > 0;
  }
  let lastKey = '';
  function paintScreen(p, force) {
    let i = SCHED.findIndex(e => p < e.b); if (i < 0) i = SCHED.length - 1;
    const e = SCHED[i], vids = manageVideos(p);
    const x = i > 0 ? cl((p - e.a) / TR) : 1;
    const k = p.toFixed(4) + getTrade().label;
    const blink = (e.s === 'search' || e.s === 'call') ? Math.floor(performance.now() / 400) : 0;
    if (!force && !vids && k + blink === lastKey) return;
    lastKey = k + blink;
    const cur = stateFor(e, p);
    if (i > 0 && x < 1) paint(sctx, stateFor(SCHED[i - 1], SCHED[i - 1].b - .0001), cur, x); else paint(sctx, cur);
    screenTex.needsUpdate = true;
  }

  // ---------- frame loop ----------
  let W = 0, H = 0, running = true, visible = true, t0 = performance.now();
  function resize() {
    W = window.innerWidth; H = window.innerHeight;
    renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix();
  }
  resize(); window.addEventListener('resize', resize);
  const tanH = Math.tan(THREE.MathUtils.degToRad(15));
  const ptr = { x: 0, y: 0, sx: 0, sy: 0 };
  window.addEventListener('pointermove', e => { ptr.x = e.clientX / W - .5; ptr.y = e.clientY / H - .5; }, { passive: true });

  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);
    if (!visible) return;
    const p = getP(), set = W / H < .8 ? BOX.tall : BOX.wide, s = stateAt(p, set);
    const time = (now - t0) / 1000;
    // a slow float in the hero and the offer, still while the screen is being read
    const calm = 1 - ss(.0, .07, p) + ss(.9, .98, p);
    ptr.sx += (ptr.x - ptr.sx) * .05; ptr.sy += (ptr.y - ptr.sy) * .05;
    phone.rotation.set(s.rx + calm * (Math.sin(time * .6) * .025 + ptr.sy * .08), s.ry + calm * (Math.sin(time * .43) * .05 + ptr.sx * .14), s.rz);
    phone.position.y = calm * Math.sin(time * .8) * .02;
    // distance so the rotated phone fits its box
    const c = Math.abs(Math.cos(s.rz)), sn = Math.abs(Math.sin(s.rz));
    const ew = c * PW + sn * PH, eh = sn * PW + c * PH;
    const d = Math.max(eh / (2 * tanH * s.h), ew / (2 * tanH * camera.aspect * s.w));
    camera.position.set(0, 0, d); camera.lookAt(0, 0, 0);
    camera.setViewOffset(W, H, (.5 - s.cx) * W, (.5 - s.cy) * H, W, H);
    glassMat.envMapIntensity = s.glare; glassMat.opacity = 1;
    paintScreen(p, false);
    renderer.render(scene, camera);
    onFrame && onFrame({ p, cx: s.cx, cy: s.cy, h: s.h });
  }
  // let fonts settle, paint once, then go
  paintScreen(0, true);
  renderer.compile(scene, camera);
  requestAnimationFrame(frame);

  // dev: a clean transparent still of the current frame (used to make the loading poster)
  window.__snap = () => { renderer.render(scene, camera); return canvas.toDataURL('image/png'); };
  return {
    repaint() { lastKey = ''; },
    setVisible(v) { visible = v; if (!v) playing.forEach(n => { video(n).pause(); playing.delete(n); }); },
    stop() { running = false; renderer.dispose(); },
    renderer, scene, camera,
  };
}
