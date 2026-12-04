// The cast as little figurines, sculpted after the model sheet: the bunny (the
// star) and the ginger polar bear here, the snowman, the cat and the teddy in
// globe-cast2.js. Each is built in its own units, height 1, feet at the origin,
// y up, facing her; the story's pose numbers turn heads, swing arms, droop ears.
import { COLORS } from './globe-config.js';
import { ell, curve, line, eye, at, carrot } from './globe-draw.js';
import { rgba } from './util.js';
import { makeFig, E, D, drawFig, node, ROOT, warm } from './globe-fig.js';

// where the paws are this frame, in world units, so the scene can put the carrot in them
export const HANDS = { bunny: null, bearL: null, bearR: null, cat: null };

// a knit roll around a neck: many long pieces laid along the ring, overlapping so it reads as one soft tube
export function roll(f, n, y, rx, rz, th, mat, count, bias) {
  const step = (Math.PI * (rx + rz)) / count;
  for (let k = 0; k < count; k++) {
    const a = (k / count) * Math.PI * 2;
    E(f, n, Math.sin(a) * rx, y, Math.cos(a) * rz, step * 2.1, th * 0.85, th, typeof mat === 'function' ? mat(k) : mat, { yaw: a, bias });
  }
}

export const MAT = {
  bearFur: { base: '#E0874A', fuzz: 0.04, grain: 0.05, sheen: 0.55 },
  // a touch lighter where the light lands: the top of the muzzle, the chest, the tops of the paws
  bearMuzzle: { base: '#EC9D62', fuzz: 0.018, grain: 0.04, sheen: 0.45, rim: 0.4 },
  bearSole: { base: '#C26A3A', grain: 0.08 },
  bead: { base: '#1A1014', gloss: 1.2 },
  scarfG: { base: '#5E7A3E', knit: 3, grain: 0.08 },
  scarfGd: { base: '#4C6432', knit: 4, grain: 0.1 },
  bunFur: { base: '#F2E3CE', fuzz: 0.045, grain: 0.035, sheen: 0.55 },
  bunPink: { base: '#F0A2AA', grain: 0.04 },
  scarfR: { base: '#B8333A', knit: 3, grain: 0.08 },
  scarfRd: { base: '#9A2930', knit: 4, grain: 0.1 },
  carrot: { base: '#E9822F', grain: 0.12 },
};
const shadow = (g, x, y, rx, a) => ell(g, x, y, rx, rx * 0.16, 0, '#0A0A1A', a);
const scaled = (sx, sy) => ({ m: [sx, 0, 0, 0, sy, 0, 0, 0, sx], t: [0, 0, 0] });
const dmode = (m) => m === 'closed' || m === 'happy';

// a direction for an arm: outward by a (0 hangs down, PI/2 straight out), forward by f
function armDir(side, a, f) { return [side * Math.sin(a), -Math.cos(a), f]; }
// turn a node so its -y axis points along d
function aim(parent, x, y, z, d) {
  const n = Math.hypot(d[0], d[1], d[2]) || 1;
  const dx = d[0] / n, dy = d[1] / n, dz = d[2] / n;
  const roll = Math.asin(Math.max(-1, Math.min(1, dx)));
  const pitch = Math.atan2(-dz, -dy);
  return node(parent, x, y, z, 0, pitch, roll);
}

