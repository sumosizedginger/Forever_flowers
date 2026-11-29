// The only words on the page: three lines that write themselves in light at
// the start, and one at the end. Each line is set once into its own canvas
// with a soft glow (blurred by scaling, never by a filter) and revealed by a
// moving gradient, a small spark riding the pen.
import { WORDS, COLORS } from './fav-config.js';
import { makeCanvas, glow } from './sprites.js';
import { rgba, clamp01, smooth } from './util.js';

let scratch = null;

function fontOf(kind, px) {
  return kind === 'script' ? `${px}px ${WORDS.script}` : `italic ${px}px ${WORDS.serif}`;
}

function measure(text, kind, px) {
  const g = makeCanvas(4, 4).getContext('2d');
  g.font = fontOf(kind, px);
  return g.measureText(text).width;
}

// Largest size up to want that fits within maxW.
function fit(text, kind, want, maxW) {
  const w = measure(text, kind, want);
  return w <= maxW ? want : Math.floor(want * (maxW / w));
}

function setLine(text, kind, px, color, dpr) {
  const w = Math.ceil(measure(text, kind, px)) + px * 0.6;
  const h = Math.ceil(px * 1.7);
  const c = makeCanvas(w * dpr, h * dpr);
  const g = c.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.font = fontOf(kind, px);
  g.textBaseline = 'middle';
  g.fillStyle = color;
  g.fillText(text, px * 0.3, h * 0.52);
  // the glow: the same line set small and scaled up, so it blurs
  const k = WORDS.glowScale;
  const pad = px * 1.2;
  const sw = Math.max(1, Math.ceil((w + pad * 2) / k)), sh = Math.max(1, Math.ceil((h + pad * 2) / k));
  const small = makeCanvas(sw, sh);
  const sg = small.getContext('2d');
  sg.setTransform(1 / k, 0, 0, 1 / k, pad / k, pad / k);
  sg.font = fontOf(kind, px);
  sg.textBaseline = 'middle';
  sg.fillStyle = WORDS.glow;
  sg.fillText(text, px * 0.3, h * 0.52);
  const halo = makeCanvas(Math.ceil((w + pad * 2) / 2), Math.ceil((h + pad * 2) / 2));
  const hg = halo.getContext('2d');
  hg.imageSmoothingQuality = 'high';
  hg.drawImage(small, 0, 0, halo.width, halo.height);
  return { text, c, halo, w, h, pad, px };
}

// Lay out the opening lines and the closing line for this screen and name.
export function buildWords(L, name) {
  const { W, H, U, dpr, portrait } = L;
  const maxW = W * WORDS.maxWidth;
  const px = fit(WORDS.open[1], 'serif', Math.max(15, U * WORDS.sizeU), maxW);
  const lines = [];
  let y = H * (portrait ? WORDS.topAt : WORDS.topLand);
  for (const t of WORDS.open) {
    lines.push({ ...setLine(t, 'serif', px, WORDS.color, dpr), y });
    y += px * WORDS.lineGap;
  }
  if (name) {
    const npx = fit(name + '.', 'script', Math.max(28, U * WORDS.nameSizeU), maxW);
    y += npx * (WORDS.nameGap - 1) * 0.6;
    lines.push({ ...setLine(name + '.', 'script', npx, WORDS.nameColor, dpr), y: y + npx * 0.2, name: true });
  }
  const cpx = fit(WORDS.close, 'serif', Math.max(17, U * WORDS.closeSizeU), maxW);
  const close = { ...setLine(WORDS.close, 'serif', cpx, WORDS.color, dpr), y: H * 0.5 };
  for (const l of [...lines, close]) l.x = (W - l.w) / 2;
  return { lines, close, bottom: y + px };
}

// Draw a line written up to p (0 to 1) at alpha a.
export function drawLine(ctx, l, p, a, dpr) {
  if (p <= 0 || a <= 0) return;
  const e = smooth(p);
  ctx.globalAlpha = a * WORDS.glowAlpha * e;
  ctx.drawImage(l.halo, l.x - l.pad, l.y - l.h / 2 - l.pad, l.w + l.pad * 2, l.h + l.pad * 2);
  ctx.globalAlpha = a;
  if (p >= 1) {
    ctx.drawImage(l.c, l.x, l.y - l.h / 2, l.w, l.h);
  } else {
    const cw = l.c.width, ch = l.c.height;
    if (!scratch || scratch.width < cw || scratch.height < ch) scratch = makeCanvas(Math.max(cw, scratch ? scratch.width : 0), Math.max(ch, scratch ? scratch.height : 0));
    const g = scratch.getContext('2d');
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, scratch.width, scratch.height);
    g.drawImage(l.c, 0, 0);
    g.globalCompositeOperation = 'destination-in';
    const f = WORDS.feather;
    const cut = p * (1 + f) * cw;
    const grad = g.createLinearGradient(cut - f * cw, 0, cut, 0);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, cw, ch);
    g.globalCompositeOperation = 'source-over';
    ctx.drawImage(scratch, 0, 0, cw, ch, l.x, l.y - l.h / 2, cw / dpr, ch / dpr);
    // the pen
    const sx = l.x + Math.min(l.w, (cut - f * cw * 0.5) / dpr), r = l.px * WORDS.spark;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = a * 0.55 * Math.sin(Math.PI * clamp01(p * 1.05));
    ctx.drawImage(glow(COLORS.firefly), sx - r, l.y - r, r * 2, r * 2);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.globalAlpha = 1;
}

// How far a line is written at time T, given its start and duration.
export const written = (T, at, dur) => clamp01((T - at) / dur);

export function scrimStyle(ctx, L, a) {
  const { W, H } = L;
  const g = ctx.createRadialGradient(W / 2, H * 0.5, 0, W / 2, H * 0.5, Math.max(W, H) * 0.42);
  g.addColorStop(0, rgba(COLORS.scrim, 0.78 * a));
  g.addColorStop(0.45, rgba(COLORS.scrim, 0.5 * a));
  g.addColorStop(1, rgba(COLORS.scrim, 0));
  return g;
}
