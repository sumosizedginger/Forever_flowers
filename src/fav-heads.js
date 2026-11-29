// Every head on the page. The bouquet's flowers each keep their own image,
// re-rendered only when their opening changes. The flood shares a small
// library of templates (a few poses and colors of each flower at three
// openings), rendered a few per frame while the words are still being read.
import { HEADS, PETAL } from './config-flora.js';
import { SPRITE } from './config.js';
import { TEMPLATE, COLORS } from './fav-config.js';
import { makeCanvas } from './sprites.js';
import { headBounds, renderHead } from './petal3d.js';
import { makePose, rgbOf } from './light3d.js';
import { roseModel, rosePalette, roseParts, daisyModel, daisyParts, cosmosModel, cosmosParts } from './models.js';
import { tulipModel, tulipPalette, tulipParts, daffodilModel, daffodilParts } from './fav-models.js';
import { TAU } from './util.js';

export const SPECIES = ['rose', 'tulip', 'daffodil', 'cosmos', 'daisy'];

// A head: species, color and a model chosen once.
export function makeHead(rng, species, color) {
  const f = { species, color, petalRot: rng.range(0, TAU), cache: { q: -1, still: 0 }, box: null };
  if (species === 'rose') f.model = roseModel(rng);
  else if (species === 'tulip') f.model = tulipModel(rng);
  else if (species === 'daffodil') f.model = daffodilModel(rng);
  else if (species === 'cosmos') f.model = cosmosModel(rng);
  else f.model = daisyModel(rng);
  f.pose = makePose(f.model.pitch, f.model.yaw);
  return f;
}

function partsOf(f, e, theme, lod) {
  const green = theme.leafRgb || (theme.leafRgb = rgbOf(theme.leaf[1]));
  if (f.species === 'rose') {
    if (!f.pal) f.pal = rosePalette(theme, f.color, false);
    return roseParts(f, e, f.pal, lod);
  }
  if (f.species === 'tulip') {
    if (!f.pal) f.pal = tulipPalette(f.color);
    return tulipParts(f, e, f.pal, green, lod);
  }
  if (f.species === 'daffodil') return daffodilParts(f, e, green, lod);
  if (f.species === 'cosmos') return cosmosParts(f, e, theme, lod);
  return daisyParts(f, e, theme, lod);
}

// The head's reach in head radii around the stem tip, over its whole opening.
export function boxOf(f, theme) {
  if (f.box) return f.box;
  let b = null;
  for (const e of HEADS.boundAt) {
    const k = headBounds(partsOf(f, e, theme, true), f.pose);
    b = b ? { x0: Math.min(b.x0, k.x0), y0: Math.min(b.y0, k.y0), x1: Math.max(b.x1, k.x1), y1: Math.max(b.y1, k.y1) } : k;
  }
  f.box = b;
  return b;
}

function renderInto(c, f, e, theme, light, r, scale, lod) {
  const b = boxOf(f, theme);
  const m = HEADS.pad;
  const w = (b.x1 - b.x0 + m * 2) * r, h = (b.y1 - b.y0 + m * 2) * r;
  const pw = Math.ceil(w * scale), ph = Math.ceil(h * scale);
  if (!c.canvas || c.canvas.width !== pw || c.canvas.height !== ph) c.canvas = makeCanvas(pw, ph);
  const g = c.canvas.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, pw, ph);
  g.setTransform(scale, 0, 0, scale, (m - b.x0) * r * scale, (m - b.y0) * r * scale);
  renderHead(g, partsOf(f, e, theme, lod), f.pose, light, r);
  c.x = (b.x0 - m) * r; c.y = (b.y0 - m) * r; c.w = w; c.h = h;
  return c;
}

// A bouquet head's image for this opening, lighter while it is still opening.
// force renders it in full now (before it is baked into the bed).
export function headImage(f, open, theme, light, dpr, force) {
  const c = f.cache;
  const q = Math.round(Math.min(1, Math.max(0, open)) / PETAL.openStep) * PETAL.openStep;
  if (c.q !== q) { c.q = q; c.still = 0; } else if (c.still < HEADS.settle) c.still++;
  if (force) c.still = HEADS.settle;
  const lod = c.still < HEADS.settle;
  const key = `${q}|${f.r.toFixed(2)}|${dpr}`;
  if (c.key === key && (c.lod === lod || !c.lod)) return c;
  renderInto(c, f, q, theme, light, f.r, dpr * SPRITE.cacheScale, lod);
  c.key = key;
  c.lod = lod;
  return c;
}

// ---- templates for the flood ----
function colorFor(species, i) {
  if (species === 'rose') return COLORS.floodRoses[i % COLORS.floodRoses.length];
  if (species === 'tulip') return COLORS.tulips[i % COLORS.tulips.length];
  if (species === 'cosmos') return i % 3;
  return 0;
}

export function makeLibrary(rng, rPx, dpr) {
  const lib = { bySpecies: {}, queue: [], rPx, dpr, done: 0, total: 0, opens: TEMPLATE.opens.length };
  for (const sp of SPECIES) {
    lib.bySpecies[sp] = [];
    for (let i = 0; i < TEMPLATE.variants[sp]; i++) {
      const f = makeHead(rng, sp, colorFor(sp, i));
      const t = { f, imgs: TEMPLATE.opens.map(() => ({ canvas: null })), ready: 0 };
      lib.bySpecies[sp].push(t);
      // full openings first: they are needed first and longest
      for (let k = TEMPLATE.opens.length - 1; k >= 0; k--) lib.queue.push([t, k]);
    }
  }
  lib.total = lib.queue.length;
  return lib;
}

function renderTemplate(lib, t, k, theme, light) {
  if (t.imgs[k].canvas) return;
  renderInto(t.imgs[k], t.f, TEMPLATE.opens[k], theme, light, lib.rPx, lib.dpr, false);
  t.ready++;
  lib.done++;
}

// Render queued templates for up to budget ms (all of them if budget is Infinity).
export function pumpLibrary(lib, theme, light, budget) {
  const t0 = performance.now();
  while (lib.queue.length && performance.now() - t0 < budget) {
    const [t, k] = lib.queue.shift();
    renderTemplate(lib, t, k, theme, light);
  }
}

// A template's image at opening index k, rendered now if it is not ready yet.
export function templateImage(lib, t, k, theme, light) {
  if (!t.imgs[k].canvas) renderTemplate(lib, t, k, theme, light);
  return t.imgs[k];
}
