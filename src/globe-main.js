// The snow globe. Boot, layout, the camera, the clock, the frame and
// her touch. Every visit waits for her tap, then plays the whole story; after
// that the globe is hers to shake and the cast is hers to poke.
import { STORY, GAG, SPOTS, CAM, MANTEL, LIVE, COLORS } from './globe-config.js';
import { makeRng, clamp, clamp01, smooth, lerp, easeInOutSine, easeOutBack } from './util.js';
import { makeClock, tick, pauseClock, resumeClock } from './clock.js';
import { catSwat, gagAt, restingPose, openingAt } from './globe-story.js';
import { makeSnow, advanceSnow, snowAirborne } from './globe-snow.js';
import { drawScene, veil, makeFog, fogRect, addSparkles, toScreen, toWorld } from './globe-scene.js';
import { drawZs, warmCast, HANDS } from './globe-cast.js';
import { warmCast2, noseAt } from './globe-cast2.js';
import { FIG, pump, pickAt } from './globe-fig.js';
import { warmProps } from './globe-props2.js';
import { makeMusic, setSound, updateMusic, buildCues, touchSound, gagCues, swatCues, addLiveCues } from './globe-music.js';
import { readName } from './fav-name.js';
import { makeWakeLock, holdAwake } from './wakelock.js';
import { drawGate } from './globe-gate.js';
import { makeStats, recordFrame, frameSummary } from './testhooks.js';

const q = new URLSearchParams(location.search);
const num = (k) => (q.has(k) && Number.isFinite(parseFloat(q.get(k))) ? parseFloat(q.get(k)) : null);
const params = { t: num('t'), seed: num('seed'), from: num('from'), test: q.has('test'), full: q.has('full'), preview: q.has('preview') };
const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const KEY = 'globe.visits';

const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d', { alpha: false });
const openBtn = document.getElementById('open');
const snd = document.getElementById('snd'), rep = document.getElementById('rep'), ui = document.getElementById('ui'), say = document.getElementById('say');

const app = {
  params, reduced,
  seed: params.seed !== null ? params.seed >>> 0 : (Math.random() * 4294967296) >>> 0,
  name: params.preview ? '' : readName(location.hash),
  clock: makeClock(params.t), state: 'STORY', start: 0,
  L: null, dpr: 1, cam: null, music: makeMusic(), wake: makeWakeLock(), stats: makeStats(),
  sparkles: [], shakes: [{ t: STORY.swat + 0.22, k: 1 }], gags: [], pokes: {}, slump: 0, touchT: 0, taps: 0, lastT: 0,
};
app.snow = makeSnow(app.seed);
app.cues = buildCues();
const fxRng = makeRng(app.seed ^ 0xabc);

let visits = 0;
try { visits = parseInt(localStorage.getItem(KEY) || '0', 10) || 0; } catch (e) { /* storage blocked: every visit is a first */ }
if (params.t === null) {
  if (reduced || params.preview) app.clock.T = STORY.live + 3;
  else if (params.from !== null) app.clock.T = params.from;
  app.start = (reduced || params.preview) && params.t === null ? app.clock.T - 10 : app.clock.T;
}
// every real visit opens on her tap; the frozen and jump-in test views skip it
app.gate = params.t === null && params.from === null && !params.preview && !reduced;
if (app.gate) pauseClock(app.clock);
let counted = false;
function countVisit() {
  if (counted) return;
  counted = true;
  try { localStorage.setItem(KEY, String(visits + 1)); } catch (e) { /* fine */ }
}

// ---- layout: the wide view fits the whole mantel; the close view fills the screen with the globe ----
function layout() {
  const W = window.innerWidth, H = window.innerHeight;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  app.dpr = dpr;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  const b = ui.getBoundingClientRect();
  const top = Math.max(0, b.top - 12);
  const portrait = H >= W;
  const land = W > H * 1.15;
  const wt = land ? CAM.land.top : CAM.wideTop, wb = land ? CAM.land.bottom : CAM.wideBottom;
  const S = Math.min(W / (2 * CAM.wideHalfW), (H - top) / (wt + wb));
  const oy = clamp(portrait ? H * CAM.centerY : top + wt * S, top + wt * S * 0.9, H - wb * S * 0.85);
  const Sin = Math.min(W / (2 * CAM.inHalfW), H / (2 * CAM.inHalfH));
  app.L = { W, H, dpr, portrait, land, S, oy, Sin, top, uiB: b.bottom };
  app.fog = makeFog(S, dpr, app.name);
  openBtn.style.left = W / 2 + 'px'; openBtn.style.top = oy + 'px';
  if (app.gate) openBtn.hidden = false;
  say.textContent = app.name ? `A snow globe for ${app.name}.` : 'A snow globe for you.';
}

