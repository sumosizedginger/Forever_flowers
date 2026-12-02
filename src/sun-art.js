// Everything that is painted once: the sky and the land in three lights
// (gray dawn, warm day, night), the sunflower heads at six stages of opening
// in two colors (asleep and awake), Lil Sun's body and rays, the cloud, the
// rainbow, her nightcap and the words. A frame only places these images.
import { COLORS, SIZE, TEXT } from './sun-config.js';
import { makeCanvas } from './sprites.js';
import { rgba, mix, TAU, GOLDEN } from './util.js';

export const STAGES = [0, 0.2, 0.4, 0.6, 0.8, 1];

function ctx2(w, h, dpr) {
  const c = makeCanvas(w * dpr, h * dpr);
  const g = c.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { c, g };
}

// ---- the land: one shape, painted in each light ----
export function landShape(L) {
  const { W, H } = L;
  const e = (x) => (x - W / 2) / (W / 2);
  return {
    far: (x) => H * (0.548 + 0.06 * Math.exp(-((e(x) / 0.32) ** 2))) + Math.sin(x / W * 6.1 + 0.5) * H * 0.012 + Math.sin(x / W * 15) * H * 0.003,
    hill: (x) => H * (SIZE.hillY + 0.085 * e(x) * e(x)) + Math.sin(x / W * 5.3 + 1) * H * 0.004,
    ground: (x) => H * SIZE.groundY + Math.sin(x / W * 7.7 + 2) * H * 0.008 + Math.sin(x / W * 19 + 0.4) * H * 0.003,
    mid: (x) => H * 0.745 + Math.sin(x / W * 11 + 1.3) * H * 0.006 + Math.sin(x / W * 23) * H * 0.003,
    front: (x) => H * 0.912 + Math.sin(x / W * 13 + 0.7) * H * 0.006 + Math.sin(x / W * 31 + 2) * H * 0.003,
  };
}

function fillUnder(g, W, H, f, top, bottom) {
  const steps = Math.max(24, Math.ceil(W / 8));
  g.beginPath();
  g.moveTo(-2, H + 2);
  for (let i = 0; i <= steps; i++) { const x = (i / steps) * (W + 4) - 2; g.lineTo(x, f(x)); }
  g.lineTo(W + 2, H + 2);
  g.closePath();
  let y0 = H;
  for (let i = 0; i <= 8; i++) y0 = Math.min(y0, f((i / 8) * W));
  const grad = g.createLinearGradient(0, y0, 0, H);
  grad.addColorStop(0, top);
  grad.addColorStop(1, bottom);
  g.fillStyle = grad;
  g.fill();
}

export function paintSky(L, pal, night, rng) {
  const { W, H } = L;
  const { c, g } = ctx2(W, H, 0.5);
  const grad = g.createLinearGradient(0, 0, 0, H * 0.72);
  grad.addColorStop(0, pal.top);
  grad.addColorStop(0.55, pal.mid);
  grad.addColorStop(1, pal.low);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  // a soft haze where the sky meets the hill
  const hz = g.createRadialGradient(W / 2, H * 0.7, 0, W / 2, H * 0.7, Math.max(W, H) * 0.6);
  hz.addColorStop(0, rgba(pal.low, 0.55));
  hz.addColorStop(1, rgba(pal.low, 0));
  g.fillStyle = hz;
  g.fillRect(0, 0, W, H);
  const img = g.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  let sd = 991;
  for (let i = 0; i < d.length; i += 4) { sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0; const v = ((sd >>> 24) / 255 - 0.5) * 3; d[i] += v; d[i + 1] += v; d[i + 2] += v; }
  g.putImageData(img, 0, 0);
  if (night) {
    const n = Math.round((W * H) / 2600);
    for (let i = 0; i < n; i++) {
      const y = rng.range(0, H * 0.62);
      g.fillStyle = rgba('#F2EEFF', rng.range(0.25, 0.75) * (1 - y / (H * 0.7)));
      g.beginPath();
      g.arc(rng.range(0, W), y, rng.next() < 0.9 ? rng.range(0.5, 1.1) : rng.range(1.3, 2), 0, TAU);
      g.fill();
    }
    const mx = W * 0.2, my = H * 0.12, mr = L.U * 0.36;
    const mh = g.createRadialGradient(mx, my, mr * 0.8, mx, my, mr * 5);
    mh.addColorStop(0, rgba(COLORS.moon, 0.22));
    mh.addColorStop(1, rgba(COLORS.moon, 0));
    g.fillStyle = mh;
    g.fillRect(mx - mr * 5, my - mr * 5, mr * 10, mr * 10);
    // a crescent, cut out on its own so the glow around it stays whole
    const mc = makeCanvas(Math.ceil(mr * 2.2), Math.ceil(mr * 2.2));
    const q = mc.getContext('2d');
    q.fillStyle = COLORS.moon;
    q.beginPath();
    q.arc(mr * 1.1, mr * 1.1, mr, 0, TAU);
    q.fill();
    q.globalCompositeOperation = 'destination-out';
    q.beginPath();
    q.arc(mr * 1.1 + mr * 0.42, mr * 1.1 - mr * 0.18, mr * 0.9, 0, TAU);
    q.fill();
    g.drawImage(mc, mx - mr * 1.1, my - mr * 1.1);
  }
  return c;
}

