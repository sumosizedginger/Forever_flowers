// The room and everything in it that is not a character: the wall, the
// fireplace and its fire, the mantel with its garland, the globe's base and
// glass, the tree and its lights, the presents and the mistletoe.
import { COLORS, SPOTS, MANTEL } from './globe-config.js';
import { ell, circ, line, curve, at, roundRect, shadeIn, TAU } from './globe-draw.js';
import { makeCanvas } from './sprites.js';
import { pickEll } from './globe-fig.js';
import { rgba } from './util.js';

// ---- cached glows: one soft radial sprite per color, drawn additively ----
const glows = new Map();
export function glowSprite(color) {
  if (glows.has(color)) return glows.get(color);
  const px = 128, c = makeCanvas(px, px), g = c.getContext('2d');
  const gr = g.createRadialGradient(px / 2, px / 2, 0, px / 2, px / 2, px / 2);
  gr.addColorStop(0, rgba(color, 1)); gr.addColorStop(0.25, rgba(color, 0.5)); gr.addColorStop(0.6, rgba(color, 0.12)); gr.addColorStop(1, rgba(color, 0));
  g.fillStyle = gr; g.fillRect(0, 0, px, px);
  glows.set(color, c);
  return c;
}
export function glowAt(g, color, x, y, r, a) {
  if (a <= 0.003) return;
  const op = g.globalCompositeOperation, ga = g.globalAlpha;
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = Math.min(1, a);
  g.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
  g.globalCompositeOperation = op; g.globalAlpha = ga;
}

// ---- the room: a warm dark wall, lit from the fire below ----
// box: the visible world rectangle { x0, y0, x1, y1 }
export function drawRoom(g, box, fire) {
  const W = COLORS.wall;
  const gr = g.createLinearGradient(0, box.y0, 0, MANTEL + 1.4);
  gr.addColorStop(0, W[0]); gr.addColorStop(0.6, W[1]); gr.addColorStop(1, W[2]);
  g.fillStyle = gr;
  g.fillRect(box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0);
  // faint wallpaper stripes
  g.fillStyle = rgba('#000000', 0.12);
  for (let x = Math.floor(box.x0 / 0.36) * 0.36; x < box.x1; x += 0.36) g.fillRect(x, box.y0, 0.12, MANTEL - box.y0);
  glowAt(g, COLORS.fire.glow, 0, MANTEL + 1.0, 3.4, 0.27 * fire);
}