// ---- the bunny ----
// p: { x, y, h, hop, sq, tilt, face, lx, ly, eyes, droop, cheeks, carrot ('none'|'hold'|'mouth'), eat, chew, blush }
export function drawBunny(g, p) {
  const C = COLORS.bunny, K = COLORS.snowman;
  shadow(g, p.x, p.y, (0.3 / (1 + p.hop * 4)) * p.h, 0.28);
  const f = makeFig('globe', 'bunny');
  const sy = p.sq || 1, sx = 1 / Math.sqrt(sy);
  const root = node(scaled(sx, sy), 0, 0, 0, (p.face || 0) * 0.25, 0, -(p.tilt || 0));
  const fur = MAT.bunFur;
  // body, haunches, feet
  E(f, root, 0, 0.24, 0, 0.25, 0.23, 0.22, fur);
  for (const s of [-1, 1]) {
    E(f, root, s * 0.15, 0.1, 0.05, 0.12, 0.1, 0.13, fur, { bias: 0.02 });
    E(f, root, s * 0.1, 0.035, 0.17, 0.065, 0.035, 0.09, fur, { bias: 0.05, ao: 0.25 });
  }
  // scarf: a knit ring and a hanging end
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    E(f, root, Math.sin(a) * 0.17, 0.405 - Math.cos(a) * 0.012, Math.cos(a) * 0.155, 0.08, 0.06, 0.065, MAT.scarfR, { yaw: a, bias: 0.02 });
  }
  E(f, root, 0.1, 0.3, 0.19, 0.045, 0.085, 0.025, MAT.scarfRd, { roll: 0.2, bias: 0.06 });
  D(f, root, 0.115, 0.215, 0.2, (g2, x, y, h) => { for (const k of [0, 1, 2]) line(g2, [x - 0.02 * h + k * 0.018 * h, y, x - 0.022 * h + k * 0.018 * h, y + 0.03 * h], C.scarfDark, 0.009 * h); }, 0.08);
  // the head
  const ch = p.cheeks || 0;
  const head = node(root, (p.face || 0) * 0.02, 0.6, 0.02, (p.face || 0) * 0.35, -0.05 + (p.ly || 0) * -0.05, 0);
  E(f, head, 0, 0, 0, 0.235, 0.2, 0.2, fur, { ao: 0.3 });
  for (const s of [-1, 1]) E(f, head, s * (0.1 + ch * 0.02), -0.075 + Math.sin((p.chew || 0) * Math.PI * 2) * 0.008 * s, 0.11, 0.1 + ch * 0.04, 0.075 + ch * 0.03, 0.085, fur, { bias: 0.03 });
  E(f, head, 0, -0.045, 0.17, 0.055, 0.042, 0.045, fur, { bias: 0.05 });
  // ears, from the crown; one up, one floppy, both fall when she's sorry
  const droop = p.droop || 0, t = p.t || 0;
  const earL = -0.16 - Math.max(0, droop) * 2.25 + Math.min(0, droop) * 0.3 + Math.sin(t * 1.7) * 0.03;
  const earR = 0.55 + Math.max(0, droop) * 1.75 + Math.sin(t * 1.3 + 1) * 0.04;
  for (const [s, a, len] of [[-1, earL, 0.18], [1, earR, 0.17]]) {
    const en = node(head, s * 0.08, 0.15, -0.03, 0, -0.1, -a);
    E(f, en, 0, len, 0, 0.07, len + 0.015, 0.035, fur, { bias: -0.02 });
    E(f, en, 0, len, 0.028, 0.034, len * 0.75, 0.01, MAT.bunPink, { bias: 0.0 });
  }
  // eyes: big shiny beads, or shut
  const lx = p.lx || 0, ly = p.ly || 0;
  for (const s of [-1, 1]) {
    const ex = s * 0.085 + lx * 0.01, ey = 0.005 - ly * 0.008;
    if (dmode(p.eyes)) { D(f, head, s * 0.085, 0.005, 0.19, (g2, x, y, h) => eye(g2, x, y, 0.038 * h, p.eyes, C.eye, 0, 0)); continue; }
    E(f, head, ex, ey, 0.168, 0.04, 0.046, 0.026, MAT.bead, { bias: 0.06 });
    D(f, head, ex, ey, 0.19, (g2, x, y, h) => ell(g2, x + 0.011 * h, y - 0.015 * h, 0.011 * h, 0.013 * h, 0, '#F4ECE6', 0.95), 0.08);
    if (p.eyes === 'guilty') {
      // sorry brows: lifted at the middle, falling to the outside, like a puppy caught out
      D(f, head, ex, ey + 0.068, 0.185, (g2, x, y, h) => curve(g2, x - s * 0.026 * h, y - 0.012 * h, x, y - 0.006 * h, x + s * 0.03 * h, y + 0.006 * h, C.eye, 0.007 * h, 0.65), 0.09);
    }
  }
  for (const s of [-1, 1]) D(f, head, s * 0.15, -0.065, 0.16, (g2, x, y, h) => ell(g2, x, y, 0.045 * h, 0.026 * h, 0, C.cheek, 0.4 + (p.blush || 0) * 0.4), 0.04);
  D(f, head, 0, -0.03, 0.215, (g2, x, y, h) => ell(g2, x, y, 0.022 * h, 0.016 * h, 0, C.nose), 0.08);
  // paws and the carrot
  if (p.carrot === 'mouth') {
    const len = 0.05 + 0.15 * (1 - (p.eat || 0));
    D(f, head, 0, -0.085, 0.2, (g2, x, y, h) => { const a = -1.72, k = 1.25; at(g2, x - Math.cos(a) * len * k * h, y - Math.sin(a) * len * k * h, k * h, 1, a, () => carrot(g2, len, K, false)); }, 0.12);
    for (const s of [-1, 1]) E(f, root, s * 0.05, 0.485 - len * 0.69, 0.24, 0.05, 0.045, 0.05, fur, { bias: 0.2 });
  } else {
    if (p.carrot === 'hold') {
      const d = (p.face || 0) >= 0 ? 1 : -1;
      // both paws held out in front, a carrot in them (the scene draws it, so it can travel)
      for (const s of [-1, 1]) E(f, root, s * 0.045 + d * 0.1, 0.34 + s * 0.01, 0.25, 0.05, 0.045, 0.05, fur, { bias: 0.1 });
      D(f, root, d * 0.1, 0.34, 0.3, (g2, x, y) => { HANDS.bunny = [x, y]; }, 0.1);
    } else for (const s of [-1, 1]) E(f, root, s * 0.07, 0.31, 0.18, 0.05, 0.045, 0.05, fur, { bias: 0.04 });
    // the little mouth
    D(f, head, 0, -0.085, 0.2, (g2, x, y, h) => { curve(g2, x - 0.028 * h, y + 0.002 * h, x - 0.014 * h, y + 0.016 * h, x, y, C.eye, 0.009 * h, 0.8); curve(g2, x, y, x + 0.014 * h, y + 0.016 * h, x + 0.028 * h, y + 0.002 * h, C.eye, 0.009 * h, 0.8); }, 0.09);
  }
  drawFig(g, f, p.x, p.y - p.hop * p.h, p.h);
}

