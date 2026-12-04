// Phone screen painter (2D canvas). Shared by the 3D film and the plain stacked page.
// Night-shift warm paper for app screens; the only colour on the page lives here.

export const SW = 600, SH = 1300;

export const TRADES = {
  medspa:  { label: 'Med spa',     q: 'med spa near me',            ask: "Who's the best med spa near Maricopa?",           noun: 'clinic' },
  braces:  { label: 'Braces',      q: 'braces for adults near me',  ask: 'Who does braces for adults near Chandler?',       noun: 'orthodontist' },
  roof:    { label: 'Roof leak',   q: 'roof leak repair near me',   ask: 'Who can fix a roof leak in Casa Grande fast?',    noun: 'roofer' },
  dentist: { label: 'Dentist',     q: 'emergency dentist near me',  ask: 'Which dentist near Maricopa takes new patients?', noun: 'dentist' },
  ac:      { label: 'AC repair',   q: 'ac repair near me',          ask: 'Who fixes AC the same day near Chandler?',        noun: 'AC company' },
  auto:    { label: 'Auto repair', q: 'auto repair near me',        ask: 'Who is an honest mechanic near Maricopa?',        noun: 'shop' },
};

const PAPER = '#f6f0e6', INK = '#16130f', MUTE = '#857b6d', LINE = '#e4dacb', ALERT = '#e5402b';
const F = (w, s, fam = 'Inter') => `${w} ${s}px ${fam === 'Inter' ? '"Inter", "Helvetica Neue", Arial, sans-serif' : fam === 'T' ? '"Inter Tight", "Helvetica Neue", Arial, sans-serif' : '"Instrument Serif", Georgia, serif'}`;
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };

function rr(c, x, y, w, h, r) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function wrap(c, text, x, y, maxW, lh, limitChars = Infinity) {
  const words = text.split(' '); let line = '', yy = y, used = 0;
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (c.measureText(test).width > maxW && line) { c.fillText(line, x, yy); line = w; yy += lh; } else line = test;
  }
  if (line) c.fillText(line, x, yy);
  return yy + lh;
}
function typed(text, t) { return text.slice(0, Math.round(cl(t) * text.length)); }

function statusBar(c, clock, dark) {
  const col = dark ? '#f2f2f2' : INK;
  c.fillStyle = col; c.font = F(600, 27, 'Inter'); c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  c.fillText(clock, 58, 66);
  // signal
  for (let i = 0; i < 4; i++) { rr(c, 452 + i * 11, 62 - (i + 1) * 5.5, 7, (i + 1) * 5.5, 2); c.fill(); }
  // battery
  c.strokeStyle = col; c.lineWidth = 2; rr(c, 504, 44, 42, 22, 6); c.stroke();
  rr(c, 508, 48, 26, 14, 3); c.fill(); rr(c, 548, 51, 4, 8, 2); c.fill();
  // camera cut-out
  c.fillStyle = '#000'; rr(c, 222, 30, 156, 46, 23); c.fill();
}
function examplePill(c, x, y, dark) {
  c.font = F(700, 17, 'Inter'); const w = c.measureText('EXAMPLE').width + 26;
  c.fillStyle = dark ? '#f6f0e6' : INK; rr(c, x - w, y, w, 32, 16); c.fill();
  c.fillStyle = dark ? INK : PAPER; c.textAlign = 'center'; c.fillText('EXAMPLE', x - w / 2, y + 22); c.textAlign = 'left';
}
function cover(c, v, x, y, w, h) {
  v = src(v); if (!v) return;
  const vw = v.videoWidth || v.naturalWidth || 1, vh = v.videoHeight || v.naturalHeight || 1;
  const s = Math.max(w / vw, h / vh), dw = vw * s, dh = vh * s;
  try { c.drawImage(v, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh); } catch (e) {}
}
function ready(v) { return v && ((v.readyState >= 2 && v.videoWidth) || (v.complete && v.naturalWidth)); }
// a video until its first frame arrives draws its still poster instead
function src(v) { return ready(v) ? v : (v && ready(v._poster) ? v._poster : null); }
function hasFrame(v) { return !!src(v); }