export function paintLand(L, pal, shape, rng) {
  const { W, H, dpr } = L;
  const y0 = Math.floor(H * 0.5);
  const { c, g } = ctx2(W, H - y0, dpr);
  g.translate(0, -y0);
  fillUnder(g, W, H, shape.far, mix(pal.hillBack, pal.low, 0.25), pal.hillBack);
  fillUnder(g, W, H, shape.hill, mix(pal.hill, pal.low, 0.18), pal.hill);
  fillUnder(g, W, H, shape.ground, pal.ground, mix(pal.ground, '#000000', 0.08));
  // little tufts of grass on the hill
  g.strokeStyle = rgba(mix(pal.hill, '#000000', 0.18), 0.5);
  g.lineCap = 'round';
  g.lineWidth = Math.max(1, L.U * 0.03);
  for (let i = 0; i < 70; i++) {
    const x = rng.range(0, W), y0 = shape.hill(x) + rng.range(0.01, 0.1) * H;
    if (y0 > shape.ground(x)) continue;
    const h = L.U * rng.range(0.08, 0.18);
    g.beginPath();
    g.moveTo(x - h * 0.3, y0); g.lineTo(x - h * 0.5, y0 - h);
    g.moveTo(x, y0); g.lineTo(x + h * 0.1, y0 - h * 1.2);
    g.moveTo(x + h * 0.3, y0); g.lineTo(x + h * 0.6, y0 - h * 0.9);
    g.stroke();
  }
  return { c, y0 };
}

// A band of ground laid over a row of stems, hiding where they go in.
export function paintLip(L, pal, f, dark, rng, top) {
  const { W, H, dpr } = L;
  const y0 = Math.floor(H * top);
  const { c, g } = ctx2(W, H - y0, dpr);
  g.translate(0, -y0);
  const col = mix(pal.ground, '#000000', dark);
  fillUnder(g, W, H, f, col, mix(col, '#000000', 0.12));
  g.strokeStyle = col;
  g.lineCap = 'round';
  g.lineWidth = Math.max(1.2, L.U * 0.05);
  for (let x = rng.range(0, 6); x < W; x += L.U * rng.range(0.12, 0.3)) {
    const y0 = f(x) + 2, h = L.U * rng.range(0.12, 0.3);
    g.beginPath();
    g.moveTo(x, y0);
    g.quadraticCurveTo(x + h * 0.1, y0 - h * 0.6, x + rng.range(-0.3, 0.3) * h, y0 - h);
    g.stroke();
  }
  return { c, y0 };
}

// ---- sunflowers ----
function petal(g, len, wid) {
  g.beginPath();
  g.moveTo(0, 0);
  g.bezierCurveTo(wid * 0.95, -len * 0.22, wid * 0.8, -len * 0.86, 0, -len);
  g.bezierCurveTo(-wid * 0.8, -len * 0.86, -wid * 0.95, -len * 0.22, 0, 0);
}

