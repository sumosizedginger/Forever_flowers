// The sunflowers. Each one is a stem, two leaves and a head. Asleep, the stem
// hooks over and the bud hangs down, gray. Awake, the stem stands, the head
// opens gold and turns to follow Lil Sun wherever she goes, the way young
// sunflowers really follow the sun across the sky.
import { FIELD, SIZE, COLORS } from './sun-config.js';
import { STAGES } from './sun-art.js';
import { lerp, clamp, clamp01, smooth, easeOutBack, mix } from './util.js';

export function buildField(L, rng) {
  // flowers are sized to the height on wide screens, so they never crowd the sky
  const { W, H } = L;
  const U = Math.min(L.U, H / 18);
  const flowers = [];
  const runtX = W * SIZE.runtX;
  const row = (cfg, back, mid) => {
    const gap = U * FIELD.spacingU * (back ? 1 : mid ? 1.3 : 1.12);
    const n = Math.max(4, Math.floor((W * 0.92) / gap));
    const x0 = (W - (n - 1) * gap) / 2 + (back ? 0 : mid ? gap * 0.25 : gap * 0.5);
    for (let i = 0; i < n; i++) {
      const x = x0 + i * gap + rng.range(-0.18, 0.18) * gap;
      const R = U * rng.range(cfg.rU[0], cfg.rU[1]), Ls = U * rng.range(cfg.hU[0], cfg.hU[1]);
      // every head stays on screen, leaning toward her or hanging asleep
      const m = R * 1.08 + Ls * 0.07;
      if (x < m || x > W - m) continue;
      // leave the hilltop clear for her to peek over, and room around the runt
      if (back && Math.abs(x - W / 2) < U * 1.25) continue;
      if (!back && !mid && Math.abs(x - runtX) < U * 1.3) continue;
      if (mid && Math.abs(x - runtX) < U * 1.0) continue;
      const by = H * cfg.y + rng.range(-0.01, 0.01) * H;
      flowers.push({
        x, by, back, mid: !!mid,
        Ls, R,
        // asleep, they hang toward the middle, never off the edge
        side: x < W / 2 ? 1 : -1,
        phase: rng.range(0, 6.28), hz: rng.range(0.5, 0.8), tilt: rng.range(-0.22, 0.22),
        b: 0, bv: 0, w: 0, hx: x, hy: by, rot: 0,
      });
    }
  };
  row(FIELD.backRow, true);
  row(FIELD.midRow, false, true);
  row(FIELD.frontRow, false);
  // waking order: from the middle outward, like warmth spreading
  const order = flowers.slice().sort((a, b) => Math.abs(a.x - W / 2) - Math.abs(b.x - W / 2) + (a.back ? -0.3 : 0.3) * U);
  order.forEach((f, i) => { f.order = i; });
  const runt = {
    x: runtX, by: H * FIELD.frontRow.y, back: false, runt: true,
    Ls: U * 2.15, R: U * SIZE.runtU, side: -1, phase: 1.3, hz: 0.7, droop: 1.45, tilt: 0,
    b: 0, bv: 0, w: 0, hx: runtX, hy: 0, rot: 0, order: flowers.length,
  };
  flowers.push(runt);
  const n = flowers.length - 1;
  return { flowers, runt, n, maxR: Math.max(...flowers.map((f) => f.R)) };
}

// Where the stem goes for a lean of theta (0 up, + to the right).
function stemPts(f, theta, sway) {
  const L = f.Ls;
  const s = Math.sin(theta), c = Math.cos(theta);
  const p1x = f.x + sway * 0.4, p1y = f.by - L * 0.5;
  const p2x = f.x + sway + s * L * 0.15, p2y = f.by - L * 0.85;
  const p3x = f.x + sway * 1.3 + s * L * 0.42, p3y = f.by - L * 0.62 - c * L * 0.42;
  return [f.x, f.by, p1x, p1y, p2x, p2y, p3x, p3y];
}

function bez(p, t) {
  const u = 1 - t;
  const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return [a * p[0] + b * p[2] + c * p[4] + d * p[6], a * p[1] + b * p[3] + c * p[5] + d * p[7]];
}

// Update every flower's pose for this moment; wakeOf(f) gives its 0..1 wakefulness.
export function poseField(field, T, sun, H, wakeOf, dt) {
  for (const f of field.flowers) {
    const w = wakeOf(f);
    f.w = w;
    // a tap's bounce: a spring on the head's tilt
    f.bv += (-140 * f.b - 7 * f.bv) * dt;
    f.b += f.bv * dt;
    const up = clamp01(w / 0.6);
    const open = clamp01((w - 0.4) / 0.6);
    f.open = open;
    const dx = sun.x - f.hx, dy = sun.y - f.hy;
    const lean = clamp(dx / (H * 0.45), -1, 1) * FIELD.lean;
    const theta = lerp(f.side * (f.droop || FIELD.droop), lean, easeOutBack(up, 1.2)) + Math.sin(T * f.hz + f.phase) * 0.035 * (0.3 + up) + f.b + (f.nod || 0);
    const sway = Math.sin(T * f.hz * 0.8 + f.phase) * f.Ls * 0.012;
    f.pts = stemPts(f, theta, sway);
    const p = f.pts;
    const tx = p[6] - p[4], ty = p[7] - p[5];
    const tang = Math.atan2(tx, -ty);
    const reach = f.R * (0.15 + 0.2 * open + 0.16 * (f.perk || 0));
    f.hx = p[6] + Math.sin(tang) * reach;
    f.hy = p[7] - Math.cos(tang) * reach;
    const d = Math.hypot(dx, dy) || 1;
    f.nx = dx / d; f.ny = dy / d;
    f.face = smooth((w - 0.5) / 0.5);
    f.rot = tang * (1 - open * 0.8) + f.nx * 0.14 * f.face + f.b * 0.6 + (f.tilt || 0) * open;
  }
}

