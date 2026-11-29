// The night the flowers grow into: sky, stars, moon, hills and a grass bank,
// all painted once into canvases and drawn as images.
import { COLORS } from './fav-config.js';
import { makeCanvas, glow, starSprite } from './sprites.js';
import { mix, rgba, TAU, lerp } from './util.js';

export function buildSky(L, rng) {
  const { W, H, dpr } = L;
  const c = makeCanvas(W * dpr, H * dpr);
  const g = c.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const S = COLORS.sky;
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, S.zenith);
  grad.addColorStop(0.42, S.mid);
  grad.addColorStop(0.7, S.low);
  grad.addColorStop(0.84, S.horizon);
  grad.addColorStop(1, S.horizon);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  // stars, thinning toward the horizon
  const n = Math.round((W * H) / 2600);
  for (let i = 0; i < n; i++) {
    const x = rng.range(0, W), y = Math.pow(rng.next(), 1.6) * H * 0.74;
    const r = rng.next() < 0.9 ? rng.range(0.35, 0.8) : rng.range(0.9, 1.4);
    g.fillStyle = rgba('#F2EEFF', rng.range(0.25, 0.75) * (1 - y / (H * 0.8)));
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }
  // the moon, warm and quiet
  const mx = W * (L.portrait ? 0.15 : 0.12), my = H * (L.portrait ? 0.065 : 0.11), mr = Math.min(W, H) * 0.024;
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = 0.11;
  g.drawImage(glow(COLORS.moonHalo), mx - mr * 7, my - mr * 7, mr * 14, mr * 14);
  g.globalAlpha = 0.2;
  g.drawImage(glow(COLORS.moonHalo), mx - mr * 2.6, my - mr * 2.6, mr * 5.2, mr * 5.2);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  const mg = g.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, mr * 0.1, mx, my, mr);
  mg.addColorStop(0, COLORS.moon);
  mg.addColorStop(1, mix(COLORS.moon, COLORS.moonHalo, 0.5));
  g.fillStyle = mg;
  g.beginPath();
  g.arc(mx, my, mr, 0, TAU);
  g.fill();
  // far hills in layers, then the ground
  for (let k = 0; k < 2; k++) {
    const base = H * (0.8 + k * 0.045);
    g.fillStyle = k ? mix(COLORS.hills, COLORS.ground, 0.5) : COLORS.hills;
    g.beginPath();
    g.moveTo(0, H);
    const ph = rng.range(0, TAU), ph2 = rng.range(0, TAU);
    for (let x = 0; x <= W + 8; x += 8) {
      const y = base - H * 0.03 * (Math.sin(x / (W * 0.21) + ph) * 0.6 + Math.sin(x / (W * 0.083) + ph2) * 0.25 + 0.6);
      g.lineTo(x, y);
    }
    g.lineTo(W, H);
    g.fill();
  }
  const gg = g.createLinearGradient(0, H * 0.88, 0, H);
  gg.addColorStop(0, rgba(COLORS.ground, 0));
  gg.addColorStop(0.3, COLORS.ground);
  gg.addColorStop(1, COLORS.ground);
  g.fillStyle = gg;
  g.fillRect(0, H * 0.88, W, H * 0.12);
  // grain against banding
  const img = g.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  let s = 12345;
  for (let i = 0; i < d.length; i += 4) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const v = (s >>> 24) / 255 - 0.5;
    d[i] += v * 3; d[i + 1] += v * 3; d[i + 2] += v * 3;
  }
  g.putImageData(img, 0, 0);
  return c;
}

// A few brighter stars that twinkle.
export function buildTwinkles(L, rng) {
  const out = [];
  for (let i = 0; i < 26; i++) out.push({ x: rng.range(0, L.W), y: Math.pow(rng.next(), 1.4) * L.H * 0.6, r: rng.range(1.6, 3.2), hz: rng.range(0.15, 0.4), ph: rng.range(0, TAU) });
  return out;
}

export function drawTwinkles(ctx, list, T, alpha) {
  const spr = starSprite('#EDE8FF');
  ctx.globalCompositeOperation = 'lighter';
  for (const s of list) {
    const a = alpha * (0.35 + 0.35 * Math.sin(TAU * s.hz * T + s.ph));
    if (a <= 0.01) continue;
    ctx.globalAlpha = a;
    ctx.drawImage(spr, s.x - s.r * 3, s.y - s.r * 3, s.r * 6, s.r * 6);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

// A bank of grass blades in front of the bouquet's stems.
export function buildGrass(L, rng) {
  const { W, H, dpr, U } = L;
  const top = H * 0.86;
  const c = makeCanvas(W * dpr, (H - top) * dpr);
  const g = c.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, -top * dpr);
  const n = Math.round(W / 2.2);
  for (let row = 0; row < 3; row++) {
    const yb = H + 2;
    const col = mix(COLORS.grass[0], COLORS.grass[1], row / 2);
    const rim = mix(col, COLORS.stemRim, 0.25);
    for (let i = 0; i < n; i++) {
      const x = rng.range(-10, W + 10);
      const h = U * rng.range(0.5, 1.25) * lerp(1.15, 0.7, row / 2);
      const lean = rng.range(-0.35, 0.35) * h;
      const w = rng.range(1.2, 2.6);
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(x - w, yb);
      g.quadraticCurveTo(x + lean * 0.3, yb - h * 0.6, x + lean, yb - h);
      g.quadraticCurveTo(x + lean * 0.3 + w * 0.4, yb - h * 0.6, x + w, yb);
      g.fill();
      if (rng.next() < 0.3) {
        g.strokeStyle = rgba(rim, 0.35);
        g.lineWidth = 0.6;
        g.beginPath();
        g.moveTo(x, yb - h * 0.4);
        g.quadraticCurveTo(x + lean * 0.3, yb - h * 0.7, x + lean, yb - h);
        g.stroke();
      }
    }
  }
  return { canvas: c, top };
}
