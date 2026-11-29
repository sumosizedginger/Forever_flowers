// The flowers: first a bouquet that grows and sways under the words, then the
// flood, wave after wave, each closer and larger and denser than the last,
// until there is nothing left but flowers. Whatever has finished growing is
// baked into one canvas (the bed), so the cost of a frame stays flat however
// many thousands of petals are on screen. Older layers sink into the night a
// little every frame, which is what gives the flood its depth.
import { BOUQUET, FLOOD, SHOW, COLORS, LIVE } from './fav-config.js';
import { makeHead, headImage, templateImage, SPECIES } from './fav-heads.js';
import { makeCanvas } from './sprites.js';
import { makeRng, lerp, clamp01, smooth, easeInOutSine, easeOutBack, cubicBezier, mix, rgba, hyp } from './util.js';

const bloomEase = cubicBezier(0.25, 1.12, 0.45, 1);
const popEase = (x) => easeOutBack(x, 0.9);
const VEIL_RATE = -Math.log(0.86) / SHOW.wavePeriod;
const LEAF_OF = { rose: 'rose', cosmos: 'feather', tulip: 'blade', daffodil: 'blade', daisy: 'plain' };

// ---- geometry helpers ----
function quadAt(x0, y0, x1, y1, x2, y2, t) {
  const a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c = t * t;
  return [a * x0 + b * x1 + c * x2, a * y0 + b * y1 + c * y2];
}
function quadTan(x0, y0, x1, y1, x2, y2, t) {
  return [2 * (1 - t) * (x1 - x0) + 2 * t * (x2 - x1), 2 * (1 - t) * (y1 - y0) + 2 * t * (y2 - y1)];
}
// The stem from its base up to growth g, as a path segment (de Casteljau split).
function stemPath(ctx, s, g) {
  const ax = lerp(s.x0, s.x1, g), ay = lerp(s.y0, s.y1, g);
  const [ex, ey] = quadAt(s.x0, s.y0, s.x1, s.y1, s.x2, s.y2, g);
  ctx.moveTo(s.x0, s.y0);
  ctx.quadraticCurveTo(ax, ay, ex, ey);
  return [ex, ey];
}

// ---- the bouquet ----
function bouquetFlowers(app) {
  const { L } = app;
  const rng = makeRng(app.seed ^ 0xb0b0);
  const span = (L.portrait ? BOUQUET.span : BOUQUET.spanLand) * L.W;
  const x0 = (L.W - span) / 2, cx = L.W / 2;
  const ground = L.H * BOUQUET.ground;
  const top = Math.max(app.words.bottom + L.U * 0.9, 0);
  const placed = [];
  const list = [];
  BOUQUET.sections.forEach((sec, si) => {
    const mine = [];
    for (let i = 0; i < sec.n; i++) {
      const r = L.U * rng.range(sec.rU[0], sec.rU[1]) * (1 + rng.range(-BOUQUET.size, BOUQUET.size));
      const yLo = Math.max(top + r, L.H * sec.band[0]), yHi = Math.max(yLo + r, L.H * sec.band[1]);
      let best = null, bestD = -1;
      for (let k = 0; k < BOUQUET.tries; k++) {
        const x = rng.range(x0 + r, x0 + span - r), y = rng.range(yLo, yHi);
        let d = Infinity;
        for (const p of placed) d = Math.min(d, hyp(p.hx - x, p.hy - y) / ((p.r + r) * 0.5));
        if (d >= BOUQUET.minGap) { best = [x, y]; break; }
        if (d > bestD) { bestD = d; best = [x, y]; }
      }
      const [hx, hy] = best;
      const color = sec.species === 'rose' ? app.palette.dozen[i % app.palette.dozen.length]
        : sec.species === 'tulip' ? COLORS.tulips[i % COLORS.tulips.length]
        : sec.species === 'cosmos' ? i % 3 : 0;
      const head = makeHead(rng, sec.species, color);
      head.r = r;
      const bx = cx + (hx - cx) * BOUQUET.baseSpread + rng.range(-0.3, 0.3) * L.U;
      const by = ground + rng.range(0, 0.4) * L.U;
      const f = {
        head, species: sec.species, r, hx, hy, bx, by, section: si,
        stemAt: sec.start + i * sec.stemGap + rng.range(0, 0.08), grow: sec.grow,
        bend: rng.range(-0.5, 0.5) * L.U, tilt: rng.range(-BOUQUET.tilt, BOUQUET.tilt),
        hz: rng.range(BOUQUET.sway.hz[0], BOUQUET.sway.hz[1]), amp: rng.range(BOUQUET.sway.amp[0], BOUQUET.sway.amp[1]),
        ph: hx * BOUQUET.sway.phaseX + rng.range(0, 0.6),
        stemW: L.U * (sec.species === 'rose' ? 0.07 : sec.species === 'tulip' || sec.species === 'daffodil' ? 0.075 : 0.045),
        leaves: [],
      };
      const nLeaves = sec.species === 'daisy' ? 1 : sec.species === 'cosmos' ? 3 : sec.species === 'rose' ? 2 : 1;
      let side = rng.sign();
      for (let k = 0; k < nLeaves; k++) {
        const strap = LEAF_OF[sec.species] === 'blade';
        f.leaves.push({
          at: strap ? rng.range(0.02, 0.12) : rng.range(0.25, 0.7), side,
          len: L.U * (strap ? rng.range(0.8, 1.25) : sec.species === 'cosmos' ? rng.range(0.7, 1.0) : rng.range(0.55, 0.85)),
          open: strap ? rng.range(0.12, 0.3) : rng.range(0.55, 0.95),
        });
        side = -side;
      }
      mine.push(f);
      placed.push(f);
    }
    // bloom order: outside in, alternating sides
    const left = mine.filter((f) => f.hx < cx).sort((a, b) => a.hx - b.hx);
    const right = mine.filter((f) => f.hx >= cx).sort((a, b) => b.hx - a.hx);
    const order = [];
    while (left.length || right.length) { if (left.length) order.push(left.shift()); if (right.length) order.push(right.shift()); }
    order.forEach((f, k) => {
      f.bloomAt = Math.max(sec.at + k * sec.gap, f.stemAt + f.grow + 0.15);
      f.bloomDur = BOUQUET.open * (1 + rng.range(-0.15, 0.15));
      f.order = k;
    });
    list.push(...mine);
  });
  // back to front: higher heads first
  list.sort((a, b) => a.hy - b.hy);
  return list;
}