// ---------- scenes ----------
function lock(c, s) {
  const g = c.createLinearGradient(0, 0, 0, SH); g.addColorStop(0, '#1b1712'); g.addColorStop(1, '#060505');
  c.fillStyle = g; c.fillRect(0, 0, SW, SH);
  statusBar(c, '', true);
  c.fillStyle = '#efe6d8'; c.textAlign = 'center';
  c.font = F(500, 30, 'Inter'); c.fillText('Thursday', SW / 2, 230);
  c.font = F(600, 190, 'T'); c.fillText(s.clock, SW / 2, 420);
  if (s.missed) {
    const a = ss(0, .35, s.t);
    c.globalAlpha = a; const y = 520 + (1 - a) * 30;
    c.fillStyle = 'rgba(255,255,255,.13)'; rr(c, 34, y, SW - 68, 150, 34); c.fill();
    c.fillStyle = ALERT; c.beginPath(); c.arc(92, y + 75, 32, 0, Math.PI * 2); c.fill();
    // handset glyph
    c.save(); c.translate(92, y + 75); c.rotate(2.36); c.fillStyle = '#fff'; rr(c, -18, -6, 36, 12, 6); c.fill();
    c.fillRect(-18, -6, 9, 16); c.fillRect(9, -6, 9, 16); c.restore();
    c.textAlign = 'left'; c.fillStyle = '#fff'; c.font = F(700, 30, 'Inter'); c.fillText('Missed call', 144, y + 64);
    c.fillStyle = 'rgba(255,255,255,.7)'; c.font = F(400, 25, 'Inter'); c.fillText('New customer · ' + s.clock + ' PM', 144, y + 102);
    c.textAlign = 'right'; c.fillText('now', SW - 62, y + 64); c.globalAlpha = 1;
  }
  c.textAlign = 'left';
  c.fillStyle = 'rgba(255,255,255,.55)'; rr(c, 220, SH - 34, 160, 9, 5); c.fill();
}

function search(c, s) {
  const tr = s.trade, t = s.t;
  c.fillStyle = PAPER; c.fillRect(0, 0, SW, SH); statusBar(c, s.clock);
  // query field
  c.fillStyle = '#fff'; rr(c, 28, 104, SW - 56, 80, 40); c.fill(); c.strokeStyle = LINE; c.lineWidth = 2; c.stroke();
  c.strokeStyle = MUTE; c.lineWidth = 3.5; c.beginPath(); c.arc(76, 140, 13, 0, 7); c.stroke();
  c.beginPath(); c.moveTo(86, 150); c.lineTo(98, 162); c.stroke();
  const q = typed(tr.q, ss(0, .3, t));
  c.fillStyle = INK; c.font = F(500, 29, 'Inter'); c.fillText(q, 118, 154);
  if (t < .34 && (Math.floor(performance.now() / 450) % 2 === 0 || s.still)) { const w = c.measureText(q).width; c.fillRect(120 + w, 128, 3, 34); }
  const r = ss(.3, .45, t); if (s.still) {}
  c.globalAlpha = r;
  // tabs
  c.font = F(600, 22, 'Inter'); let x = 44; ['All', 'Maps', 'Images', 'Videos'].forEach((n, i) => {
    c.fillStyle = i ? MUTE : INK; c.fillText(n, x, 238); if (!i) c.fillRect(x, 250, c.measureText(n).width, 4); x += c.measureText(n).width + 38; });
  examplePill(c, SW - 34, 214);
  // map
  c.fillStyle = '#e9e0d2'; rr(c, 28, 280, SW - 56, 260, 26); c.fill();
  c.save(); rr(c, 28, 280, SW - 56, 260, 26); c.clip();
  c.strokeStyle = '#f7f1e7'; c.lineWidth = 14; [[0, 380, 600, 330], [140, 270, 230, 560], [0, 500, 600, 470], [400, 270, 470, 560]].forEach(l => { c.beginPath(); c.moveTo(l[0], l[1]); c.lineTo(l[2], l[3]); c.stroke(); });
  [[200, 370], [430, 430], [330, 500]].forEach((p, i) => { const a = ss(.42 + i * .05, .5 + i * .05, t); c.globalAlpha = r * a;
    c.fillStyle = i === 2 ? '#b9ae9e' : INK; c.beginPath(); c.arc(p[0], p[1] - 20 * a, 15, 0, 7); c.fill(); c.globalAlpha = r; });
  c.restore();
  // results
  const other = 'Another ' + tr.noun, across = 'A ' + tr.noun + ' across town';
  const rows = [[other, '4.9', '318', 'Open · Closes 9 PM · 2.1 mi'], [across, '4.7', '126', 'Open · Closes 10 PM · 4.8 mi']];
  rows.forEach((row, i) => {
    const y = 580 + i * 200, a = ss(.5 + i * .07, .62 + i * .07, t); c.globalAlpha = r * a;
    c.fillStyle = INK; c.font = F(700, 31, 'T'); c.fillText(row[0], 44, y + 40);
    c.fillStyle = '#1f1b16'; c.font = F(500, 23, 'Inter'); c.fillText(row[1] + ' ★★★★★ (' + row[2] + ')', 44, y + 80);
    c.fillStyle = MUTE; c.fillText(row[3], 44, y + 116);
    [['Call', 44], ['Website', 150], ['Directions', 296]].forEach(b => { c.font = F(600, 21, 'Inter'); const w = c.measureText(b[0]).width + 40;
      c.strokeStyle = '#cfc4b3'; c.lineWidth = 2; rr(c, b[1], y + 136, w, 44, 22); c.stroke(); c.fillStyle = INK; c.fillText(b[0], b[1] + 20, y + 165); });
    c.fillStyle = LINE; c.fillRect(44, y + 196, SW - 88, 2);
  });
  const a3 = ss(.68, .8, t); c.globalAlpha = r * a3;
  c.fillStyle = '#b1a796'; c.font = F(700, 31, 'T'); c.fillText('Your business', 44, 1022);
  c.font = F(500, 23, 'Inter'); c.fillText('Further down the list', 44, 1062);
  c.globalAlpha = 1;
}

