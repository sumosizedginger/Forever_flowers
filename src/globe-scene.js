// Drawing one frame of the globe, back to front: the room, the fireplace, the
// mantel, the mistletoe, the little world inside the glass, the glass, the
// base, the teddy, the cat, the fog with her name, sparkles.
import { COLORS, SPOTS, MANTEL, TEXT } from './globe-config.js';
import { drawRoom, drawWindow, drawFireplace, drawMantel, drawBase, drawInsideSky, drawFloor, drawGlass, globePath, drawMistletoe, glowAt } from './globe-props.js';
import { drawTree, drawGift, drawStockings } from './globe-props2.js';
import { drawBunny, drawBear, HANDS } from './globe-cast.js';
import { drawSnowman, drawCat, drawTeddy, noseAt, NOSE } from './globe-cast2.js';
import { pickReset, pickRect } from './globe-fig.js';
import { at, carrot } from './globe-draw.js';
import { drawSnow } from './globe-snow.js';
import { makeCanvas } from './sprites.js';
import { rgba, clamp01, lerp } from './util.js';

// ---- the one carrot: in a paw, sliding the last inch onto the snowman's face ----
function drawCarrot(g, c) {
  if (!c || c.mode === 'none' || c.mode === 'box') return;
  const sn = SPOTS.snowman, N = noseAt(sn), L = NOSE.len * N.s;
  const held = (tip, ang) => [tip[0] - Math.cos(ang) * L, tip[1] - Math.sin(ang) * L, ang];
  let pose = null;
  const bearTip = () => (HANDS.bearL && HANDS.bearR ? [lerp(HANDS.bearL[0], HANDS.bearR[0], c.side || 0), lerp(HANDS.bearL[1], HANDS.bearR[1], c.side || 0)] : null);
  if (c.mode === 'bunny' && HANDS.bunny) pose = held(HANDS.bunny, Math.PI);
  else if (c.mode === 'bear') { const tp = bearTip(); if (tp) pose = held(tp, c.ang); }
  else if (c.mode === 'flight') {
    const tp = c.from === 'bunny' ? HANDS.bunny : (HANDS.bearR || null);
    if (tp) { const p0 = held(tp, c.ang); pose = [lerp(p0[0], N.x, c.u), lerp(p0[1], N.y, c.u), lerp(p0[2], NOSE.ang, c.u)]; }
  }
  if (pose) at(g, pose[0], pose[1], N.s, 1, pose[2], () => carrot(g, NOSE.len, COLORS.snowman, false));
}

// The camera maps world (globe units) to CSS px: screen = (w - c) * s + o.
export function worldBox(cam, W, H) {
  return { x0: cam.cx - cam.ox / cam.s, y0: cam.cy - cam.oy / cam.s, x1: cam.cx + (W - cam.ox) / cam.s, y1: cam.cy + (H - cam.oy) / cam.s };
}
export const toScreen = (cam, x, y) => ({ x: (x - cam.cx) * cam.s + cam.ox, y: (y - cam.cy) * cam.s + cam.oy });
export const toWorld = (cam, x, y) => ({ x: (x - cam.ox) / cam.s + cam.cx, y: (y - cam.oy) / cam.s + cam.cy });

function setCam(ctx, dpr, cam) {
  const k = dpr * cam.s;
  ctx.setTransform(k, 0, 0, k, dpr * (cam.ox - cam.cx * cam.s), dpr * (cam.oy - cam.cy * cam.s));
}

// ---- her name, written with a finger in the fog on the glass ----
export function makeFog(S, dpr, name) {
  const w = Math.ceil(1.5 * S * dpr), h = Math.ceil(0.78 * S * dpr);
  const c = makeCanvas(w, h);
  const g = c.getContext('2d');
  const px = S * dpr;
  const l1 = TEXT.line1 + (name ? ',' : '');
  let s1 = 0.19 * px, s2 = 0.3 * px;
  g.font = `700 ${s2}px ${TEXT.script}`;
  if (name) { const mw = g.measureText(name).width; if (mw > w * 0.7) s2 *= (w * 0.7) / mw; }
  g.font = `700 ${s1}px ${TEXT.script}`;
  { const mw = g.measureText(l1).width; if (mw > w * 0.66) s1 *= (w * 0.66) / mw; }
  const y1 = name ? h * 0.34 : h * 0.5, y2 = h * 0.7;
  g.font = `700 ${s1}px ${TEXT.script}`;
  const w1 = g.measureText(l1).width;
  g.font = `700 ${s2}px ${TEXT.script}`;
  const w2 = name ? g.measureText(name).width : 0;
  return { c, g, w, h, s1, s2, y1, y2, w1, w2, l1, name, drawn: -1, px };
}

