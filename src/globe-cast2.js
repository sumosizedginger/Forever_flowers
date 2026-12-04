// The rest of the cast as figurines: the snowman inside the glass, and the
// cat in the Santa hat and the teddy out on the mantel, lit by the fire.
import { COLORS } from './globe-config.js';
import { ell, circ, curve, line, eye, at, carrot } from './globe-draw.js';
import { makeFig, E, D, drawFig, node, ROOT, warm, tube, viewOf, pickEll } from './globe-fig.js';
import { roll, HANDS } from './globe-cast.js';

const MAT2 = {
  snow: { base: '#E6EBF6', grain: 0.05, sparkle: 0.004, wrap: 0.6, sheen: 0.2 },
  coal: { base: '#2B2526', gloss: 0.6, grain: 0.2 },
  stripeB: { base: '#6E8DB8', knit: 3, grain: 0.08 },
  stripeA: { base: '#EFE3CF', knit: 3, grain: 0.08 },
  catFur: { base: '#73665E', fuzz: 0.04, grain: 0.06, sheen: 0.45, tabby: '#4A3E37' },
  catPlain: { base: '#6E625A', fuzz: 0.04, grain: 0.12, sheen: 0.45 },
  catRing: { base: '#3A302A', fuzz: 0.04, grain: 0.12, sheen: 0.45 },
  catCream: { base: '#D6C8B8', fuzz: 0.045, grain: 0.08, sheen: 0.45 },
  catPink: { base: '#D98A8E', grain: 0.04 },
  catEye: { base: '#E8C340', gloss: 0.9 },
  hat: { base: '#B8333A', grain: 0.06, sheen: 0.35, fuzz: 0.012 },
  trim: { base: '#F2F0F6', fuzz: 0.08, grain: 0.1, sheen: 0.3, neutral: 0.8 },
  collar: { base: '#9E2B2F', grain: 0.05 },
  gold: { base: '#D9A93A', gloss: 1 },
  bead: { base: '#1A1014', gloss: 1.2 },
  teddy: { base: '#7A5236', fuzz: 0.045, grain: 0.08, sheen: 0.45 },
  teddyLight: { base: '#C49A70', fuzz: 0.035, grain: 0.12, sheen: 0.4 },
  bow: { base: '#B8333A', gloss: 0.35, grain: 0.04 },
};
const shadow = (g, x, y, rx, a) => ell(g, x, y, rx, rx * 0.16, 0, '#0A0A1A', a);
// a point on a sphere's front: angles across and up
const onBall = (r, sx, sy) => r * Math.sqrt(Math.max(0, 1 - sx * sx - sy * sy));