// the fireplace below the mantel: a dark opening, logs, flames
export function drawFireplace(g, box, t, fire) {
  const F = COLORS.fire;
  const top = MANTEL + 0.2;
  g.fillStyle = COLORS.brick;
  g.fillRect(box.x0 - 0.1, top, box.x1 - box.x0 + 0.2, box.y1 - top + 0.1);
  g.fillStyle = rgba('#000000', 0.18);
  const k0 = Math.floor(box.x0 / 0.32) - 1, k1 = Math.ceil(box.x1 / 0.32) + 1;
  for (let r = 0; r < 12; r++) for (let k = k0; k < k1; k++) g.fillRect(k * 0.32 + (r % 2) * 0.16, top + r * 0.14, 0.3, 0.012);
  // the opening
  g.beginPath();
  g.moveTo(-1.1, box.y1 + 0.1); g.lineTo(-1.1, top + 0.55);
  g.quadraticCurveTo(-1.1, top + 0.22, -0.7, top + 0.22); g.lineTo(0.7, top + 0.22);
  g.quadraticCurveTo(1.1, top + 0.22, 1.1, top + 0.55); g.lineTo(1.1, box.y1 + 0.1); g.closePath();
  g.fillStyle = COLORS.hearth; g.fill();
  const fy = Math.max(top + 0.62, Math.min(box.y1 - 0.2, top + 1.15));
  glowAt(g, F.glow, 0, fy - 0.25, 1.4, 0.55 * fire);
  // the ember bed the logs sit in
  ell(g, 0, fy + 0.05, 0.62, 0.07, 0, '#5A1E10', 0.95);
  glowAt(g, F.ember, 0, fy + 0.03, 0.7, 0.5 * fire);
  // flames: rounded tongues in three layers, licking upward
  // flames: soft licking tongues with curled tips, each layer fading toward its tips
  const tongue = (x, w, h, sway) => {
    const tx = x + sway, ty = fy - h;
    g.moveTo(x - w, fy);
    g.bezierCurveTo(x - w * 1.15, fy - h * 0.4, x - w * 0.2 + sway * 0.5, fy - h * 0.62, tx - w * 0.12, ty + h * 0.08);
    g.quadraticCurveTo(tx, ty - h * 0.02, tx + w * 0.1, ty + h * 0.1);
    g.bezierCurveTo(x + w * 0.4 + sway * 0.5, fy - h * 0.6, x + w * 1.15, fy - h * 0.4, x + w, fy);
  };
  const k = 0.45 + 0.55 * fire;
  for (const [col, sc, al] of [[F.outer, 1, 0.85], [F.mid, 0.74, 0.9], [F.core, 0.46, 0.9]]) {
    const gr = g.createLinearGradient(0, fy, 0, fy - 0.55 * sc);
    gr.addColorStop(0, rgba(col, al)); gr.addColorStop(0.55, rgba(col, al * 0.85)); gr.addColorStop(1, rgba(col, al * 0.25));
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const u = (i + 0.5) / 6, x = (u - 0.5) * 1.1 * sc + [0.03, -0.02, 0.04, -0.03, 0.01, -0.04][i] * sc;
      const env = 0.45 + 0.55 * Math.sin(u * Math.PI), tall = [0.8, 1.15, 0.9, 1.3, 0.85, 0.7][i];
      const h = (0.34 + 0.12 * Math.sin(t * 6.1 + i * 2.3) + 0.06 * Math.sin(t * 11.7 + i)) * env * sc * k * tall;
      tongue(x, [0.15, 0.17, 0.13, 0.18, 0.14, 0.15][i] * sc, h, Math.sin(t * 4.3 + i * 1.7) * 0.06 * sc + 0.02 * sc);
    }
    g.fillStyle = gr; g.fill();
  }
  // logs in front: bark, a lit top edge, and the pale cut ends with their rings
  const log = (x, y, rot, endX) => at(g, x, y, 1, 1, rot, () => {
    roundRect(g, -0.42, -0.065, 0.84, 0.13, 0.065);
    const lg = g.createLinearGradient(0, -0.065, 0, 0.065);
    lg.addColorStop(0, '#7A4A2E'); lg.addColorStop(0.35, F.log); lg.addColorStop(1, '#24140C');
    g.fillStyle = lg; g.fill();
    for (const [x0, y0, x1] of [[-0.3, -0.02, -0.1], [0.0, 0.025, 0.22], [-0.2, 0.035, -0.02], [0.1, -0.03, 0.3]]) line(g, [x0, y0, x1, y0 + 0.004], '#1E120A', 0.008, 0.55);
    ell(g, endX, 0, 0.05, 0.065, 0, F.logEnd);
    ell(g, endX, 0, 0.03, 0.04, 0, '#9A6A44', 0.6);
    ell(g, endX, 0, 0.012, 0.016, 0, F.logEnd);
  });
  log(-0.25, fy + 0.02, 0.12, 0.4);
  log(0.25, fy + 0.04, -0.1, -0.4);
  for (let i = 0; i < 5; i++) {
    const ph = (t * 0.4 + i * 0.37) % 1;
    glowAt(g, F.ember, Math.sin(i * 7 + t * 0.9) * 0.4, fy - 0.1 - ph * 0.9, 0.035, (1 - ph) * 0.8 * fire);
  }
}