// a little six point snowflake
export function flake(g, x, y, r, color) {
  for (let k = 0; k < 3; k++) {
    const a = k * Math.PI / 3;
    line(g, [x - Math.cos(a) * r, y - Math.sin(a) * r, x + Math.cos(a) * r, y + Math.sin(a) * r], color, r * 0.28);
  }
}

// ---- the ginger polar bear: the sheet's big soft seated bear, a polar bear's long head, a copper coat ----
// p: { x, y, h, mode ('sleep'|'sit'|'stand'), face, lx, eyes, armL, armR, walk, mouth, front, nod, lift, rise, hug }
function bearHead(f, head, p, C) {
  const fur = MAT.bearFur, n0 = f.items.length;
  // one long egg of a skull sloping straight into the muzzle: no step at the brow, a slight Roman nose
  E(f, head, 0, 0.025, 0.0, 0.17, 0.15, 0.22, fur, { ao: 0.35, pitch: 0.1 });
  E(f, head, 0, -0.035, 0.17, 0.1, 0.088, 0.125, MAT.bearMuzzle, { bias: 0.03, pitch: 0.2 });
  E(f, head, 0, -0.078, 0.16, 0.08, 0.045, 0.1, MAT.bearMuzzle, { bias: 0.025, pitch: 0.12 });
  E(f, head, 0, -0.03, 0.285, 0.046, 0.034, 0.03, MAT.bead, { bias: 0.08 });
  D(f, head, -0.015, -0.02, 0.305, (g, x, y, h) => ell(g, x, y, 0.01 * h, 0.006 * h, 0, '#D8B8A8', 0.6), 0.1);
  // small round ears, low and far back on the skull
  for (const s of [-1, 1]) E(f, head, s * 0.12, 0.135, -0.1, 0.044, 0.04, 0.028, fur, { bias: -0.03 });
  // small dark eyes where the muzzle meets the skull
  for (const s of [-1, 1]) {
    // turned away, the far eye sits behind the muzzle: leave it out rather than let it float on the brow
    if (Math.abs(p.yaw || 0) > 0.35 && s * Math.sin(p.yaw) > 0) continue;
    const ex = s * 0.078 + (p.lx || 0) * 0.008, ey = 0.065, ez = 0.18;
    if (dmode(p.eyes)) { D(f, head, s * 0.078, ey, ez + 0.02, (g, x, y, h) => eye(g, x, y, 0.024 * h, p.eyes, C.eye, 0, 0), 0.06); continue; }
    E(f, head, ex, ey, ez, 0.025, 0.028, 0.017, MAT.bead, { bias: 0.06 });
    D(f, head, ex, ey, ez + 0.02, (g, x, y, h) => ell(g, x + 0.007 * h, y - 0.009 * h, 0.007 * h, 0.008 * h, 0, '#F4E6DA', 0.9), 0.08);
    if (p.eyes === 'half') E(f, head, ex, ey + 0.017, ez + 0.006, 0.033, 0.017, 0.014, fur, { bias: 0.07 });
  }
  for (const s of [-1, 1]) D(f, head, s * 0.11, -0.03, 0.17, (g, x, y, h) => ell(g, x, y, 0.028 * h, 0.015 * h, 0, '#E8848E', 0.18), 0.04);
  D(f, head, 0, -0.095, 0.25, (g, x, y, h) => {
    if (p.mouth === 'sigh') { ell(g, x, y + 0.01 * h, 0.013 * h, 0.01 * h, 0, C.nose); return; }
    if (p.mouth === 'none') return;
    line(g, [x, y - 0.025 * h, x, y - 0.004 * h], C.nose, 0.007 * h);
    curve(g, x - 0.032 * h, y - 0.008 * h, x - 0.016 * h, y + 0.01 * h, x, y - 0.004 * h, C.nose, 0.007 * h);
    curve(g, x, y - 0.004 * h, x + 0.016 * h, y + 0.01 * h, x + 0.032 * h, y - 0.008 * h, C.nose, 0.007 * h);
  }, 0.1);
  // the whole head sits in front of the scarf and shoulders
  for (let i = n0; i < f.items.length; i++) f.items[i].bias += 0.3;
}