// ---- the snowman ----
// the nose carrot: one prop, the same length in every paw and on the face
export const NOSE = { len: 0.2, ang: Math.PI + 0.1 };
// where the nose's root sits on the face, in world units
export function noseAt(sn) {
  const root = node(ROOT, 0, 0, 0, -0.15, 0, 0);
  const [vx, vy] = viewOf(root, 0.005, 0.79 - 0.035, 0.13);
  return { x: sn.x + vx * sn.h, y: sn.y - vy * sn.h, s: sn.h };
}
// p: { x, y, h, nose, mood ('happy'|'sad'|'shock'|'neutral'), wob }
export function drawSnowman(g, p) {
  const C = COLORS.snowman;
  shadow(g, p.x, p.y, 0.3 * p.h, 0.28);
  const f = makeFig('globe', 'snowman');
  const root = node(ROOT, 0, 0, 0, -0.15, 0, -Math.sin((p.t || 0) * 9) * (p.wob || 0) * 0.08);
  const sad = p.mood === 'sad' || p.mood === 'shock';
  // stick arms, behind the middle ball
  for (const s of [-1, 1]) {
    const a = (sad ? -0.05 : 0.5) - (s < 0 ? (p.armDown || 0) * 1.0 : 0);
    D(f, root, s * 0.13, 0.52, -0.02, (g2, x, y, h) => at(g2, x, y, h, s, -a, () => { line(g2, [0, 0, 0.26, -0.06], C.stick, 0.022); line(g2, [0.19, -0.045, 0.24, -0.11], C.stick, 0.016); }), -0.2);
    // an invisible shape along each twig, so a tap on the arm counts
    E(f, root, s * 0.25, 0.52 + (sad ? 0.03 : 0.12), -0.02, 0.14, 0.05, 0.02, null, { roll: s * (sad ? 0.1 : 0.45), bias: -0.2 });
  }
  E(f, root, 0, 0.2, 0, 0.225, 0.21, 0.225, MAT2.snow);
  E(f, root, 0, 0.5, 0, 0.165, 0.16, 0.165, MAT2.snow, { ao: 0.25 });
  E(f, root, 0, 0.77, 0, 0.13, 0.125, 0.13, MAT2.snow, { ao: 0.25 });
  for (const k of [0, 1, 2]) { const yy = 0.58 - k * 0.08; E(f, root, 0, yy, onBall(0.165, 0, (yy - 0.5) / 0.165), 0.017, 0.017, 0.01, MAT2.coal, { bias: 0.03 }); }
  // the knit scarf, blue with cream stripes, and its hanging end
  roll(f, root, 0.655, 0.128, 0.128, 0.05, (k) => (k % 4 < 2 ? MAT2.stripeB : MAT2.stripeA), 24, 0.02);
  E(f, root, 0.085, 0.575, 0.14, 0.035, 0.075, 0.02, MAT2.stripeB, { roll: 0.15, bias: 0.06 });
  D(f, root, 0.088, 0.575, 0.165, (g2, x, y, h) => { line(g2, [x - 0.025 * h, y - 0.02 * h, x + 0.022 * h, y - 0.025 * h], C.stripeA, 0.016 * h); line(g2, [x - 0.025 * h, y + 0.025 * h, x + 0.022 * h, y + 0.02 * h], C.stripeA, 0.016 * h); }, 0.08);
  // the face
  const fy = 0.79;
  for (const s of [-1, 1]) {
    if (p.mood === 'happy') D(f, root, s * 0.05, fy, 0.12, (g2, x, y, h) => curve(g2, x - 0.022 * h, y + 0.005 * h, x, y - 0.03 * h, x + 0.022 * h, y + 0.005 * h, C.coal, 0.014 * h), 0.05);
    else E(f, root, s * 0.05, fy + 0.01, onBall(0.13, s * 0.38, 0.1) + 0.003, p.mood === 'shock' ? 0.022 : 0.018, p.mood === 'shock' ? 0.022 : 0.018, 0.01, MAT2.coal, { bias: 0.04 });
    if (sad) D(f, root, s * 0.05, fy + 0.05, 0.12, (g2, x, y, h) => line(g2, [x - s * 0.02 * h, y - 0.008 * h, x + s * 0.025 * h, y + 0.004 * h], C.coal, 0.01 * h), 0.06);
  }
  for (let k = 0; k < 5; k++) {
    const u = (k - 2) / 2;
    const yy = sad ? fy - 0.075 + (1 - u * u) * 0.02 : fy - 0.055 - (1 - u * u) * 0.02;
    E(f, root, u * 0.055, yy, onBall(0.13, u * 0.42, (yy - 0.77) / 0.13), 0.01, 0.01, 0.007, MAT2.coal, { bias: 0.04 });
  }
  // the nose points a little toward the middle of the globe, where the story is
  if (p.nose) D(f, root, 0.005, fy - 0.035, 0.13, (g2, x, y, h) => at(g2, x, y, h, 1, NOSE.ang, () => carrot(g2, NOSE.len, C, false)), 0.1);
  else D(f, root, 0.005, fy - 0.035, 0.13, (g2, x, y, h) => { circ(g2, x, y, 0.02 * h, C.shade); circ(g2, x + 0.003 * h, y + 0.002 * h, 0.011 * h, '#8E9AB8'); }, 0.05);
  if (p.mood === 'shock') D(f, root, 0, fy + 0.12, 0.1, (g2, x, y, h) => { for (const a of [-0.5, 0, 0.5]) line(g2, [x + Math.sin(a) * 0.17 * h, y - Math.cos(a) * 0.02 * h, x + Math.sin(a) * 0.22 * h, y - 0.05 * h - Math.cos(a) * 0.03 * h], C.coal, 0.012 * h, 0.7); }, 0.2);
  drawFig(g, f, p.x, p.y, p.h);
  // the carrot nose counts as the snowman, right out to its tip
  if (p.nose) { const N = noseAt(p), L = NOSE.len * N.s; pickEll('snowman', N.x + Math.cos(NOSE.ang) * L * 0.5, N.y + Math.sin(NOSE.ang) * L * 0.5, L * 0.62, 0, 0, L * 0.3); }
}