function paintFog(F, breath, write) {
  const key = Math.round(breath * 60) * 1000 + Math.round(write * 240);
  if (key === F.drawn) return;
  F.drawn = key;
  const { g, w, h } = F;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, w, h);
  if (breath <= 0) return;
  // the misty patch of a breath on cold glass
  g.save();
  g.translate(w / 2, h / 2);
  g.scale(1, h / w);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, w / 2);
  gr.addColorStop(0, rgba(COLORS.fog, 0.64 * breath)); gr.addColorStop(0.6, rgba(COLORS.fog, 0.48 * breath)); gr.addColorStop(1, rgba(COLORS.fog, 0));
  g.fillStyle = gr;
  g.fillRect(-w / 2, -w / 2, w, w);
  g.restore();
  if (write <= 0) return;
  // the finger wipes the letters clear, left to right, line by line
  const lines = [[F.l1, F.s1, F.y1, F.w1, 0, F.name ? 0.42 : 1]];
  if (F.name) lines.push([F.name, F.s2, F.y2, F.w2, 0.48, 1]);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [txt, size, y, tw, a, b] of lines) {
    const p = clamp01((write - a) / (b - a));
    if (p <= 0) continue;
    g.save();
    g.beginPath(); g.rect(w / 2 - tw / 2 - size * 0.2, 0, (tw + size * 0.4) * p, h); g.clip();
    g.font = `700 ${size}px ${TEXT.script}`;
    // the bright wet rim of the wiped streak, then the clear glass inside it
    g.globalCompositeOperation = 'source-over';
    g.strokeStyle = rgba(COLORS.fog, 0.62 * breath); g.lineWidth = size * 0.08; g.lineJoin = 'round';
    g.strokeText(txt, w / 2, y);
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = '#000';
    g.fillText(txt, w / 2, y);
    // a fingertip is wider than a pen: thicken every stroke
    g.strokeStyle = '#000'; g.lineWidth = size * 0.035; g.strokeText(txt, w / 2, y);
    g.restore();
  }
}

export function fogRect() { return { x: -0.75, y: -0.97, w: 1.5, h: 0.78 }; }

// ---- sparkles: little stars in world units ----
export function addSparkles(list, x, y, n, spread, T, rng, col) {
  for (let i = 0; i < n; i++) {
    const a = rng.range(0, 6.283), sp = rng.range(0.3, 1) * spread;
    list.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - spread * 0.4, t0: T, life: rng.range(0.7, 1.3), col: col || COLORS.sparkle, r: rng.range(0.02, 0.04) });
  }
  if (list.length > 120) list.splice(0, list.length - 120);
}
function drawSparkles(g, list, T) {
  for (const p of list) {
    const u = (T - p.t0) / p.life;
    if (u < 0 || u > 1) continue;
    const e = 1 - Math.pow(1 - u, 2);
    const x = p.x + p.vx * e, y = p.y + p.vy * e + u * u * 0.05;
    const a = Math.sin(u * Math.PI);
    glowAt(g, p.col, x, y, p.r * 3, a * 0.7);
    g.fillStyle = rgba(p.col, a);
    g.beginPath(); g.moveTo(x, y - p.r); g.lineTo(x + p.r * 0.25, y); g.lineTo(x, y + p.r); g.lineTo(x - p.r * 0.25, y); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(x - p.r, y); g.lineTo(x, y + p.r * 0.25); g.lineTo(x + p.r, y); g.lineTo(x, y - p.r * 0.25); g.closePath(); g.fill();
  }
}