function ai(c, s) {
  const tr = s.trade, t = s.t, other = 'Another ' + tr.noun;
  c.fillStyle = PAPER; c.fillRect(0, 0, SW, SH); statusBar(c, s.clock);
  c.fillStyle = INK; c.font = F(700, 30, 'T'); c.fillText('AI answer', 44, 152); examplePill(c, SW - 34, 126);
  c.fillStyle = LINE; c.fillRect(44, 184, SW - 88, 2);
  // question bubble
  c.font = F(500, 27, 'Inter'); const qa = ss(0, .12, t); c.globalAlpha = qa;
  const lines = []; { let line = ''; tr.ask.split(' ').forEach(w => { const tt = line ? line + ' ' + w : w; if (c.measureText(tt).width > 380 && line) { lines.push(line); line = w; } else line = tt; }); lines.push(line); }
  const bw = Math.max(...lines.map(l => c.measureText(l).width)) + 52, bh = lines.length * 38 + 34;
  c.fillStyle = INK; rr(c, SW - 44 - bw, 226, bw, bh, 30); c.fill(); c.fillStyle = PAPER;
  lines.forEach((l, i) => c.fillText(l, SW - 44 - bw + 26, 226 + 48 + i * 38)); c.globalAlpha = 1;
  // answer, typed out
  const y0 = 226 + bh + 70, body = ss(.12, .55, t);
  const p1a = 'People nearby often go with ', p1b = other, p1c = '. Their website lists every service with prices, their hours are clear, and they have hundreds of recent reviews.';
  const p2 = 'You could also try ' + 'a ' + tr.noun + ' across town. Fewer reviews, but open late.';
  const full = p1a + p1b + p1c + ' ' + p2, n = Math.round(body * full.length);
  // draw with the named business in bold
  c.font = F(400, 30, 'Inter'); c.fillStyle = INK;
  let x = 44, y = y0; const maxX = SW - 44, lh = 45; let k = 0;
  const words = []; (p1a + '\u0001' + p1b + '\u0002' + p1c + ' \n' + p2).split(/(\s+)/).forEach(w => words.push(w));
  let bold = false;
  for (const raw of words) {
    if (k >= n) break;
    if (raw.includes('\n')) { x = 44; y += lh * 1.4; continue; }
    let w = raw; if (w.includes('\u0001')) { bold = true; w = w.replace('\u0001', ''); }
    const endBold = w.includes('\u0002'); w = w.replace('\u0002', '');
    const vis = w.slice(0, Math.max(0, n - k)); k += w.length;
    c.font = bold ? F(700, 30, 'Inter') : F(400, 30, 'Inter');
    const ww = c.measureText(w).width;
    if (x + ww > maxX && w.trim()) { x = 44; y += lh; }
    if (!(x === 44 && !w.trim())) { c.fillText(vis, x, y); x += c.measureText(w).width; }
    if (endBold) bold = false;
  }
  // the named business, as a card
  const ca = ss(.6, .72, t), cy = Math.max(y + 60, 800); c.globalAlpha = ca;
  c.fillStyle = '#fff'; rr(c, 28, cy, SW - 56, 190, 26); c.fill(); c.strokeStyle = LINE; c.lineWidth = 2; c.stroke();
  c.fillStyle = '#e9e0d2'; rr(c, 52, cy + 26, 110, 138, 18); c.fill();
  c.fillStyle = INK; c.font = F(700, 30, 'T'); c.fillText(other, 186, cy + 66);
  c.fillStyle = '#1f1b16'; c.font = F(500, 22, 'Inter'); c.fillText('4.9 ★★★★★ (318)', 186, cy + 104);
  c.fillStyle = MUTE; c.fillText('Open · Closes 9 PM', 186, cy + 136);
  // sources
  const sa = ss(.68, .8, t); c.globalAlpha = sa; c.font = F(600, 21, 'Inter');
  c.fillStyle = MUTE; c.fillText('Sources', 44, cy + 250); let sx = 44;
  ['Their website', 'Reviews', 'Map listing'].forEach(n2 => { const w = c.measureText(n2).width + 36; c.strokeStyle = '#cfc4b3'; c.lineWidth = 2; rr(c, sx, cy + 272, w, 46, 23); c.stroke(); c.fillStyle = INK; c.fillText(n2, sx + 18, cy + 302); sx += w + 12; });
  // follow-up field
  c.globalAlpha = ss(0, .1, t); c.fillStyle = '#fff'; rr(c, 28, SH - 150, SW - 56, 80, 40); c.fill(); c.strokeStyle = LINE; c.stroke();
  c.fillStyle = MUTE; c.font = F(400, 26, 'Inter'); c.fillText('Ask a follow-up', 66, SH - 100);
  c.globalAlpha = 1;
}

