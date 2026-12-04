// Boot: the copy is already on screen. This wires the captions, the scroll guide, lazy
// media and the form, then loads the street after first paint.
import { paintAnswer, AW, AH } from './answer.js?v=20261204o';

const root = document.documentElement;
let FILM = root.classList.contains('film');
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const qs = new URLSearchParams(location.search);

// ---------- the work: one list feeds the shop window, the plain page and the caption ----------
const siteFigs = $$('#showcase [data-site]');
const SITES = siteFigs.map(f => { const v = $('video', f); return { name: f.dataset.name, src: v.dataset.src, poster: v.getAttribute('poster') }; });
const REELS = ['ig4', 'ig6', 'ig8'].map(n => ({ src: `media/ig2/${n}.mp4`, poster: `media/ig2/${n}.webp` }));
{
  const tag = $('[data-sites-tag]');
  if (tag && SITES.length) tag.textContent = 'In the window: our websites for ' + SITES.map(s => s.name).join(' and ');
  const shot = $('[data-sites-shot]');
  SITES.forEach(s => {
    const d = document.createElement('div'); d.className = 'frame tall';
    d.innerHTML = `<video muted loop playsinline preload="none" poster="${s.poster}" data-src="${s.src}" aria-label="${s.name} website"></video>`;
    shot.appendChild(d);
  });
}
const paintStill = () => $$('canvas.answer').forEach(c => paintAnswer(c.getContext('2d'), 1, { W: c.width, H: c.height }));

// ---------- clips load and play only while on screen ----------
const playIO = new IntersectionObserver(es => es.forEach(e => {
  const v = e.target;
  if (e.isIntersecting) { if (!v.getAttribute('src')) v.src = v.dataset.src; v.play().catch(() => {}); } else v.pause();
}), { threshold: .2 });
$$('.showcase video').forEach(v => playIO.observe(v));
const plainVideos = () => $$('.shot video').forEach(v => playIO.observe(v));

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
const audit = $('#audit');
new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { loadTally(); o.disconnect(); } }, { rootMargin: '0px 0px 1800px 0px' }).observe(audit);
$$('a[href="#audit"]').forEach(a => a.addEventListener('click', loadTally));

// ---------- scroll -> progress -> captions ----------
const filmEl = $('#film'), nav = $('#nav'), gl = $('#gl'), stage = $('.stage');
let top = 0, len = 1, target = 0, p = 0, last = performance.now();
function measure() { top = filmEl.offsetTop; len = Math.max(1, filmEl.offsetHeight - innerHeight); }
const beats = $$('[data-in]').map(el => ({ el, a: +el.dataset.in, b: +el.dataset.out }));
function captions(p) {
  for (const k of beats) {
    // anything that starts at 0 is fully on at rest (no fade-in on the first frame)
    const o = (k.a <= 0 ? 1 : ss(k.a, k.a + .014, p)) * (1 - ss(k.b - .014, k.b, p));
    k.el.style.opacity = o.toFixed(3);
    k.el.style.visibility = o > .01 ? 'visible' : 'hidden';
    k.el.style.pointerEvents = o > .5 ? 'auto' : 'none';
    if (k.a > 0) k.el.style.transform = `translateY(${((1 - o) * 16).toFixed(1)}px)`;
  }
  // the reading shade follows the copy: left for the opening, bottom for the beats
  stage.style.setProperty('--b', ss(.05, .1, p).toFixed(3));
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
  const ab = audit.getBoundingClientRect();
  nav.classList.toggle('light', ab.bottom < 68);
  nav.classList.toggle('solid', ab.top < 68 && ab.bottom >= 68);
  const show = ab.top > 0;
  film && film.setVisible(show);
  guide(now, show);
}

// ---------- scroll guide: shows at the start and whenever the visitor stops mid-story ----------
const cue = $('.cue'), cueT = $('.cue-t'), prog = $('.prog');
const touch = matchMedia('(pointer:coarse)').matches;
const STOPS = [0, .14, .38, .60, .85];   // where each part of the story starts
let lastMove = performance.now();
addEventListener('scroll', () => { lastMove = performance.now(); }, { passive: true });
function guide(now, show) {
  prog.style.setProperty('--p', p.toFixed(4));
  const start = p < .02;
  const idle = now - lastMove > (start ? 700 : 2000);
  const inStory = show && p < .84 && audit.getBoundingClientRect().top > innerHeight * .6;
  cue.classList.toggle('on', inStory && idle);
  const label = start ? (touch ? 'Swipe up to start the story' : 'Scroll down')
    : p > .78 ? (touch ? 'Swipe up for your free audit' : 'Keep scrolling')
    : (touch ? 'Swipe up to keep watching' : 'Keep scrolling');
  if (cueT.textContent !== label) cueT.textContent = label;
}
cue.addEventListener('click', () => {
  const next = STOPS.find(s => s > p + .01);
  const y = next === undefined ? audit.offsetTop : top + (next + .04) * len;
  scrollTo({ top: y, behavior: 'smooth' });
  lastMove = performance.now();
});

function toPlain() {
  dead = true; FILM = false;
  if (film) film.stop();
  root.classList.replace('film', 'plain'); gl.remove();
  beats.forEach(k => k.el.removeAttribute('style'));
  paintStill(); plainVideos();
}

if (FILM) {
  measure(); addEventListener('resize', measure);
  window.__setP = v => { measure(); p = target = cl(v); scrollTo(0, top + v * len); };
  window.__p = () => p;
  requestAnimationFrame(tick);
  const jump = qs.get('p'); if (jump !== null) { measure(); scrollTo(0, top + (+jump) * len); p = target = +jump; }
  // three.js loads after first paint, when the main thread is quiet
  const go = async () => {
    try {
      await Promise.all(['700 40px "Inter Tight"', '500 20px "Inter"', '400 20px "Inter"', '600 20px "Inter"'].map(f => document.fonts.load(f))).catch(() => {});
      const { startStreet } = await import('./street.js?v=20261204t');
      let first = true;
      film = startStreet({
        canvas: gl, getP: () => p, phone: touch, sites: SITES, reels: REELS, holder: $('.vids'),
        onFrame: () => {
          if (first) { first = false; gl.classList.add('live'); root.classList.add('gl-live'); setTimeout(() => { window.__ready = true; }, 900); }
        },
      });
      window.__film = film;
      // a GPU that can't hold the shot gets the plain page, if the visitor is still at the top
      let frames = 0, slow = 0, t1 = performance.now();
      const probe = now => { frames++; if (now - t1 > 60) slow++; t1 = now;
        if (frames < 45) requestAnimationFrame(probe);
        else if (slow > 22 && scrollY < innerHeight * .5 && !qs.has('film')) { toPlain(); location.hash = ''; window.__ready = true; } };
      requestAnimationFrame(probe);
    } catch (e) {
      console.warn('Street film unavailable; showing the plain page.', e && e.message);
      toPlain(); window.__ready = true;
    }
  };
  if (document.readyState === 'complete') setTimeout(go, 50); else addEventListener('load', () => setTimeout(go, 50));
} else {
  plainVideos();
  document.fonts.ready.then(() => { paintStill(); window.__ready = true; });
}
