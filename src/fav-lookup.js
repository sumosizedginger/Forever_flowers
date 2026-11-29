// The last shot. She is lying in the flowers looking straight up: a window of
// night sky with the moon in it, and all around it the flowers seen from
// below, their stems running out past the edges of the screen toward the
// ground she is lying on. Painted once into three canvases (the sky, the ring
// high above her, the ring right over her face) that breathe against each
// other, so a frame costs three images however many flowers there are.
import { LOOK, COLORS } from './fav-config.js';
import { makeCanvas, glow } from './sprites.js';
import { templateImage, pumpLibrary } from './fav-heads.js';
import { drawFloodHead, taperStroke, drawLeaf } from './fav-field.js';
import { makeRng, lerp, clamp01, mix, rgba, TAU } from './util.js';

function pickFacing(rng) {
  let u = rng.next();
  for (const [sp, w] of Object.entries(LOOK.mix)) { u -= w; if (u <= 0) return sp; }
  return 'daisy';
}

function windowOf(app) {
  const { L } = app;
  const W = LOOK.win;
  const c = app.words.close;
  return {
    cx: L.W / 2, cy: L.H * W.y,
    rx: Math.max(L.W * (L.portrait ? W.rx : W.rxLand), c.w * 0.6),
    ry: Math.max(L.H * (L.portrait ? W.ry : W.ryLand), c.h * 2.2, L.U * 2),
  };
}

function paintSky(app, win, rng) {
  const { L, dpr } = app;
  const c = makeCanvas(L.W * dpr, L.H * dpr);
  const g = c.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const S = COLORS.sky;
  const R = Math.hypot(L.W, L.H) * 0.62;
  const grad = g.createRadialGradient(win.cx, win.cy, 0, win.cx, win.cy, R);
  grad.addColorStop(0, S.zenith);
  grad.addColorStop(0.45, mix(S.zenith, S.mid, 0.6));
  grad.addColorStop(1, S.low);
  g.fillStyle = grad;
  g.fillRect(0, 0, L.W, L.H);
  // straight up, the stars are thickest
  const n = Math.round((L.W * L.H) / 1500);
  for (let i = 0; i < n; i++) {
    const x = rng.range(0, L.W), y = rng.range(0, L.H);
    const r = rng.next() < 0.9 ? rng.range(0.35, 0.8) : rng.range(0.9, 1.5);
    g.fillStyle = rgba('#F2EEFF', rng.range(0.2, 0.7));
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }
  // a faint band of the milky way across the window
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 26; i++) {
    const t = i / 25;
    const x = lerp(-0.1, 1.1, t) * L.W, y = win.cy + (t - 0.5) * win.ry * 2.4 + rng.range(-0.3, 0.3) * win.ry;
    const r = L.U * rng.range(1.2, 2.4);
    g.globalAlpha = 0.05;
    g.drawImage(glow('#B7A4F0'), x - r, y - r, r * 2, r * 2);
  }
  // the moon: quieter than the flowers
  const M = LOOK.moon;
  const mx = win.cx + M.x * win.rx, my = win.cy + M.y * win.ry, mr = L.U * M.rU;
  g.globalAlpha = 0.16;
  g.drawImage(glow(COLORS.moonHalo), mx - mr * 8, my - mr * 8, mr * 16, mr * 16);
  g.globalAlpha = 0.3;
  g.drawImage(glow(COLORS.moonHalo), mx - mr * 2.6, my - mr * 2.6, mr * 5.2, mr * 5.2);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  const mg = g.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, mr * 0.1, mx, my, mr);
  mg.addColorStop(0, COLORS.moon);
  mg.addColorStop(1, mix(COLORS.moon, COLORS.moonHalo, 0.55));
  g.fillStyle = mg;
  g.beginPath();
  g.arc(mx, my, mr, 0, TAU);
  g.fill();
  // grain against banding
  const img = g.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  let s = 777;
  for (let i = 0; i < d.length; i += 4) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const v = (s >>> 24) / 255 - 0.5;
    d[i] += v * 3; d[i + 1] += v * 3; d[i + 2] += v * 3;
  }
  g.putImageData(img, 0, 0);
  return c;
}