function reelChrome(c) {
  const g = c.createLinearGradient(0, SH - 420, 0, SH); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.55)');
  c.fillStyle = g; c.fillRect(0, SH - 420, SW, 420);
  c.strokeStyle = '#fff'; c.lineWidth = 4; c.lineJoin = 'round';
  const x = SW - 62; let y = SH - 470;
  // heart
  c.beginPath(); c.moveTo(x, y + 14); c.bezierCurveTo(x - 30, y - 10, x - 22, y - 30, x, y - 14); c.bezierCurveTo(x + 22, y - 30, x + 30, y - 10, x, y + 14); c.stroke();
  // bubble
  y += 100; c.beginPath(); c.arc(x, y - 6, 20, .6, Math.PI * 2 + .2); c.lineTo(x + 20, y + 16); c.closePath(); c.stroke();
  // send
  y += 100; c.beginPath(); c.moveTo(x - 22, y - 18); c.lineTo(x + 22, y - 22); c.lineTo(x + 4, y + 20); c.lineTo(x - 2, y - 4); c.closePath(); c.stroke();
  c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.arc(64, SH - 150, 26, 0, 7); c.fill();
  c.fillStyle = 'rgba(255,255,255,.9)'; rr(c, 106, SH - 170, 170, 18, 9); c.fill(); rr(c, 106, SH - 140, 110, 14, 7); c.globalAlpha = .6; c.fill(); c.globalAlpha = 1;
}
function reel(c, s) {
  c.fillStyle = '#000'; c.fillRect(0, 0, SW, SH);
  const sw = s.swipe || 0;
  c.save(); c.translate(0, -sw * SH);
  if (hasFrame(s.video)) cover(c, s.video, 0, 0, SW, SH);
  c.translate(0, SH); if (sw > 0 && hasFrame(s.video2)) cover(c, s.video2, 0, 0, SW, SH);
  c.restore();
  const tg = c.createLinearGradient(0, 0, 0, 160); tg.addColorStop(0, 'rgba(0,0,0,.55)'); tg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = tg; c.fillRect(0, 0, SW, 160);
  reelChrome(c);
  const p = s.video && s.video.duration ? (s.video.currentTime / s.video.duration) : 0;
  c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(0, SH - 60, SW, 4); c.fillStyle = '#fff'; c.fillRect(0, SH - 60, SW * p, 4);
  statusBar(c, s.clock, true);
}