function swayAmount(T) {
  return 1 - smooth((T - SHOW.hush[0]) / (SHOW.hush[1] - SHOW.hush[0]));
}

function bouquetStem(f, T, final) {
  const g = final ? 1 : easeInOutSine((T - f.stemAt) / f.grow);
  const len = f.by - f.hy;
  const dx = final ? 0 : Math.sin(Math.PI * 2 * f.hz * T + f.ph) * f.amp * len * swayAmount(T);
  return {
    g, dx,
    s: { x0: f.bx, y0: f.by, x1: f.bx + (f.hx - f.bx) * 0.3 + f.bend, y1: f.by - len * 0.55, x2: f.hx + dx, y2: f.hy },
  };
}

function drawLeaf(ctx, sprite, x, y, rot, len, flip) {
  const ratio = sprite.width / sprite.height;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(sprite, (-len * ratio) / 2, -len, len * ratio, len);
  ctx.restore();
}

function drawStem(ctx, s, g, w, color, rim) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  stemPath(ctx, s, g);
  ctx.stroke();
  if (rim) {
    ctx.strokeStyle = rim;
    ctx.lineWidth = w * 0.32;
    ctx.beginPath();
    ctx.save();
    ctx.translate(w * 0.28, 0);
    stemPath(ctx, s, g);
    ctx.restore();
    ctx.stroke();
  }
}

function drawBouquetFlower(ctx, app, f, T, final) {
  if (!final && T < f.stemAt) return;
  const { g, s } = bouquetStem(f, T, final);
  if (g <= 0) return;
  drawStem(ctx, s, g, f.stemW, COLORS.stem, app.stemRim);
  const sprite = app.leaves[LEAF_OF[f.species]];
  for (const lf of f.leaves) {
    const u = clamp01((g - lf.at) / 0.25);
    if (u <= 0) continue;
    const e = popEase(u);
    const [x, y] = quadAt(s.x0, s.y0, s.x1, s.y1, s.x2, s.y2, lf.at);
    const [tx, ty] = quadTan(s.x0, s.y0, s.x1, s.y1, s.x2, s.y2, lf.at);
    drawLeaf(ctx, sprite, x, y, Math.atan2(tx, -ty) + lf.side * lerp(0.1, lf.open, clamp01(e)), lf.len * e, lf.side < 0);
  }
  // the head: a bud as the stem arrives, then it opens
  const bud = smooth((g - 0.82) / 0.18);
  if (bud <= 0) return;
  const p = final ? 1 : clamp01((T - f.bloomAt) / f.bloomDur);
  const y = bloomEase(p);
  const open = Math.min(1, y);
  const scale = (0.45 + 0.55 * bud) * (1 + Math.max(0, y - 1) * 0.5);
  const img = headImage(f.head, open, app.theme, app.light, app.dpr, final);
  const [ex, ey] = quadAt(s.x0, s.y0, s.x1, s.y1, s.x2, s.y2, g);
  ctx.save();
  ctx.translate(ex, ey);
  ctx.rotate(f.tilt + (final ? 0 : 0));
  ctx.scale(scale, scale);
  ctx.drawImage(img.canvas, img.x, img.y, img.w, img.h);
  ctx.restore();
}

