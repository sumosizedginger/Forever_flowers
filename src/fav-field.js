// The flowers: first one rose while the words are written, then a bouquet that
// grows and sways under them, then the flood, wave after wave, each closer and
// larger than the last, until there is nothing left but flowers around her
// name. Whatever has finished growing is baked into canvases, so the cost of a
// frame stays flat however many petals are on screen. The bake has depth of
// field: the newest finished wave stays sharp (mid), and each time another
// wave lands, everything behind it slips into a softer, darker bed (deep), the
// way a lens focused on the front of the flood would see it.
import { BOUQUET, FLOOD, SHOW, COLORS, LIVE, DEPTH } from './fav-config.js';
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
  // the first rose: alone in the middle, growing while the words are written
  {
    const F = SHOW.first;
    const head = makeHead(rng, 'rose', app.palette.dozen[0]);
    const r = L.U * F.rU;
    head.r = r;
    const hy = Math.max(top + r, L.H * F.y);
    const f = {
      head, species: 'rose', r, hx: cx, hy, bx: cx + L.U * 0.1, by: ground + L.U * 0.2, section: -1, first: true,
      stemAt: F.stemAt, grow: F.grow, bend: L.U * 0.45, tilt: -0.05,
      hz: 0.24, amp: 0.016, ph: rng.range(0, 0.6), stemW: L.U * 0.08,
      leaves: [{ at: 0.32, side: -1, len: L.U * 0.8, open: 0.75 }, { at: 0.55, side: 1, len: L.U * 0.7, open: 0.65 }],
      bloomAt: F.bloomAt, bloomDur: F.open, order: 0,
    };
    placed.push(f);
    list.push(f);
  }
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
        bend: rng.range(-0.9, 0.9) * L.U, tilt: rng.range(-BOUQUET.tilt, BOUQUET.tilt),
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

// One gust before the flood: a bow that rolls across the field left to right.
function gustAt(T, x, W) {
  const [at, travel, dur, amt] = SHOW.gust;
  const u = (T - at - (x / W) * travel) / dur;
  if (u <= 0 || u >= 1) return 0;
  // a quick bow, a small spring back past upright, then still
  return amt * (Math.sin(Math.PI * Math.min(1, u * 1.6)) * (u < 0.625 ? 1 : 0) - 0.28 * Math.sin(Math.PI * clamp01((u - 0.625) / 0.375)));
}

function bouquetStem(f, T, final, W) {
  const g = final ? 1 : easeInOutSine((T - f.stemAt) / f.grow);
  const len = f.by - f.hy;
  const dx = final ? 0 : (Math.sin(Math.PI * 2 * f.hz * T + f.ph) * f.amp * swayAmount(T) + gustAt(T, f.hx, W)) * len;
  return {
    g, dx,
    s: { x0: f.bx, y0: f.by, x1: f.bx + (f.hx - f.bx) * 0.3 + f.bend, y1: f.by - len * 0.55, x2: f.hx + dx, y2: f.hy },
  };
}

export function drawLeaf(ctx, sprite, x, y, rot, len, flip) {
  const ratio = sprite.width / sprite.height;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(sprite, (-len * ratio) / 2, -len, len * ratio, len);
  ctx.restore();
}

// A stem that tapers: thick at the ground, fine under the head.
const TAPER = [[1, 0.62], [0.78, 0.3], [0.55, 1]];
export function taperStroke(ctx, s, g, w) {
  for (const [k, to] of TAPER) {
    ctx.lineWidth = w * k * 1.15;
    ctx.beginPath();
    stemPath(ctx, s, Math.min(g, to));
    ctx.stroke();
  }
}

function drawStem(ctx, s, g, w, color, rim) {
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  taperStroke(ctx, s, g, w);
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
  const { g, s, dx } = bouquetStem(f, T, final, app.L.W);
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
  ctx.rotate(f.tilt + dx / Math.max(1, f.by - f.hy) * 1.6);
  ctx.scale(scale, scale);
  ctx.drawImage(img.canvas, img.x, img.y, img.w, img.h);
  ctx.restore();
}

