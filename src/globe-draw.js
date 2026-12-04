// Little drawing helpers shared by the cast and the props. Everything is drawn
// in local units with the canvas transform already set by the caller.
import { rgba } from './util.js';

export const TAU = Math.PI * 2;

export function ell(g, x, y, rx, ry, rot, fill, a) {
  g.beginPath();
  g.ellipse(x, y, Math.max(1e-4, rx), Math.max(1e-4, ry), rot || 0, 0, TAU);
  if (fill) { g.fillStyle = a === undefined ? fill : rgba(fill, a); g.fill(); }
}

export function circ(g, x, y, r, fill, a) { ell(g, x, y, r, r, 0, fill, a); }

// Shade the inside of the last path: a soft darker crescent offset to one side.
export function shadeIn(g, pathFn, x, y, rx, ry, color, a) {
  g.save();
  pathFn();
  g.clip();
  ell(g, x, y, rx, ry, 0, color, a);
  g.restore();
}

export function line(g, pts, color, w, a) {
  g.beginPath();
  g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.strokeStyle = a === undefined ? color : rgba(color, a);
  g.lineWidth = w;
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.stroke();
}

export function curve(g, x0, y0, cx, cy, x1, y1, color, w, a) {
  g.beginPath();
  g.moveTo(x0, y0);
  g.quadraticCurveTo(cx, cy, x1, y1);
  g.strokeStyle = a === undefined ? color : rgba(color, a);
  g.lineWidth = w;
  g.lineCap = 'round';
  g.stroke();
}

// Eyes in all their moods. (x, y) is the eye center, r its radius.
export function eye(g, x, y, r, mode, color, lx, ly, light) {
  if (mode === 'happy') { curve(g, x - r, y + r * 0.3, x, y - r * 1.2, x + r, y + r * 0.3, color, r * 0.5); return; }
  if (mode === 'closed') { curve(g, x - r, y - r * 0.1, x, y + r * 0.9, x + r, y - r * 0.1, color, r * 0.45); return; }
  ell(g, x + lx * r * 0.25, y + ly * r * 0.2, r * 0.82, r, 0, color);
  if (light) circ(g, x + lx * r * 0.25 - r * 0.3, y + ly * r * 0.2 - r * 0.38, r * 0.32, light, 0.9);
}

// Draw at (x, y) in the parent space, scaled by s, flipped by f (1 or -1).
export function at(g, x, y, s, f, rot, fn) {
  g.save();
  g.translate(x, y);
  if (rot) g.rotate(rot);
  g.scale(s * (f || 1), s);
  fn();
  g.restore();
}

export function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

// A carrot from (0, 0) along +x, length len, with leaves at the thick end.
export function carrot(g, len, C, leaves) {
  const w = Math.min(0.045, len * 0.24 + 0.006);
  g.beginPath();
  g.moveTo(0, -w); g.quadraticCurveTo(len * 0.6, -w * 0.7, len, 0); g.quadraticCurveTo(len * 0.6, w * 0.7, 0, w);
  g.quadraticCurveTo(-w * 0.6, 0, 0, -w);
  g.fillStyle = C.carrot; g.fill();
  line(g, [len * 0.3, -w * 0.55, len * 0.36, -w * 0.15], C.carrotDark, 0.008);
  line(g, [len * 0.55, w * 0.4, len * 0.6, w * 0.05], C.carrotDark, 0.008);
  if (leaves) {
    for (const a of [-0.5, 0, 0.5]) at(g, -0.005, 0, 1, 1, Math.PI + a, () => ell(g, 0.04, 0, 0.045, 0.014, 0, C.leaf));
  }
}
