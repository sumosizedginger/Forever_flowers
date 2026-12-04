// Figurines: the cast is sculpted from soft 3D shapes (ellipsoids), posed in
// space and lit like little plush toys on a mantel. Each material is a lit
// ball rendered once at init (fur, knit, felt, snow, glossy beads), so a frame
// only stretches cached sprites into place. Views: x right, y up, z toward her.
import { makeCanvas } from './sprites.js';
import { hexToRgb } from './util.js';

// ---- light rigs: inside the glass (moon, snow bounce, firelight through the glass) and in the room ----
const RIGS = {
  globe: {
    amb: ['#4A4C78', 0.42],
    lights: [[[0.45, -0.15, 0.88], '#FFC89A', 0.78], [[-0.55, 0.7, 0.45], '#CAD6FF', 0.5], [[0, -1, 0.3], '#B8C8F0', 0.22]],
    rim: ['#D2DEFF', 0.5, [-0.55, 0.8]], spec: [0.3, 0.3, 0.9],
  },
  room: {
    amb: ['#4A2E34', 0.42],
    lights: [[[0.3, -0.5, 0.82], '#FFB070', 1.0], [[-0.4, 0.65, 0.5], '#8A7AA0', 0.28]],
    rim: ['#FF9A50', 0.55, [0.35, -0.9]], spec: [0.2, -0.3, 0.93],
  },
};

const lin = (c) => Math.pow(c / 255, 2.2);
const N = 128;
const cache = new Map();
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

