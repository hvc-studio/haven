// The passer-by's phone: an assistant answer that names a shop on the street.
// One painter for the live film (canvas texture) and the plain page (a still canvas).
// k runs 0..1: the question types in, the answer arrives, then the place card.
export const AW = 720, AH = 1480;
const Q = 'Best barber near me in Maricopa?';
const A = 'Saguaro Barber Co. on Main Street is a strong pick. They take walk-ins after 5, do fades and hot-towel shaves, and post their work every week.';

function wrap(c, s, x, y, mw, lh) {
  const words = s.split(' '); let line = '', n = 0;
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (c.measureText(t).width > mw && line) { c.fillText(line, x, y); line = w; y += lh; n++; } else line = t;
  }
  if (line) c.fillText(line, x, y);
  return n + 1;
}
const cl = (x) => Math.min(1, Math.max(0, x));

export function paintAnswer(c, k = 1, { W = AW, H = AH } = {}) {
  c.save();
  c.scale(W / AW, H / AH);
  c.fillStyle = '#0b0b0c'; c.fillRect(0, 0, AW, AH);
  c.textBaseline = 'alphabetic';
  // status bar
  c.fillStyle = '#8a8a8e'; c.font = '500 26px "Inter", sans-serif'; c.textAlign = 'center'; c.fillText('9:07', AW / 2, 62);
  c.textAlign = 'left';
  // the honest label: this answer is an illustration
  c.font = '600 22px "Inter", sans-serif';
  c.strokeStyle = '#5c5c60'; c.lineWidth = 2; c.beginPath(); c.roundRect(40, 96, 132, 40, 20); c.stroke();
  c.fillStyle = '#b9b7b2'; c.fillText('EXAMPLE', 58, 124);

  // question bubble, typed
  const qk = cl(k / .3), qs = Q.slice(0, Math.round(Q.length * qk));
  c.font = '500 36px "Inter", sans-serif';
  const qw = Math.min(AW - 120, c.measureText(Q).width + 60);
  if (qk > 0) {
    c.fillStyle = '#2a2a2e'; c.beginPath(); c.roundRect(AW - qw - 40, 170, qw, 120, 34); c.fill();
    c.fillStyle = '#f2f2f2'; wrap(c, qs + (qk < 1 ? '|' : ''), AW - qw - 10, 220, qw - 50, 44);
  }
  // answer, word by word
  const ak = cl((k - .34) / .36);
  if (ak > 0) {
    c.fillStyle = '#ffffff'; c.font = '600 30px "Inter", sans-serif'; c.fillText('Answer', 48, 370);
    const words = A.split(' '), shown = words.slice(0, Math.ceil(words.length * ak)).join(' ');
    c.fillStyle = '#e8e6e2'; c.font = '400 38px "Inter", sans-serif';
    wrap(c, shown, 48, 440, AW - 96, 54);
    // the shop's name is what the customer remembers
    c.fillStyle = '#ffb25c'; c.fillRect(48, 452, Math.min(1, ak * 3) * c.measureText('Saguaro Barber Co.').width, 4);
  }
  // place card
  const pk = cl((k - .72) / .2);
  if (pk > 0) {
    c.globalAlpha = pk;
    const y = 840 + (1 - pk) * 30;
    c.fillStyle = '#17171a'; c.beginPath(); c.roundRect(40, y, AW - 80, 300, 30); c.fill();
    c.fillStyle = '#ffb25c'; c.fillRect(40, y, 10, 300);
    c.fillStyle = '#fff'; c.font = '700 44px "Inter Tight", sans-serif'; c.fillText('Saguaro Barber Co.', 84, y + 80);
    c.fillStyle = '#a9a6a0'; c.font = '400 30px "Inter", sans-serif'; c.fillText('Main St · Maricopa, AZ', 84, y + 130); c.fillText('Open until 8 pm', 84, y + 175);
    c.fillStyle = '#3a3a3c'; c.beginPath(); c.roundRect(84, y + 210, 230, 64, 32); c.fill();
    c.fillStyle = '#e6e6e6'; c.font = '600 28px "Inter", sans-serif'; c.fillText('Directions', 120, y + 252);
    c.strokeStyle = '#3a3a3e'; c.lineWidth = 3; c.beginPath(); c.roundRect(334, y + 210, 200, 64, 32); c.stroke();
    c.fillStyle = '#fff'; c.fillText('Call', 400, y + 252);
    c.globalAlpha = 1;
  }
  // input bar
  c.fillStyle = '#1c1c20'; c.beginPath(); c.roundRect(40, AH - 150, AW - 80, 90, 45); c.fill();
  c.fillStyle = '#77777c'; c.font = '400 30px "Inter", sans-serif'; c.fillText('Ask anything', 84, AH - 95);
  c.restore();
}
