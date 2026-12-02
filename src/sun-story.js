// The story as a pure function of the clock: where Lil Sun is, what her face
// and rays are doing, where the cloud is, how warm the world has become and
// how awake each flower is. A frozen frame is always the same frame.
import { STORY } from './sun-config.js';
import { pose, blendPose } from './sun-char.js';
import { clamp01, lerp, smooth, easeInOutSine, easeOutCubic, easeInQuad, easeOutBack } from './util.js';

const k = (T, a, d) => clamp01((T - a) / d);
const bump = (T, at, w) => Math.exp(-((T - at) * (T - at)) / (2 * w * w));
// a squash that springs back: 0 at rest, positive squashed
const springBack = (T, at, amp) => (T < at ? 0 : amp * Math.exp(-(T - at) * 6) * Math.cos((T - at) * 16));

export function storyAt(T, G) {
  const S = STORY;
  const r = G.r;
  const hill = G.hillTop, cx = G.cx;
  const sky = G.sky;
  const out = {
    x: cx, y: hill + r * 1.8, r, sx: 1, sy: 1, rot: 0,
    rays: pose('neutral'), wig: T, eye: 'dot', blink: 0, lx: 0, ly: 0, mouth: null, cheek: 0, pink: 0, cap: 0,
    glow: 0.25, glowSize: 0, behindHill: true,
  };
  let A = 'neutral', B = 'neutral', bt = 0, kb = {};

  // ---- the peek ----
  const pk = easeOutCubic(k(T, S.peek[0], S.peek[1]));
  out.y = lerp(hill + r * 1.8, hill - r * 0.28, pk) + Math.sin(T * 2.4) * r * 0.03 * pk;
  out.blink = Math.max(bump(T, S.blink[0], 0.06), bump(T, S.blink[1], 0.06)) * 1.2;
  if (T >= S.lookL - 0.2 && T < S.hop) {
    const l = smooth((T - S.lookL) / 0.25) - smooth((T - S.lookR) / 0.3) * 2 + smooth((T - S.lookFront) / 0.25);
    out.lx = l; out.rot = -l * 0.08;
    if (T > S.lookR - 0.1) { A = 'neutral'; B = 'curious'; bt = smooth((T - S.lookR) / 0.3) * (1 - smooth((T - S.lookFront) / 0.3)); }
  }
  // ---- the hop: squash, up, down, land ----
  const sit = hill - r * 0.98;
  if (T >= S.hop) {
    out.behindHill = T < S.hop + 0.4;
    const ant = k(T, S.hop, 0.25);
    if (T < S.hop + 0.25) {
      out.y = hill - r * 0.28 + ant * r * 0.12;
      out.sy = 1 - 0.2 * smooth(ant); out.sx = 1 / Math.sqrt(out.sy);
      out.eye = 'happy';
    } else if (T < S.hopTop) {
      const u = easeOutCubic(k(T, S.hop + 0.25, S.hopTop - S.hop - 0.25));
      out.y = lerp(hill - r * 0.16, hill - r * 3.0, u);
      out.sy = lerp(1.24, 1.02, u); out.sx = 1 / Math.sqrt(out.sy);
      A = 'neutral'; B = 'stretch'; bt = 1 - u * 0.6;
      out.eye = 'wide';
    } else if (T < S.hopLand) {
      const u = easeInQuad(k(T, S.hopTop, S.hopLand - S.hopTop));
      out.y = lerp(hill - r * 3.0, sit, u);
      out.sy = lerp(1, 1.12, u); out.sx = 1 / Math.sqrt(out.sy);
      out.eye = 'wide';
    } else {
      out.y = sit;
      const q = springBack(T, S.hopLand, 0.22);
      out.sy = 1 - q; out.sx = 1 / Math.sqrt(out.sy);
      out.y = sit + q * r * 0.6;
    }
  }
  // ---- the yawn ----
  if (T >= S.yawn[0] && T < S.rise[0] + 0.3) {
    const u = k(T, S.yawn[0], S.yawn[1]);
    const inY = smooth(u / 0.25) * (1 - smooth((u - 0.75) / 0.25));
    A = 'neutral'; B = 'stretch'; bt = inY;
    out.sy *= 1 + inY * 0.08; out.sx /= Math.sqrt(1 + inY * 0.08);
    out.eye = inY > 0.15 ? 'happy' : 'dot';
    out.mouth = inY > 0.15 ? 'o' : null;
    out.mouthOpen = inY;
    out.rot = Math.sin(u * Math.PI * 2) * 0.05 * inY;
    out.blink = Math.max(out.blink, bump(T, S.yawn[0] + S.yawn[1] + 0.25, 0.07) * 1.2);
  }
  // ---- up into the sky ----
  if (T >= S.rise[0]) {
    const u = easeInOutSine(k(T, S.rise[0], S.rise[1]));
    out.x = lerp(cx, sky.x, u) + Math.sin(u * Math.PI) * r * 0.6;
    out.y = lerp(sit, sky.y, u) + Math.sin(T * 1.6) * r * 0.05 * u;
    out.ly = -0.6 * Math.sin(u * Math.PI);
    if (u > 0.98) out.blink = Math.max(out.blink, bump(T, S.rise[0] + S.rise[1] + 0.4, 0.06) * 1.2);
  }
  // ---- the grumpy cloud ----
  const cloud = { x: G.W + G.cloudW, y: sky.y + r * 0.1, sx: 1, sy: 1, happy: 0, eye: 'dot', mouth: 'frown', lx: -1, rain: 0, on: false };
  if (T >= S.cloudIn[0]) {
    cloud.on = true;
    const u = easeOutCubic(k(T, S.cloudIn[0], S.cloudIn[1]));
    cloud.x = lerp(G.W + G.cloudW * 0.7, sky.x + r * 0.15, u);
    cloud.y = sky.y + r * 0.1 + Math.sin(T * 1.3) * r * 0.05;
    // she sees it coming
    if (T < S.peekOut) { out.lx = smooth((T - S.cloudIn[0] - 0.3) / 0.4); out.eye = T > S.cloudIn[0] + 1.2 ? 'wide' : 'dot'; }
  }
  if (T >= S.peekOut && T < S.shine[0] + S.shine[1]) {
    const u = easeOutCubic(k(T, S.peekOut, 0.6));
    const back = easeInOutSine(k(T, S.shine[0], S.shine[1]));
    out.x = lerp(sky.x, sky.x - G.cloudW * 0.5 - r * 0.8, u * (1 - back));
    // beside the cloud now, not behind it, so the pout and the boop both land
    out.front = T < S.giggle[0] + S.giggle[1];
    out.y = sky.y + r * 0.25 * u * (1 - back) + Math.sin(T * 1.6) * r * 0.05;
    out.rot = -0.2 * u * (1 - back);
    out.lx = 1 * (1 - back);
  }
  // pout: crossed rays, cross little lids, a huff
  if (T >= S.pout[0] && T < S.boop - 0.4) {
    const u = smooth(k(T, S.pout[0], 0.35));
    A = 'neutral'; B = 'pout'; bt = u;
    out.eye = 'pout';
    out.cheek = 0.5 * u;
    const h = springBack(T, S.pout[0] + 0.5, 0.12);
    out.sy = 1 - h; out.sx = 1 / Math.sqrt(out.sy);
    out.y -= Math.max(0, h) * r * 0.5;
  }
  // the boop
  const at = Math.atan2(cloud.y - out.y, cloud.x - out.x);
  if (T >= S.boop - 0.4 && T < S.boop + 0.7) {
    const wind = smooth(k(T, S.boop - 0.4, 0.3));
    const hit = smooth(k(T, S.boop - 0.06, 0.08));
    const back = smooth(k(T, S.boop + 0.15, 0.45));
    if (hit < 1 || back === 0) { A = 'pout'; B = 'windup'; bt = wind; kb = { at }; }
    if (hit > 0) { A = 'windup'; B = 'boop'; bt = hit * (1 - back); kb = { at, reach: 1.95 }; }
    out.eye = hit > 0 ? 'wide' : 'pout';
    out.rot += -0.12 * wind * (1 - hit) + 0.1 * hit * (1 - back);
    out.x += -r * 0.15 * wind * (1 - hit) + r * 0.12 * hit * (1 - back);
  }
  if (T >= S.boop) {
    const q = springBack(T, S.boop, 0.16);
    cloud.sx = 1 - q * 0.7; cloud.sy = 1 + q;
  }
  // the cloud giggles, rains a little, and floats off friends
  if (T >= S.giggle[0]) {
    const g = k(T, S.giggle[0], S.giggle[1]);
    cloud.happy = smooth(g * 2);
    cloud.eye = T < S.giggle[0] + S.giggle[1] + 0.8 ? 'happy' : 'dot';
    cloud.mouth = T < S.giggle[0] + S.giggle[1] ? 'giggle' : 'smile';
    cloud.lx = lerp(-1, 0, smooth(g));
    const wob = (1 - g) * 0.06;
    cloud.sx *= 1 + Math.sin(T * 34) * wob; cloud.sy *= 1 - Math.sin(T * 34) * wob;
    if (T < S.boop + 1.6) { out.eye = T > S.giggle[0] + 0.25 ? 'happy' : 'wide'; out.mouth = T > S.giggle[0] + 0.25 ? 'giggle' : null; out.cheek = 0.4; }
  }
  if (T >= S.rain[0]) cloud.rain = smooth(k(T, S.rain[0], 0.4)) * (1 - smooth(k(T, S.rain[0] + S.rain[1] - 0.5, 0.5)));
  if (T >= S.cloudOut[0]) {
    const u = easeInOutSine(k(T, S.cloudOut[0], S.cloudOut[1]));
    cloud.x = lerp(sky.x + r * 0.15, -G.cloudW * 0.8, u);
    cloud.y = sky.y + r * 0.1 - u * r * 1.6;
    if (u >= 1) cloud.on = false;
  }
  const rainbow = smooth(k(T, S.rainbow[0], S.rainbow[1])) * 0.42;
  // ---- she shines ----
  let warm = 0.22 * smooth(k(T, S.rise[0], S.rise[1])) * (1 - 0.65 * smooth(k(T, S.cloudIn[0] + 0.8, 1.2)));
  if (T >= S.shine[0]) {
    const u = k(T, S.shine[0], S.shine[1]);
    warm = lerp(warm, 1, smooth(k(T, S.shine[0], 4.4)));
    if (T < S.notice) {
      A = 'neutral'; B = 'proud'; bt = smooth(u / 0.4);
      out.eye = u < 0.7 ? 'happy' : 'dot'; out.mouth = u < 0.7 ? 'smile' : null;
      out.glowSize = smooth(u) * 0.5;
      const s = springBack(T, S.shine[0] + 0.1, -0.1);
      out.sy *= 1 - s; out.sx *= 1 / Math.sqrt(1 - s);
      // after that she watches the flowers wake around her
      if (u >= 0.7) {
        const wf = G.wakingAt ? G.wakingAt(T) : null;
        if (wf) { out.lx = clamp01(Math.abs(wf.hx - out.x) / (G.W * 0.3)) * Math.sign(wf.hx - out.x); out.ly = 0.8; }
      }
    }
  }
  out.glow = 0.24 + warm * 0.1;
  // ---- one is still asleep ----
  const runt = G.runtUp;
  const above = { x: runt.x + r * 0.35, y: runt.y - G.runtR * 0.8 - r * 1.35 };
  if (T >= S.notice && T < S.up[0] + S.up[1]) {
    const lookAt = (px, py) => { const d = Math.hypot(px - out.x, py - out.y) || 1; out.lx = (px - out.x) / d; out.ly = (py - out.y) / d; };
    out.glowSize = 0.5;
    const dn = easeInOutSine(k(T, S.down[0], S.down[1]));
    const upk = easeInOutSine(k(T, S.up[0], S.up[1]));
    const pos = upk > 0 ? upk : 0;
    out.x = lerp(lerp(sky.x, above.x, dn), sky.x, pos);
    out.y = lerp(lerp(sky.y, above.y, dn), sky.y, pos) + Math.sin(T * 1.7) * r * 0.05;
    lookAt(runt.x, runt.y + G.runtR * 1.5);
    A = 'neutral'; B = 'curious'; bt = smooth(k(T, S.notice, 0.4)) * (1 - smooth(k(T, S.down[0], 0.6)));
    out.rot = 0.12 * smooth(k(T, S.notice, 0.4)) * (1 - dn);
    if (T < S.notice + 0.3) out.blink = bump(T, S.notice + 0.15, 0.06) * 1.2;
    // two warm heartbeats of light
    if (T >= S.glow[0] && T < S.hold) {
      const beat = S.glow[0];
      const pulse = bump(T, beat + 0.2, 0.09) + 0.75 * bump(T, beat + 0.55, 0.09) + bump(T, beat + 1.3, 0.09) + 0.75 * bump(T, beat + 1.65, 0.09);
      out.eye = 'happy'; out.cheek = 0.7; out.mouth = null;
      out.glow += pulse * 0.26 + 0.08;
      out.glowSize = 0.5 + pulse * 0.8 + smooth(k(T, S.glow[0], 0.6)) * 0.4;
      out.sx *= 1 + pulse * 0.07; out.sy *= 1 + pulse * 0.07;
      A = 'neutral'; B = 'proud'; bt = 0.4 + pulse * 0.6;
    }
    if (T >= S.hold && T < S.up[0]) { out.eye = 'dot'; out.mouth = 'smile'; out.cheek = 0.6; out.wig = T * 2; out.glowSize = 0.6; }
    if (T >= S.up[0]) { out.mouth = 'smile'; out.ly = -0.5 * (1 - upk); out.lx = 0; out.cheek = 0.4; }
  }
  // ---- everyone is looking at her ----
  if (T >= S.blush[0] - 0.4) {
    const t = T - S.blush[0];
    out.x = sky.x; out.y = sky.y + Math.sin(T * 1.6) * r * 0.05;
    out.glowSize = 0.6;
    if (t < 0.75) {
      out.lx = t < 0.0 ? 0 : t < 0.35 ? -1 : 1; out.ly = 0.7; out.eye = 'wide';
      out.blink = bump(T, S.blush[0] - 0.25, 0.06) * 1.2;
    } else {
      const u = smooth((t - 0.75) / 0.5);
      out.eye = 'happy'; out.mouth = 'smile';
      out.cheek = u; out.pink = u * 0.9;
      A = 'neutral'; B = 'tuck'; bt = u;
      out.rot = Math.sin(t * 2.2) * 0.06 * u;
      const s = springBack(T, S.blush[0] + 0.8, 0.12);
      out.sy *= 1 - s; out.sx *= 1 / Math.sqrt(1 - s);
    }
  }
  out.rays = blendPose(pose(A, kb), pose(B, kb), bt);
  if (T > S.peek[0] + S.peek[1] + 1 && out.eye === 'dot') {
    // the odd blink, so she never looks painted
    const ph = (T * 0.31 + 0.2) % 1;
    out.blink = Math.max(out.blink, ph > 0.97 ? Math.sin((ph - 0.97) / 0.03 * Math.PI) * 1.2 : 0);
  }
  out.warm = warm;
  return { sun: out, cloud, rainbow, warm };
}