// One head at opening o, centered, radius R, in the awake or sleepy colors.
function paintHead(R, dpr, o, awake) {
  const S = R * 2.6;
  const { c, g } = ctx2(S, S, dpr);
  g.translate(S / 2, S / 2);
  const P = awake ? COLORS.petal : COLORS.petalSleep;
  const PD = awake ? COLORS.petalDeep : COLORS.petalSleepDeep;
  const green = awake ? COLORS.stem : COLORS.stemSleep;
  const greenD = awake ? COLORS.stemDark : mix(COLORS.stemSleep, '#000000', 0.2);
  if (o === 0) {
    // a closed bud, tip up: green sepals wrapped round a peek of petal
    for (const [a, w] of [[-0.5, 0.16], [0.5, 0.16], [0, 0.18]]) {
      g.save(); g.rotate(a * 0.7);
      g.fillStyle = P;
      petal(g, R * 0.78, R * w);
      g.fill();
      g.restore();
    }
    const bg = g.createLinearGradient(0, -R * 0.5, 0, R * 0.5);
    bg.addColorStop(0, green);
    bg.addColorStop(1, greenD);
    g.fillStyle = bg;
    g.beginPath();
    g.ellipse(0, R * 0.04, R * 0.38, R * 0.48, 0, 0, TAU);
    g.fill();
    for (const a of [-0.75, -0.25, 0.25, 0.75]) {
      g.save(); g.rotate(a); g.translate(0, R * 0.2);
      g.fillStyle = mix(green, greenD, 0.3);
      petal(g, R * 0.62, R * 0.17);
      g.fill();
      g.restore();
    }
    return c;
  }
  const len = R * (0.42 + 0.58 * o);
  // pointed green sepals behind the petals
  g.fillStyle = greenD;
  for (let i = 0; i < 12; i++) {
    g.save(); g.rotate((i / 12) * TAU + 0.13);
    petal(g, len * 0.86, R * 0.12);
    g.fill();
    g.restore();
  }
  for (const [ring, k, off, col] of [[0, 1, 0, P], [1, 0.84, 0.5, mix(P, PD, 0.35)]]) {
    const n = 13;
    for (let i = 0; i < n; i++) {
      g.save();
      g.rotate(((i + off) / n) * TAU + ring * 0.07);
      const pg = g.createLinearGradient(0, 0, 0, -len * k);
      pg.addColorStop(0, PD);
      pg.addColorStop(0.45, col);
      pg.addColorStop(1, mix(col, '#FFF4D0', ring ? 0.05 : 0.18));
      g.fillStyle = pg;
      petal(g, len * k, R * (0.17 + 0.05 * o));
      g.fill();
      g.restore();
    }
  }
  return c;
}

function paintDisc(R, dpr, awake) {
  const S = R * 2.2;
  const { c, g } = ctx2(S, S, dpr);
  g.translate(S / 2, S / 2);
  const d = awake ? COLORS.disc : mix(COLORS.disc, COLORS.petalSleepDeep, 0.45);
  const rim = awake ? COLORS.discRim : mix(COLORS.discRim, COLORS.petalSleepDeep, 0.4);
  const grad = g.createRadialGradient(-R * 0.2, -R * 0.25, R * 0.05, 0, 0, R);
  grad.addColorStop(0, mix(d, COLORS.seed, 0.6));
  grad.addColorStop(0.7, d);
  grad.addColorStop(1, rim);
  g.fillStyle = grad;
  g.beginPath();
  g.arc(0, 0, R, 0, TAU);
  g.fill();
  // seeds in the golden spiral, the way real sunflowers grow them
  for (let i = 1; i < 90; i++) {
    const rr = R * 0.92 * Math.sqrt(i / 90), a = i * GOLDEN;
    g.fillStyle = rgba(i % 2 ? COLORS.seed : rim, 0.55);
    g.beginPath();
    g.arc(Math.cos(a) * rr, Math.sin(a) * rr, R * 0.045, 0, TAU);
    g.fill();
  }
  return c;
}