// One ring of flowers between rho lo and hi (rho 1 is the edge of the window).
function paintRing(app, win, rng, cfg, front) {
  const L = app.L, dpr = app.dpr, U = app.L.U;
  const c = makeCanvas(L.W * dpr, L.H * dpr);
  const g = c.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cell = U * cfg.cell;
  const flowers = [];
  const reach = Math.hypot(L.W, L.H);
  for (let y = -cell; y < L.H + cell; y += cell * 0.87) {
    const row = Math.round(y / cell);
    for (let x = -cell + (row % 2 ? cell * 0.5 : 0); x < L.W + cell; x += cell) {
      const hx = x + rng.range(-0.4, 0.4) * cell, hy = y + rng.range(-0.4, 0.4) * cell;
      const dx = hx - win.cx, dy = hy - win.cy;
      const rho = Math.hypot(dx / win.rx, dy / win.ry);
      if (rho < cfg.rho[0] + rng.range(0, 0.12) || rho > cfg.rho[1]) continue;
      const f = clamp01((rho - cfg.rho[0]) / (cfg.rho[1] - cfg.rho[0]));
      const r = U * lerp(cfg.rU[0], cfg.rU[1], f) * rng.range(0.9, 1.1);
      const d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
      const bx = hx + ux * reach, by = hy + uy * reach, bend = rng.range(-0.8, 0.8) * r;
      const sp = pickFacing(rng);
      const vs = app.lib.bySpecies[sp];
      flowers.push({
        t: vs[rng.int(0, vs.length - 1)], r, hx, hy, rho, ux, uy,
        rot: Math.atan2(uy, ux) - Math.PI / 2 + rng.range(-0.5, 0.5), flip: rng.next() < 0.5,
        s: { x0: bx, y0: by, x1: lerp(bx, hx, 0.75) - uy * bend, y1: lerp(by, hy, 0.75) + ux * bend, x2: hx, y2: hy },
        w: U * lerp(LOOK.stemW[0], LOOK.stemW[1], f) * (front ? 1.4 : 1),
        leaf: rng.next() < LOOK.leafChance ? { at: rng.range(0.82, 0.93), side: rng.sign(), len: r * rng.range(0.9, 1.5), open: rng.range(0.4, 0.9), kind: rng.next() < 0.5 ? 'rose' : 'feather' } : null,
      });
    }
  }
  flowers.sort((a, b) => a.rho - b.rho);
  // stems, then leaves, then the heads from the middle outward (outer is nearer her)
  g.strokeStyle = mix(COLORS.stem, COLORS.sky.zenith, front ? 0.45 : 0.25);
  g.lineCap = 'round';
  for (const w of flowers) taperStroke(g, w.s, 1, w.w);
  for (const w of flowers) {
    if (!w.leaf) continue;
    const lx = lerp(w.s.x0, w.hx, w.leaf.at), ly = lerp(w.s.y0, w.hy, w.leaf.at);
    drawLeaf(g, app.leaves[w.leaf.kind], lx, ly, Math.atan2(-w.ux, w.uy) + w.leaf.side * w.leaf.open, w.leaf.len, w.leaf.side < 0);
  }
  for (const w of flowers) drawFloodHead(g, app, w, 0, true);
  // the near ring sits in shadow; the far ring is touched by the sky
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  if (front) {
    const v = g.createRadialGradient(win.cx * dpr, win.cy * dpr, win.rx * dpr, win.cx * dpr, win.cy * dpr, reach * 0.62 * dpr);
    v.addColorStop(0, rgba(COLORS.sky.zenith, cfg.dark * 0.6));
    v.addColorStop(1, rgba(COLORS.sky.zenith, Math.min(0.75, cfg.dark * 2.6)));
    g.fillStyle = v;
  } else {
    g.fillStyle = rgba(COLORS.sky.mid, cfg.dark);
  }
  g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'source-over';
  return c;
}

let small = null;
function soften(c, k) {
  const w = Math.max(1, Math.round(c.width / k)), h = Math.max(1, Math.round(c.height / k));
  if (!small || small.width !== w || small.height !== h) small = makeCanvas(w, h);
  const s = small.getContext('2d');
  s.imageSmoothingQuality = 'high';
  s.clearRect(0, 0, w, h);
  s.drawImage(c, 0, 0, w, h);
  const g = c.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.imageSmoothingQuality = 'high';
  g.clearRect(0, 0, c.width, c.height);
  g.drawImage(small, 0, 0, c.width, c.height);
}

// Built when first needed (just before the camera tips back), and again after a replay.
export function ensureLook(app) {
  if (app.look && !app.look.dirty) return app.look;
  if (app.lib.queue.length) pumpLibrary(app.lib, app.theme, app.light, Infinity);
  const win = windowOf(app);
  const rng = makeRng(app.seed ^ 0x100c);
  const look = { ...win, dirty: false };
  look.sky = paintSky(app, win, rng);
  look.back = paintRing(app, win, rng, LOOK.back, false);
  look.front = paintRing(app, win, rng, LOOK.front, true);
  soften(look.front, 1.35);
  app.look = look;
  return look;
}

export function windowBox(app) {
  return windowOf(app);
}

// Draw the shot through the camera: alpha a, scaled about the window, raised by rise.
export function drawLook(ctx, app, T, a, scale, rise, drawStars, drawTaps) {
  const lk = app.look;
  if (!lk || a <= 0) return;
  const { L, dpr } = app;
  const B = LOOK.breathe;
  const ph = Math.sin(TAU * B.hz * T), ph2 = Math.sin(TAU * B.hz * 0.73 * T + 1.1);
  const put = (img, rot, sc) => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.translate(lk.cx, lk.cy + rise);
    ctx.rotate(rot);
    ctx.scale(scale * sc, scale * sc);
    ctx.translate(-lk.cx, -lk.cy);
    if (img) ctx.drawImage(img, 0, 0, L.W, L.H);
  };
  ctx.globalAlpha = a;
  put(lk.sky, 0, 1);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawStars(a);
  ctx.globalAlpha = a;
  put(lk.back, ph * B.back, 1 + ph2 * B.scale * 0.5);
  put(lk.front, -ph * B.front, 1.02 + ph2 * B.scale);
  ctx.globalAlpha = 1;
  // flowers she grows here move with the ring right over her
  if (drawTaps) { put(null, -ph * B.front, 1.02 + ph2 * B.scale); drawTaps(); }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