// Her two heartbeats of light, lub dub, lub dub. 0..1.
export function runtBeat(T) {
  const b = STORY.glow[0];
  if (T < b - 0.4 || T > b + 2.3) return 0;
  return bump(T, b + 0.3, 0.1) + 0.75 * bump(T, b + 0.65, 0.1) + bump(T, b + 1.4, 0.1) + 0.75 * bump(T, b + 1.75, 0.1);
}
export const lubs = () => [STORY.glow[0] + 0.2, STORY.glow[0] + 1.3];

// How awake a flower is at time T in the story.
export function storyWake(f, T, field) {
  const S = STORY;
  if (f.runt) {
    const lift = k(T, S.runtLift[0], S.runtLift[1]);
    const tremble = lift > 0 && lift < 1 ? Math.sin(T * 40) * 0.03 * (1 - lift) : 0;
    const open = easeOutBack(k(T, S.runtOpen[0], S.runtOpen[1]), 1.5);
    // the bud answers each of her heartbeats with a little lift of its own
    return clamp01(0.55 * smooth(lift) + tremble + 0.45 * open + 0.14 * runtBeat(T) * (1 - open));
  }
  const stagger = Math.min(S.wake[1], 4.2 / Math.max(1, field.n));
  const at = S.wake[0] + f.order * stagger;
  return easeOutBack(k(T, at, S.wake[2]), 0.9) > 1 ? 1 : Math.max(0, easeOutBack(k(T, at, S.wake[2]), 0.9));
}

export function wakeStartOf(f, field) {
  const stagger = Math.min(STORY.wake[1], 4.2 / Math.max(1, field.n));
  return STORY.wake[0] + f.order * stagger;
}