// A material: { base, fuzz (ragged furry edge), grain, gloss, sheen, knit, tabby: stripe color, sparkle }
const byObj = { globe: new WeakMap(), room: new WeakMap() };
export function matcap(mat, rigKey) {
  const hit = byObj[rigKey].get(mat);
  if (hit) return hit;
  const key = rigKey + JSON.stringify(mat);
  if (cache.has(key)) { byObj[rigKey].set(mat, cache.get(key)); return cache.get(key); }
  const R = RIGS[rigKey];
  const c = makeCanvas(N, N), g = c.getContext('2d');
  const img = g.createImageData(N, N), d = img.data;
  const base = hexToRgb(mat.base).map(lin);
  const amb = hexToRgb(R.amb[0]).map(lin).map((v) => v * R.amb[1]);
  const L = R.lights.map(([dir, col, k]) => { const n = Math.hypot(...dir); return [dir.map((v) => v / n), hexToRgb(col).map(lin).map((v) => v * k)]; });
  const rim = hexToRgb(R.rim[0]).map(lin).map((v) => v * R.rim[1]);
  const rd = R.rim[2], rn = Math.hypot(rd[0], rd[1]);
  const sp = R.spec, sn = Math.hypot(...sp);
  const stripe = mat.tabby ? hexToRgb(mat.tabby).map(lin) : null;
  const fuzz = mat.fuzz || 0, wrap = mat.wrap === undefined ? 0.45 : mat.wrap;
  for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
    const u = ((px + 0.5) / N) * 2 - 1, v = 1 - ((py + 0.5) / N) * 2;
    const r = Math.hypot(u, v), ang = Math.atan2(v, u);
    // a ragged edge of little tufts on fur; smooth on snow, felt and beads
    const edge = 1 - fuzz * (0.35 + 0.65 * Math.abs(Math.sin(ang * 13 + Math.sin(ang * 5) * 1.5)) * (0.6 + 0.4 * vnoise(ang * 6 + 9, 3)));
    const a = Math.max(0, Math.min(1, (edge - r) * N * 0.5));
    const i = (py * N + px) * 4;
    if (a <= 0) { d[i + 3] = 0; continue; }
    const rr = Math.min(0.995, r / edge), nx = u / edge, ny = v / edge, nz = Math.sqrt(Math.max(0, 1 - rr * rr));
    const col = [0, 0, 0];
    for (let k = 0; k < 3; k++) col[k] = amb[k];
    for (const [dir, lc] of L) {
      const dd = Math.max(0, (nx * dir[0] + ny * dir[1] + nz * dir[2] + wrap) / (1 + wrap));
      for (let k = 0; k < 3; k++) col[k] += lc[k] * dd;
    }
    let b = base;
    if (stripe) {
      // tabby bands, broken up so they read as fur markings
      const s = Math.sin(v * 7 + vnoise(u * 3 + 4, v * 3) * 2.6 + u * u * 1.5);
      if (s > 0.45) { const m = Math.min(1, (s - 0.45) * 4) * 0.6; b = base.map((x, k) => x + (stripe[k] - x) * m); }
    }
    let grain = 1;
    if (mat.grain) grain += mat.grain * ((vnoise(u * 22, v * 22) - 0.5) * 1.4 + (hash(px, py) - 0.5) * 0.6);
    if (mat.knit) grain *= 0.78 + 0.22 * Math.pow(Math.abs(Math.sin(u * Math.PI * mat.knit)), 0.6) + 0.06 * Math.sin(v * 40);
    const edgeT = Math.pow(1 - nz, 2.4);
    const rm = Math.max(0, (nx * rd[0] + ny * rd[1]) / rn);
    for (let k = 0; k < 3; k++) {
      let x = b[k] * col[k] * grain;
      x += rim[k] * edgeT * rm * (mat.rim === undefined ? 1 : mat.rim);
      if (mat.sheen) x += b[k] * edgeT * mat.sheen * 0.5;
      col[k] = x;
    }
    if (mat.gloss) {
      const h = Math.max(0, (nx * sp[0] + ny * sp[1] + nz * sp[2]) / sn);
      const s = Math.pow(h, 60) * 1.6 * mat.gloss + Math.pow(h, 8) * 0.08 * mat.gloss;
      for (let k = 0; k < 3; k++) col[k] += s;
    }
    if (mat.sparkle && hash(px * 1.7, py * 2.3) > 1 - mat.sparkle) for (let k = 0; k < 3; k++) col[k] += 0.35;
    // white things stay white: pull the light's colour most of the way back to grey, keeping how bright it is
    if (mat.neutral) { const l = (col[0] + col[1] * 1.6 + col[2] * 0.6) / 3.2; for (let k = 0; k < 3; k++) col[k] += (l * base[k] / Math.max(1e-3, (base[0] + base[1] + base[2]) / 3) - col[k]) * mat.neutral; }
    for (let k = 0; k < 3; k++) { const x = col[k] / (1 + col[k] * 0.18) * 1.12; d[i + k] = Math.round(242 * Math.pow(Math.min(1, x), 1 / 2.2)); }
    d[i + 3] = Math.round(a * 255);
  }
  g.putImageData(img, 0, 0);
  cache.set(key, c);
  byObj[rigKey].set(mat, c);
  return c;
}

// a soft dark contact shadow, drawn under a part where it meets another
let aoSprite = null;
function ao() {
  if (aoSprite) return aoSprite;
  const c = makeCanvas(64, 64), g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(20,10,30,0.55)'); gr.addColorStop(0.7, 'rgba(20,10,30,0.3)'); gr.addColorStop(1, 'rgba(20,10,30,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  aoSprite = c;
  return c;
}

// ---- transforms: a node is a 3x3 matrix (row major) and an offset ----
export const ROOT = { m: [1, 0, 0, 0, 1, 0, 0, 0, 1], t: [0, 0, 0] };
function rot(yaw, pitch, roll) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
  // R = Ry(yaw) * Rx(pitch) * Rz(roll); pitch > 0 tips the top toward her, roll > 0 turns counterclockwise
  const ry = [cy, 0, sy, 0, 1, 0, -sy, 0, cy];
  const rx = [1, 0, 0, 0, cp, -sp, 0, sp, cp];
  const rz = [cr, -sr, 0, sr, cr, 0, 0, 0, 1];
  return mul(mul(ry, rx), rz);
}
function mul(a, b) {
  const o = new Array(9);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j];
  return o;
}
const ap = (m, x, y, z) => [m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z];
// a child frame at (x, y, z) in the parent, turned by yaw, pitch, roll
export function node(parent, x, y, z, yaw, pitch, roll) {
  const p = ap(parent.m, x, y, z);
  return { m: mul(parent.m, rot(yaw || 0, pitch || 0, roll || 0)), t: [p[0] + parent.t[0], p[1] + parent.t[1], p[2] + parent.t[2]] };
}
export function point(n, x, y, z) { const p = ap(n.m, x, y, z); return [p[0] + n.t[0], p[1] + n.t[1], p[2] + n.t[2]]; }