// ---- the cat in the Santa hat ----
// p: { x, y, h, eyes ('half'|'wide'|'closed'), paw (0..1 swat), wiggle, tail, look, sleep }
export function drawCat(g, p) {
  const C = COLORS.cat;
  shadow(g, p.x, p.y, 0.36 * p.h, 0.35);
  const f = makeFig('room', 'cat');
  const t = p.t || 0, wig = Math.sin(t * 22) * (p.wiggle || 0), crouch = (p.wiggle || 0) * 0.06;
  const fur = MAT2.catFur, cream = MAT2.catCream;
  // the tail curls around the left side and swishes
  const tw = p.tail || 0;
  const tp = [-0.2, 0.08, -0.4, 0.05, -0.43 + tw * 0.05, 0.3, -0.35 + tw * 0.07, 0.45 - tw * 0.04];
  const bz = (u, i) => { const v = 1 - u; return v * v * v * tp[i] + 3 * v * v * u * tp[i + 2] + 3 * v * u * u * tp[i + 4] + u * u * u * tp[i + 6]; };
  D(f, ROOT, tp[0], tp[1], -0.08, (g2, x, y, h) => {
    const v0 = viewOf(ROOT, tp[0], tp[1], -0.08), P = [];
    for (let k = 0; k <= 16; k++) { const u = k / 16, v = viewOf(ROOT, bz(u, 0), bz(u, 1), -0.08 + u * 0.05); P.push([x + (v[0] - v0[0]) * h, y - (v[1] - v0[1]) * h]); }
    const path = (i0, i1) => { g2.beginPath(); g2.moveTo(P[i0][0], P[i0][1]); for (let k = i0 + 1; k <= i1; k++) g2.lineTo(P[k][0], P[k][1]); };
    g2.lineCap = 'round'; g2.lineJoin = 'round';
    path(0, 16); g2.strokeStyle = '#2A1C16'; g2.lineWidth = 0.1 * h; g2.stroke();
    path(0, 16); g2.strokeStyle = '#6A4836'; g2.lineWidth = 0.082 * h; g2.stroke();
    g2.save(); g2.translate(0.012 * h, -0.008 * h); path(0, 15); g2.strokeStyle = 'rgba(222,150,100,0.28)'; g2.lineWidth = 0.045 * h; g2.stroke(); g2.restore();
    // rings, and the dark tip
    for (const k of [5, 9, 12]) { const [ax, ay] = P[k], [bx, by] = P[k + 1], dx = bx - ax, dy = by - ay, n = Math.hypot(dx, dy) || 1; line(g2, [ax - dy / n * 0.04 * h, ay + dx / n * 0.04 * h, ax + dy / n * 0.04 * h, ay - dx / n * 0.04 * h], C.stripe, 0.02 * h, 0.8); }
    path(14, 16); g2.strokeStyle = '#3A302A'; g2.lineWidth = 0.08 * h; g2.stroke();
    for (let k = 0; k <= 16; k += 2) pickEll('cat', P[k][0], P[k][1], 0.07 * h, 0, 0, 0.07 * h);
  }, -0.05);
  const root = node(ROOT, wig * 0.015, -crouch, 0, 0.22, 0, -(p.paw || 0) * 0.12);
  E(f, root, 0, 0.2, 0, 0.25, 0.21, 0.21, fur);
  E(f, root, 0, 0.41, 0.02, 0.19, 0.18, 0.16, fur, { bias: 0.01 });
  E(f, root, 0, 0.41, 0.135, 0.072, 0.1, 0.055, cream, { bias: 0.03, pitch: -0.25 });
  for (const s of [-1, 1]) E(f, root, s * 0.15, 0.1, 0.06, 0.11, 0.1, 0.13, fur, { bias: 0.02 });
  E(f, root, -0.075, 0.17, 0.14, 0.048, 0.15, 0.05, fur, { bias: 0.04 });
  E(f, root, -0.075, 0.035, 0.17, 0.055, 0.035, 0.07, cream, { bias: 0.05, ao: 0.2 });
  const sw = p.paw || 0;
  if (sw > 0.02) {
    // the paw reaches up and out to bat the glass
    const th = -0.3 - sw * 1.75;
    const d = [-Math.sin(th), -Math.cos(th), 0.2];
    const n = Math.hypot(...d);
    const arm = node(root, 0.13, 0.42, 0.08, 0, Math.atan2(-d[2] / n, -d[1] / n), Math.asin(d[0] / n));
    E(f, arm, 0, -0.11, 0, 0.06, 0.12, 0.06, fur, { bias: 0.1 });
    E(f, arm, 0, -0.245, 0, 0.066, 0.058, 0.06, cream, { bias: 0.11 });
    D(f, arm, 0, -0.275, 0.05, (g2, x, y, h) => { for (const k of [-1, 0, 1]) circ(g2, x + k * 0.028 * h, y, 0.012 * h, C.nose, 0.9); }, 0.13);
  } else { E(f, root, 0.075, 0.17, 0.14, 0.048, 0.15, 0.05, fur, { bias: 0.04 }); E(f, root, 0.075, 0.035, 0.17, 0.055, 0.035, 0.07, cream, { bias: 0.05, ao: 0.2 }); }
  // collar and bell
  E(f, root, 0, 0.53, 0.01, 0.168, 0.032, 0.148, MAT2.collar, { bias: 0.02 });
  E(f, root, 0, 0.5, 0.15, 0.03, 0.03, 0.03, MAT2.gold, { bias: 0.06 });
  D(f, root, 0, 0.495, 0.18, (g2, x, y, h) => line(g2, [x - 0.018 * h, y, x + 0.018 * h, y], '#7A5A22', 0.006 * h), 0.08);
  // head
  const head = node(root, (p.look || 0) * 0.03, 0.72, 0.03, (p.look || 0) * 0.2, 0.05, 0);
  E(f, head, 0, 0, 0, 0.235, 0.19, 0.18, MAT2.catPlain, { ao: 0.3 });
  D(f, head, 0, 0.1, 0.15, (g2, x, y, h) => { for (const k of [-1, 0, 1]) line(g2, [x + k * 0.04 * h, y - 0.03 * h, x + k * 0.032 * h, y + 0.03 * h], C.stripe, 0.016 * h, 0.75); }, 0.03);
  for (const s of [-1, 1]) E(f, head, s * 0.045, -0.07, 0.15, 0.058, 0.043, 0.045, cream, { bias: 0.04 });
  E(f, head, 0, -0.105, 0.12, 0.05, 0.035, 0.04, cream, { bias: 0.03 });
  D(f, head, 0, -0.035, 0.19, (g2, x, y, h) => { g2.beginPath(); g2.moveTo(x - 0.022 * h, y - 0.01 * h); g2.lineTo(x + 0.022 * h, y - 0.01 * h); g2.lineTo(x, y + 0.015 * h); g2.closePath(); g2.fillStyle = C.nose; g2.fill(); }, 0.08);
  D(f, head, 0, -0.08, 0.19, (g2, x, y, h) => {
    curve(g2, x - 0.045 * h, y - 0.004 * h, x - 0.022 * h, y + 0.03 * h, x, y, C.stripe, 0.009 * h);
    curve(g2, x, y, x + 0.022 * h, y + 0.03 * h, x + 0.045 * h, y - 0.004 * h, C.stripe, 0.009 * h);
    for (const s of [-1, 1]) for (const k of [0, 1]) line(g2, [x + s * 0.07 * h, y - 0.01 * h + k * 0.025 * h, x + s * 0.25 * h, y - 0.03 * h + k * 0.05 * h], C.belly, 0.006 * h, 0.6);
  }, 0.08);
  const em = p.sleep > 0.5 ? 'closed' : p.eyes;
  for (const s of [-1, 1]) {
    const ex = s * 0.085 + (p.look || 0) * 0.02;
    if (em === 'closed') { D(f, head, ex, 0.0, 0.17, (g2, x, y, h) => curve(g2, x - 0.04 * h, y, x, y + 0.025 * h, x + 0.04 * h, y, C.stripe, 0.014 * h), 0.06); continue; }
    E(f, head, ex, 0.0, 0.15, 0.046, 0.046, 0.022, MAT2.catEye, { bias: 0.05 });
    D(f, head, ex + (p.look || 0) * 0.012, 0.0, 0.172, (g2, x, y, h) => { ell(g2, x, y + 0.004 * h, 0.017 * h, 0.03 * h, 0, C.pupil); circ(g2, x - 0.012 * h, y - 0.012 * h, 0.007 * h, '#FFF4D8', 0.8); }, 0.07);
    // the sly heavy lid, lit like the rest of her fur
    if (em === 'half') {
      E(f, head, ex, 0.03, 0.16, 0.05, 0.018, 0.018, MAT2.catPlain, { bias: 0.09, roll: s * 0.1 });
      D(f, head, ex, 0.014, 0.18, (g2, x, y, h) => curve(g2, x - 0.045 * h, y + 0.002 * h, x, y - 0.006 * h, x + 0.045 * h, y + 0.004 * h, C.stripe, 0.008 * h, 0.85), 0.1);
    }
  }
  // one ear peeks out from under the hat on the globe side
  E(f, head, 0.16, 0.16, -0.03, 0.055, 0.085, 0.03, MAT2.catPlain, { roll: -0.4, bias: -0.04 });
  E(f, head, 0.157, 0.155, -0.008, 0.028, 0.055, 0.01, MAT2.catPink, { roll: -0.4, bias: -0.03 });
  E(f, head, -0.21, 0.05, 0.01, 0.05, 0.07, 0.028, MAT2.catPlain, { roll: 1.15, bias: 0.16 });
  E(f, head, -0.208, 0.05, 0.028, 0.026, 0.045, 0.01, MAT2.catPink, { roll: 1.15, bias: 0.165 });
  // the too-big Santa hat, flopped over to the side away from the globe
  const fl = Math.sin(t * 1.4) * 0.03 + wig * 0.02;
  const hat = node(head, 0, 0.1, -0.01, 0, -0.18, 0.05);
  E(f, hat, 0, 0, 0.01, 0.27, 0.07, 0.22, MAT2.trim, { bias: 0.2 });
  // the felt cone is one smooth surface: painted as a single shaded shape, lit by the fire from below
  D(f, head, 0, 0, 0, (g2, x, y, h) => {
    const X = (dx) => x - dx * h, Y = (dy) => y + dy * h;
    g2.beginPath();
    g2.moveTo(X(-0.2), Y(-0.11));
    g2.bezierCurveTo(X(-0.18), Y(-0.42), X(0.2), Y(-0.46), X(0.34), Y(-0.3 + fl));
    g2.bezierCurveTo(X(0.42), Y(-0.2 + fl), X(0.38), Y(-0.08 + fl), X(0.34), Y(0.0 + fl));
    g2.bezierCurveTo(X(0.28), Y(-0.16), X(0.24), Y(-0.16), X(0.2), Y(-0.11));
    g2.closePath();
    const gr = g2.createRadialGradient(X(-0.05), Y(-0.08), 0.02 * h, X(0.05), Y(-0.2), 0.42 * h);
    gr.addColorStop(0, '#D4464E'); gr.addColorStop(0.45, '#A82C33'); gr.addColorStop(1, '#5A141A');
    g2.fillStyle = gr; g2.fill();
    // a soft fold where it flops over
    g2.beginPath(); g2.moveTo(X(-0.02), Y(-0.36)); g2.quadraticCurveTo(X(0.16), Y(-0.4), X(0.3), Y(-0.24 + fl));
    g2.strokeStyle = 'rgba(70,14,20,0.45)'; g2.lineWidth = 0.014 * h; g2.lineCap = 'round'; g2.stroke();
    g2.beginPath(); g2.moveTo(X(-0.12), Y(-0.3)); g2.quadraticCurveTo(X(-0.05), Y(-0.38), X(0.06), Y(-0.39));
    g2.strokeStyle = 'rgba(255,170,150,0.25)'; g2.lineWidth = 0.02 * h; g2.stroke();
  }, 0.14);
  E(f, head, -0.34, -0.05 - fl, 0.02, 0.07, 0.07, 0.07, MAT2.trim, { bias: 0.25 });
  drawFig(g, f, p.x, p.y, p.h);
}