// ---- the flood ----
function pickSpecies(rng) {
  let u = rng.next();
  for (const sp of SPECIES) { u -= FLOOD.mix[sp]; if (u <= 0) return sp; }
  return 'daisy';
}

function floodWaves(app) {
  const { L } = app;
  const rng = makeRng(app.seed ^ 0xf100d);
  const waves = [];
  const K = FLOOD.waves;
  for (let k = 0; k < K; k++) {
    const f = k / (K - 1);
    const r = L.U * lerp(FLOOD.r[0], FLOOD.r[1], Math.pow(f, FLOOD.rPow));
    const top = L.H * lerp(FLOOD.top[0], FLOOD.top[1], Math.pow(f, FLOOD.topPow));
    const bottom = L.H * lerp(FLOOD.bottom[0], FLOOD.bottom[1], f);
    const start = SHOW.flood + k * SHOW.wavePeriod;
    const cell = r * FLOOD.cell;
    const cols = Math.ceil((L.W + cell) / cell), rows = Math.max(1, Math.ceil((bottom - top) / cell));
    const offX = (L.W - cols * cell) / 2 + cell / 2;
    const flowers = [];
    const C = FLOOD.clearing;
    const crx = Math.max(L.W * C.rx, app.words.close.w * 0.62), cry = Math.max(L.H * C.ry, L.U * 1.3);
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        const hx = offX + j * cell + (i % 2 ? cell * 0.5 : 0) + rng.range(-FLOOD.jitter, FLOOD.jitter) * cell;
        const hy = top + (i + 0.5) * cell + rng.range(-FLOOD.jitter, FLOOD.jitter) * cell;
        if (f >= C.from) {
          const ex = (hx - L.W / 2) / (crx + r * 0.8), ey = (hy - L.H * C.y) / (cry + r * 0.8);
          if (ex * ex + ey * ey < 1 && rng.next() > C.keep) continue;
          // the closest waves keep their stems out of the clearing too
          if (f >= C.stemsFrom && hy < L.H * C.y && Math.abs(hx - L.W / 2) < crx * 0.85) continue;
        }
        const sp = pickSpecies(rng);
        const variants = app.lib.bySpecies[sp];
        const rr = r * (1 + rng.range(-FLOOD.size, FLOOD.size));
        const rise = 1 - clamp01((hy - top) / Math.max(1, bottom - top));
        const at = start + SHOW.waveSpread * rise * 0.85 + rng.range(0, SHOW.waveSpread * 0.15);
        const bx = hx + rng.range(-0.6, 0.6) * rr;
        const by = L.H + rr * 0.5;
        const leaf = rng.next() < lerp(FLOOD.leafChance[0], FLOOD.leafChance[1], f)
          ? { at: rng.range(0.25, 0.6), side: rng.sign(), len: rr * rng.range(FLOOD.leafU[0], FLOOD.leafU[1]), open: rng.range(0.5, 0.95), kind: rng.next() < 0.5 ? 'rose' : 'plain' }
          : null;
        flowers.push({
          t: variants[rng.int(0, variants.length - 1)], r: rr, hx, hy, at, leaf,
          rot: rng.range(-FLOOD.rot, FLOOD.rot), flip: rng.next() < FLOOD.flip,
          s: { x0: bx, y0: by, x1: lerp(bx, hx, 0.5) + rng.range(-0.5, 0.5) * rr, y1: lerp(by, hy, 0.5), x2: hx, y2: hy },
          done: at + SHOW.grow * 0.8 + SHOW.open,
        });
      }
    }
    // foliage that rises with the wave
    const fronds = [];
    const nF = Math.round(lerp(FLOOD.fronds[0], FLOOD.fronds[1], f) * (L.W / (L.U * 9)));
    for (let i = 0; i < nF; i++) {
      fronds.push({
        x: rng.range(-0.05, 1.05) * L.W, y: L.H + L.U * 0.3, len: L.U * lerp(FLOOD.frondU[0], FLOOD.frondU[1], f) * rng.range(0.7, 1.15),
        rot: rng.range(-0.55, 0.55), at: start + rng.range(0, SHOW.waveSpread * 0.6), kind: rng.next() < 0.55 ? 'rose' : 'feather', flip: rng.next() < 0.5,
      });
    }
    flowers.sort((a, b) => a.hy - b.hy);
    const stemW = Math.max(1, FLOOD.stemW * r);
    const dark = lerp(FLOOD.dark[0], FLOOD.dark[1], f);
    waves.push({
      k, f, r, flowers, fronds, start, stemW,
      stem: mix(COLORS.stem, COLORS.sky.zenith, dark), rim: rgba(mix(COLORS.stemRim, COLORS.stem, 0.3), 0.35 * (1 - dark)),
      done: Math.max(...flowers.map((w) => w.done), start + SHOW.grow),
    });
  }
  return waves;
}

