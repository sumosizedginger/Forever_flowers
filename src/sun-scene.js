// The world around her: sky and land blended between gray dawn, warm day and
// night; the rainbow; the cloud with its little face; rain; sparkles; the
// sleepy z's; and the words. All of it places images painted once.
import { COLORS, SIZE, LIVE } from './sun-config.js';
import { paintSky, paintLand, paintLip, paintCloud, paintRainbow, paintWords, paintHint, landShape } from './sun-art.js';
import { sparkleSprite, starSprite } from './sprites.js';
import { makeRng, rgba, clamp01, smooth, TAU } from './util.js';

export function buildWorld(L, seed, name) {
  const shape = landShape(L);
  const world = { shape, light: {}, L, seed };
  const paint = (k) => {
    const pal = COLORS[k];
    const rng = makeRng(seed ^ 0x51);
    world.light[k] = {
      sky: paintSky(L, pal, k === 'night', makeRng(seed ^ 0x77)),
      land: paintLand(L, pal, shape, rng),
      mid: paintLip(L, pal, shape.mid, 0.04, makeRng(seed ^ 0x3a), 0.71),
      front: paintLip(L, pal, shape.front, 0.12, makeRng(seed ^ 0x3b), 0.88),
    };
  };
  world.ensure = (k) => { if (!world.light[k]) paint(k); return world.light[k]; };
  world.ensure('dawn');
  world.ensure('day');
  const cw = L.U * SIZE.cloudU * 2;
  world.cloud = { w: cw, gray: paintCloud(cw, L.dpr, false), happy: paintCloud(cw, L.dpr, true) };
  const rbR = Math.min(Math.max(L.W * 0.46, L.H * 0.24), L.H * 0.42);
  world.rainbow = { ...paintRainbow(rbR, L.dpr), cx: L.W * 0.2, cy: shape.far(L.W * 0.2) + L.H * 0.05 };
  world.words = makeWords(L, name, 1);
  const hint1 = 'psst... you can carry the sun around';
  world.hint = {
    day: paintHint(L, [hint1, 'and tap her, the flowers and the clouds']),
    night: paintHint(L, [hint1, 'and tap her, the flowers and the night sky']),
  };
  // a few brighter stars that twinkle, over the ones painted into the sky
  const sr = makeRng(seed ^ 0x5a5);
  world.twinkle = [];
  const n = Math.round(12 + (L.W * L.H) / 26000);
  for (let i = 0; i < n; i++) world.twinkle.push({ x: sr.range(0, L.W), y: sr.range(0, L.H * 0.5), s: sr.range(4, 9), hz: sr.range(0.25, 0.7), ph: sr.range(0, TAU) });
  return world;
}

export const greeting = (name) => (name ? `A sunny sun for a beautiful woman named ${name}.` : 'A sunny sun, just for you :)');
export function makeWords(L, name, scale) {
  const text = greeting(name);
  return { day: paintWords(L, text, COLORS.words, scale), night: paintWords(L, text, COLORS.wordsNight, scale), text };
}

export function drawTwinkles(ctx, dpr, world, T, n) {
  if (n <= 0.02) return;
  const img = starSprite('#F2EEFF');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (const s of world.twinkle) {
    const tw = Math.sin(T * s.hz * TAU + s.ph);
    const a = n * (0.3 + 0.55 * tw * tw);
    const z = s.s * (0.75 + 0.35 * tw * tw);
    ctx.globalAlpha = a;
    ctx.drawImage(img, s.x - z, s.y - z, z * 2, z * 2);
  }
  ctx.globalAlpha = 1;
}

// A shooting star: a bright head and a fading tail of light.
export function drawShooting(ctx, dpr, list, T, n) {
  if (!list.length) return;
  const img = starSprite('#F2EEFF');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (let i = list.length - 1; i >= 0; i--) {
    const st = list[i];
    const u = (T - st.t0) / st.dur;
    if (u >= 1.25 || u < 0) { if (u >= 1.25) list.splice(i, 1); continue; }
    const fade = n * (1 - smooth((u - 0.75) / 0.5));
    for (let j = 0; j < 14; j++) {
      const v = Math.max(0, Math.min(1, u) - j * 0.022);
      const e = 1 - (1 - v) * (1 - v);
      const x = st.x + st.dx * e, y = st.y + st.dy * e;
      const z = (j === 0 ? 7 : 5.5 - j * 0.3) * st.k;
      ctx.globalAlpha = fade * (j === 0 ? 0.95 : 0.7 * (1 - j / 14));
      ctx.drawImage(img, x - z, y - z, z * 2, z * 2);
    }
  }
  ctx.globalAlpha = 1;
}

export function drawHint(ctx, dpr, world, a, n) {
  if (a <= 0.01) return;
  const L = world.L;
  const img = n > 0.5 ? world.hint.night : world.hint.day;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalAlpha = a;
  const y = L.H - img.h - Math.max(12, L.U * 0.35);
  ctx.drawImage(img.c, (L.W - img.w) / 2, y, img.w, img.h);
  ctx.globalAlpha = 1;
}
export function hintBox(world, night) {
  const L = world.L, img = night ? world.hint.night : world.hint.day;
  const y = L.H - img.h - Math.max(12, L.U * 0.35);
  return { x0: (L.W - img.w) / 2, y0: y, x1: (L.W + img.w) / 2, y1: y + img.h };
}

