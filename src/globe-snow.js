// The snow inside the globe. A fixed step simulation in globe units, so any
// moment can be rebuilt exactly: rewinding (a frozen ?t frame, a replay)
// resets it and replays every shake from the start.
import { SNOW, SPOTS, COLORS } from './globe-config.js';
import { makeRng, clamp, rgba } from './util.js';
import { makeCanvas } from './sprites.js';

// one soft flake, baked once: a bright middle that melts into the dark
let FLAKE = null;
function flakeSprite() {
  if (FLAKE) return FLAKE;
  const c = makeCanvas(32, 32), g = c.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, rgba(COLORS.snow, 1)); gr.addColorStop(0.35, rgba(COLORS.snow, 0.85)); gr.addColorStop(0.6, rgba(COLORS.snow, 0.25)); gr.addColorStop(1, rgba(COLORS.snow, 0));
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  return (FLAKE = c);
}

const STEP = 1 / 60;
export const floorY = (x) => SPOTS.floor + 0.02 - 0.0675 * (1 - x * x);

export function makeSnow(seed) {
  const rng = makeRng((seed ^ 0x5150) >>> 0);
  const flakes = [];
  for (let i = 0; i < SNOW.count + SNOW.floaters; i++) {
    const x = rng.range(-0.9, 0.9);
    const d = rng.range(0, 0.32);
    const fl = i >= SNOW.count;
    flakes.push({ x, y: fl ? rng.range(-0.85, 0.3) : floorY(x) + d, vx: 0, vy: 0, d, r: rng.range(SNOW.size[0], SNOW.size[1]), ph: rng.range(0, 6.28), rest: !fl, fl, k: rng.range(0.7, 1.3) });
  }
  return { flakes, t: 0, seed, rng, done: 0 };
}

function burst(s, k) {
  const rng = s.rng;
  for (const f of s.flakes) {
    const up = (0.45 + rng.next() * 0.9) * SNOW.burst * k;
    f.vy = -up * (f.rest ? 1 : 0.5);
    f.vx = rng.range(-0.75, 0.75) * SNOW.burst * k;
    f.rest = false;
  }
}

function step(s, dt) {
  const t = s.t;
  const damp = Math.exp(-SNOW.drag * dt);
  for (const f of s.flakes) {
    if (f.rest) continue;
    // a slow swirl that fades as the water calms
    f.vx += Math.sin(t * 0.9 + f.ph + f.y * 3) * 0.05 * dt;
    f.vy += SNOW.gravity * f.k * dt;
    f.vx *= damp; f.vy = f.vy * damp + SNOW.gravity * f.k * (1 - damp) * 0.6;
    f.x += (f.vx + Math.sin(t * 1.3 + f.ph) * 0.012) * dt;
    f.y += f.vy * dt;
    const R = 0.95, d2 = f.x * f.x + f.y * f.y;
    if (d2 > R * R) {
      const d = Math.sqrt(d2), nx = f.x / d, ny = f.y / d;
      f.x = nx * R; f.y = ny * R;
      const vn = f.vx * nx + f.vy * ny;
      if (vn > 0) { f.vx -= 1.6 * vn * nx; f.vy -= 1.6 * vn * ny; }
    }
    const fy = floorY(f.x) + f.d;
    if (f.y >= fy && f.vy > 0) {
      if (f.fl) { f.y = -0.85 + s.rng.next() * 0.2; f.x = clamp(f.x + s.rng.range(-0.3, 0.3), -0.8, 0.8); f.vy = 0; f.vx = 0; }
      else { f.y = fy; f.rest = true; f.vx = 0; f.vy = 0; }
    }
  }
  s.t += dt;
}

// Bring the snow to time T, given the list of shakes [{ t, k }].
export function advanceSnow(s, T, shakes) {
  if (T < s.t - 1e-6) { Object.assign(s, makeSnow(s.seed)); }
  let guard = 0;
  while (s.t + STEP <= T && guard++ < 20000) {
    for (const b of shakes) if (b.t >= s.t && b.t < s.t + STEP) burst(s, b.k);
    step(s, STEP);
  }
}

export const snowAirborne = (s) => s.flakes.reduce((n, f) => n + (f.rest || f.fl ? 0 : 1), 0);

// resting snow is drawn on the floor before the cast, flying snow after
export function drawSnow(g, s, resting) {
  if (resting) {
    g.beginPath();
    for (const f of s.flakes) { if (!f.rest) continue; g.moveTo(f.x + f.r, f.y); g.arc(f.x, f.y, f.r * 1.1, 0, 6.2832); }
    g.fillStyle = rgba(COLORS.snow, 0.55);
    g.fill();
    return;
  }
  // falling flakes are soft; the small far ones fainter, so the snow has depth
  const img = flakeSprite(), a0 = g.globalAlpha, [r0, r1] = SNOW.size;
  const mid = r0 + (r1 - r0) * 0.45;
  // the small far ones in one cheap batch, faint
  g.beginPath();
  for (const f of s.flakes) { if (f.rest || f.r >= mid) continue; g.moveTo(f.x + f.r, f.y); g.arc(f.x, f.y, f.r, 0, 6.2832); }
  g.fillStyle = rgba(COLORS.snow, 0.5); g.fill();
  for (const f of s.flakes) {
    if (f.rest || f.r < mid) continue;
    const d = 2.6 * f.r;
    g.globalAlpha = a0 * (0.45 + 0.55 * clamp((f.r - r0) / (r1 - r0), 0, 1));
    g.drawImage(img, f.x - d, f.y - d, d * 2, d * 2);
  }
  g.globalAlpha = a0;
}