function camAt(T) {
  const { W, H, S, oy, Sin } = app.L;
  let z = 0;
  if (T < STORY.live) z = easeInOutSine((T - STORY.zoomIn[0]) / STORY.zoomIn[1]) * (1 - easeInOutSine((T - STORY.zoomOut[0]) / STORY.zoomOut[1]));
  const s = S * Math.pow(Sin / S, z);
  const k = (s - S) / Math.max(1e-6, Sin - S);
  // the close-up follows the action: the bunny and snowman, the bear at the presents, back to the snowman, the snuggle
  return { s, z, cx: lerp(0, track(T), k), cy: lerp(0, CAM.inCenter.y, k), ox: W / 2, oy: lerp(oy, H / 2, k) };
}

const TRACK = CAM.track;
function track(T) {
  if (T <= TRACK[0][0]) return TRACK[0][1];
  for (let i = 1; i < TRACK.length; i++) {
    const [t1, x1] = TRACK[i], [t0, x0] = TRACK[i - 1];
    if (T < t1) return lerp(x0, x1, easeInOutSine((T - t0) / (t1 - t0)));
  }
  return TRACK[TRACK.length - 1][1];
}

// ---- what everyone is doing ----
const seg = (t, a, d) => clamp01((t - a) / d);
function pose(T) {
  let r;
  const live = T >= STORY.live;
  const gs = T - STORY.steal;
  if (T < STORY.steal) r = openingAt(T);
  else if (gs < GAG.end) r = gagAt(gs, true);
  else r = restingPose(T);
  r.pop = [0, 0, 0];
  // the cat: watching, then the swat; idle afterward
  let cat = { eyes: 'half', paw: 0, wiggle: 0, look: 1, tail: Math.sin(T * 1.6) * 0.8, sleep: 0 };
  if (T < STORY.swat + 1.2) Object.assign(cat, catSwat(T, STORY.wiggle[0], STORY.swat));
  // the cat's replays: a swat, a hop over, the heist again
  const gag = app.gags.length ? app.gags[app.gags.length - 1] : null;
  if (live && gag && T - gag.t0 < 1.8 + GAG.end) {
    const c = T - gag.t0;
    if (c < 1.6) Object.assign(cat, catSwat(c, 0, 0.5));
    if (c < 1.8) {
      r = restingPose(T);
      r.pop = [0, 0, 0];
      const u = seg(c, 1.0, 0.6);
      const b = r.bunny;
      if (c > 0.72) { b.eyes = 'open'; b.tilt = 0; b.lx = 0.6; b.ly = -0.6; b.face = 0.5; }
      b.x = lerp(SPOTS.bunnySnug.x, SPOTS.bunnyNose.x, u); b.y = lerp(SPOTS.bunnySnug.y, SPOTS.bunnyNose.y, u);
      b.hop = Math.sin(u * Math.PI) * 0.5;
    } else { r = gagAt(c - 1.8, false); r.pop = [0, 0, 0]; }
  }
  // breathing, blinking
  const b = r.bunny;
  if (b.eyes === 'open' && ((T * 0.31 + 0.2) % 1) > 0.965) b.eyes = 'closed';
  if (r.bear.eyes === 'open' && ((T * 0.23 + 0.6) % 1) > 0.97) r.bear.eyes = 'closed';
  if (cat.eyes === 'half' && ((T * 0.19) % 1) > 0.975) cat.eyes = 'closed';
  r.cat = cat;
  r.tilt = 0;
  for (const s of app.shakes) { const d = T - s.t; if (d >= 0 && d < 2) r.tilt += s.k * 0.055 * Math.exp(-3 * d) * Math.sin(d * 15) * (s.cat === false ? 0.5 : 1); }
  r.lights = live ? 1 : seg(T, STORY.lights[0], STORY.lights[1]);
  r.twinkle = 0;
  r.mistSparkle = Math.sin(seg(T, STORY.mistletoe, 1.4) * Math.PI);
  r.mistSway = 0;
  r.breath = smooth(seg(T, STORY.breath[0], STORY.breath[1]));
  r.write = seg(T, STORY.write[0], STORY.write[1]);
  r.fire = 1;
  // the teddy springs to where her tap sent him, overshooting a little
  const su = app.slumpT === undefined ? 9 : T - app.slumpT;
  r.slump = clamp01(app.slump + (app.slumpFrom - app.slump) * Math.exp(-5 * su) * Math.cos(11 * su));
  r.garland = app.pokes.garland || null;
  r.stocking = app.pokes.stocking || null;
  // her pokes, in LIVE
  if (live) livePokes(r, T);
  return r;
}

