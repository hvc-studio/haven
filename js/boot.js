// Boot: text is already on screen. This wires the trade picker, the beat captions,
// lazy media and the form, then loads the 3D film after first paint.
import { TRADES, paint } from './screens.js';

const root = document.documentElement, FILM = root.classList.contains('film');
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const qs = new URLSearchParams(location.search);

// ---------- the trade picker ----------
let tradeKey = 'medspa';
try { const k = localStorage.getItem('haven-trade'); if (k && TRADES[k]) tradeKey = k; } catch (e) {}
const getTrade = () => TRADES[tradeKey];
const plainCanvases = $$('canvas.scr');
function applyTrade() {
  const t = getTrade();
  $$('.chip').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.trade === tradeKey)));
  $$('[data-t="q"]').forEach(e => e.textContent = t.q);
  $$('[data-t="other"]').forEach(e => e.textContent = 'another ' + t.noun);
  paintStills(); film && film.repaint();
}
$$('.chip').forEach(b => b.addEventListener('click', () => {
  tradeKey = b.dataset.trade; try { localStorage.setItem('haven-trade', tradeKey); } catch (e) {}
  applyTrade();
}));

// ---------- media ----------
const SRC = { reel: 'media/reel-2.mp4', game: 'media/game-2.mp4', demaris: 'media/demaris-2.mp4', taxmom: 'media/taxmom.mp4', bidslabs: 'media/bidslabs.mp4' };
const holder = $('.vids'), vids = {};
function video(n, load) {
  let v = vids[n];
  if (!v) {
    v = document.createElement('video');
    v.muted = true; v.defaultMuted = true; v.loop = true; v.playsInline = true; v.preload = 'none';
    v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
    v._poster = new Image(); v._poster.src = SRC[n].replace('.mp4', '.webp');
    holder.appendChild(v); vids[n] = v;
  }
  if (load === 'meta' && !v.getAttribute('src')) { v.preload = 'metadata'; v.src = SRC[n]; }
  else if (load === true) { if (!v.getAttribute('src')) v.src = SRC[n]; v.preload = 'auto'; }
  return v;
}

// plain page: still screens painted in 2D, videos play only on screen
function paintStills() {
  plainCanvases.forEach(c => {
    if (!c.offsetParent && FILM) return;
    paint(c.getContext('2d'), { scene: c.dataset.scene, t: +(c.dataset.t || 1), clock: c.dataset.clock, trade: getTrade(), still: true, missed: !!c.dataset.missed });
  });
}
if (!FILM) {
  const io = new IntersectionObserver(es => es.forEach(e => {
    const v = e.target;
    if (e.isIntersecting) { if (!v.src) v.src = v.dataset.src; v.play().catch(() => {}); } else v.pause();
  }), { threshold: .25 });
  $$('.shot video').forEach(v => io.observe(v));
}

// ---------- our work: clips load and play only while on screen ----------
const showIO = new IntersectionObserver(es => es.forEach(e => {
  const v = e.target;
  if (e.isIntersecting) { if (!v.getAttribute('src')) v.src = v.dataset.src; v.play().catch(() => {}); } else v.pause();
}), { threshold: .2 });
$$('.showcase video').forEach(v => showIO.observe(v));

// ---------- the form loads just before it is reached ----------
let tallyAsked = false;
function loadTally() {
  if (tallyAsked) return; tallyAsked = true;
  const s = document.createElement('script'); s.src = 'https://tally.so/widgets/embed.js'; s.async = true;
  s.onload = () => { if (window.Tally) window.Tally.loadEmbeds(); };
  s.onerror = () => $$('iframe[data-tally-src]').forEach(f => { if (!f.src) f.src = f.dataset.tallySrc; });
  document.head.appendChild(s);
  setTimeout(() => $$('iframe[data-tally-src]').forEach(f => { if (!f.src && !window.Tally) f.src = f.dataset.tallySrc; }), 6000);
}
new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { loadTally(); o.disconnect(); } }, { rootMargin: '0px 0px 1800px 0px' }).observe($('#audit'));
$$('a[href="#audit"]').forEach(a => a.addEventListener('click', loadTally));

