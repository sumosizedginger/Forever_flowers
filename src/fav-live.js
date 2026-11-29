// What keeps moving once the flowers have taken everything: a few petals
// drifting down and fireflies wandering over the blooms. Both are pure
// functions of time, so a frozen frame shows exactly where each one is.
import { LIVE, COLORS, SHOW } from './fav-config.js';
import { petalSprite } from './petals.js';
import { glow } from './sprites.js';
import { TAU, lerp, smooth } from './util.js';

export function buildLive(L, rng) {
  const petals = [];
  for (let i = 0; i < LIVE.petals; i++) {
    petals.push({
      x: rng.range(0, 1), v: L.U * rng.range(LIVE.petalFall[0], LIVE.petalFall[1]), ph: rng.range(0, 1),
      hz: rng.range(0.3, 0.5), amp: L.U * rng.range(0.3, 0.7), spin: rng.range(2, 4) * rng.sign(), size: L.U * rng.range(0.16, 0.26),
      color: COLORS.petals[i % COLORS.petals.length], rot: rng.range(0, TAU),
    });
  }
  const flies = [];
  for (let i = 0; i < LIVE.fireflies; i++) {
    flies.push({ x: rng.range(0.05, 0.95), y: rng.range(0.15, 0.95), hz: rng.range(0.25, 0.5), ph: rng.range(0, TAU), wx: rng.range(0.05, 0.11), wy: rng.range(0.03, 0.07), sp: rng.range(0.04, 0.09), r: L.U * rng.range(0.35, 0.6) });
  }
  return { petals, flies };
}

export function drawLive(ctx, L, live, T) {
  const since = T - SHOW.flood;
  if (since <= 0) return;
  const k = smooth(since / 4);
  const span = L.H + L.U * 2;
  for (const p of live.petals) {
    const travel = (since * p.v + p.ph * span) % span;
    const y = travel - L.U;
    const x = p.x * L.W + Math.sin(TAU * p.hz * since + p.ph * 7) * p.amp;
    const s = p.size;
    const flipY = Math.cos(p.spin * since + p.rot);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(p.rot + since * p.spin * 0.3);
    ctx.scale(1, 0.35 + 0.65 * Math.abs(flipY));
    ctx.globalAlpha = 0.85 * k;
    ctx.drawImage(petalSprite(p.color, false), -s * 0.4, -s * 0.5, s * 0.8, s);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  // the fireflies arrive once the flood has passed its middle
  const fk = smooth((T - (SHOW.flood + SHOW.wavePeriod * 4)) / 4);
  if (fk <= 0) return;
  const spr = glow(COLORS.firefly);
  ctx.globalCompositeOperation = 'lighter';
  for (const f of live.flies) {
    const x = (f.x + Math.sin(T * f.sp * TAU + f.ph) * f.wx) * L.W;
    const y = (f.y + Math.cos(T * f.sp * 0.8 * TAU + f.ph * 1.3) * f.wy) * L.H;
    const a = fk * lerp(0.08, 0.34, 0.5 + 0.5 * Math.sin(TAU * f.hz * T + f.ph));
    ctx.globalAlpha = a;
    ctx.drawImage(spr, x - f.r, y - f.r, f.r * 2, f.r * 2);
    ctx.globalAlpha = Math.min(1, a * 2.2);
    ctx.drawImage(spr, x - f.r * 0.18, y - f.r * 0.18, f.r * 0.36, f.r * 0.36);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}