function since(k, T) { const t = app.pokes[k]; return t === undefined ? 99 : T - t; }
function livePokes(r, T) {
  const busy = app.gags.length && T - app.gags[app.gags.length - 1].t0 < 1.8 + GAG.end;
  const b = r.bunny, bear = r.bear;
  // a shake: the bunny hops in the flurry
  const sh = since('shake', T);
  if (sh < 1.2 && !busy) { b.hop = Math.max(b.hop, Math.abs(Math.sin(sh * Math.PI * 2.5)) * 0.35 * (1 - sh / 1.2)); b.eyes = 'happy'; b.tilt = 0; }
  // a tap on the bunny: a hug, and the teddy slumps a little further
  const hg = since('bunny', T);
  if (hg < 1.6 && !busy) { const u = Math.sin(clamp01(hg / 1.6) * Math.PI); b.sq = 1 - u * 0.12; b.tilt = 0.14 + u * 0.12; b.blush = 1; b.eyes = 'closed'; bear.armL = 0.25 + u * 0.55; bear.eyes = 'happy'; }
  const br = since('bear', T);
  if (br < 1.4 && !busy) { bear.eyes = 'happy'; bear.armR = 0.25 + Math.sin(clamp01(br / 1.4) * Math.PI) * 2.0; }
  const sm = since('snowman', T);
  if (sm < 1.2) { r.snowman.wob = Math.max(r.snowman.wob, 1 - sm / 1.2); r.snowman.mood = r.snowman.nose ? 'happy' : r.snowman.mood; }
  for (let i = 0; i < 3; i++) { const p = since('gift' + i, T); if (p < 2) r.pop[i] = easeOutBack(clamp01(p / 0.3), 1.6) * (1 - smooth((p - 1.2) / 0.8)); }
  const tr = since('tree', T);
  if (tr < 1.5) r.twinkle = 1 - tr / 1.5;
  const mi = since('mistletoe', T);
  if (mi < 2.5) { r.mistSway = Math.sin(mi * 4) * 0.18 * Math.exp(-mi * 1.2); r.mistSparkle = Math.max(r.mistSparkle, Math.sin(clamp01(mi / 1.4) * Math.PI)); }
  const fi = since('fire', T);
  if (fi < 1) r.fire = 1 + Math.sin(fi * Math.PI) * 0.35;
  // asleep: everyone dozes off, the fire burns low
  const sl = app.frozenSleep !== undefined ? app.frozenSleep : smooth((T - app.touchT - LIVE.sleepAfter) / LIVE.fall);
  app.sleep = sl;
  if (sl > 0 && !busy) {
    r.fire *= 1 - sl * 0.45;
    if (sl > 0.5) { b.eyes = 'closed'; bear.eyes = 'closed'; r.cat.sleep = 1; }
    r.lights *= 1 - sl * 0.4;
  }
}