// ---- a figure: parts and decals, sorted back to front, drawn at (X, Y) with height h ----
const VIEW_PITCH = 0.16;   // the camera looks down a little, so the tops of heads catch the light
const vc = Math.cos(VIEW_PITCH), vs = Math.sin(VIEW_PITCH);
export function makeFig(rig, owner) { return { rig, items: [], owner: owner || null }; }
// where a point in a node lands on screen, relative to the figure's feet, in units of its height
export function viewOf(n, x, y, z) { const p = point(n, x, y, z); return [p[0], p[1] * vc - p[2] * vs]; }

// ---- picking: every shape drawn this frame, in draw order, so a tap finds exactly what is under it ----
const PICK = { n: 0, own: [], d: new Float64Array(6 * 2048) };
export function pickReset() { PICK.n = 0; }
// an ellipse in world units: center, and the 2x2 map from the unit disc
export function pickEll(owner, cx, cy, a, b, c, d) {
  if (!owner || PICK.n >= 2048) return;
  const i = PICK.n++, o = i * 6;
  PICK.own[i] = owner; PICK.d[o] = cx; PICK.d[o + 1] = cy; PICK.d[o + 2] = a; PICK.d[o + 3] = b; PICK.d[o + 4] = c; PICK.d[o + 5] = d;
}
export function pickRect(owner, x0, y0, x1, y1) { pickEll(owner, (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 1.42, 0, 0, (y1 - y0) / 1.42); }
// the front-most owner under (x, y), with a little slack in world units
export function pickAt(x, y, slack) {
  for (let i = PICK.n - 1; i >= 0; i--) {
    const o = i * 6, D = PICK.d;
    let a = D[o + 2], b = D[o + 3], c = D[o + 4], d = D[o + 5];
    const ra = Math.hypot(a, c), rb = Math.hypot(b, d);
    if (slack) { a *= 1 + slack / (ra || 1); c *= 1 + slack / (ra || 1); b *= 1 + slack / (rb || 1); d *= 1 + slack / (rb || 1); }
    const det = a * d - b * c;
    if (Math.abs(det) < 1e-12) continue;
    const px = x - D[o], py = y - D[o + 1];
    const u = (d * px - c * py) / det, v = (-b * px + a * py) / det;
    if (u * u + v * v <= 0.92) return PICK.own[i];
  }
  return null;
}
// an ellipsoid: center and radii in the node, a material, a turn of its own, a depth bias, a contact shadow
export function E(f, n, cx, cy, cz, rx, ry, rz, mat, o) {
  o = o || {};
  const m = mul(n.m, rot(o.yaw || 0, o.pitch || 0, o.roll || 0));
  const c = point(n, cx, cy, cz);
  // the columns, scaled by the radii
  const M = [m[0] * rx, m[1] * ry, m[2] * rz, m[3] * rx, m[4] * ry, m[5] * rz, m[6] * rx, m[7] * ry, m[8] * rz];
  f.items.push({ c, M, mat, bias: o.bias || 0, ao: o.ao || 0, nopick: !!o.nopick });
}
// a decal: something drawn flat at a point (eyes shut, a smile, a snowflake); fn(g, x, y, s, facing)
export function D(f, n, x, y, z, fn, bias) { f.items.push({ c: point(n, x, y, z), fn, bias: bias || 0.02, nm: n.m }); }

export function drawFig(g, f, X, Y, h) {
  const rig = f.rig;
  for (const it of f.items) {
    const [x, y, z] = it.c;
    it.vy = y * vc - z * vs; it.vz = z * vc + y * vs; it.vx = x;
    it.sort = it.vz + it.bias;
  }
  f.items.sort((a, b) => a.sort - b.sort);
  for (const it of f.items) {
    const wx = X + it.vx * h, wy = Y - it.vy * h;
    if (it.fn) { it.fn(g, wx, wy, h); continue; }
    const M = it.M;
    // project the three axes (with the camera's pitch) and take the 2D shape of the outline
    const r0 = [M[0], M[1], M[2]], r1 = [M[3] * vc - M[6] * vs, M[4] * vc - M[7] * vs, M[5] * vc - M[8] * vs];
    const a = r0[0] * r0[0] + r0[1] * r0[1] + r0[2] * r0[2];
    const b = r0[0] * r1[0] + r0[1] * r1[1] + r0[2] * r1[2];
    const c = r1[0] * r1[0] + r1[1] * r1[1] + r1[2] * r1[2];
    const s = Math.sqrt(Math.max(1e-9, a * c - b * b)), t = Math.sqrt(a + c + 2 * s);
    const A00 = (a + s) / t, A01 = b / t, A11 = (c + s) / t;
    if (f.owner && !it.nopick) pickEll(f.owner, wx, wy, h * A00, -h * A01, -h * A01, h * A11);
    if (!it.mat) continue;
    const img = FIG.lazy ? ready(it.mat, rig) : matcap(it.mat, rig);
    if (!img) continue;
    if (it.ao) {
      g.save();
      g.globalAlpha = it.ao;
      g.transform(h * A00 * 1.22, -h * A01 * 1.22, -h * A01 * 1.22, h * A11 * 1.22, wx, wy + h * A11 * 0.12);
      g.drawImage(ao(), -1, -1, 2, 2);
      g.restore();
    }
    g.save();
    g.transform(h * A00, -h * A01, -h * A01, h * A11, wx, wy);
    g.drawImage(img, -1, -1, 2, 2);
    g.restore();
  }
  f.items.length = 0;
}

// materials bake a few per frame during the fade from black, so nothing ever stalls;
// while FIG.lazy is on, a part whose material isn't baked yet just waits a frame
export const FIG = { lazy: false };
const queue = [];
export function warm(mats, rig) { for (const m of mats) queue.push([m, rig]); }
export function pump(ms) {
  const t0 = performance.now();
  let last = 0;
  while (queue.length && performance.now() - t0 + last < ms) { const t1 = performance.now(); const [m, r] = queue.shift(); matcap(m, r); last = performance.now() - t1; }
  return queue.length;
}
const ready = (mat, rig) => byObj[rig].get(mat);

// a smooth tube along a curve (a tail, a floppy hat): many overlapping shapes, radius easing from r0 to r1
export function tube(f, n, pts, r0, r1, mat, count, o) {
  const P = (u) => {
    const s = u * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(s)), t = s - i;
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const cr = (a, b, c, d) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    return [cr(p0[0], p1[0], p2[0], p3[0]), cr(p0[1], p1[1], p2[1], p3[1]), cr(p0[2], p1[2], p2[2], p3[2])];
  };
  // long pieces laid along the curve, so the seams fall rarely and run across the tube
  for (let k = 0; k < count; k++) {
    const u0 = k / count, u1 = (k + 1) / count, um = (u0 + u1) / 2;
    const p = P(um), q0 = P(u0), q1 = P(u1);
    const d = [q1[0] - q0[0], q1[1] - q0[1], q1[2] - q0[2]], len = Math.hypot(d[0], d[1], d[2]) || 1e-6;
    const r = r0 + (r1 - r0) * um;
    const roll = Math.asin(Math.max(-1, Math.min(1, -d[0] / len))), pitch = Math.atan2(d[2] / len, d[1] / len);
    const m = typeof mat === 'function' ? mat(um) : mat;
    E(f, node(n, p[0], p[1], p[2], 0, pitch, roll), 0, 0, 0, r, len * 0.5 + r * 0.85, r, m, { bias: ((o && o.bias) || 0) + um * 0.002 });
  }
}