function paintLeaf(len, dpr, awake) {
  const { c, g } = ctx2(len * 1.1, len * 0.7, dpr);
  g.translate(len * 0.04, len * 0.35);
  const lg = g.createLinearGradient(0, -len * 0.3, 0, len * 0.3);
  lg.addColorStop(0, awake ? COLORS.leaf : COLORS.leafSleep);
  lg.addColorStop(1, awake ? COLORS.leafDark : mix(COLORS.leafSleep, '#000000', 0.2));
  g.fillStyle = lg;
  g.beginPath();
  g.moveTo(0, 0);
  g.bezierCurveTo(len * 0.2, -len * 0.34, len * 0.75, -len * 0.3, len, 0);
  g.bezierCurveTo(len * 0.75, len * 0.26, len * 0.2, len * 0.3, 0, 0);
  g.fill();
  g.strokeStyle = rgba(awake ? '#9CD27E' : '#8A9A8C', 0.55);
  g.lineWidth = Math.max(0.8, len * 0.025);
  g.beginPath();
  g.moveTo(len * 0.04, 0);
  g.quadraticCurveTo(len * 0.5, -len * 0.04, len * 0.94, 0);
  g.stroke();
  return c;
}

export function paintFlowers(R, dpr, leafLen) {
  const heads = { awake: STAGES.map((o) => paintHead(R, dpr, o, true)), sleep: STAGES.map((o) => paintHead(R, dpr, o, false)) };
  return {
    R, heads,
    disc: { awake: paintDisc(R * 0.36, dpr, true), sleep: paintDisc(R * 0.36, dpr, false) },
    leaf: { awake: paintLeaf(leafLen, dpr, true), sleep: paintLeaf(leafLen, dpr, false) },
    leafLen,
  };
}

// ---- Lil Sun ----
export function paintSun(r, dpr) {
  const S = r * 2.4;
  const body = ctx2(S, S, dpr);
  const g = body.g;
  g.translate(S / 2, S / 2);
  const C = COLORS.sun;
  const grad = g.createRadialGradient(-r * 0.28, -r * 0.32, r * 0.05, 0, 0, r);
  grad.addColorStop(0, C.center);
  grad.addColorStop(0.62, C.body);
  grad.addColorStop(1, C.rim);
  g.fillStyle = grad;
  g.beginPath();
  g.arc(0, 0, r, 0, TAU);
  g.fill();
  // a soft light along the top edge, like the sheet's matte shine
  const sh = g.createRadialGradient(-r * 0.3, -r * 0.45, 0, -r * 0.3, -r * 0.45, r * 0.6);
  sh.addColorStop(0, rgba('#FFF2C8', 0.5));
  sh.addColorStop(1, rgba('#FFF2C8', 0));
  g.fillStyle = sh;
  g.beginPath();
  g.arc(0, 0, r, 0, TAU);
  g.fill();
  const ray = (col, rim) => {
    // a gumdrop pointing along +x: narrow where it meets her, round at the end
    const len = r * 0.7, wid = r * 0.52;
    const { c, g: q } = ctx2(len * 1.2, wid * 1.2, dpr);
    q.translate(len * 0.1, wid * 0.6);
    const rg = q.createLinearGradient(0, 0, len, 0);
    rg.addColorStop(0, rim);
    rg.addColorStop(0.55, col);
    rg.addColorStop(1, mix(col, '#FFF0C0', 0.3));
    q.fillStyle = rg;
    q.beginPath();
    q.moveTo(0, 0);
    q.bezierCurveTo(len * 0.1, -wid * 0.3, len * 0.45, -wid * 0.52, len * 0.72, -wid * 0.5);
    q.bezierCurveTo(len * 1.02, -wid * 0.46, len * 1.02, wid * 0.46, len * 0.72, wid * 0.5);
    q.bezierCurveTo(len * 0.45, wid * 0.52, len * 0.1, wid * 0.3, 0, 0);
    q.fill();
    return { c, len, wid };
  };
  const cheek = ctx2(r * 0.6, r * 0.6, dpr);
  const cg = cheek.g.createRadialGradient(r * 0.3, r * 0.3, 0, r * 0.3, r * 0.3, r * 0.3);
  cg.addColorStop(0, rgba(COLORS.face.cheek, 0.95));
  cg.addColorStop(0.55, rgba(COLORS.face.cheek, 0.6));
  cg.addColorStop(1, rgba(COLORS.face.cheek, 0));
  cheek.g.fillStyle = cg;
  cheek.g.fillRect(0, 0, r * 0.6, r * 0.6);
  return { r, S, body: body.c, ray: ray(C.ray, C.rayRim), pink: ray(C.blushRay, mix(C.blushRay, '#E77F95', 0.5)), cheek: cheek.c, cap: paintCap(r, dpr) };
}