// ---- the frame ----
let lastNow = null;
function frame(now) {
  requestAnimationFrame(frame);
  if (app.state === 'LIVE' && app.sleep > 0.95 && (app.odd = !app.odd)) return;
  if (app.needsLayout) { app.needsLayout = false; layout(); }
  const t0 = performance.now();
  // bake materials while the screen is still dark; after that anything left bakes on demand
  const T0 = app.clock.T;
  const dark = T0 - app.start < STORY.fadeIn * 1.2;
  const left = pump(dark ? 14 : 4);
  if (left === 0 && app.warmMs === undefined) app.warmMs = T0 - app.start;
  FIG.lazy = dark && left > 0;
  if (app.gate) {
    if (left === 0 && !openBtn.classList.contains('ready')) openBtn.classList.add('ready');
    drawGate(ctx, app.dpr, app.L, now / 1000, left === 0, 0);
    recordFrame(app.stats, now, performance.now() - t0);
    return;
  }
  tick(app.clock, now);
  const T = app.clock.T;
  const dt = Math.min(0.05, Math.max(0, lastNow === null ? 0 : (now - lastNow) / 1000));
  lastNow = now;
  if (T < app.lastT - 0.001) app.sparkles.length = 0;
  app.lastT = T;
  // story sparkles
  const S = STORY;
  const crossed = (t) => T0 < t && T >= t;
  if (crossed(S.swat + 0.22)) addSparkles(app.sparkles, -0.86, 0.42, 7, 0.16, T, fxRng, '#E8EEF8');
  if (crossed(S.nose + 0.62)) addSparkles(app.sparkles, SPOTS.snowman.x + 0.05, SPOTS.snowman.y - SPOTS.snowman.h * 0.8, 6, 0.18, T, fxRng);
  if (crossed(S.steal + GAG.open + 0.2)) addSparkles(app.sparkles, SPOTS.gifts[1].x, SPOTS.gifts[1].y - 0.2, 8, 0.2, T, fxRng);
  if (crossed(S.steal + GAG.place)) addSparkles(app.sparkles, SPOTS.snowman.x + 0.05, SPOTS.snowman.y - SPOTS.snowman.h * 0.8, 6, 0.16, T, fxRng);
  if (crossed(S.mistletoe)) addSparkles(app.sparkles, SPOTS.mistletoe.x, SPOTS.mistletoe.y + 0.06, 8, 0.25, T, fxRng);
  if (crossed(S.write[0] + S.write[1])) addSparkles(app.sparkles, 0.45, -0.32, 6, 0.2, T, fxRng);
  const crumbs = (t0) => { for (let k = 0; k < 4; k++) if (crossed(t0 + GAG.munch[0] + 0.3 + k * 0.45)) addSparkles(app.sparkles, SPOTS.bunnyMunch.x + 0.06, SPOTS.bunnyMunch.y - 0.2, 3, 0.07, T, fxRng, '#E9822F'); };
  crumbs(S.steal);
  for (const g of app.gags) {
    crumbs(g.t0 + 1.8);
    if (crossed(g.t0 + 1.8 + GAG.open + 0.2)) addSparkles(app.sparkles, SPOTS.gifts[1].x, SPOTS.gifts[1].y - 0.2, 8, 0.2, T, fxRng);
    if (crossed(g.t0 + 1.8 + GAG.place)) addSparkles(app.sparkles, SPOTS.snowman.x + 0.05, SPOTS.snowman.y - SPOTS.snowman.h * 0.8, 6, 0.16, T, fxRng);
  }
  if (T >= S.write[0] + S.write[1] && !app.clock.frozen && !params.preview) countVisit();
  advanceSnow(app.snow, T, app.shakes);
  app.cam = camAt(T);
  const st = pose(T);
  app.frame = st;
  drawScene(ctx, app.dpr, app, st, T);
  // in the close-up the room falls into shadow, so the eye stays inside the glass
  if (app.cam.z > 0.01) {
    const c = toScreen(app.cam, 0, 0.1), R0 = app.cam.s;
    ctx.setTransform(app.dpr, 0, 0, app.dpr, 0, 0);
    const vg = ctx.createRadialGradient(c.x, c.y, R0 * 0.97, c.x, c.y, R0 * 1.3);
    vg.addColorStop(0, 'rgba(8,5,12,0)'); vg.addColorStop(1, 'rgba(8,5,12,' + (0.72 * app.cam.z).toFixed(3) + ')');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, app.L.W, app.L.H);
  }
  // z's over the sleepers, in screen space
  if (app.state === 'LIVE' && app.sleep > 0.6) {
    const p = toScreen(app.cam, st.bear.x + 0.2, st.bear.y - SPOTS.bearH * 0.62);
    ctx.setTransform(app.dpr, 0, 0, app.dpr, 0, 0);
    drawZs(ctx, p.x, p.y, Math.max(11, app.cam.s * 0.09), T, smooth((app.sleep - 0.6) / 0.4));
  }
  const fade = 1 - smooth((T - app.start) / STORY.fadeIn);
  if (app.gateT !== undefined && now / 1000 - app.gateT < 1.2) drawGate(ctx, app.dpr, app.L, now / 1000, true, smooth((now / 1000 - app.gateT) / 1.2));
  else veil(ctx, app.dpr, app.L, '#000000', fade);
  if (app.state === 'STORY' && T >= STORY.live) enterLive(T);
  updateMusic(app, T, !app.clock.paused && !app.clock.frozen, app.sleep > 0.5, false);
  if (app.state === 'LIVE' && app.sleep > 0.95 && app.wake.want) holdAwake(app, false);
  recordFrame(app.stats, now, performance.now() - t0);
}