// the mantel shelf and its garland of little lights
export function drawMantel(g, t, fire, lightsOn, garland) {
  const M = COLORS.mantel;
  g.fillStyle = M.shadow; g.fillRect(-3.4, MANTEL + 0.02, 6.8, 0.2);
  g.fillStyle = M.face; g.fillRect(-3.4, MANTEL, 6.8, 0.2);
  g.fillStyle = M.top; g.fillRect(-3.4, MANTEL - 0.03, 6.8, 0.05);
  g.fillStyle = rgba(M.edge, 0.6); g.fillRect(-3.4, MANTEL + 0.18, 6.8, 0.02);
  g.fillStyle = rgba(COLORS.fire.mid, 0.3 * fire); g.fillRect(-1.6, MANTEL + 0.19, 3.2, 0.02);
  // garland swags along the front: the needles are one baked sprite, the bulbs are live
  const sw = 0.6, gs = garlandSprite();
  g.drawImage(gs, -3.6, MANTEL - 0.05, 7.2, 0.3);
  const poke = garland || null;
  for (let k = -6; k < 6; k++) {
    const x0 = k * sw;
    for (let i = 0; i < 3; i++) {
      const u = (i + 0.5) / 3, x = x0 + u * sw, y = MANTEL + 0.05 + 4 * u * (1 - u) * 0.115 + 0.01;
      const col = COLORS.bulbs[(k * 3 + i + 30) % COLORS.bulbs.length];
      let tw = 0.75 + 0.25 * Math.sin(t * 1.7 + k * 2 + i * 1.3);
      // a tap sends a ripple of brightness out along the string
      if (poke) { const d = Math.abs(x - poke.x), w = (t - poke.t) * 2.2 - d; if (w > 0 && w < 0.6) tw += Math.sin((w / 0.6) * Math.PI) * 1.4; }
      circ(g, x, y, 0.022, col, 0.95);
      glowAt(g, col, x, y, 0.13, Math.min(1, 0.4 * tw) * lightsOn);
      pickEll('garland', x, y, 0.06, 0, 0, 0.06);
    }
  }
}
let gsCanvas = null;
function garlandSprite() {
  if (gsCanvas) return gsCanvas;
  const K = 600, c = makeCanvas(7.2 * K, 0.3 * K), g = c.getContext('2d');
  g.setTransform(K, 0, 0, K, 3.6 * K, -(MANTEL - 0.05) * K);
  const sw = 0.6;
  for (let k = -6; k < 6; k++) {
    const x0 = k * sw;
    for (const [col, len, wd, seed] of [[COLORS.garlandDark, 0.05, 0.016, 0], [COLORS.garland, 0.042, 0.013, 1.3], [COLORS.garlandLight, 0.03, 0.009, 2.1]]) {
      g.beginPath();
      for (let j = 0; j <= 16; j++) {
        const u = j / 16, x = x0 + u * sw, y = MANTEL + 0.05 + 4 * u * (1 - u) * 0.115;
        for (let n = 0; n < 5; n++) { const a = n * 1.2566 + seed + j * 0.7 + k; g.moveTo(x, y); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len * 0.8); }
      }
      g.strokeStyle = col; g.lineWidth = wd; g.lineCap = 'round'; g.stroke();
    }
  }
  gsCanvas = c;
  return c;
}

// ---- the globe's base: turned wood with a gold band ----
export function drawBase(g) {
  const B = COLORS.base;
  const top = 0.73, bot = MANTEL;
  g.beginPath();
  g.moveTo(-0.78, top); g.bezierCurveTo(-0.8, top + 0.12, -0.92, bot - 0.08, -0.96, bot);
  g.lineTo(0.96, bot); g.bezierCurveTo(0.92, bot - 0.08, 0.8, top + 0.12, 0.78, top);
  g.closePath();
  const gr = g.createLinearGradient(-0.96, 0, 0.96, 0);
  gr.addColorStop(0, B.woodDark); gr.addColorStop(0.35, B.woodLight); gr.addColorStop(0.6, B.wood); gr.addColorStop(1, B.woodDark);
  g.fillStyle = gr; g.fill();
  ell(g, 0, top, 0.78, 0.08, 0, B.woodDark);
  g.beginPath(); g.moveTo(-0.86, top + 0.15); g.quadraticCurveTo(0, top + 0.21, 0.86, top + 0.15); g.lineTo(0.88, top + 0.2); g.quadraticCurveTo(0, top + 0.27, -0.88, top + 0.2); g.closePath();
  g.fillStyle = B.gold; g.fill();
  line(g, [-0.5, top + 0.205, -0.2, top + 0.225], B.goldLight, 0.012, 0.8);
}

