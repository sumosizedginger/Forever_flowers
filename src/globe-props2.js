// The props inside the glass, made the same way as the cast so nothing looks
// pasted on: a bottle-brush tree (the stacked bristle kind real snow globes
// hold) with glass bulbs, and presents as little shaded boxes.
import { COLORS, MANTEL } from './globe-config.js';
const MANTEL_Y = MANTEL + 0.2;
import { ell, circ, line, at, carrot, roundRect } from './globe-draw.js';
import { makeFig, E, drawFig, node, ROOT, warm, viewOf, pickEll } from './globe-fig.js';
import { NOSE } from './globe-cast2.js';
import { glowAt } from './globe-props.js';
import { rgba, mix } from './util.js';

const TC = COLORS.tree;
const MATP = {
  needles: { base: '#2E5A3A', fuzz: 0.075, grain: 0.22, sheen: 0.3 },
  needlesHi: { base: '#3E7448', fuzz: 0.07, grain: 0.22, sheen: 0.35 },
  frost: { base: '#E6EBF6', fuzz: 0.11, grain: 0.06, sparkle: 0.006, wrap: 0.6 },
  trunk: { base: '#5A3A26', grain: 0.2 },
};
const BULB_ON = TC.lights.map((c) => ({ base: c, gloss: 1.1 }));
const BULB_OFF = TC.lights.map((c) => ({ base: mix(c, '#1E2A3A', 0.55), gloss: 1.1 }));

// the tree: six bristle tiers, a frosting of snow on each, a spiral of glass bulbs that light one by one
export function drawTree(g, x, y, h, t, lit, twinkle) {
  const f = makeFig('globe', 'tree');
  ell(g, x, y, 0.26 * h, 0.04 * h, 0, '#0A0A1A', 0.28);
  E(f, ROOT, 0, 0.07, 0, 0.045, 0.08, 0.045, MATP.trunk);
  const tiers = 6;
  for (let i = 0; i < tiers; i++) {
    const u = i / (tiers - 1), ty = 0.15 + u * 0.62, r = 0.29 * (1 - u * 0.78);
    E(f, ROOT, 0, ty, 0, r, 0.07, r, MATP.needles, { bias: i * 0.001 });
    E(f, ROOT, 0, ty + 0.045, 0, r * 0.72, 0.06, r * 0.72, MATP.needlesHi, { bias: i * 0.001 + 0.0005 });
    // snow lies unevenly: each tier gets its own drift, off to one side, tipped a little
    const k = i % 3, sd = i % 2 ? 1 : -1;
    E(f, ROOT, sd * r * (0.08 + k * 0.05), ty + 0.08 + k * 0.006, r * 0.22, r * (0.4 + k * 0.08), 0.02 + k * 0.004, r * (0.34 + (2 - k) * 0.05), MATP.frost, { bias: i * 0.001 + 0.03, nopick: true, roll: sd * (0.06 + k * 0.05), yaw: i * 0.9 });
  }
  E(f, ROOT, 0, 0.86, 0, 0.045, 0.08, 0.045, MATP.needlesHi);
  // bulbs on the front of the tiers, spiralling up
  const n = 13, glows = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1), ty = 0.14 + u * 0.64, r = 0.29 * (1 - u * 0.8);
    const a = Math.sin(u * 11 + 0.6) * 1.15;
    const bx = Math.sin(a) * r, bz = Math.cos(a) * r;
    const on = Math.min(1, Math.max(0, lit * n - i)) > 0.5;
    const k = i % TC.lights.length;
    E(f, ROOT, bx, ty, bz, 0.024, 0.026, 0.024, on ? BULB_ON[k] : BULB_OFF[k], { bias: 0.05, nopick: true });
    if (on) {
      const tw = 0.7 + 0.3 * Math.sin(t * (1.1 + (i % 3) * 0.4) + i * 1.7) + twinkle * 0.4 * Math.sin(t * 9 + i);
      const [vx, vy] = viewOf(ROOT, bx, ty, bz);
      glows.push([TC.lights[k], x + vx * h, y - vy * h, tw]);
    }
  }
  drawFig(g, f, x, y, h);
  for (const [c, gx, gy, tw] of glows) glowAt(g, c, gx, gy, 0.08, tw * 0.5);
  // the star on top, gold once the lights reach it
  const st = Math.min(1, Math.max(0, lit * 1.2 - 0.15));
  const [sx, sy] = viewOf(ROOT, 0, 0.95, 0);
  const X = x + sx * h, Y = y - sy * h, R = 0.075 * h;
  g.save(); g.translate(X, Y); g.rotate(Math.sin(t * 0.6) * 0.06);
  g.beginPath();
  for (let k = 0; k < 10; k++) { const r = k % 2 ? R * 0.45 : R, a = -Math.PI / 2 + k * Math.PI / 5; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  g.closePath();
  const gr = g.createLinearGradient(-R, -R, R, R);
  gr.addColorStop(0, st > 0.2 ? '#FFE7A3' : '#B8A070'); gr.addColorStop(1, st > 0.2 ? '#D9A93A' : '#7A6A48');
  g.fillStyle = gr; g.fill();
  g.restore();
  glowAt(g, TC.star, X, Y, 0.3 * h, st * 0.5);
  pickEll('tree', X, Y, R * 1.3, 0, 0, R * 1.3);
}