function paintCap(r, dpr) {
  const S = r * 2.2;
  const { c, g } = ctx2(S, S, dpr);
  g.translate(S * 0.4, S * 0.62);
  const C = COLORS.cap;
  const cg = g.createLinearGradient(-r, 0, r, -r);
  cg.addColorStop(0, C.capDark);
  cg.addColorStop(1, C.cap);
  g.fillStyle = cg;
  g.beginPath();
  g.moveTo(-r * 0.78, 0);
  g.bezierCurveTo(-r * 0.6, -r * 0.95, r * 0.5, -r * 1.3, r * 1.05, -r * 0.55);
  g.bezierCurveTo(r * 0.75, -r * 0.6, r * 0.55, -r * 0.4, r * 0.78, 0);
  g.closePath();
  g.fill();
  g.fillStyle = C.pom;
  g.beginPath();
  g.ellipse(0, -r * 0.02, r * 0.86, r * 0.16, 0, 0, TAU);
  g.fill();
  g.beginPath();
  g.arc(r * 1.08, -r * 0.5, r * 0.2, 0, TAU);
  g.fill();
  return { c, ox: S * 0.4, oy: S * 0.62, S };
}

// ---- the cloud ----
const PUFFS = [[-0.3, 0.02, 0.25], [-0.06, -0.14, 0.31], [0.22, -0.06, 0.26], [0.4, 0.08, 0.18], [-0.46, 0.12, 0.15], [0.05, 0.1, 0.27]];

export function paintCloud(w, dpr, happy) {
  // sized to the painted puffs, so nothing is shaved off
  const S = w * 1.3;
  const { c, g } = ctx2(S, S * 0.68, dpr);
  g.translate(S / 2, S * 0.38);
  const C = COLORS.cloud;
  const grad = g.createLinearGradient(0, -w * 0.45, 0, w * 0.25);
  grad.addColorStop(0, happy ? C.happy : C.top);
  grad.addColorStop(0.6, happy ? mix(C.happy, C.body, 0.4) : C.body);
  grad.addColorStop(1, happy ? C.body : C.under);
  g.fillStyle = grad;
  g.beginPath();
  for (const [x, y, rr] of PUFFS) { g.moveTo(x * w + rr * w, y * w); g.arc(x * w, y * w, rr * w, 0, TAU); }
  g.roundRect ? g.roundRect(-w * 0.5, -w * 0.02, w, w * 0.24, w * 0.12) : g.rect(-w * 0.5, -w * 0.02, w, w * 0.24);
  g.fill();
  const hl = g.createRadialGradient(-w * 0.1, -w * 0.3, 0, -w * 0.1, -w * 0.3, w * 0.4);
  hl.addColorStop(0, rgba('#EEF1FA', happy ? 0.5 : 0.28));
  hl.addColorStop(1, rgba('#EEF1FA', 0));
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = hl;
  g.fillRect(-w, -w, w * 2, w * 2);
  return { c, S, h: S * 0.68, oy: S * 0.38 };
}