// ---------- scroll -> progress -> captions ----------
const filmEl = $('#film'), audit = $('#audit'), nav = $('#nav'), gl = $('#gl'), haze = $('.haze'), stage = $('.stage');
let top = 0, len = 1, target = 0, p = 0, last = performance.now();
function measure() { top = filmEl.offsetTop; len = Math.max(1, filmEl.offsetHeight - innerHeight); }
const beats = $$('[data-in]').map(el => ({ el, a: +el.dataset.in, b: +el.dataset.out, tag: el.hasAttribute('data-sub') }));
function captions(p) {
  for (const k of beats) {
    // anything that starts at 0 is fully on at rest (no fade-in on the first frame)
    const o = (k.a <= 0 ? 1 : ss(k.a, k.a + .012, p)) * (1 - ss(k.b - .012, k.b, p));
    k.el.style.opacity = o.toFixed(3);
    if (!k.tag) { k.el.style.visibility = o > .01 ? 'visible' : 'hidden'; k.el.style.pointerEvents = o > .5 ? 'auto' : 'none'; }
    if (!k.tag && k.a > 0) k.el.style.transform = FILM && innerWidth / innerHeight >= .8 ? `translateY(calc(-50% + ${(1 - o) * 16}px))` : `translateY(${(1 - o) * 16}px)`;
  }
  stage.style.setProperty('--veil', ss(.06, .1, p).toFixed(3));
}
let film = null, dead = false;
function tick(now) {
  if (dead) return;
  requestAnimationFrame(tick);
  const dt = Math.min(.1, (now - last) / 1000); last = now;
  target = cl((scrollY - top) / len);
  p += (target - p) * (1 - Math.exp(-dt * 9));
  if (Math.abs(target - p) < 1e-4) p = target;
  captions(p);
  // nav and canvas follow the night/paper boundary
  const ab = audit.getBoundingClientRect();
  nav.classList.toggle('light', ab.bottom < 68);
  const tall = innerWidth / innerHeight < .8;
  const fade = tall ? 1 - ss(innerHeight * .95, innerHeight * .35, ab.top) * 1 : 1;
  const show = ab.bottom > 0;
  gl.style.opacity = gl.classList.contains('live') ? (show ? fade : 0).toFixed(3) : '';
  film && film.setVisible(show && fade > .01);
  guide(now, show);
}

// ---------- scroll guide: shows at the start and whenever the visitor stops mid-story ----------
const cue = $('.cue'), cueT = $('.cue-t'), prog = $('.prog');
const touch = matchMedia('(pointer:coarse)').matches;
const STOPS = [0, .09, .24, .38, .54, .75];   // where each part of the story starts
let lastMove = performance.now();
addEventListener('scroll', () => { lastMove = performance.now(); }, { passive: true });
function guide(now, show) {
  prog.style.setProperty('--p', p.toFixed(4));
  const start = p < .02;
  const idle = now - lastMove > (start ? 700 : 2200);
  const inStory = show && p < .985 && audit.getBoundingClientRect().top > innerHeight * .6;
  cue.classList.toggle('on', inStory && idle);
  const label = start ? (touch ? 'Swipe up to start the story' : 'Scroll down')
    : p > .74 ? (touch ? 'Swipe up for your free audit' : 'Keep scrolling')
    : (touch ? 'Swipe up to keep watching' : 'Keep scrolling');
  if (cueT.textContent !== label) cueT.textContent = label;
}
cue.addEventListener('click', () => {
  const next = STOPS.find(s => s > p + .01);
  const y = next === undefined ? audit.offsetTop : top + (next + .03) * len;
  scrollTo({ top: y, behavior: 'smooth' });
  lastMove = performance.now();
});

if (FILM) {
  measure(); addEventListener('resize', measure);
  window.__setP = v => { measure(); p = target = cl(v); scrollTo(0, top + v * len); };
  window.__p = () => p;
  requestAnimationFrame(tick);
  const jump = qs.get('p'); if (jump !== null) { measure(); scrollTo(0, top + (+jump) * len); p = target = +jump; }
  const jy = qs.get('jump'); if (jy !== null) { scrollTo(0, +jy); }
  // Three.js loads after first paint, when the main thread is quiet
  const go = async () => {
    try {
      await document.fonts.ready;
      const { startFilm } = await import('./film.js?v=20261204d');
      let first = true, slow = 0, frames = 0;
      film = startFilm({
        canvas: gl, getP: () => p, getTrade, video, isPhone: matchMedia('(pointer:coarse)').matches,
        onFrame: s => {
          haze.style.setProperty('--hx', (s.cx * 100).toFixed(1) + '%'); haze.style.setProperty('--hy', (s.cy * 100).toFixed(1) + '%');
          if (first) { first = false; gl.classList.add('live'); root.classList.add('gl-live'); setTimeout(() => { window.__ready = true; }, 700); }
        },
      });
      setTimeout(() => { window.__ready = true; }, 2500);
      // set up every player while the visitor is still reading the hero, so no beat pays for it mid-scroll
      setTimeout(() => (window.requestIdleCallback || setTimeout)(() => Object.keys(SRC).forEach(n => video(n, 'meta')), { timeout: 2000 }), 1200);
      // a GPU that can't hold the shot gets the plain page, if the visitor is still at the top
      let t1 = performance.now();
      const probe = now => { frames++; if (now - t1 > 60) slow++; t1 = now;
        if (frames < 45) requestAnimationFrame(probe);
        else if (slow > 22 && scrollY < innerHeight * .5 && !qs.has('film')) { dead = true; film.stop(); root.classList.replace('film', 'plain'); gl.remove(); beats.forEach(k => k.el.removeAttribute('style')); location.hash = ''; paintStills(); } };
      requestAnimationFrame(probe);
    } catch (e) {
      // no film: keep the poster and the captions working
      root.classList.add('gl-failed'); window.__ready = true;
    }
  };
  if (document.readyState === 'complete') setTimeout(go, 50); else addEventListener('load', () => setTimeout(go, 50));
} else {
  document.fonts.ready.then(() => { paintStills(); window.__ready = true; });
}
applyTrade();
document.fonts.ready.then(paintStills);