// ---- presents: a front, a lit top, a darker side, a ribbon crossing both, a bow ----
// open: 0..1 the lid swings back on its right hinge; rise: 0..1 a carrot comes up out of it
export function drawGift(g, s, open, rise, owner) {
  const C = COLORS.gifts[s.c];
  const w = s.w, h = s.h, d = w * 0.34, dx = d * 0.45, dy = d * 0.42;
  at(g, s.x, s.y, 1, 1, 0, () => {
    ell(g, dx * 0.5, 0, w * 0.68, 0.025, 0, '#0A0A1A', 0.3);
    // the side, in shadow
    g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2 + dx, -dy); g.lineTo(w / 2 + dx, -h - dy); g.lineTo(w / 2, -h); g.closePath();
    g.fillStyle = mix(C.box, '#141030', 0.45); g.fill();
    // the inside, dark, once the lid is up
    if (open > 0.05) { g.beginPath(); g.moveTo(-w / 2, -h); g.lineTo(w / 2, -h); g.lineTo(w / 2 + dx, -h - dy); g.lineTo(-w / 2 + dx, -h - dy); g.closePath(); g.fillStyle = rgba('#140C18', Math.min(1, open * 3)); g.fill(); }
    // the carrot, standing up out of the open box (only what is above the rim shows)
    if (rise > 0) at(g, dx * 0.5, -h - dy * 0.5 + 0.045 + (1 - rise) * 0.11, 0.66, 1, -Math.PI / 2, () => carrot(g, NOSE.len, COLORS.snowman, false));
    // the front, lit by the fire through the glass
    const fr = g.createLinearGradient(-w / 2, -h, w / 2, 0);
    fr.addColorStop(0, mix(C.box, '#FFE0C0', 0.12)); fr.addColorStop(1, mix(C.box, '#1A1030', 0.22));
    g.fillStyle = fr; g.fillRect(-w / 2, -h, w, h);
    g.fillStyle = C.ribbon; g.fillRect(-0.012, -h, 0.024, h);
    g.fillStyle = mix(C.ribbon, '#141030', 0.4);
    g.beginPath(); g.moveTo(w / 2, -h * 0.5 - 0.012); g.lineTo(w / 2 + dx, -h * 0.5 - dy - 0.012); g.lineTo(w / 2 + dx, -h * 0.5 - dy + 0.012); g.lineTo(w / 2, -h * 0.5 + 0.012); g.closePath(); g.fill();
    // the lid: a shallow cap hinged on the right; it swings up and over
    const lh = 0.035;
    at(g, w / 2 + 0.01, -h, 1, 1, open * 1.95, () => {
      const L = w + 0.02;
      g.beginPath(); g.moveTo(-L, 0); g.lineTo(0, 0); g.lineTo(dx, -dy); g.lineTo(dx, -dy - lh); g.lineTo(0, -lh); g.lineTo(-L, -lh); g.closePath();
      g.fillStyle = mix(C.dark, '#141030', 0.2); g.fill();
      g.fillStyle = C.dark; g.fillRect(-L, -lh, L, lh);
      g.beginPath(); g.moveTo(-L, -lh); g.lineTo(0, -lh); g.lineTo(dx, -lh - dy); g.lineTo(-L + dx, -lh - dy); g.closePath();
      g.fillStyle = mix(C.box, '#F0E8F0', 0.16); g.fill();
      g.fillStyle = C.ribbon; g.fillRect(-L / 2 - 0.012, -lh, 0.024, lh);
      g.beginPath(); g.moveTo(-L / 2 - 0.012, -lh); g.lineTo(-L / 2 + 0.012, -lh); g.lineTo(-L / 2 + 0.012 + dx, -lh - dy); g.lineTo(-L / 2 - 0.012 + dx, -lh - dy); g.closePath(); g.fill();
      // the bow: two loops, two tails, a knot
      const bx = -L / 2 + dx * 0.5, by = -lh - dy * 0.5;
      for (const k of [-1, 1]) {
        ell(g, bx + k * 0.03, by - 0.018, 0.032, 0.02, k * 0.45, mix(C.ribbon, '#141030', 0.25));
        ell(g, bx + k * 0.028, by - 0.022, 0.024, 0.013, k * 0.45, C.ribbon);
      }
      circ(g, bx, by - 0.012, 0.013, mix(C.ribbon, '#FFFFFF', 0.15));
    });
  });
  if (owner) pickEll(owner, s.x + dx * 0.4, s.y - h / 2 - 0.02, w * 0.62, 0, 0, h * 0.75);
}