function drawLeaf(ctx, dpr, art, x, y, ang, len, flip, c) {
  const k = len / art.leafLen;
  const lw = art.leafLen * 1.1 * k, lh = art.leafLen * 0.7 * k;
  const ca = Math.cos(ang), sa = Math.sin(ang), fl = flip ? -1 : 1;
  ctx.setTransform(dpr * ca, dpr * sa, -dpr * sa * fl, dpr * ca * fl, dpr * x, dpr * y);
  if (c < 1) { ctx.globalAlpha = 1; ctx.drawImage(art.leaf.sleep, -art.leafLen * 0.04 * k, -lh / 2, lw, lh); }
  if (c > 0) { ctx.globalAlpha = c; ctx.drawImage(art.leaf.awake, -art.leafLen * 0.04 * k, -lh / 2, lw, lh); }
  ctx.globalAlpha = 1;
}

function drawHead(ctx, dpr, art, f) {
  const c = smooth(f.w);
  const o = f.open;
  const sc = (f.R / art.R) * (1 + 0.08 * (f.perk || 0));
  const sx = (1 - 0.32 * Math.abs(f.nx) * f.face) * sc;
  const sy = (1 - 0.3 * Math.max(0, -f.ny) * f.face) * sc;
  const ca = Math.cos(f.rot), sa = Math.sin(f.rot);
  ctx.setTransform(dpr * ca * sx, dpr * sa * sx, -dpr * sa * sy, dpr * ca * sy, dpr * f.hx, dpr * f.hy);
  const S = art.R * 2.6;
  const at = o * (STAGES.length - 1);
  const i0 = Math.floor(at), i1 = Math.min(STAGES.length - 1, i0 + 1), fr = at - i0;
  const put = (set, a) => {
    if (a <= 0.004) return;
    if (fr < 0.02 || i0 === i1) { ctx.globalAlpha = a; ctx.drawImage(set[i0], -S / 2, -S / 2, S, S); return; }
    ctx.globalAlpha = a; ctx.drawImage(set[i0], -S / 2, -S / 2, S, S);
    ctx.globalAlpha = a * fr; ctx.drawImage(set[i1], -S / 2, -S / 2, S, S);
  };
  if (c < 0.996) put(art.heads.sleep, 1);
  put(art.heads.awake, c);
  if (o > 0.15) {
    // the dark middle, slid toward her so the head reads as turned
    const dk = (0.45 + 0.55 * o);
    const DS = art.R * 0.36 * 2.2 * dk;
    const ox = (f.nx * 0.2 * f.face) * art.R, oy = (f.ny * 0.17 * f.face) * art.R;
    const a = smooth((o - 0.15) / 0.3);
    if (c < 0.996) { ctx.globalAlpha = a; ctx.drawImage(art.disc.sleep, ox - DS / 2, oy - DS / 2, DS, DS); }
    ctx.globalAlpha = a * c;
    ctx.drawImage(art.disc.awake, ox - DS / 2, oy - DS / 2, DS, DS);
  }
  ctx.globalAlpha = 1;
}

export function drawFlower(ctx, dpr, art, f) {
  const c = smooth(f.w);
  const p = f.pts;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.strokeStyle = mix(COLORS.stemSleep, COLORS.stem, c);
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(2, f.R * 0.17);
  ctx.beginPath();
  ctx.moveTo(p[0], p[1]);
  ctx.bezierCurveTo(p[2], p[3], p[4], p[5], p[6], p[7]);
  ctx.stroke();
  const up = clamp01(f.w / 0.6);
  for (const [t, sd] of [[0.3, -f.side || -1], [0.5, f.side || 1]]) {
    const [lx, ly] = bez(p, t);
    const ang = sd > 0 ? lerp(0.7, -0.45, up) : lerp(Math.PI - 0.7, Math.PI + 0.45, up);
    drawLeaf(ctx, dpr, art, lx, ly, ang, f.R * 1.15, sd < 0, c);
  }
  drawHead(ctx, dpr, art, f);
}

export function headBox(f) {
  const r = f.R * (0.55 + 0.5 * f.open);
  return { x0: f.hx - r, y0: f.hy - r, x1: f.hx + r, y1: f.hy + r, back: f.back, runt: !!f.runt };
}

export function hitFlower(field, x, y) {
  let best = null, bd = Infinity;
  for (const f of field.flowers) {
    const d = Math.hypot(x - f.hx, y - f.hy);
    if (d < f.R * 1.15 && d < bd) { bd = d; best = f; }
  }
  return best;
}

export function bounce(f, dir) { f.bv += (dir || (Math.random() < 0.5 ? -1 : 1)) * 3.2; }