// the inside of the glass: a little night of its own, deep blue
export function globePath(g) { g.beginPath(); g.arc(0, 0, 1, 0, TAU); }
export function drawInsideSky(g, t) {
  const S = COLORS.sky;
  const gr = g.createLinearGradient(0, -1, 0, 0.6);
  gr.addColorStop(0, S[0]); gr.addColorStop(0.6, S[1]); gr.addColorStop(1, S[2]);
  g.fillStyle = gr;
  g.fillRect(-1, -1, 2, 2);
  // tiny stars inside
  for (let i = 0; i < 16; i++) {
    const x = Math.sin(i * 12.9898) * 0.8, y = -0.85 + ((i * 0.618) % 1) * 0.7;
    if (x * x + y * y > 0.85) continue;
    circ(g, x, y, 0.006 + (i % 3) * 0.002, '#E4DCF2', 0.35 + 0.35 * Math.sin(t * 1.3 + i * 2.3));
  }
  // far snowy hills
  g.beginPath(); g.moveTo(-1, 0.45);
  for (let i = 0; i <= 20; i++) { const x = -1 + i * 0.1; g.lineTo(x, 0.3 - Math.sin(x * 2.4 + 1) * 0.08 - Math.sin(x * 5.3) * 0.03); }
  g.lineTo(1, 0.45); g.closePath();
  g.fillStyle = COLORS.hills; g.fill();
}

// the snowy floor of the little world
export function drawFloor(g) {
  g.beginPath();
  g.moveTo(-1, SPOTS.floor + 0.02);
  g.bezierCurveTo(-0.5, SPOTS.floor - 0.07, 0.5, SPOTS.floor - 0.07, 1, SPOTS.floor + 0.02);
  g.lineTo(1, 1); g.lineTo(-1, 1); g.closePath();
  const gr = g.createLinearGradient(0, SPOTS.floor - 0.06, 0, 0.8);
  gr.addColorStop(0, COLORS.snowShade); gr.addColorStop(0.35, COLORS.snow); gr.addColorStop(1, COLORS.snowWarm);
  g.fillStyle = gr; g.fill();
}

// the glass over everything: rim, highlights, the fire's reflection
export function drawGlass(g, fire) {
  const rim = g.createRadialGradient(0, 0, 0.78, 0, 0, 1);
  rim.addColorStop(0, rgba(COLORS.glassRim, 0)); rim.addColorStop(0.85, rgba(COLORS.glassRim, 0.06)); rim.addColorStop(1, rgba(COLORS.glassRim, 0.22));
  globePath(g); g.fillStyle = rim; g.fill();
  g.beginPath(); g.arc(0, 0, 0.9, -2.55, -1.75); g.strokeStyle = rgba(COLORS.glassRim, 0.32); g.lineWidth = 0.05; g.lineCap = 'round'; g.stroke();
  g.beginPath(); g.arc(0, 0, 0.9, -1.6, -1.45); g.strokeStyle = rgba(COLORS.glassRim, 0.22); g.lineWidth = 0.035; g.stroke();
  circ(g, -0.5, -0.62, 0.045, COLORS.glassRim, 0.28);
  // the room in the glass: the window, small and bent round the curve, and the fire's glow low on the front
  g.save(); g.translate(0.52, -0.5); g.rotate(0.42); g.scale(1, 0.85);
  g.beginPath(); g.moveTo(-0.11, -0.08); g.quadraticCurveTo(0, -0.11, 0.11, -0.08); g.quadraticCurveTo(0.13, 0, 0.11, 0.08); g.quadraticCurveTo(0, 0.1, -0.11, 0.08); g.quadraticCurveTo(-0.13, 0, -0.11, -0.08); g.closePath();
  g.fillStyle = rgba('#C8D6FF', 0.03); g.fill(); g.strokeStyle = rgba('#E8EEF8', 0.045); g.lineWidth = 0.012; g.stroke();
  g.beginPath(); g.moveTo(0, -0.1); g.quadraticCurveTo(0.012, 0, 0, 0.095); g.moveTo(-0.12, 0); g.quadraticCurveTo(0, 0.012, 0.12, 0); g.strokeStyle = rgba('#E8EEF8', 0.04); g.lineWidth = 0.01; g.stroke();
  g.restore();
  g.save(); g.translate(0.05, 0.7); g.scale(1, 0.32); glowAt(g, COLORS.fire.mid, 0, 0, 0.45, 0.12 * fire); g.restore();
  g.beginPath(); g.arc(0, 0, 0.93, 0.35, 0.95); g.strokeStyle = rgba(COLORS.fire.mid, 0.18 * fire); g.lineWidth = 0.05; g.stroke();
  globePath(g); g.strokeStyle = rgba(COLORS.glassRim, 0.28); g.lineWidth = 0.012; g.stroke();
}