function enterLive(T) {
  app.state = 'LIVE';
  app.touchT = T;
  if (!params.preview) rep.classList.add('on');
}

// ---- touch: what is under her finger ----
// The renderer records every shape it draws, in paint order, so a tap is
// tested against the real outlines and whoever is painted in front wins.
const ROOM_BEHIND = { window: 1, mistletoe: 1, fire: 1, garland: 1 };
function hits(x, y) {
  const cam = app.cam;
  if (!app.frame) return null;
  const w = toWorld(cam, x, y);
  const inGlobe = w.x * w.x + w.y * w.y < 1.02;
  const what = pickAt(w.x, w.y, inGlobe ? Math.min(0.03, 6 / cam.s) : Math.max(0.01, 14 / cam.s));
  if (inGlobe && (!what || ROOM_BEHIND[what])) return 'globe';
  return what;
}

function openGate() {
  if (!app.gate) return;
  app.gate = false;
  app.gateT = performance.now() / 1000;
  openBtn.classList.add('gone');
  openBtn.blur();
  setTimeout(() => { openBtn.hidden = true; }, 700);
  askMotion();
  resumeClock(app.clock);
  lastNow = null;
  let pref = null;
  try { pref = localStorage.getItem(SND_KEY); } catch (e) { /* blocked */ }
  snd.classList.add('on');
  if (pref !== 'off' && !app.music.on) { setSound(app, true); paintSnd(); snd.classList.remove('invite'); }
  holdAwake(app, true);
}

function shake(T, k) {
  app.shakes.push({ t: T, k, cat: false });
  if (app.shakes.length > 40) app.shakes.splice(1, 1);
  app.pokes.shake = T;
}

function tap(x, y) {
  const T = app.clock.T;
  if (app.state !== 'LIVE') return;
  app.taps++;
  const what = hits(x, y);
  app.lastHit = what;
  if (!what) return;
  const busy = app.gags.length && T - app.gags[app.gags.length - 1].t0 < 1.8 + GAG.end;
  const w = toWorld(app.cam, x, y);
  if (what === 'cat') {
    if (busy) { app.pokes.catNo = T; return; }
    app.gags.push({ t0: T });
    if (app.gags.length > 4) app.gags.shift();
    app.shakes.push({ t: T + 0.72, k: 0.9 });
    const cues = [];
    const add = (t, v, n, vel, pan, dur) => cues.push({ t, v, n, vel, pan: pan || 0, dur: dur || 2 });
    add(T + 0.05, 'box', [83], 0.16); swatCues(T + 0.72, add); gagCues(T + 1.8, false, add);
    addLiveCues(app, cues);
    return;
  }
  if (what === 'globe') { shake(T, 0.75); touchSound(app, T, 'shake', x); askMotion(); return; }
  if (what.startsWith('stocking')) { app.pokes.stocking = { i: +what[8], t: T }; touchSound(app, T, 'gift', x); return; }
  if (what === 'garland') { app.pokes.garland = { x: w.x, t: T }; touchSound(app, T, 'tree', x); return; }
  if (what === 'teddy') { app.slumpFrom = app.slump; app.slumpT = T; app.slump = app.slump >= 0.99 ? 0 : Math.min(1, app.slump + 0.34); touchSound(app, T, 'teddy', x); return; }
  if (what === 'bunny') { app.pokes.bunny = T; addSparkles(app.sparkles, w.x, w.y - 0.05, 4, 0.12, T, fxRng, '#F7B6DA'); touchSound(app, T, 'bunny', x); return; }
  app.pokes[what] = T;
  if (what.startsWith('gift')) { const s = SPOTS.gifts[+what[4]]; addSparkles(app.sparkles, s.x, s.y - s.h - 0.05, 9, 0.22, T, fxRng); touchSound(app, T, 'gift', x); return; }
  if (what === 'tree') { addSparkles(app.sparkles, SPOTS.tree.x, SPOTS.tree.y - SPOTS.tree.h * 0.82, 6, 0.2, T, fxRng); touchSound(app, T, 'tree', x); return; }
  if (what === 'window') { const wn = app.win; for (let k = 0; k < 3; k++) addSparkles(app.sparkles, lerp(wn.x0, wn.x1, 0.2 + k * 0.3), lerp(wn.y0, wn.y1, 0.3 + (k % 2) * 0.25), 3, 0.12, T, fxRng, '#E8EEF8'); touchSound(app, T, 'mistletoe', x); return; }
  if (what === 'mistletoe') { addSparkles(app.sparkles, SPOTS.mistletoe.x, SPOTS.mistletoe.y + 0.06, 6, 0.22, T, fxRng); touchSound(app, T, 'mistletoe', x); return; }
  if (what === 'fire') { for (let i = 0; i < 6; i++) addSparkles(app.sparkles, (fxRng.next() - 0.5) * 0.8, MANTEL + 1.0, 1, 0.5, T, fxRng, COLORS.fire.ember); touchSound(app, T, 'fire', x); return; }
  touchSound(app, T, what, x);
}