function frondState(fr, T, final) {
  return final ? 1 : easeInOutSine((T - fr.at) / (SHOW.grow * 1.6));
}

function drawWave(ctx, app, wv, T, final) {
  // foliage first, then every stem in one stroke, then the heads
  for (const fr of wv.fronds) {
    const g = frondState(fr, T, final);
    if (g <= 0) continue;
    drawLeaf(ctx, app.leaves[fr.kind], fr.x, fr.y, fr.rot, fr.len * g, fr.flip);
  }
  ctx.strokeStyle = wv.stem;
  ctx.lineWidth = wv.stemW;
  ctx.lineCap = 'round';
  ctx.beginPath();
  const tips = [];
  for (const w of wv.flowers) {
    const g = final ? 1 : easeInOutSine((T - w.at) / SHOW.grow);
    tips.push(g);
    if (g <= 0) continue;
    stemPath(ctx, w.s, g);
  }
  ctx.stroke();
  for (let i = 0; i < wv.flowers.length; i++) {
    const w = wv.flowers[i];
    const g = tips[i];
    if (!w.leaf || g < w.leaf.at) continue;
    const u = popEase(clamp01((g - w.leaf.at) / 0.3));
    const [x, y] = quadAt(w.s.x0, w.s.y0, w.s.x1, w.s.y1, w.s.x2, w.s.y2, w.leaf.at);
    const [tx, ty] = quadTan(w.s.x0, w.s.y0, w.s.x1, w.s.y1, w.s.x2, w.s.y2, w.leaf.at);
    drawLeaf(ctx, app.leaves[w.leaf.kind], x, y, Math.atan2(tx, -ty) + w.leaf.side * w.leaf.open * u, w.leaf.len * u, w.leaf.side < 0);
  }
  for (const w of wv.flowers) drawFloodHead(ctx, app, w, T, final);
}