// ---- mistletoe hanging from a ribbon at the top of the screen ----
export function drawMistletoe(g, x, y, topY, t, sway, sparkle) {
  const C = COLORS.mistletoe;
  const a = Math.sin(t * 0.8) * 0.04 + sway;
  g.save();
  g.translate(x, topY);
  g.rotate(a);
  const L = y - topY;
  line(g, [0, 0, 0, L], C.ribbon, 0.03);
  g.translate(0, L);
  const leaf = (x, y, ang, len) => { g.save(); g.translate(x, y); g.rotate(ang); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(len * 0.35, -len * 0.2, len * 0.95, -len * 0.22, len, 0); g.bezierCurveTo(len * 0.95, len * 0.22, len * 0.35, len * 0.2, 0, 0); g.fillStyle = C.leaf; g.fill(); line(g, [len * 0.1, 0, len * 0.85, 0], C.leafDark, 0.006, 0.8); g.restore(); };
  // two forked sprigs hanging down from the knot
  const forks = [];
  for (const side of [-1, 1]) {
    const a1 = Math.PI / 2 + side * 0.55, ex = Math.cos(a1) * 0.13, ey = Math.sin(a1) * 0.13;
    line(g, [0, 0.01, ex, ey], C.stem, 0.012);
    for (const k of [-1, 1]) {
      const a2 = a1 + k * 0.5, fx = ex + Math.cos(a2) * 0.07, fy = ey + Math.sin(a2) * 0.07;
      line(g, [ex, ey, fx, fy], C.stem, 0.009);
      leaf(fx, fy, a2 - 0.35, 0.12); leaf(fx, fy, a2 + 0.35, 0.12);
    }
    forks.push([ex, ey]);
  }
  line(g, [0, 0.01, 0, 0.11], C.stem, 0.011);
  leaf(0, 0.11, Math.PI / 2 - 0.3, 0.11); leaf(0, 0.11, Math.PI / 2 + 0.3, 0.11);
  forks.push([0, 0.11]);
  for (const [fx, fy] of forks) for (const [dx, dy] of [[-0.014, 0], [0.014, 0.003], [0, 0.016]]) { circ(g, fx + dx, fy + dy, 0.015, C.berry); circ(g, fx + dx - 0.005, fy + dy - 0.005, 0.005, '#F4F0EA', 0.7); }
  // the bow
  for (const k of [-1, 1]) {
    g.beginPath(); g.moveTo(0, -0.01); g.bezierCurveTo(k * 0.05, -0.07, k * 0.11, -0.04, k * 0.09, 0.0); g.bezierCurveTo(k * 0.07, 0.02, k * 0.03, 0.0, 0, -0.01); g.fillStyle = C.ribbon; g.fill();
    g.beginPath(); g.moveTo(k * 0.008, 0); g.lineTo(k * 0.045, 0.09); g.lineTo(k * 0.03, 0.082); g.lineTo(k * 0.02, 0.095); g.lineTo(k * -0.004, 0.005); g.fillStyle = C.ribbonDark; g.fill();
  }
  circ(g, 0, -0.008, 0.017, C.ribbonDark);
  glowAt(g, COLORS.sparkle, 0, 0.06, 0.4, sparkle * 0.6);
  g.restore();
}