// Draw one layer of the world in a blend of lights: w is warmth, n is night.
function layer(ctx, dpr, world, which, w, n) {
  const L = world.L;
  const put = (k, a) => {
    if (a <= 0.003) return;
    const lt = world.ensure(k);
    const img = lt[which];
    ctx.globalAlpha = a;
    if (which === 'sky') ctx.drawImage(img, 0, 0, L.W, L.H);
    else ctx.drawImage(img.c, 0, img.y0, L.W, L.H - img.y0);
  };
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (n < 1) {
    if (w < 1) put('dawn', 1);
    put('day', w < 1 ? w : 1);
  }
  if (n > 0) put('night', n);
  ctx.globalAlpha = 1;
}

export const drawSky = (ctx, dpr, world, w, n) => layer(ctx, dpr, world, 'sky', w, n);
export const drawLand = (ctx, dpr, world, w, n) => layer(ctx, dpr, world, 'land', w, n);
export const drawMid = (ctx, dpr, world, w, n) => layer(ctx, dpr, world, 'mid', w, n);
export const drawFront = (ctx, dpr, world, w, n) => layer(ctx, dpr, world, 'front', w, n);

export function drawRainbow(ctx, dpr, world, a) {
  if (a <= 0.003) return;
  const rb = world.rainbow;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalAlpha = a;
  ctx.drawImage(rb.c, rb.cx - rb.R * 1.05, rb.cy - rb.R * 1.05, rb.R * 2.1, rb.R * 1.06);
  ctx.globalAlpha = 1;
}