// ---- the teddy, slumped against the globe's base ----
export function drawTeddy(g, p) {
  const C = COLORS.teddy;
  shadow(g, p.x, p.y, 0.34 * p.h, 0.35);
  // a tight dark contact where he sits, so his feet rest on the mantel instead of floating
  ell(g, p.x - 0.03 * p.h, p.y - 0.004, 0.27 * p.h, 0.03 * p.h, 0, '#0A0610', 0.5);
  const f = makeFig('room', 'teddy');
  const lean = -0.1 - (p.slump || 0) * 0.26;
  const seat = node(ROOT, -0.05, 0, 0, -0.25, 0, -lean);
  const root = node(seat, 0.05, 0, 0, 0, 0, 0);
  const fur = MAT2.teddy, light = MAT2.teddyLight;
  for (const s of [-1, 1]) {
    E(f, root, s * 0.15, 0.08, 0.12, 0.1, 0.085, 0.15, fur, { bias: 0.04 });
    E(f, root, s * 0.17, 0.08, 0.26, 0.06, 0.06, 0.02, light, { bias: 0.08 });
  }
  E(f, root, 0, 0.3, 0, 0.23, 0.25, 0.2, fur);
  E(f, root, 0.01, 0.28, 0.15, 0.13, 0.14, 0.06, light, { bias: 0.03 });
  D(f, root, -0.045, 0.2, 0.2, (g2, x, y, h) => { g2.fillStyle = C.patch; g2.fillRect(x - 0.035 * h, y - 0.03 * h, 0.07 * h, 0.06 * h); line(g2, [x - 0.035 * h, y - 0.03 * h, x + 0.035 * h, y + 0.03 * h], C.shade, 0.008 * h); line(g2, [x + 0.035 * h, y - 0.03 * h, x - 0.035 * h, y + 0.03 * h], C.shade, 0.008 * h); }, 0.08);
  for (const s of [-1, 1]) E(f, root, s * 0.22, 0.33, 0.06, 0.07, 0.13, 0.07, fur, { roll: s * 0.5, bias: 0.05 });
  const head = node(root, 0, 0.66, 0.02, 0, 0.05, 0);
  for (const s of [-1, 1]) { E(f, head, s * 0.16, 0.15, -0.03, 0.07, 0.07, 0.045, fur, { bias: -0.02 }); E(f, head, s * 0.16, 0.15, 0.0, 0.036, 0.036, 0.012, light, { bias: -0.01 }); }
  E(f, head, 0, 0, 0, 0.21, 0.19, 0.18, fur, { ao: 0.3 });
  E(f, head, 0.01, -0.06, 0.14, 0.09, 0.065, 0.065, light, { bias: 0.04 });
  E(f, head, 0.01, -0.035, 0.2, 0.03, 0.022, 0.015, MAT2.bead, { bias: 0.07 });
  D(f, head, 0.01, -0.06, 0.205, (g2, x, y, h) => line(g2, [x, y - 0.008 * h, x, y + 0.02 * h], C.nose, 0.008 * h), 0.08);
  for (const s of [-1, 1]) E(f, head, s * 0.075, 0.03, 0.155, 0.022, 0.022, 0.012, MAT2.bead, { bias: 0.05 });
  for (const s of [-1, 1]) E(f, root, s * 0.065, 0.5, 0.16, 0.06, 0.04, 0.02, MAT2.bow, { roll: -s * 0.3, bias: 0.08 });
  E(f, root, 0, 0.5, 0.17, 0.025, 0.025, 0.02, MAT2.bow, { bias: 0.09 });
  drawFig(g, f, p.x, p.y, p.h);
}

const GLOBE2 = [MAT2.snow, MAT2.coal, MAT2.stripeA, MAT2.stripeB];
export function warmCast2() { warm(GLOBE2, 'globe'); warm(Object.values(MAT2).filter((m) => !GLOBE2.includes(m)), 'room'); }