// ---- the whole frame ----
export function drawScene(ctx, dpr, app, st, T) {
  const { cam, L } = app;
  const box = worldBox(cam, L.W, L.H);
  setCam(ctx, dpr, cam);
  pickReset();
  HANDS.bunny = HANDS.bearL = HANDS.bearR = HANDS.bearLs = null;
  const fire = st.fire;
  drawRoom(ctx, box, fire);
  // the window keeps clear of the buttons: never above their bottom edge in the wide view
  const win = { ...(L.land ? SPOTS.windowLand : SPOTS.window) };
  if (!L.land) win.y0 = Math.max(win.y0, (L.uiB - L.oy) / L.S + 0.08);
  app.win = win.y1 - win.y0 > 0.4 ? win : null;
  if (app.win) { drawWindow(ctx, win, T, fire); pickRect('window', win.x0, win.y0, win.x1, win.y1); }
  drawFireplace(ctx, box, T, fire);
  pickRect('fire', -1.1, MANTEL + 0.45, 1.1, box.y1);
  drawMantel(ctx, T, fire, 1, st.garland);
  drawStockings(ctx, T, fire, st.stocking);
  drawMistletoe(ctx, SPOTS.mistletoe.x, SPOTS.mistletoe.y, box.y0 - 0.05, T, st.mistSway, st.mistSparkle);
  { const m = SPOTS.mistletoe; pickRect('mistletoe', m.x - 0.2, m.y - 0.25, m.x + 0.2, m.y + 0.3); }
  // the globe, tipping a little when the cat hits it
  ctx.save();
  ctx.translate(0, MANTEL); ctx.rotate(st.tilt); ctx.translate(0, -MANTEL);
  ctx.save();
  globePath(ctx); ctx.clip();
  drawInsideSky(ctx, T);
  drawFloor(ctx);
  drawSnow(ctx, app.snow, true);
  const things = [];
  things.push({ y: SPOTS.tree.y, f: () => drawTree(ctx, SPOTS.tree.x, SPOTS.tree.y, SPOTS.tree.h, T, st.lights, st.twinkle) });
  const rise = st.carrot && st.carrot.mode === 'box' ? st.carrot.u : 0;
  SPOTS.gifts.forEach((s, i) => things.push({ y: s.y, f: () => drawGift(ctx, s, i === 1 ? Math.max(st.giftOpen || 0, st.pop[1]) : st.pop[i], i === 1 ? rise : 0, 'gift' + i) }));
  things.push({ y: SPOTS.snowman.y, f: () => drawSnowman(ctx, { ...st.snowman, x: SPOTS.snowman.x, y: SPOTS.snowman.y, h: SPOTS.snowman.h, t: T }) });
  things.push({ y: st.bear.y + (st.bear.front ? 0.3 : 0.001), f: () => drawBear(ctx, { ...st.bear, h: SPOTS.bearH, t: T }) });
  things.push({ y: st.bunny.y + 0.002, f: () => drawBunny(ctx, { ...st.bunny, h: SPOTS.bunnyH, t: T }) });
  things.sort((a, b) => a.y - b.y);
  for (const t of things) t.f();
  drawCarrot(ctx, st.carrot);
  drawSnow(ctx, app.snow, false);
  glowAt(ctx, COLORS.fire.glow, 0, 1.15, 1.2, 0.16 * fire);
  ctx.restore();
  drawGlass(ctx, fire);
  // her name in the fog on the glass
  if (st.breath > 0 && app.fog) {
    paintFog(app.fog, st.breath, st.write);
    const r = fogRect();
    ctx.globalAlpha = 1;
    ctx.drawImage(app.fog.c, r.x, r.y, r.w, r.h);
  }
  drawBase(ctx);
  pickRect('globe', -0.9, 0.74, 0.9, MANTEL);
  ctx.restore();
  drawTeddy(ctx, { x: SPOTS.teddy.x, y: MANTEL, h: SPOTS.teddy.h, slump: st.slump });
  drawCat(ctx, { ...st.cat, x: SPOTS.cat.x, y: MANTEL, h: SPOTS.cat.h, t: T });
  drawSparkles(ctx, app.sparkles, T);
  // the room is lit by the fire: a warm wash from below, a dark edge above
  glowAt(ctx, COLORS.fire.glow, 0, MANTEL + 0.6, 2.4, 0.07 * fire);
}

export function veil(ctx, dpr, L, color, a) {
  if (a <= 0.002) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = rgba(color, a);
  ctx.fillRect(0, 0, L.W, L.H);
}