// ---- a real shake, on phones that let a page feel it ----
let motionAsked = false, lastAcc = null, lastShakeAt = -9, lastJolt = -9;
function askMotion() {
  if (motionAsked) return;
  motionAsked = true;
  const DM = window.DeviceMotionEvent;
  try {
    if (DM && typeof DM.requestPermission === 'function') DM.requestPermission().catch(() => {});
  } catch (e) { /* not on this phone */ }
}
window.addEventListener('devicemotion', (e) => {
  const a = e.accelerationIncludingGravity;
  if (!a || a.x === null) return;
  if (lastAcc) {
    const d = Math.hypot(a.x - lastAcc.x, a.y - lastAcc.y, a.z - lastAcc.z);
    const T = app.clock.T;
    const jolt = d > LIVE.shake, two = jolt && T - lastJolt < 0.4;
    if (jolt) lastJolt = T;
    if (two && app.state === 'LIVE' && T - lastShakeAt > 0.8) {
      lastShakeAt = T;
      app.touchT = T; holdAwake(app, true);
      shake(T, Math.min(1.2, d / 20));
      touchSound(app, T, 'shake', app.L.W / 2);
    }
  }
  lastAcc = { x: a.x, y: a.y, z: a.z };
});

let down = null;
canvas.addEventListener('pointerdown', (e) => {
  if (down) return;
  const dw = app.cam ? toWorld(app.cam, e.clientX, e.clientY) : { x: 9, y: 9 };
  down = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), glass: dw.x * dw.x + dw.y * dw.y < 1.02 };
  try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* not supported */ }
  if (app.state === 'LIVE') {
    const T = app.clock.T;
    app.touchT = T;
    holdAwake(app, true);
  }
});
function endTouch(e, cancel) {
  if (!down || e.pointerId !== down.id) return;
  if (app.gate) { down = null; return; }
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), held = performance.now() - down.t;
  const glass = down.glass;
  down = null;
  if (cancel) return;
  // a drag across the globe is a shake too
  if (moved >= 30 && app.state === 'LIVE' && (glass || hits(e.clientX, e.clientY) === 'globe')) { shake(app.clock.T, 0.9); touchSound(app, app.clock.T, 'shake', e.clientX); askMotion(); return; }
  if (moved >= 10 || held >= 600) return;
  tap(e.clientX, e.clientY);
}
canvas.addEventListener('pointerup', (e) => endTouch(e, false));
canvas.addEventListener('pointercancel', (e) => endTouch(e, true));
canvas.addEventListener('lostpointercapture', (e) => endTouch(e, true));
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
// the gate opens on click, which every phone counts as a gesture that may start sound
canvas.addEventListener('click', openGate);
openBtn.addEventListener('click', (e) => { e.stopPropagation(); openGate(); });
window.addEventListener('keydown', (e) => { if (app.gate && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openGate(); } });
document.addEventListener('gesturestart', (e) => e.preventDefault());