export function warmProps() { warm([...Object.values(MATP), ...BULB_ON, ...BULB_OFF], 'globe'); }

// ---- two knitted stockings hung from the mantel on the right, lit from below by the fire ----
const STOCKINGS = [{ x: 0.76, c: '#A82A33', p: '#E8DCCB', len: 1 }, { x: 1.1, c: '#3E6A3E', p: '#B8333A', len: 0.92 }];
export function drawStockings(g, t, fire, poke) {
  for (const [i, s] of STOCKINGS.entries()) {
    // a slow sway; a tap sets it swinging
    const pk = poke && poke.i === i ? t - poke.t : 9;
    const sw = Math.sin(t * 0.9 + i * 2) * 0.025 + (pk < 3 ? Math.sin(pk * 7) * 0.22 * Math.exp(-pk * 1.6) : 0);
    const K = 1.35, sx = s.x + Math.sin(sw) * 0.25 * K;
    pickEll('stocking' + i, sx - 0.05 * K, MANTEL_Y + 0.26 * K * s.len, 0.15 * K, 0, 0, 0.24 * K * s.len);
    at(g, s.x, MANTEL_Y, 1.35, 1.35, sw, () => {
      const L = s.len;
      g.beginPath(); g.moveTo(-0.07, 0.1); g.lineTo(-0.07, 0.29 * L);
      g.quadraticCurveTo(-0.07, 0.31 * L, -0.11, 0.31 * L); g.lineTo(-0.13, 0.31 * L);
      g.quadraticCurveTo(-0.21, 0.31 * L, -0.21, 0.37 * L); g.quadraticCurveTo(-0.21, 0.43 * L, -0.12, 0.43 * L);
      g.lineTo(-0.01, 0.43 * L); g.quadraticCurveTo(0.07, 0.43 * L, 0.07, 0.34 * L); g.lineTo(0.07, 0.1); g.closePath();
      const gr = g.createLinearGradient(0.07, 0.1, -0.15, 0.45 * L);
      gr.addColorStop(0, mix(s.c, '#140C18', 0.35)); gr.addColorStop(1, mix(s.c, '#FFB070', 0.18 * fire));
      g.fillStyle = gr; g.fill();
      g.save(); g.clip();
      // knit rows, a contrast toe and heel
      g.strokeStyle = rgba('#000000', 0.12); g.lineWidth = 0.008;
      for (let y = 0.14; y < 0.43 * L; y += 0.035) { g.beginPath(); g.moveTo(-0.22, y); g.lineTo(0.08, y + 0.006); g.stroke(); }
      ell(g, -0.19, 0.38 * L, 0.06, 0.07, 0, s.p, 0.85);
      ell(g, 0.07, 0.38 * L, 0.05, 0.06, 0, s.p, 0.85);
      g.restore();
      // the fuzzy cuff and its loop
      line(g, [0, 0.0, 0, 0.04], '#D9C9A8', 0.008);
      const cg = g.createLinearGradient(0, 0.03, 0, 0.12);
      cg.addColorStop(0, '#EEEAF0'); cg.addColorStop(1, mix('#D8D2DA', '#FFB070', 0.15 * fire));
      roundRect(g, -0.095, 0.03, 0.19, 0.09, 0.03); g.fillStyle = cg; g.fill();
      for (let k = 0; k < 7; k++) circ(g, -0.08 + k * 0.027, 0.12, 0.014, '#E4DEE6', 0.9);
    });
  }
}