// ---- the flood ----
export function pickSpecies(rng) {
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
    const K2 = app.keep;
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        const hx = offX + j * cell + (i % 2 ? cell * 0.5 : 0) + rng.range(-FLOOD.jitter, FLOOD.jitter) * cell;
        const hy = top + (i + 0.5) * cell + rng.range(-FLOOD.jitter, FLOOD.jitter) * cell;
        // her name keeps its sky: no head over the words, and no stem through them
        if (blocked(K2, hx, hy, r)) continue;
        const sp = pickSpecies(rng);
        const variants = app.lib.bySpecies[sp];
        const rr = r * (1 + rng.range(-FLOOD.size, FLOOD.size));
        const rise = 1 - clamp01((hy - top) / Math.max(1, bottom - top));
        const at = start + SHOW.waveSpread * rise * 0.85 + rng.range(0, SHOW.waveSpread * 0.15);
        const bx = hx + rng.range(-1.1, 1.1) * rr;
        const by = L.H + rr * 0.5;
        const leaf = rng.next() < lerp(FLOOD.leafChance[0], FLOOD.leafChance[1], f)
          ? { at: rng.range(0.25, 0.6), side: rng.sign(), len: rr * rng.range(FLOOD.leafU[0], FLOOD.leafU[1]), open: rng.range(0.5, 0.95), kind: rng.next() < 0.5 ? 'rose' : 'plain' }
          : null;
        flowers.push({
          t: variants[rng.int(0, variants.length - 1)], r: rr, hx, hy, at, leaf,
          rot: rng.range(-FLOOD.rot, FLOOD.rot), flip: rng.next() < FLOOD.flip,
          s: { x0: bx, y0: by, x1: lerp(bx, hx, 0.55) + rng.range(-1.2, 1.2) * rr, y1: lerp(by, hy, 0.5), x2: hx, y2: hy },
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
  ctx.lineCap = 'round';
  const tips = [];
  for (const w of wv.flowers) tips.push(final ? 1 : easeInOutSine((T - w.at) / SHOW.grow));
  // every stem in three strokes, thick to fine, so they taper
  for (const [k, to] of TAPER) {
    ctx.lineWidth = wv.stemW * k * 1.2;
    ctx.beginPath();
    for (let i = 0; i < wv.flowers.length; i++) if (tips[i] > 0) stemPath(ctx, wv.flowers[i].s, Math.min(tips[i], to));
    ctx.stroke();
  }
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

export function drawFloodHead(ctx, app, w, T, final) {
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
  // swap to the next opening quickly, so a head is never see-through for long
  const fx = smooth((fr - 0.4) / 0.25);
  if (fx > 0.01 && k + 1 < n) {
    const b = templateImage(lib, w.t, k + 1, app.theme, app.light);
    ctx.globalAlpha = fx;
    ctx.drawImage(b.canvas, b.x, b.y, b.w, b.h);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

// ---- the clearing around her name ----
function keepOf(app) {
  const { L } = app;
  const ls = app.words.lines;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const l of ls) { x0 = Math.min(x0, l.x); x1 = Math.max(x1, l.x + l.w); y0 = Math.min(y0, l.y - l.h / 2); y1 = Math.max(y1, l.y + l.h / 2); }
  const pad = L.U * DEPTH.keep.padU;
  // each line keeps its own patch of sky, so flowers can rise right up beside a short line
  const rects = ls.map((l) => ({ x0: l.x - pad * 0.6, x1: l.x + l.w + pad * 0.6, y0: l.y - l.h / 2 - pad * 0.35, y1: l.y + l.h / 2 + pad * 0.5 }));
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, rx: (x1 - x0) / 2 + pad, ry: (y1 - y0) / 2 + pad, rects };
}

// Does a head at (x, y) of radius r, or its stem below it, touch any line's sky?
export function blocked(keep, x, y, r) {
  for (const q of keep.rects) {
    const nx = Math.max(q.x0, Math.min(x, q.x1)), ny = Math.max(q.y0, Math.min(y, q.y1));
    if (Math.hypot(x - nx, y - ny) < r * 0.78) return true;
    // a stem would rise through this line
    if (y < q.y1 && x > q.x0 - r * 0.15 && x < q.x1 + r * 0.15) return true;
  }
  return false;
}

// ---- the lens: a few huge soft flowers right in front of her eyes ----
function lensFlowers(app) {
  const { L } = app;
  const rng = makeRng(app.seed ^ 0x1e45);
  const Z = DEPTH.lens;
  const out = [];
  for (let i = 0; i < Z.n; i++) {
    const side = i % 2 ? 1 : -1;
    // white flowers blur to grey: the lens gets only the colored ones
    const sp = ['rose', 'tulip', 'cosmos'][i % 3];
    const t = app.lib.bySpecies[sp][rng.int(0, app.lib.bySpecies[sp].length - 1)];
    const r = L.U * rng.range(Z.rU[0], Z.rU[1]);
    // low and at the sides, never over the words
    const x = L.W / 2 + side * L.W * rng.range(0.32, 0.62);
    const y = L.H * rng.range(0.78, 1.05);
    out.push({ t, r, x, y, at: Z.from + i * Z.gap + rng.range(0, 0.3), rot: rng.range(-0.6, 0.6), img: null });
  }
  return out;
}

// A soft copy of a template: drawn tiny, then scaled up, so it blurs.
function softHead(app, lf) {
  if (lf.img) return lf.img;
  const a = templateImage(app.lib, lf.t, app.lib.opens - 1, app.theme, app.light);
  const Z = DEPTH.lens;
  const k = Z.px / Math.max(a.canvas.width, a.canvas.height);
  const c = makeCanvas(a.canvas.width * k, a.canvas.height * k);
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(a.canvas, 0, 0, c.width, c.height);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = rgba(COLORS.sky.zenith, Z.dark);
  g.fillRect(0, 0, c.width, c.height);
  lf.img = { canvas: c, x: a.x, y: a.y, w: a.w, h: a.h };
  return lf.img;
}

export function drawLens(ctx, app, T, cam) {
  const Z = DEPTH.lens;
  const { dpr } = app;
  for (const lf of app.lens) {
    const p = clamp01((T - lf.at) / Z.rise);
    if (p <= 0) continue;
    const e = easeInOutSine(p);
    const img = softHead(app, lf);
    // the lens is nearer than anything: it moves twice as much as the field
    const z = 1 + (cam.zoom - 1) * 2.2;
    const x = cam.ax + (lf.x - cam.ax) * z, y = cam.ay + (lf.y + (1 - e) * lf.r * 1.6 - cam.ay) * z + cam.lens;
    const sc = (lf.r / app.lib.rPx) * z;
    ctx.setTransform(dpr * sc, 0, 0, dpr * sc, dpr * x, dpr * y);
    ctx.rotate(lf.rot);
    ctx.globalAlpha = Z.alpha * smooth(p * 1.6);
    ctx.drawImage(img.canvas, img.x, img.y, img.w, img.h);
  }
  ctx.globalAlpha = 1;
}

// ---- the beds ----
export function buildField(app) {
  app.keep = keepOf(app);
  app.bouquet = bouquetFlowers(app);
  app.waves = floodWaves(app);
  app.lens = lensFlowers(app);
  app.taps = [];
  resetBed(app);
}

function bedCanvas(app, c) {
  const { L, dpr } = app;
  const w = Math.round(L.W * dpr), h = Math.round(L.H * dpr);
  if (!c || c.width !== w || c.height !== h) c = makeCanvas(w, h);
  const g = c.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, c.width, c.height);
  return c;
}

export function resetBed(app) {
  app.deep = bedCanvas(app, app.deep);
  app.bed = bedCanvas(app, app.bed); // the sharp, newest finished layer
  app.fade = bedCanvas(app, app.fade); // the layer slipping out of focus
  if (app.baked && app.baked.taps && app.look) app.look.dirty = true;
  app.baked = { bouquet: false, waves: 0, taps: 0, veilT: SHOW.flood, fadeAt: -Infinity };
}

function veil(app, until) {
  const B = app.baked;
  const to = Math.min(until, SHOW.closeAt);
  if (to <= B.veilT) return;
  const a = 1 - Math.exp(-VEIL_RATE * (to - B.veilT));
  B.veilT = to;
  const g = app.deep.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = rgba(COLORS.sky.mid, a);
  g.fillRect(0, 0, app.deep.width, app.deep.height);
  g.globalCompositeOperation = 'source-over';
}

let small = null;
// Soften a canvas in place: down, then back up. Done once per wave, never per frame.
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

function ctxOf(app, c) {
  const g = c.getContext('2d');
  g.setTransform(app.dpr, 0, 0, app.dpr, 0, 0);
  return g;
}

// A new layer lands: the sharp one slips into the deep bed, which softens once more.
function sink(app, at) {
  const B = app.baked;
  veil(app, at);
  const g = app.deep.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(app.bed, 0, 0);
  soften(app.deep, DEPTH.blur);
  const t = app.fade;
  app.fade = app.bed;
  app.bed = bedCanvas(app, t);
  B.fadeAt = at;
}

// Bake whatever has finished, in depth order.
export function bakeUpTo(app, T) {
  const B = app.baked;
  if (!B.bouquet && T >= SHOW.flood) {
    const g = ctxOf(app, app.bed);
    for (const f of app.bouquet) drawBouquetFlower(g, app, f, T, true);
    g.drawImage(app.grass.canvas, 0, app.grass.top, app.L.W, app.L.H - app.grass.top);
    B.bouquet = true;
    B.veilT = SHOW.flood;
  }
  while (B.bouquet && B.waves < app.waves.length && T >= app.waves[B.waves].done) {
    const wv = app.waves[B.waves];
    sink(app, wv.done);
    drawWave(ctxOf(app, app.bed), app, wv, wv.done, true);
    B.waves++;
  }
  if (B.bouquet) veil(app, T);
  while (B.taps < app.taps.length && T >= app.taps[B.taps].done) {
    const w = app.taps[B.taps];
    if (app.look) drawTapFlower(ctxOf(app, app.look.front), app, w, T, true);
    B.taps++;
  }
}

// The baked beds, already under the camera's transform.
export function drawBeds(ctx, app, T) {
  const B = app.baked;
  if (!B.bouquet) return;
  const W = app.L.W, H = app.L.H;
  ctx.drawImage(app.deep, 0, 0, W, H);
  const f = 1 - smooth((T - B.fadeAt) / DEPTH.settle);
  if (f > 0.01) { ctx.globalAlpha = f; ctx.drawImage(app.fade, 0, 0, W, H); ctx.globalAlpha = 1; }
  ctx.drawImage(app.bed, 0, 0, W, H);
}

// Everything not yet in the beds, drawn live.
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

// ---- after the show: every touch grows one more, reaching in toward the sky ----
export function plantTap(app, x, y, T) {
  const rng = app.liveRng;
  const sp = pickSpecies(rng);
  const variants = app.lib.bySpecies[sp];
  const lk = app.look;
  // farther out from the middle of the sky is nearer her, so larger
  const dx = x - lk.cx, dy = y - lk.cy;
  const d = Math.hypot(dx, dy) || 1;
  const rho = Math.hypot(dx / lk.rx, dy / lk.ry);
  const r = app.L.U * rng.range(LIVE.tapR[0], LIVE.tapR[1]) * Math.min(1.6, Math.max(0.7, rho * 0.6));
  const ux = d > 1 ? dx / d : 0, uy = d > 1 ? dy / d : 1;
  const reach = Math.hypot(app.L.W, app.L.H);
  const bx = x + ux * reach, by = y + uy * reach;
  const bend = rng.range(-0.5, 0.5) * r;
  app.taps.push({
    t: variants[rng.int(0, variants.length - 1)], r, hx: x, hy: y, at: T, rot: rng.range(-Math.PI, Math.PI), flip: rng.next() < 0.5,
    s: { x0: bx, y0: by, x1: lerp(bx, x, 0.6) - uy * bend, y1: lerp(by, y, 0.6) + ux * bend, x2: x, y2: y },
    done: T + SHOW.grow * 0.8 + SHOW.open, leaf: null, stemW: Math.max(1.4, FLOOD.stemW * r * 1.6),
  });
}

function drawTapFlower(ctx, app, w, T, final) {
  const g = final ? 1 : easeInOutSine((T - w.at) / SHOW.grow);
  if (g <= 0) return;
  ctx.strokeStyle = mix(COLORS.stem, COLORS.sky.zenith, 0.25);
  ctx.lineCap = 'round';
  taperStroke(ctx, w.s, g, w.stemW);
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