function cloudFace(ctx, c, w) {
  const C = COLORS.face;
  const er = w * 0.028;
  const lx = (c.lx || 0) * w * 0.03;
  ctx.fillStyle = '#4A4A66';
  ctx.strokeStyle = '#4A4A66';
  ctx.lineCap = 'round';
  ctx.lineWidth = er * 0.8;
  for (const sd of [-1, 1]) {
    const x = sd * w * 0.11 + lx, y = w * 0.04;
    ctx.beginPath();
    if (c.eye === 'happy') { ctx.arc(x, y + er * 0.6, er * 1.2, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }
    else { ctx.arc(x, y, er, 0, TAU); ctx.fill(); }
  }
  // grumpy brows until it giggles
  if (c.happy < 0.5) {
    ctx.globalAlpha = 1 - c.happy * 2;
    for (const sd of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(sd * w * 0.16 + lx, -w * 0.005);
      ctx.lineTo(sd * w * 0.07 + lx, w * 0.012);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  const my = w * 0.105;
  ctx.beginPath();
  if (c.mouth === 'frown') { ctx.arc(lx, my + w * 0.03, w * 0.035, Math.PI * 1.2, Math.PI * 1.8); ctx.stroke(); }
  else if (c.mouth === 'giggle') { ctx.arc(lx, my - w * 0.008, w * 0.035, 0, Math.PI); ctx.fill(); }
  else { ctx.arc(lx, my - w * 0.015, w * 0.03, Math.PI * 0.2, Math.PI * 0.8); ctx.stroke(); }
  if (c.happy > 0) {
    ctx.globalAlpha = c.happy * 0.55;
    ctx.fillStyle = C.cheek;
    for (const sd of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sd * w * 0.19 + lx, w * 0.085, w * 0.035, w * 0.022, 0, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
  }
}

export function drawCloud(ctx, dpr, world, c, T) {
  if (!c.on) return;
  const cl = world.cloud, w = cl.w;
  ctx.setTransform(dpr * c.sx, 0, 0, dpr * c.sy, dpr * c.x, dpr * c.y);
  const img = cl.gray;
  ctx.drawImage(img.c, -img.S / 2, -img.oy, img.S, img.h);
  if (c.happy > 0) { ctx.globalAlpha = c.happy; ctx.drawImage(cl.happy.c, -img.S / 2, -img.oy, img.S, img.h); ctx.globalAlpha = 1; }
  cloudFace(ctx, c, w);
  if (c.rain > 0) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.strokeStyle = COLORS.cloud.drop;
    ctx.lineWidth = Math.max(1.5, w * 0.018);
    ctx.lineCap = 'round';
    const fall = Math.max(world.L.U * 2.6, world.shape.hill(c.x) - c.y);
    const wk = w * (c.k || 1);
    for (let i = 0; i < 38; i++) {
      const fx = ((i * 0.6180339) % 1) - 0.5;
      const ph = (T * 1.1 + i * 0.37) % 1;
      const x = c.x + fx * wk * 0.8, y = c.y + wk * 0.2 + ph * fall;
      ctx.globalAlpha = c.rain * (1 - ph * 0.6) * 0.9;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - wk * 0.01, y + wk * 0.09);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

export function cloudBox(world, c) {
  const w = world.cloud.w * (c.k || 1);
  return { x0: c.x - w * 0.61, y0: c.y - w * 0.46, x1: c.x + w * 0.58, y1: c.y + w * 0.37 };
}

// ---- sparkles ----
export function makeSparkles() { return []; }
export function addSparkles(list, x, y, n, U, T, rng) {
  for (let i = 0; i < n; i++) {
    if (list.length >= LIVE.sparkles) list.shift();
    const a = rng.range(0, TAU), sp = rng.range(0.3, 1.1) * U;
    list.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - U * 0.4, t0: T + rng.range(0, 0.15), life: rng.range(0.9, 1.5), s: U * rng.range(0.16, 0.3), rot: rng.range(0, 3) });
  }
}
export function drawSparkles(ctx, dpr, list, T) {
  if (!list.length) return;
  const sp = sparkleSprite(COLORS.sparkle);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    const u = (T - p.t0) / p.life;
    if (u > 1 || u < -0.5) { if (u > 1 || u < -0.5) list.splice(i, 1); continue; }
    if (u < 0) continue;
    const x = p.x + p.vx * u, y = p.y + p.vy * u + u * u * p.s * 2;
    const s = p.s * (u < 0.2 ? u / 0.2 : 1 - (u - 0.2) * 0.6);
    ctx.globalAlpha = clamp01((1 - u) * 1.2) * 0.9;
    ctx.drawImage(sp, x - s, y - s, s * 2, s * 2);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

// ---- z z z ----
export function drawZs(ctx, dpr, s, T, a, font) {
  if (a <= 0.01) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = COLORS.cap.pom;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 3; i++) {
    const u = (T * 0.32 + i / 3) % 1;
    const px = s.r * (0.45 + u * 0.4);
    ctx.font = `${Math.round(px)}px ${font}`;
    ctx.globalAlpha = a * smooth(u / 0.2) * (1 - smooth((u - 0.6) / 0.4)) * 0.8;
    ctx.fillText('z', s.x + s.r * (1.1 + u * 0.9) + Math.sin(u * 6 + i) * s.r * 0.15, s.y - s.r * (0.9 + u * 1.6));
  }
  ctx.globalAlpha = 1;
}

// Written in, line after line, with a soft wet edge of ink.
export function drawWords(ctx, dpr, world, x, y, reveal, n, alpha) {
  if (reveal <= 0 || alpha <= 0) return;
  const W = world.words;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const d = W.day;
  const k = d.c.width / d.w;
  const ox = x - d.w / 2, oy = y - d.h / 2;
  const F = d.size * 1.1, SL = 7;
  const sum = d.rows.reduce((a, r) => a + r.w, 0);
  let P = smooth(reveal) * (sum + F);
  const put = (img, a) => {
    if (a <= 0.003) return;
    let p = P;
    for (const r of d.rows) {
      const lp = Math.min(r.w + F, Math.max(0, p));
      p -= r.w;
      if (lp <= 0) break;
      const solid = Math.min(r.w, lp - F);
      if (solid > 0) { ctx.globalAlpha = a; ctx.drawImage(img, r.x * k, r.y * k, solid * k, r.h * k, ox + r.x, oy + r.y, solid, r.h); }
      for (let i = 0; i < SL; i++) {
        const s0 = Math.max(0, solid) + (i * F) / SL, s1 = s0 + F / SL;
        if (s0 >= r.w || s0 >= lp) break;
        const ww = Math.min(s1, r.w, lp) - s0;
        if (ww <= 0) continue;
        ctx.globalAlpha = a * (1 - (i + 0.5) / SL);
        ctx.drawImage(img, (r.x + s0) * k, r.y * k, ww * k, r.h * k, ox + r.x + s0, oy + r.y, ww, r.h);
      }
    }
  };
  if (n < 1) put(d.c, alpha * (1 - n));
  if (n > 0) put(W.night.c, alpha * n);
  ctx.globalAlpha = 1;
}
// where the last word ends, for the little sparkle
export function wordsEnd(world, x, y) {
  const d = world.words.day, r = d.rows[d.rows.length - 1];
  return { x: x - d.w / 2 + r.x + r.w, y: y - d.h / 2 + r.y + r.h * 0.5 };
}

export function veil(ctx, dpr, L, color, a, y0) {
  if (a <= 0.003) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (y0) {
    // fade in over a band, never a hard edge
    const g = ctx.createLinearGradient(0, y0 - L.H * 0.1, 0, y0 + L.H * 0.06);
    g.addColorStop(0, rgba(color, 0));
    g.addColorStop(1, rgba(color, a));
    ctx.fillStyle = g;
    ctx.fillRect(0, y0 - L.H * 0.1, L.W, L.H - y0 + L.H * 0.1);
    return;
  }
  ctx.fillStyle = rgba(color, a);
  ctx.fillRect(0, y0 || 0, L.W, L.H - (y0 || 0));
}