function drawFloodHead(ctx, app, w, T, final) {
  const p = final ? 1 : clamp01((T - w.at - SHOW.grow * 0.8) / SHOW.open);
  if (p <= 0) return;
  const lib = app.lib;
  const n = lib.opens;
  const o = Math.min(n - 1, smooth(p) * (n - 1));
  const k = Math.floor(o), fr = o - k;
  const scale = (w.r / lib.rPx) * lerp(0.2, 1, popEase(p));
  ctx.save();
  ctx.translate(w.hx, w.hy);
  ctx.rotate(w.rot * (0.4 + 0.6 * p));
  ctx.scale(w.flip ? -scale : scale, scale);
  const a = templateImage(lib, w.t, k, app.theme, app.light);
  ctx.drawImage(a.canvas, a.x, a.y, a.w, a.h);
  if (fr > 0.01 && k + 1 < n) {
    const b = templateImage(lib, w.t, k + 1, app.theme, app.light);
    ctx.globalAlpha = fr;
    ctx.drawImage(b.canvas, b.x, b.y, b.w, b.h);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

// ---- the bed ----
export function buildField(app) {
  app.bouquet = bouquetFlowers(app);
  app.waves = floodWaves(app);
  app.taps = [];
  resetBed(app);
}

export function resetBed(app) {
  const { L, dpr } = app;
  if (!app.bed || app.bed.width !== Math.round(L.W * dpr) || app.bed.height !== Math.round(L.H * dpr)) app.bed = makeCanvas(L.W * dpr, L.H * dpr);
  const g = app.bed.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, app.bed.width, app.bed.height);
  app.baked = { bouquet: false, waves: 0, taps: 0, veilT: SHOW.flood };
}

function veil(app, until) {
  const B = app.baked;
  const to = Math.min(until, SHOW.closeAt);
  if (to <= B.veilT) return;
  const a = 1 - Math.exp(-VEIL_RATE * (to - B.veilT));
  B.veilT = to;
  const g = app.bed.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = rgba(COLORS.sky.mid, a);
  g.fillRect(0, 0, app.bed.width, app.bed.height);
  g.globalCompositeOperation = 'source-over';
}

function bedCtx(app) {
  const g = app.bed.getContext('2d');
  g.setTransform(app.dpr, 0, 0, app.dpr, 0, 0);
  return g;
}

// Bake whatever has finished, in depth order, with the veil laid between layers.
export function bakeUpTo(app, T) {
  const B = app.baked;
  if (!B.bouquet && T >= SHOW.flood) {
    const g = bedCtx(app);
    for (const f of app.bouquet) drawBouquetFlower(g, app, f, T, true);
    g.drawImage(app.grass.canvas, 0, app.grass.top, app.L.W, app.L.H - app.grass.top);
    B.bouquet = true;
    B.veilT = SHOW.flood;
  }
  while (B.bouquet && B.waves < app.waves.length && T >= app.waves[B.waves].done) {
    const wv = app.waves[B.waves];
    veil(app, wv.done);
    drawWave(bedCtx(app), app, wv, wv.done, true);
    B.waves++;
  }
  if (B.bouquet) veil(app, T);
  while (B.taps < app.taps.length && T >= app.taps[B.taps].done) {
    const w = app.taps[B.taps];
    const g = bedCtx(app);
    drawTapFlower(g, app, w, T, true);
    B.taps++;
  }
}

// Everything not yet in the bed, drawn live.
export function drawLiveBouquet(ctx, app, T) {
  if (app.baked.bouquet) return;
  for (const f of app.bouquet) drawBouquetFlower(ctx, app, f, T, false);
  ctx.drawImage(app.grass.canvas, 0, app.grass.top, app.L.W, app.L.H - app.grass.top);
}

export function drawLiveWaves(ctx, app, T) {
  for (let k = app.baked.waves; k < app.waves.length; k++) {
    const wv = app.waves[k];
    if (T < wv.start) break;
    drawWave(ctx, app, wv, T, false);
  }
}

// ---- after the show: every touch grows one more ----
export function plantTap(app, x, y, T) {
  const rng = app.liveRng;
  const sp = pickSpecies(rng);
  const variants = app.lib.bySpecies[sp];
  const r = app.L.U * rng.range(LIVE.tapR[0], LIVE.tapR[1]);
  const bx = x + rng.range(-0.5, 0.5) * r, by = app.L.H + r * 0.5;
  app.taps.push({
    t: variants[rng.int(0, variants.length - 1)], r, hx: x, hy: y, at: T, rot: rng.range(-0.3, 0.3), flip: rng.next() < 0.5,
    s: { x0: bx, y0: by, x1: lerp(bx, x, 0.5) + rng.range(-0.4, 0.4) * r, y1: lerp(by, y, 0.5), x2: x, y2: y },
    done: T + SHOW.grow * 0.8 + SHOW.open, leaf: null, stemW: Math.max(1.2, FLOOD.stemW * r),
  });
}

function drawTapFlower(ctx, app, w, T, final) {
  const g = final ? 1 : easeInOutSine((T - w.at) / SHOW.grow);
  if (g <= 0) return;
  ctx.strokeStyle = COLORS.stem;
  ctx.lineWidth = w.stemW;
  ctx.lineCap = 'round';
  ctx.beginPath();
  stemPath(ctx, w.s, g);
  ctx.stroke();
  drawFloodHead(ctx, app, w, T, final);
}

export function drawLiveTaps(ctx, app, T) {
  for (let i = app.baked.taps; i < app.taps.length; i++) drawTapFlower(ctx, app, app.taps[i], T, false);
}

// Bounding boxes of the bouquet's heads, for the clipping check.
export function bouquetBoxes(app) {
  return app.bouquet.map((f) => {
    const c = f.head.cache;
    if (!c.canvas) return null;
    return { species: f.species, x0: f.hx + c.x, y0: f.hy + c.y, x1: f.hx + c.x + c.w, y1: f.hy + c.y + c.h };
  }).filter(Boolean);
}

export function floodCount(app) {
  return app.waves.reduce((a, w) => a + w.flowers.length, 0);
}