// ---- buttons ----
const SND_KEY = 'globe.sound';
try { app.music.want = localStorage.getItem(SND_KEY) === 'on'; } catch (e) { app.music.want = false; }
const paintSnd = () => {
  snd.setAttribute('aria-pressed', app.music.on ? 'true' : 'false');
  snd.setAttribute('aria-label', app.music.on ? 'Turn sound off' : 'Turn sound on');
};
snd.addEventListener('click', () => {
  setSound(app, !app.music.on);
  try { localStorage.setItem(SND_KEY, app.music.on ? 'on' : 'off'); } catch (e) { /* fine */ }
  snd.classList.remove('invite');
  paintSnd();
});
rep.addEventListener('click', () => {
  rep.blur();
  rep.classList.remove('on');
  down = null;
  app.clock.T = 0; app.clock.last = null; app.start = 0;
  app.state = 'STORY';
  app.gags = []; app.pokes = {}; app.slump = 0; app.slumpT = undefined; app.sleep = 0; app.frozenSleep = undefined; app.touchT = 0; app.sparkles.length = 0;
  app.shakes = [{ t: STORY.swat + 0.22, k: 1 }];
  app.music.extra = []; app.music.resync = true;
  holdAwake(app, true);
});
if (!params.preview) { if (!app.gate) snd.classList.add('on'); if (!app.music.want) snd.classList.add('invite'); }
// a remembered "sound on" starts at her first touch
if (app.music.want) {
  const first = (e) => { if (e.target === snd) return; window.removeEventListener('pointerup', first, true); window.removeEventListener('click', first, true); if (!app.music.on) { setSound(app, true); paintSnd(); } };
  window.addEventListener('pointerup', first, true);
  window.addEventListener('click', first, true);
}

// ---- the world outside ----
const onResize = () => { app.needsLayout = true; };
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', onResize);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseClock(app.clock); else if (!app.gate) resumeClock(app.clock);
  lastNow = null;
  app.music.resync = true;
  if (app.music.syn) { if (document.hidden) app.music.syn.ctx.suspend().catch(() => {}); else if (app.music.on) app.music.syn.ctx.resume().catch(() => {}); }
  if (!document.hidden && app.wake.want) { app.wake.sentinel = null; holdAwake(app, true); }
});
window.addEventListener('hashchange', () => { const n = params.preview ? '' : readName(location.hash); if (n !== app.name) { app.name = n; app.needsLayout = true; } });