function bearScarf(f, n, y, rx, rz, C, front) {
  roll(f, n, y, rx, rz, 0.075, MAT.scarfG, 40, 0.03);
  if (!front) return;
  // the hanging end with its fringe and the gold snowflake
  E(f, n, -0.12, y - 0.15, rz + 0.04, 0.075, 0.13, 0.025, MAT.scarfGd, { roll: -0.05, bias: 0.12 });
  E(f, n, -0.124, y - 0.27, rz + 0.045, 0.073, 0.1, 0.025, MAT.scarfGd, { roll: -0.03, bias: 0.125 });
  D(f, n, -0.124, y - 0.2, rz + 0.08, (g, x, yy, h) => flake(g, x, yy, 0.028 * h, C.flake), 0.2);
  D(f, n, -0.124, y - 0.36, rz + 0.08, (g, x, yy, h) => { for (const k of [-1.5, -0.5, 0.5, 1.5]) line(g, [x + k * 0.024 * h, yy, x + k * 0.025 * h, yy + 0.038 * h], C.scarfDark, 0.011 * h); }, 0.2);
}

export function drawBear(g, p) {
  const C = COLORS.bear;
  shadow(g, p.x, p.y, (p.mode === 'sleep' ? 0.58 : 0.44) * p.h, 0.3);
  const f = makeFig('globe', 'bear');
  const fur = MAT.bearFur, face = p.face || 0;
  if (p.mode === 'sleep') { sleepingBear(f, p, C); drawFig(g, f, p.x, p.y, p.h); return; }
  const stand = p.mode === 'stand', w = p.walk || 0;
  const rise = p.rise === undefined ? 1 : p.rise;
  const bob = stand ? Math.abs(Math.sin(w)) * 0.025 : 0;
  const root = node(ROOT, 0, 0, 0, face * 0.22 - 0.18, 0, -(p.tilt || 0));
  const lift = (s) => (stand ? Math.max(0, Math.sin(w + (s > 0 ? Math.PI : 0))) * 0.06 : 0);
  const up = stand ? 0.1 + bob : -0.12 * (1 - rise);
  // legs: big flat feet out in front when sitting; under him when standing
  for (const s of [-1, 1]) {
    if (stand) {
      E(f, root, s * 0.17, 0.25 + lift(s), 0.02, 0.15, 0.17, 0.16, fur);
      E(f, root, s * 0.18, 0.08 + lift(s), 0.08, 0.135, 0.085, 0.18, fur, { bias: 0.04, ao: 0.2 });
    } else {
      E(f, root, s * 0.25, 0.16, 0.12, 0.17, 0.15, 0.21, fur, { bias: 0.05 });
      const sole = node(root, s * 0.28, 0.1, 0.33, s * 0.22, 0, 0);
      E(f, sole, 0, 0, 0, 0.13, 0.11, 0.075, fur, { bias: 0.04, ao: 0.3 });
      E(f, sole, 0, -0.02, 0.06, 0.08, 0.062, 0.012, MAT.bearSole, { bias: 0.06 });
    }
  }
  // the body: a big soft pear, a heavy shoulder hump carrying a long neck forward
  const body = node(root, 0, up, 0, 0, (stand ? 0.05 : 0) + (p.front ? 0.16 : 0) + 0.45 * (1 - rise), 0);
  E(f, body, 0, 0.3, 0, 0.4, 0.32, 0.32, fur);
  E(f, body, 0, 0.34, 0.2, 0.25, 0.22, 0.14, MAT.bearMuzzle, { bias: 0.012 });
  E(f, body, 0, 0.56, 0.03, 0.32, 0.26, 0.27, fur, { bias: 0.01 });
  E(f, body, 0, 0.7, 0.02, 0.23, 0.15, 0.21, fur, { bias: 0.02 });
  E(f, body, 0, 0.8, 0.12, 0.15, 0.14, 0.18, fur, { bias: 0.025 });
  bearScarf(f, body, 0.72, 0.22, 0.2, C, true);
  // arms: thick and rounded, swinging outward by the story's angles
  const aL = p.armL || 0.25, aR = p.armR || 0.25;
  for (const [s, a] of [[-1, aL], [1, aR]]) {
    let d = armDir(s, a, 0.35);
    if (p.patting && s < 0) d = [-0.4, -0.9, 0.12];
    else if (p.front && s < 0) d = [-0.24, -0.8 - (a - 0.24) * 0.8, 0.42]; // the pat: forward and down onto her head
    if (p.hug && s < 0) { const k = p.hug; d = [d[0] * (1 - k) - 0.45 * k, d[1] * (1 - k) - 0.75 * k, d[2] * (1 - k) + 0.5 * k]; }
    const arm = aim(body, s * 0.27, 0.62, 0.06, d);
    const reach = s < 0 ? (p.patting ? 1.22 + (0.6 - a) * 0.15 : p.front ? 1.3 : 1) : (p.reachR || 1);
    E(f, arm, 0, -0.17 * reach, 0, 0.105, 0.21 * reach, 0.105, fur, { bias: 0.08, ao: 0.2 });
    E(f, arm, 0, -0.36 * reach, 0.025, 0.105, 0.085, 0.11, fur, { bias: 0.09 });
    E(f, arm, 0, -0.37 * reach, 0.07, 0.075, 0.05, 0.05, MAT.bearMuzzle, { bias: 0.095, nopick: true });
    D(f, arm, 0, -0.4 * reach, 0.1, (g2, X, Y) => { HANDS[s < 0 ? 'bearL' : 'bearR'] = [X, Y]; }, 0.15);
    if (s < 0) D(f, arm, 0, -0.04, 0.05, (g2, X, Y) => { HANDS.bearLs = [X, Y]; }, 0.15);
  }
  // never dead-on: a polar bear reads by its long head in three-quarter view
  const yaw = Math.tanh(face * 8 - 0.8) * 0.75;
  const head = node(body, face * 0.03, 0.92, 0.24, yaw, 0.2 + (p.nod || 0) - 0.3 * (1 - rise), 0);
  bearHead(f, head, { ...p, yaw }, C);
  drawFig(g, f, p.x, p.y, p.h);
}

