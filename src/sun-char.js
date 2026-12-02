// Lil Sun herself: a round body, eight gumdrop rays that act like arms, two dot
// eyes and pink cheeks. Everything is drawn in her own coordinates, so squash,
// stretch and tilt bend the whole of her at once. Poses blend ray by ray.
import { COLORS } from './sun-config.js';
import { glow } from './sprites.js';
import { lerp, clamp01, TAU } from './util.js';

const N = 8;
const BASE = Array.from({ length: N }, (_, i) => -Math.PI / 2 + (i * TAU) / N);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function ray(da = 0, len = 1, dist = 1) { return { da, len, dist, f: 0, fx: 0, fy: 0, frot: 0 }; }

// Two rays crossed in front of her tummy (pout) or tucked shyly (blush).
function crossed(rays, y, tilt, len) {
  for (const [i, s] of [[3, 1], [5, -1]]) {
    Object.assign(rays[i], { f: 1, fx: s * 0.2, fy: y, frot: s > 0 ? Math.PI - tilt : tilt, len });
  }
  return rays;
}

export function pose(name, k = {}) {
  switch (name) {
    case 'stretch':
      return BASE.map((a) => { const u = wrap(a + Math.PI / 2); return ray(-u * 0.32, 1.28 - Math.abs(u) * 0.12, 1.06); });
    case 'droop':
      return BASE.map((a) => ray(0.32 * Math.sin(Math.PI / 2 - a), 0.82, 0.96));
    case 'proud':
      return BASE.map((a) => ray(0, 1.22, 1.08));
    case 'pout':
      return crossed(BASE.map((a) => ray(0, 0.92, 1)), 0.56, 0.42, 0.95);
    case 'tuck':
      return BASE.map((a) => ray(0.18 * Math.sin(Math.PI / 2 - a), 0.78, 0.95));
    case 'boop': {
      const rays = BASE.map(() => ray(0, 0.95, 1));
      const i = 2;
      rays[i].da = wrap((k.at || 0) - BASE[i]);
      rays[i].len = k.reach || 1.9;
      rays[i].dist = 1.05;
      return rays;
    }
    case 'windup': {
      const rays = BASE.map(() => ray(0, 0.92, 0.98));
      rays[2].da = wrap((k.at || 0) - BASE[2]) * 0.5 - 0.3;
      rays[2].len = 0.7;
      return rays;
    }
    case 'wave': {
      const rays = BASE.map(() => ray(0, 1, 1));
      rays[1].da = Math.sin((k.t || 0) * 9) * 0.45 - 0.15;
      rays[1].len = 1.3;
      return rays;
    }
    case 'curious': {
      const rays = BASE.map(() => ray(0, 1, 1));
      rays[1].da = -0.25; rays[1].len = 1.25;
      return rays;
    }
    default:
      return BASE.map(() => ray());
  }
}

export function blendPose(A, B, t) {
  if (t <= 0) return A;
  if (t >= 1) return B;
  return A.map((a, i) => {
    const b = B[i];
    return { da: lerp(a.da, b.da, t), len: lerp(a.len, b.len, t), dist: lerp(a.dist, b.dist, t), f: lerp(a.f, b.f, t), fx: lerp(a.fx, b.fx, t), fy: lerp(a.fy, b.fy, t), frot: lerp(a.frot, b.frot, t) };
  });
}

function drawRay(ctx, art, R, i, r, wig, pink) {
  const a = BASE[i] + R.da + Math.sin(wig * 2.1 + i * 1.3) * 0.05;
  const len = R.len * (1 + Math.sin(wig * 2.7 + i) * 0.035);
  const d = r * 0.8 * R.dist;
  // where an ordinary ray sits, and where a crossed one sits
  const nx = Math.cos(a) * d, ny = Math.sin(a) * d;
  const fx = R.fx * r, fy = R.fy * r;
  const x = lerp(nx, fx, R.f), y = lerp(ny, fy, R.f);
  const rot = lerp(a, R.frot, R.f);
  const sp = art.ray;
  const sc = (r / art.r) * len;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const dw = sp.len * 1.2 * sc, dh = sp.wid * 1.2 * (r / art.r) * (0.92 + 0.08 * len);
  if (pink < 1) { ctx.globalAlpha = 1; ctx.drawImage(sp.c, -sp.len * 0.1 * sc, -dh / 2, dw, dh); }
  if (pink > 0) { ctx.globalAlpha = pink; ctx.drawImage(art.pink.c, -sp.len * 0.1 * sc, -dh / 2, dw, dh); ctx.globalAlpha = 1; }
  ctx.restore();
}