if (params.test) {
  const scr = (x0, y0, x1, y1) => { const a = toScreen(app.cam, x0, y0), b = toScreen(app.cam, x1, y1); return { x0: a.x, y0: a.y, x1: b.x, y1: b.y }; };
  window.__globe = {
    get state() { return app.gate ? 'GATE' : app.state; }, get T() { return app.clock.T; }, get name() { return app.name; }, get L() { return app.L; },
    get cam() { return app.cam; }, get frames() { return frameSummary(app.stats); }, get start() { return app.start; }, get warmMs() { return app.warmMs; },
    get nose() { return app.frame.snowman.nose; }, get mood() { return app.frame.snowman.mood; }, get carrot() { return app.frame.bunny.carrot; },
    get bunny() { const b = app.frame.bunny; return { x: b.x, y: b.y, eyes: b.eyes, hop: b.hop }; }, get bear() { const b = app.frame.bear; return { x: b.x, y: b.y, mode: b.mode, eyes: b.eyes }; },
    get airborne() { return snowAirborne(app.snow); }, get gags() { return app.gags.length; }, get shakes() { return app.shakes.length; }, get slump() { return app.slump; },
    get sleep() { return app.sleep || 0; }, get lastHit() { return app.lastHit; }, get taps() { return app.taps; }, get notes() { return app.music.notes; }, get sound() { return app.music.on; }, get wake() { return app.wake.state; },
    get visits() { try { return parseInt(localStorage.getItem(KEY) || '0', 10) || 0; } catch (e) { return -1; } }, get said() { return say.textContent; },
    get uiBox() { const b = ui.getBoundingClientRect(); return { x0: b.left, y0: b.top, x1: b.right, y1: b.bottom }; },
    get boxes() {
      const c = SPOTS.cat, td = SPOTS.teddy, m = SPOTS.mistletoe, f = fogRect();
      return {
        globe: scr(-1, -1, 1, MANTEL), cat: scr(c.x - c.h * 0.46, MANTEL - c.h * 1.05, c.x + c.h * 0.5, MANTEL), teddy: scr(td.x - td.h * 0.45, MANTEL - td.h * 1.05, td.x + td.h * 0.4, MANTEL),
        mistletoe: scr(m.x - 0.2, m.y - 0.05, m.x + 0.2, m.y + 0.3), fog: scr(f.x, f.y, f.x + f.w, f.y + f.h), mantel: scr(-1.3, MANTEL, 1.3, MANTEL + 0.2),
      };
    },
    where(name) {
      const B = { cat: [SPOTS.cat.x, MANTEL - SPOTS.cat.h * 0.4], teddy: [SPOTS.teddy.x, MANTEL - SPOTS.teddy.h * 0.4], mistletoe: [SPOTS.mistletoe.x, SPOTS.mistletoe.y + 0.08], fire: [0, MANTEL + 0.9], tree: [SPOTS.tree.x, SPOTS.tree.y - 0.45], snowman: [SPOTS.snowman.x, SPOTS.snowman.y - 0.2], globe: [-0.15, -0.55], gift0: [SPOTS.gifts[0].x + 0.065, SPOTS.gifts[0].y - 0.025], gift1: [SPOTS.gifts[1].x, SPOTS.gifts[1].y - 0.05] };
      if (name === 'window') { const wn = app.win; return toScreen(app.cam, (wn.x0 + wn.x1) / 2, (wn.y0 + wn.y1) / 2 + 0.05); }
      if (name === 'bunny') { const b = app.frame.bunny; return toScreen(app.cam, b.x, b.y - SPOTS.bunnyH * 0.5); }
      const sn = SPOTS.snowman;
      if (name === 'star') return toScreen(app.cam, SPOTS.tree.x, SPOTS.tree.y - SPOTS.tree.h * 0.93);
      if (name === 'tail') return toScreen(app.cam, SPOTS.cat.x - 0.4 * SPOTS.cat.h, MANTEL - 0.3 * SPOTS.cat.h);
      if (name === 'carrot') { const N = noseAt(sn); return toScreen(app.cam, N.x - 0.45 * 0.2 * N.s, N.y + 0.005); }
      if (name === 'stocking') return toScreen(app.cam, 0.76 - 0.05, MANTEL + 0.2 + 0.32 * 1.35);
      if (name === 'twig') return toScreen(app.cam, sn.x + 0.3 * sn.h, sn.y - 0.67 * sn.h);
      if (name === 'garland') return toScreen(app.cam, 0.3, MANTEL + 0.175);
      if (name === 'paw') { const p = HANDS.bearR || HANDS.bearL; return toScreen(app.cam, p[0], p[1]); }
      if (name === 'ear') { const b = app.frame.bunny; return toScreen(app.cam, b.x + 0.005, b.y - SPOTS.bunnyH * 0.8); }
      if (name === 'bear') { const b = app.frame.bear; return toScreen(app.cam, b.x, b.y - SPOTS.bearH * 0.85); }
      return toScreen(app.cam, B[name][0], B[name][1]);
    },
    patch(x, y, w, h) {
      const d = ctx.getImageData(Math.round(x * app.dpr), Math.round(y * app.dpr), Math.max(1, Math.round(w * app.dpr)), Math.max(1, Math.round(h * app.dpr))).data;
      let r = 0, g = 0, b = 0; const n = d.length / 4;
      for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
      return [r / n, g / n, b / n];
    },
    resetStats() { app.stats.n = 0; app.stats.i = 0; app.stats.last = null; },
    idle(s) { app.touchT = app.clock.T - s; },
    sleepNow(v) { app.frozenSleep = v; },
    open() { openGate(); },
    hitAt(x, y) { return hits(x, y); },
    get hands() { return { ...HANDS, nose: noseAt(SPOTS.snowman), carrot: app.frame.carrot, bear: app.frame.bear }; },
  };
}

warmCast(); warmCast2(); warmProps();
holdAwake(app, true);
layout();
requestAnimationFrame(frame);