// asleep on his front: the long back, the rump, the head resting on his paws in profile;
// waking, the head comes up first
function sleepingBear(f, p, C) {
  const br = 1 + Math.sin((p.t || 0) * 1.3) * 0.03 * (1 - (p.lift || 0));
  const fur = MAT.bearFur, lift = p.lift || 0;
  const root = node(ROOT, 0, 0, 0, 0, 0, 0);
  E(f, root, 0.06, 0.21, 0, 0.42, 0.22 * br, 0.28, fur);
  E(f, root, 0.32, 0.24 * br, -0.02, 0.24, 0.23 * br, 0.27, fur, { bias: 0.01 });
  E(f, root, 0.4, 0.08, 0.18, 0.17, 0.08, 0.13, fur, { bias: 0.05 });
  E(f, root, -0.18, 0.22 + lift * 0.03, 0.02, 0.21, 0.19 * br, 0.25, fur, { bias: 0.01 });
  for (const k of [0, 1]) E(f, root, -0.48 + k * 0.1, 0.05, 0.14 + k * 0.06, 0.15, 0.055, 0.11, fur, { bias: 0.06, ao: 0.2 });
  roll(f, node(root, -0.27, 0.24 + lift * 0.03, 0.04, 0, 0, 1.25), 0, 0.16, 0.15, 0.07, MAT.scarfG, 20, 0.04);
  const head = node(root, -0.44, 0.18 + lift * 0.12, 0.16, -1.0, 0.25 - lift * 0.35, 0.08);
  bearHead(f, head, { eyes: p.eyes === 'open' ? 'open' : 'closed', mouth: 'none', lx: lift * 0.6, yaw: -1.0 }, C);
}

// z's floating up from a sleeper
export function drawZs(g, x, y, s, t, a) {
  if (a <= 0.01) return;
  g.font = `600 ${s}px "Avenir Next", "Segoe UI", sans-serif`;
  for (let k = 0; k < 3; k++) {
    const ph = (t * 0.35 + k / 3) % 1;
    g.fillStyle = rgba('#E4DCF2', a * Math.sin(ph * Math.PI) * 0.75);
    g.save();
    g.translate(x + ph * s * 1.8 + Math.sin(ph * 6 + k) * s * 0.2, y - ph * s * 1.7);
    g.scale(0.6 + ph * 0.5, 0.6 + ph * 0.5);
    g.fillText('z', 0, 0);
    g.restore();
  }
}

export function warmCast() { warm(Object.values(MAT), 'globe'); }
