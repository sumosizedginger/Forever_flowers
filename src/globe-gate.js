// Before the show: the dark room, the faint outline of the glass where the
// globe will be, a little snow drifting inside it, and a gold snowflake in a
// ring at its heart. The ring is a real button. Once everything is ready it
// sends out a slow ripple; her tap opens the globe, and the ripple becomes the
// scene fading up.
import { flake } from './globe-cast.js';
import { rgba } from './util.js';

export function drawGate(g, dpr, L, t, ready, fade) {
  const a = 1 - fade;
  if (a <= 0.003) return;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.globalAlpha = a;
  g.fillStyle = '#000000';
  g.fillRect(0, 0, L.W, L.H);
  const x = L.W / 2, y = L.oy, R = L.S;
  const br = 0.5 + 0.5 * Math.sin(t * Math.PI * 2 * 0.3);
  // a warm hint of firelight below, the glass catching it
  const fg = g.createRadialGradient(x, y + R * 1.2, 0, x, y + R * 1.2, R * 1.6);
  fg.addColorStop(0, rgba('#E8622A', 0.16)); fg.addColorStop(1, rgba('#E8622A', 0));
  g.fillStyle = fg; g.fillRect(x - R * 1.6, y - R * 0.4, R * 3.2, R * 3.2);
  // the glass, barely there: a deep blue inside, a thin rim, one curved highlight
  const inG = g.createRadialGradient(x, y - R * 0.2, 0, x, y, R);
  inG.addColorStop(0, rgba('#2A3A6E', 0.22)); inG.addColorStop(1, rgba('#1A2350', 0.1));
  g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.fillStyle = inG; g.fill();
  g.strokeStyle = rgba('#E8EEF8', 0.16); g.lineWidth = 1.2; g.stroke();
  g.beginPath(); g.arc(x, y, R * 0.9, -2.55, -1.75); g.strokeStyle = rgba('#E8EEF8', 0.12); g.lineWidth = R * 0.04; g.lineCap = 'round'; g.stroke();
  // a little snow drifting down inside it, forever
  g.fillStyle = rgba('#DCE3F0', 0.5);
  g.beginPath();
  for (let i = 0; i < 22; i++) {
    const u = ((i * 0.618 + t * (0.025 + (i % 4) * 0.008)) % 1);
    const px = x + Math.sin(i * 12.9898) * R * 0.75 + Math.sin(t * 0.7 + i) * R * 0.03, py = y - R * 0.85 + u * R * 1.6;
    if ((px - x) ** 2 + (py - y) ** 2 > R * R * 0.9) continue;
    const r = 1 + (i % 3) * 0.6;
    g.moveTo(px + r, py); g.arc(px, py, r, 0, Math.PI * 2);
  }
  g.fill();
  // the snowflake in its ring, breathing; once ready, a ripple goes out every few seconds
  const r = 15;
  const halo = r * (3.2 + br * 0.8);
  const hg = g.createRadialGradient(x, y, 0, x, y, halo);
  hg.addColorStop(0, rgba('#FFB36B', 0.3 + br * 0.15)); hg.addColorStop(1, rgba('#FFB36B', 0));
  g.fillStyle = hg; g.fillRect(x - halo, y - halo, halo * 2, halo * 2);
  if (ready) {
    const p = (t * 0.4) % 1;
    g.beginPath(); g.arc(x, y, 38 + p * R * 0.7, 0, Math.PI * 2);
    g.strokeStyle = rgba('#F2D38A', 0.35 * (1 - p)); g.lineWidth = 1.5; g.stroke();
  }
  if (fade > 0) {
    g.beginPath(); g.arc(x, y, 38 + fade * R * 1.4, 0, Math.PI * 2);
    g.strokeStyle = rgba('#F2D38A', 0.5); g.lineWidth = 2; g.stroke();
  }
  flake(g, x, y, r * (1 + br * 0.06), '#F2D38A');
  g.globalAlpha = 1;
}