export function paintRainbow(R, dpr) {
  const { c, g } = ctx2(R * 2.1, R * 1.06, dpr);
  g.translate(R * 1.05, R * 1.05);
  const bands = COLORS.rainbow;
  const bw = R * 0.055;
  g.lineWidth = bw * 1.25;
  bands.forEach((col, i) => {
    g.strokeStyle = rgba(col, 0.75);
    g.beginPath();
    g.arc(0, 0, R - i * bw, Math.PI, TAU);
    g.stroke();
  });
  // soften the ends into the hill
  g.globalCompositeOperation = 'destination-out';
  const f = g.createLinearGradient(0, -R * 0.35, 0, 0);
  f.addColorStop(0, 'rgba(0,0,0,0)');
  f.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = f;
  g.fillRect(-R * 1.1, -R * 0.35, R * 2.2, R * 0.36);
  return { c, R };
}

// ---- the words ----
// The greeting, handwritten, broken into balanced lines that fit the screen.
// Each line's place in the sprite is kept so it can be written in, in order.
export function paintWords(L, text, color, scale = 1) {
  const maxW = Math.min(L.W * 0.86, L.U * 12);
  const m = makeCanvas(4, 4).getContext('2d');
  let size = Math.max(18, Math.round(L.U * TEXT.sizeU * scale));
  const wrap = () => {
    m.font = `${size}px ${TEXT.script}`;
    const words = text.split(' ');
    const total = m.measureText(text).width;
    for (let n = 1; n <= 4; n++) {
      const target = Math.min(maxW, (total / n) * 1.12);
      const lines = [];
      let cur = '';
      for (const wd of words) {
        const t = cur ? cur + ' ' + wd : wd;
        if (cur && m.measureText(t).width > target) { lines.push(cur); cur = wd; } else cur = t;
      }
      lines.push(cur);
      if (lines.length <= n && lines.every((l) => m.measureText(l).width <= maxW)) return lines;
    }
    return null;
  };
  let lines = wrap();
  while (!lines && size > 14) { size = Math.floor(size * 0.9); lines = wrap(); }
  m.font = `${size}px ${TEXT.script}`;
  const lh = size * 1.32;
  const widths = lines.map((l) => Math.ceil(m.measureText(l).width));
  const w = Math.max(...widths) + size;
  const h = Math.ceil(lh * lines.length + size * 0.6);
  const { c, g } = ctx2(w, h, L.dpr);
  g.font = `${size}px ${TEXT.script}`;
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  g.fillStyle = color;
  const rows = lines.map((l, i) => {
    const y = size * 0.3 + lh * (i + 0.5);
    g.fillText(l, w / 2, y + size * 0.04);
    return { x: (w - widths[i]) / 2 - size * 0.12, w: widths[i] + size * 0.24, y: y - lh / 2, h: lh };
  });
  return { c, w, h, size, rows };
}

// A small handwritten note at the bottom: what she can do. It goes away
// the moment she starts playing.
export function paintHint(L, lines) {
  let size = Math.round(Math.max(12, Math.min(21, L.U * 0.42)));
  const m = makeCanvas(4, 4).getContext('2d');
  const measure = () => { m.font = `${size}px ${TEXT.script}`; return Math.max(...lines.map((l) => m.measureText(l).width)); };
  let tw = measure();
  // always fits, with a margin, on the narrowest phone
  while (tw + size * 2.2 > L.W - 24 && size > 11) { size -= 1; tw = measure(); }
  const lh = size * 1.3;
  const w = Math.ceil(tw + size * 2.2), h = Math.ceil(lh * lines.length + size * 1.1);
  const { c, g } = ctx2(w, h, L.dpr);
  g.fillStyle = 'rgba(42, 30, 52, 0.34)';
  g.beginPath();
  g.roundRect ? g.roundRect(0, 0, w, h, h * 0.42) : g.rect(0, 0, w, h);
  g.fill();
  g.font = `${size}px ${TEXT.script}`;
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  g.fillStyle = '#FFF1DC';
  lines.forEach((l, i) => g.fillText(l, w / 2, size * 0.55 + lh * (i + 0.5)));
  return { c, w, h };
}