function site(c, s) {
  c.fillStyle = '#000'; c.fillRect(0, 0, SW, SH);
  if (hasFrame(s.video)) cover(c, s.video, 0, 150, SW, SH - 150);
  c.fillStyle = PAPER; c.fillRect(0, 0, SW, 150); statusBar(c, s.clock);
  c.fillStyle = '#e9e0d2'; rr(c, 28, 92, SW - 56, 46, 23); c.fill();
  c.strokeStyle = MUTE; c.lineWidth = 2.5; rr(c, 196, 108, 14, 12, 2); c.stroke(); c.beginPath(); c.arc(203, 108, 5, Math.PI, 0); c.stroke();
  c.fillStyle = '#b9ae9e'; rr(c, 222, 108, 170, 14, 7); c.fill();
}

function wide(c, s) {
  // drawn sideways: the phone itself turns a quarter turn so this reads upright
  c.fillStyle = '#000'; c.fillRect(0, 0, SW, SH);
  c.save(); c.translate(0, SH); c.rotate(-Math.PI / 2);
  if (hasFrame(s.video)) cover(c, s.video, 70, 0, SH - 140, SW);
  c.restore();
}

function call(c, s) {
  const g = c.createRadialGradient(SW / 2, 420, 40, SW / 2, 520, 900); g.addColorStop(0, '#2a2520'); g.addColorStop(1, '#070605');
  c.fillStyle = g; c.fillRect(0, 0, SW, SH); statusBar(c, s.clock, true);
  const end = ss(.6, .72, s.t);
  c.textAlign = 'center'; c.fillStyle = 'rgba(255,255,255,.6)'; c.font = F(500, 28, 'Inter');
  const dots = '.'.repeat(1 + Math.floor((s.still ? 2 : performance.now() / 400) % 3));
  c.fillText(end > .5 ? 'No answer' : 'calling' + dots, SW / 2, 300);
  c.fillStyle = '#fff'; c.font = F(600, 62, 'T'); c.fillText('Your business', SW / 2, 380);
  // keypad circles
  const labels = ['mute', 'keypad', 'audio', 'add', 'video', 'contacts'];
  labels.forEach((l, i) => { const x = 150 + (i % 3) * 150, y = 760 + Math.floor(i / 3) * 170;
    c.fillStyle = `rgba(255,255,255,${.14 - end * .08})`; c.beginPath(); c.arc(x, y, 52, 0, 7); c.fill();
    c.fillStyle = `rgba(255,255,255,${.6 - end * .35})`; c.font = F(500, 19, 'Inter'); c.fillText(l, x, y + 86); });
  c.globalAlpha = 1 - end * .6; c.fillStyle = ALERT; c.beginPath(); c.arc(SW / 2, 1130, 56, 0, 7); c.fill(); c.globalAlpha = 1;
  c.save(); c.translate(SW / 2, 1130); c.rotate(2.36); c.fillStyle = '#fff'; rr(c, -24, -8, 48, 16, 8); c.fill(); c.fillRect(-24, -8, 12, 20); c.fillRect(12, -8, 12, 20); c.restore();
  c.textAlign = 'left';
}

const SCENES = { lock, search, ai, reel, site, wide, call };

// state: {scene, t, clock, trade, video, video2, swipe, missed, still}
export function paint(c, a, b = null, x = 0) {
  c.save();
  if (!b || x <= 0) { SCENES[a.scene](c, a); c.restore(); return; }
  if (x >= 1) { SCENES[b.scene](c, b); c.restore(); return; }
  const e = x * x * (3 - 2 * x);
  c.save(); c.translate(-e * SW * .35, 0); SCENES[a.scene](c, a); c.restore();
  c.fillStyle = `rgba(0,0,0,${e * .5})`; c.fillRect(0, 0, SW, SH);
  c.save(); c.translate((1 - e) * SW, 0); c.beginPath(); c.rect(0, 0, SW, SH); c.clip(); SCENES[b.scene](c, b); c.restore();
  c.restore();
}