function eye(ctx, kind, x, y, er, blink, side) {
  const C = COLORS.face;
  ctx.fillStyle = C.eye;
  ctx.strokeStyle = C.eye;
  ctx.lineCap = 'round';
  ctx.lineWidth = er * 0.75;
  if (kind === 'happy') {
    // ^ ^ : eyes shut in a smile
    ctx.beginPath();
    ctx.arc(x, y + er * 0.6, er * 1.15, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  } else if (kind === 'sleep') {
    ctx.beginPath();
    ctx.arc(x, y - er * 0.5, er * 1.15, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  } else {
    const open = 1 - blink;
    if (open < 0.2) {
      ctx.beginPath();
      ctx.moveTo(x - er, y); ctx.lineTo(x + er, y);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.ellipse(x, y, er, er * (kind === 'wide' ? 1.25 : 1.1) * open, 0, 0, TAU);
      ctx.fill();
      // a tiny glint keeps her eyes alive
      ctx.fillStyle = 'rgba(255,240,220,0.85)';
      ctx.beginPath();
      ctx.arc(x - er * 0.32, y - er * 0.38 * open, er * 0.3, 0, TAU);
      ctx.fill();
      ctx.fillStyle = C.eye;
      if (kind === 'pout') {
        // a cross little lid, slanting down toward the middle
        ctx.lineWidth = er * 0.6;
        ctx.beginPath();
        ctx.moveTo(x - side * er * 1.3, y - er * 1.7);
        ctx.lineTo(x + side * er * 1.1, y - er * 1.05);
        ctx.stroke();
      }
    }
  }
}

// s: { x, y, r, sx, sy, rot, rays, wig, eye, blink, lx, ly, mouth, cheek, pink, cap, glow, warm }
export function drawSun(ctx, dpr, art, s, haloOnly) {
  const r = s.r;
  // the warm light around her: added light at night, a soft wash by day so a
  // bright sky never burns out to white
  if (s.glow > 0) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = s.add ? 'lighter' : 'source-over';
    const halo = glow(COLORS.sun.halo);
    const gr = r * (3.2 + s.glowSize * 2.2);
    ctx.globalAlpha = clamp01(s.glow);
    ctx.drawImage(halo, s.x - gr, s.y - gr, gr * 2, gr * 2);
    ctx.globalAlpha = clamp01(s.glow * 0.6);
    ctx.drawImage(halo, s.x - r * 1.7, s.y - r * 1.7, r * 3.4, r * 3.4);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
  if (haloOnly) return;
  ctx.setTransform(dpr, 0, 0, dpr, dpr * s.x, dpr * s.y);
  ctx.rotate(s.rot || 0);
  ctx.scale(s.sx || 1, s.sy || 1);
  const rays = s.rays;
  for (let i = 0; i < N; i++) if (rays[i].f < 0.5) drawRay(ctx, art, rays[i], i, r, s.wig, s.pink);
  const S = art.S * (r / art.r);
  ctx.drawImage(art.body, -S / 2, -S / 2, S, S);
  // the face, looking where she looks
  const lx = (s.lx || 0) * r * 0.13, ly = (s.ly || 0) * r * 0.1;
  const er = r * 0.095;
  const ex = r * 0.3, ey = -r * 0.04;
  const ch = r * 0.3 * (1 + (s.cheek || 0) * 0.35);
  ctx.globalAlpha = 0.75 + (s.cheek || 0) * 0.25;
  for (const sd of [-1, 1]) ctx.drawImage(art.cheek, sd * r * 0.47 - ch + lx * 0.5, r * 0.2 - ch * 0.75 + ly * 0.5, ch * 2, ch * 1.5);
  ctx.globalAlpha = 1;
  eye(ctx, s.eye, -ex + lx, ey + ly, er, s.blink || 0, -1);
  eye(ctx, s.eye, ex + lx, ey + ly, er, s.blink || 0, 1);
  if (s.mouth === 'smile') {
    ctx.strokeStyle = COLORS.face.mouth;
    ctx.lineWidth = er * 0.6;
    ctx.beginPath();
    ctx.arc(lx, r * 0.12 + ly, r * 0.1, Math.PI * 0.2, Math.PI * 0.8);
    ctx.stroke();
  } else if (s.mouth === 'o') {
    const o = s.mouthOpen === undefined ? 1 : s.mouthOpen;
    ctx.fillStyle = COLORS.face.mouth;
    ctx.beginPath();
    ctx.ellipse(lx, r * 0.24 + ly, r * 0.1, r * 0.13 * o + r * 0.02, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = COLORS.face.tongue;
    ctx.beginPath();
    ctx.ellipse(lx, r * 0.29 + ly + r * 0.04 * (1 - o), r * 0.065, r * 0.05 * o, 0, 0, TAU);
    ctx.fill();
  } else if (s.mouth === 'giggle') {
    ctx.fillStyle = COLORS.face.mouth;
    ctx.beginPath();
    ctx.arc(lx, r * 0.15 + ly, r * 0.11, 0, Math.PI);
    ctx.fill();
  }
  for (let i = 0; i < N; i++) if (rays[i].f >= 0.5) drawRay(ctx, art, rays[i], i, r, s.wig, s.pink);
  if (s.cap > 0) {
    const cp = art.cap, k = (r / art.r) * s.cap;
    ctx.save();
    ctx.translate(-r * 0.05, -r * 0.62);
    ctx.rotate(-0.22);
    ctx.scale(k, k);
    ctx.drawImage(cp.c, -cp.ox, -cp.oy, cp.S, cp.S);
    ctx.restore();
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// A friendly default: neutral, eyes open, looking at us.
export function sunState(r) {
  return { x: 0, y: 0, r, sx: 1, sy: 1, rot: 0, rays: pose('neutral'), wig: 0, eye: 'dot', blink: 0, lx: 0, ly: 0, mouth: null, cheek: 0, pink: 0, cap: 0, glow: 0.35, glowSize: 0 };
}