// ---- a frosty window on the wall: snow falling outside, a hazy moon ----
export function drawWindow(g, w, t, fire) {
  const { x0, y0, x1, y1 } = w;
  const ww = x1 - x0, wh = y1 - y0;
  g.save();
  g.beginPath(); g.rect(x0, y0, ww, wh); g.clip();
  const sky = g.createLinearGradient(0, y0, 0, y1);
  sky.addColorStop(0, '#0E1434'); sky.addColorStop(1, '#2A3466');
  g.fillStyle = sky; g.fillRect(x0, y0, ww, wh);
  glowAt(g, '#E8E0F0', x0 + ww * 0.28, y0 + wh * 0.26, wh * 0.5, 0.22);
  circ(g, x0 + ww * 0.28, y0 + wh * 0.26, wh * 0.09, '#EDE6E0', 0.85);
  // snowy rooftops and pines far away
  g.beginPath(); g.moveTo(x0, y1);
  const n = 14;
  for (let i = 0; i <= n; i++) { const u = i / n, x = x0 + u * ww; g.lineTo(x, y1 - wh * (0.16 + 0.06 * Math.sin(u * 9 + 1) + (i % 3 === 1 ? 0.12 : 0))); }
  g.lineTo(x1, y1); g.closePath();
  g.fillStyle = '#5A6894'; g.fill();
  for (let i = 0; i < 4; i++) { const x = x0 + ww * (0.12 + i * 0.26), b = y1 - wh * 0.12; g.beginPath(); g.moveTo(x - 0.06, b); g.lineTo(x, b - 0.2); g.lineTo(x + 0.06, b); g.closePath(); g.fillStyle = '#3A4870'; g.fill(); }
  // two warm windows in a house far off
  const hx = x0 + ww * 0.73, hb = y1 - wh * 0.13, hw = Math.min(0.13, ww * 0.12), hh = hw * 0.7;
  g.fillStyle = '#2E3A60'; g.fillRect(hx - hw, hb - hh, hw * 2, hh);
  g.beginPath(); g.moveTo(hx - hw * 1.2, hb - hh); g.lineTo(hx, hb - hh * 2); g.lineTo(hx + hw * 1.2, hb - hh); g.closePath(); g.fillStyle = '#C8D2E6'; g.fill();
  g.fillStyle = '#2E3A60'; g.fillRect(hx + hw * 0.45, hb - hh * 1.95, hw * 0.22, hh * 0.6);
  for (const k of [-1, 1]) { g.fillStyle = rgba('#FFC857', 0.85); g.fillRect(hx + k * hw * 0.5 - hw * 0.17, hb - hh * 0.72, hw * 0.34, hh * 0.38); glowAt(g, '#FFC857', hx + k * hw * 0.5, hb - hh * 0.55, hw * 0.9, 0.3); }
  // snow falling outside, forever
  g.beginPath();
  for (let i = 0; i < 46; i++) {
    const sp = 0.06 + (i % 5) * 0.025;
    const yy = y0 + (((i * 0.5698403 + t * sp / wh) % 1 + 1) % 1) * wh;
    const xx = x0 + (((i * 0.7548777 + Math.sin(t * 0.5 + i) * 0.02) % 1 + 1) % 1) * ww;
    const r = 0.006 + (i % 4) * 0.003;
    g.moveTo(xx + r, yy); g.arc(xx, yy, r, 0, TAU);
  }
  g.fillStyle = rgba('#E4EAF4', 0.8); g.fill();
  // frost creeping in from the corners
  for (const [cx, cy] of [[x0, y1], [x1, y1], [x0, y0], [x1, y0]]) {
    const fr = g.createRadialGradient(cx, cy, 0, cx, cy, wh * 0.45);
    fr.addColorStop(0, rgba('#DCE4F0', 0.42)); fr.addColorStop(1, rgba('#DCE4F0', 0));
    g.fillStyle = fr; g.fillRect(x0, y0, ww, wh);
  }
  g.restore();
  // the frame, the cross bars, the sill catching the firelight
  const M = COLORS.mantel;
  g.strokeStyle = M.face; g.lineWidth = 0.07;
  g.strokeRect(x0, y0, ww, wh);
  g.lineWidth = 0.04;
  line(g, [x0 + ww / 2, y0, x0 + ww / 2, y1], M.face, 0.04);
  line(g, [x0, y0 + wh * 0.5, x1, y0 + wh * 0.5], M.face, 0.04);
  g.fillStyle = M.top; g.fillRect(x0 - 0.1, y1 + 0.02, ww + 0.2, 0.07);
  g.fillStyle = rgba(M.edge, 0.35 * fire); g.fillRect(x0 - 0.1, y1 + 0.08, ww + 0.2, 0.015);
}
