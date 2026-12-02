// Lil Sun. Boot, layout, the clock, the frame and her touch.
// Order of a frame, back to front: the sky, the rainbow, Lil Sun while she is
// still behind the hill, the land, the back row of sunflowers, a band of
// ground, the front row and the runt, the front ground, Lil Sun, the cloud and
// its rain, sparkles, the z's, the words.
import { STORY, SIZE, COLORS, LIVE, TEXT, NIGHT } from './sun-config.js';
import { makeRng, clamp, clamp01, smooth, lerp, easeOutBack, easeInOutSine } from './util.js';
import { makeClock, tick, pauseClock, resumeClock } from './clock.js';
import { paintFlowers, paintSun } from './sun-art.js';
import { buildField, poseField, drawFlower, headBox, hitFlower, bounce } from './sun-field.js';
import { pose, blendPose, drawSun, sunState } from './sun-char.js';
import { storyAt, storyWake, wakeStartOf, stirs, storyNod } from './sun-story.js';
import { buildWorld, makeWords, drawSky, drawLand, drawMid, drawFront, drawRainbow, drawCloud, cloudBox, makeSparkles, addSparkles, drawSparkles, drawZs, drawWords, wordsEnd, veil, drawTwinkles, drawShooting, drawHint, hintBox } from './sun-scene.js';
import { makeMusic, setSound, updateMusic, buildCues, touchSound } from './sun-music.js';
import { readName } from './fav-name.js';
import { makeWakeLock, holdAwake } from './wakelock.js';
import { makeStats, recordFrame, frameSummary } from './testhooks.js';

const q = new URLSearchParams(location.search);
const num = (k) => (q.has(k) && Number.isFinite(parseFloat(q.get(k))) ? parseFloat(q.get(k)) : null);
const params = { t: num('t'), seed: num('seed'), from: num('from'), test: q.has('test'), full: q.has('full'), preview: q.has('preview'), tod: q.get('tod'), name: q.get('name') };
const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const KEY = 'lilsun.visits';
const PLAYED_KEY = 'lilsun.played';

const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d', { alpha: false });

const app = {
  params, reduced,
  seed: params.seed !== null ? params.seed >>> 0 : (Math.random() * 4294967296) >>> 0,
  name: params.name || readName(location.hash),
  clock: makeClock(params.t), state: 'STORY', start: 0,
  L: null, dpr: 1, G: null, music: makeMusic(), wake: makeWakeLock(), stats: makeStats(),
  sparkles: makeSparkles(), needsLayout: true,
  live: { fx: 0.5, fy: SIZE.skyY, x: 0, y: 0, vx: 0, vy: 0, drag: null, touchT: 0, giggleAt: -99, peekAt: -99, wokeAt: -99, cloudTapAt: -99, wakeAt: -99, napAtWake: 0, look: null, lastNote: 0, taps: 0, bounces: 0 },
  night: false, nightFrom: null, dayFrom: null, skyAtDay: 0, napAtDay: 0, nightSky: 0, counted: false, lastT: 0,
};
const fxRng = makeRng(app.seed ^ 0xabc);

// ---- her clock: night is for sleeping ----
function readNight() {
  if (params.tod === 'night') return true;
  if (params.tod === 'day') return false;
  const h = new Date().getHours();
  return h >= 21 || h < 6;
}
app.night = readNight();

// ---- visits: the first plays it all, later ones join near the end ----
// A visit only counts once she has seen the greeting, so an interrupted first
// opening never spoils the ending on the next one.
let visits = 0;
try { visits = parseInt(localStorage.getItem(KEY) || '0', 10) || 0; } catch (e) { /* storage blocked: every visit is a first */ }
try { app.played = localStorage.getItem(PLAYED_KEY) === '1'; } catch (e) { app.played = false; }
app.hintGoneAt = -99; app.shooting = [];
function countVisit() {
  if (app.counted) return;
  app.counted = true;
  try { localStorage.setItem(KEY, String(visits + 1)); } catch (e) { /* fine */ }
}
if (params.t === null) {
  if (reduced || params.preview) app.clock.T = STORY.live + 2;
  else if (params.from !== null) app.clock.T = params.from;
  else if (visits > 0 && !params.full) app.clock.T = STORY.returnAt;
  app.start = app.clock.T;
}

// ---- layout ----
function layout() {
  const W = window.innerWidth, H = window.innerHeight;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  app.dpr = dpr;
  const U = Math.min(W / 9, H / 12);
  const L = { W, H, dpr, U, portrait: H >= W };
  app.L = L;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  const r = Math.min(U, H / 14) * SIZE.sunU;
  app.world = buildWorld(L, app.seed, app.name);
  app.field = buildField(L, makeRng(app.seed ^ 0x5f1));
  app.art = paintFlowers(app.field.maxR, dpr, app.field.maxR * 1.2);
  app.sunArt = paintSun(r * 1.25, dpr);
  const sh = app.world.shape;
  const runt = app.field.runt;
  const G = {
    W, H, U, r, cx: W / 2, hillTop: sh.hill(W / 2),
    sky: { x: W / 2, y: H * (L.portrait ? SIZE.skyY : SIZE.skyYLand) },
    cloudW: app.world.cloud.w,
    runtUp: { x: runt.x, y: runt.by - runt.Ls * 1.04 - runt.R * 0.35 }, runtR: runt.R,
  };
  // her seat in the grass beside the runt: close, not touching
  G.runtSit = { x: clamp(runt.x + r * 2.6, r * 1.8, W - r * 1.8), y: runt.by - r * 1.05 };
  const byOrder = app.field.flowers.filter((f) => !f.runt).sort((a, b) => a.order - b.order);
  G.wakingAt = (T) => { let cur = null; for (const f of byOrder) { if (wakeStartOf(f, app.field) <= T) cur = f; else break; } return cur; };
  // the words sit between her and the tallest flowers
  const tallest = Math.min(...app.field.flowers.map((f) => f.by - f.Ls * 1.04 - f.R * 1.5));
  const room = tallest - (G.sky.y + r * 1.9);
  for (let s = 0.92; app.world.words.day.h > room * 0.96 && s > 0.5; s *= 0.92) app.world.words = makeWords(L, app.name, s);
  const ww = app.world.words.day;
  G.words = { x: W / 2, y: clamp((G.sky.y + r * 2.1 + tallest - ww.h * 0.3) / 2, G.sky.y + r * 1.9 + ww.h * 0.5, tallest - ww.h * 0.5) };
  app.G = G;
  const lv = app.live;
  lv.x = lv.fx * W; lv.y = lv.fy * H;
  if (!lv.placed) { lv.x = G.sky.x; lv.y = G.sky.y; }
  else { const p = placeable(lv.x, lv.y); lv.x = p.x; lv.y = p.y; lv.fx = p.x / W; lv.fy = p.y / H; }
  app.cues = buildCues(app);
  if (app.puffs) placePuffs(false); else { app.puffs = []; }
  for (const f of app.field.flowers) { f.hx = f.x; f.hy = f.by - f.Ls; }
  app.music.resync = true;
}

// ---- night: evening falls after the story, she puts on her nightcap and is
// still up to play. Left alone a while, she yawns and goes to sleep on the
// hill; a finger on her that moves wakes her up again. ----
function nightSkyAt(T) {
  if (T < STORY.live) return 0;
  if (app.night && app.nightFrom !== null) return smooth((T - app.nightFrom) / NIGHT.sky);
  if (app.dayFrom !== null) return app.skyAtDay * (1 - smooth((T - app.dayFrom) / 3));
  return 0;
}
function capAt(T) {
  if (T < STORY.live) return 0;
  if (app.night && app.nightFrom !== null) return easeOutBack(clamp01((T - app.nightFrom - NIGHT.capAt) / 0.35), 1.6);
  if (app.dayFrom !== null) return 1 - smooth((T - app.dayFrom) / 0.6);
  return 0;
}
function napAt(T) {
  if (T < STORY.live) return 0;
  const lv = app.live;
  let nap = 0;
  if (app.night && app.nightFrom !== null) {
    const from = Math.max(lv.touchT + NIGHT.idle, app.nightFrom + NIGHT.capAt + 1);
    nap = clamp01((T - from) / NIGHT.fall);
  } else if (app.dayFrom !== null) {
    nap = app.napAtDay * (1 - smooth((T - app.dayFrom) / 3));
  }
  // just woken: she floats up out of sleep instead of jumping
  if (lv.wakeAt > -50 && T - lv.wakeAt < 1.2) nap = Math.max(nap, lv.napAtWake * (1 - smooth((T - lv.wakeAt) / 1.2)));
  return nap;
}

const sitSpot = () => ({ x: app.G.cx, y: app.G.hillTop - app.G.r * 0.95 });

// Where she may be put: on screen, below the notch, clear of the buttons.
function placeable(x, y) {
  const G = app.G;
  const R = G.r * 1.8;
  const b = ui.getBoundingClientRect();
  const safeTop = Math.max(0, b.top - 12);
  x = clamp(x, R, G.W - R);
  y = clamp(y, safeTop + R, G.hillTop - G.r * 1.3);
  if (x > b.left - R && y < b.bottom + R) {
    // under the buttons: slide down or left, whichever is the smaller move
    const down = b.bottom + R - y, left = x - (b.left - R);
    if (down <= left) y = b.bottom + R; else x = b.left - R;
  }
  return { x, y };
}

// ---- Lil Sun after the story: where you put her, alive ----
function liveSun(T, base, dt) {
  const { G } = app;
  const lv = app.live;
  const t = T - STORY.live;
  const s = sunState(G.r);
  Object.assign(s, { x: lv.x, y: lv.y, wig: T, glow: base.glow, glowSize: 0.6 });
  // the blush lingers a moment after the story ends, then she is just happy
  const after = smooth((t - 1.6) / 1.2);
  if (after < 1) {
    Object.assign(s, { eye: base.eye, mouth: base.mouth, cheek: base.cheek, pink: base.pink * (1 - after), rays: blendPose(base.rays, pose('neutral'), after), rot: base.rot * (1 - after) });
    if (after > 0.5) { s.eye = 'dot'; s.mouth = null; }
  } else {
    s.cheek = 0.35;
  }
  s.y += Math.sin(T * 1.6) * G.r * 0.05;
  // she looks at your finger, or around at her flowers
  if (lv.look && T - lv.look.t < 1.6) {
    const d = Math.hypot(lv.look.x - s.x, lv.look.y - s.y) || 1;
    s.lx = (lv.look.x - s.x) / d; s.ly = (lv.look.y - s.y) / d;
  } else if (after >= 1) {
    s.lx = Math.sin(T * 0.37) * 0.6; s.ly = 0.35 + Math.sin(T * 0.23) * 0.3;
  }
  if (s.eye === 'dot') {
    const ph = (T * 0.29 + 0.4) % 1;
    s.blink = ph > 0.965 ? Math.sin((ph - 0.965) / 0.035 * Math.PI) * 1.2 : 0;
    if (T - lv.wokeAt < 0.4) s.blink = 1 - (T - lv.wokeAt) / 0.4;
  }
  // now and then she glances up at the sound button, until it has been tried
  if (app.invite && !lv.drag && t > 3) {
    const ph = (t - 3) % 9;
    if (ph < 1.1) {
      const b = snd.getBoundingClientRect();
      const bx = b.left + b.width / 2, by = b.top + b.height / 2;
      const d = Math.hypot(bx - s.x, by - s.y) || 1;
      const g = smooth(ph / 0.2) * (1 - smooth((ph - 0.85) / 0.25));
      s.lx = lerp(s.lx, (bx - s.x) / d, g); s.ly = lerp(s.ly, (by - s.y) / d, g);
    }
  }
  // carried around: she loves it
  const speed = Math.hypot(lv.vx, lv.vy);
  if (lv.drag && lv.drag.moving) {
    s.eye = 'happy'; s.mouth = 'giggle'; s.cheek = 0.7;
    s.rays = blendPose(pose('neutral'), pose('stretch'), 0.6);
    const st = clamp(speed / (G.U * 18), 0, 0.22);
    s.sy = 1 + st; s.sx = 1 / Math.sqrt(s.sy);
    s.rot = clamp(lv.vx / (G.U * 40), -0.35, 0.35);
  }
  // a tap on her: a giggle and a hop
  const gg = T - lv.giggleAt;
  if (gg >= 0 && gg < 1.3) {
    s.eye = 'happy'; s.mouth = 'giggle'; s.cheek = 0.8;
    const h = Math.sin(Math.min(1, gg / 0.5) * Math.PI);
    s.y -= h * G.r * 0.7;
    s.sy *= 1 + h * 0.1 - (gg > 0.5 && gg < 0.75 ? 0.12 : 0); s.sx = 1 / Math.sqrt(s.sy);
    s.rays = blendPose(s.rays, pose('proud'), Math.sin(Math.min(1, gg / 1.3) * Math.PI));
    s.rot = Math.sin(gg * 12) * 0.08 * (1 - gg / 1.3);
  }
  // left alone a long while, she dozes
  const idle = T - lv.touchT;
  const doze = app.clock.frozen ? 0 : smooth((idle - LIVE.dozeAfter) / 2);
  lv.doze = doze;
  if (doze > 0 && !lv.drag && gg > 1.3) {
    s.eye = doze > 0.5 ? 'sleep' : 'dot'; s.blink = doze;
    s.rays = blendPose(s.rays, pose('droop'), doze);
    s.y += Math.sin(T * 0.9) * G.r * 0.08 * doze;
    s.mouth = null;
  }
  // night: her cap, and if left alone, a yawn, down to the hill, asleep
  const nap = napAt(T);
  app.nap = nap;
  s.cap = capAt(T);
  if (nap > 0) {
    const yawn = Math.sin(clamp01(nap / 0.22) * Math.PI);
    const sit = sitSpot();
    const dn = easeInOutSine((nap - 0.3) / 0.4);
    s.x = lerp(s.x, sit.x, dn); s.y = lerp(s.y, sit.y, dn) + Math.sin(T * 1.2) * G.r * 0.03 * (1 - dn);
    if (nap < 0.3) {
      s.rays = blendPose(s.rays, pose('stretch'), yawn);
      if (yawn > 0.15) { s.eye = 'happy'; s.mouth = 'o'; s.mouthOpen = yawn; }
    } else {
      s.rays = blendPose(s.rays, pose('droop'), smooth((nap - 0.3) / 0.5));
      s.eye = nap > 0.72 ? 'sleep' : 'dot';
      s.blink = smooth((nap - 0.55) / 0.17);
      s.mouth = null; s.lx = 0; s.ly = 0.3;
    }
    const breathe = Math.sin(T * 1.1) * 0.025 * smooth((nap - 0.7) / 0.3);
    s.sy *= 1 + breathe; s.sx *= 1 - breathe * 0.5;
    s.glow = lerp(s.glow, 0.34, smooth(nap));
    // a tap at night: one sleepy peek and a smile, then back to sleep
    const pk = T - lv.peekAt;
    if (nap > 0.5 && pk >= 0 && pk < 1.8) {
      s.eye = 'dot'; s.blink = 0.55 + 0.45 * smooth((pk - 1.3) / 0.5); s.mouth = 'smile'; s.cheek = 0.8;
      s.rays = blendPose(s.rays, pose('neutral'), Math.sin(Math.min(1, pk / 1.8) * Math.PI) * 0.7);
    }
  }
  return s;
}

// ---- the frame ----
function draw(T, dt) {
  const { L, dpr, G, world, field } = app;
  const st = storyAt(T, G);
  const live = T >= STORY.live;
  let sun = live ? liveSun(T, st.sun, dt) : st.sun;
  let cloud = st.cloud;
  if (!live) app.nap = 0;
  const nap = live ? app.nap : 0;
  const night = live ? nightSkyAt(T) : 0;
  app.nightSky = night;
  let rainbow = st.rainbow;
  if (live) {
    const lt = T - STORY.live;
    rainbow *= 1 - smooth(lt / 20);
    // the grumpy cloud is gone for good; little puffballs drift by instead,
    // ones she can shove around. A tap makes one giggle and rain.
    app.frameClouds = night > 0.5 ? [] : app.puffs.map((p) => puffLook(p, T));
    for (const p of app.puffs) { const ct = T - p.tapAt; if (ct >= 0 && ct < 30) rainbow = Math.max(rainbow, 0.45 * smooth(ct / 1.5) * (1 - smooth((ct - 12) / 18))); }
  } else app.frameClouds = [];
  sun.add = night > 0.5;
  app.frameSun = sun; app.frameCloud = cloud;
  const warm = live ? 1 : st.warm;
  const sleep = smooth((nap - 0.3) / 0.6);
  for (const f of field.flowers) {
    f.nod = live ? 0 : storyNod(f, T, G.cx, G.W);
    // carried close, a flower lifts and opens a little toward her
    let near = 0;
    if (live) { const d = Math.hypot(sun.x - f.hx, sun.y - f.hy); near = clamp01(1 - (d - f.R) / (G.r * 3.2)) * (1 - smooth((nap - 0.2) / 0.4)); }
    f.perk = (f.perk || 0) + (near - (f.perk || 0)) * (1 - Math.exp(-5 * dt));
    if (f.perk > 0.6 && !f.perked) { f.perked = true; addSparkles(app.sparkles, f.hx, f.hy - f.R * 0.6, 2, L.U * 0.5, T, fxRng); }
    else if (f.perk < 0.25) f.perked = false;
  }
  poseField(field, T, sun, L.H, (f) => storyWake(f, T, field) * (1 - sleep * 0.86), dt);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  drawSky(ctx, dpr, world, warm, night);
  drawTwinkles(ctx, dpr, world, T, night);
  drawShooting(ctx, dpr, app.shooting, T, night);
  drawRainbow(ctx, dpr, world, rainbow * (1 - night));
  if (sun.behindHill) drawSun(ctx, dpr, app.sunArt, sun);
  drawLand(ctx, dpr, world, warm, night);
  for (const f of field.flowers) if (f.back) drawFlower(ctx, dpr, app.art, f);
  drawMid(ctx, dpr, world, warm, night);
  for (const f of field.flowers) if (f.mid) drawFlower(ctx, dpr, app.art, f);
  for (const f of field.flowers) if (!f.back && !f.mid) drawFlower(ctx, dpr, app.art, f);
  drawFront(ctx, dpr, world, warm, night);
  veil(ctx, dpr, L, COLORS.night.top, night * 0.3, L.H * 0.5);
  if (!sun.behindHill && !sun.front) drawSun(ctx, dpr, app.sunArt, sun);
  drawCloud(ctx, dpr, world, cloud, T);
  for (const c of app.frameClouds) drawCloud(ctx, dpr, world, c, T);
  if (sun.front) drawSun(ctx, dpr, app.sunArt, sun);
  // the buttons turn moonlit when night falls
  const isNight = night > 0.5;
  if (isNight !== app.uiNight) { app.uiNight = isNight; ui.classList.toggle('night', isNight); }
  drawSparkles(ctx, dpr, app.sparkles, T);
  if (live && app.invite && !params.preview) drawNote(T, night);
  drawZs(ctx, dpr, sun, T, live ? smooth((nap - 0.8) / 0.2) + app.live.doze * 0.8 : 0, TEXT.script);
  // the little how-to note, until she starts playing
  {
    const want = live && !params.preview && !app.played && nap < 0.3;
    const a0 = want ? smooth((T - STORY.live - 1.2) / 1) : 0;
    app.hintA = app.hintGoneAt > -50 ? Math.min(app.hintA || 0, 1 - smooth((T - app.hintGoneAt) / 0.6)) : a0;
    if (app.hintGoneAt > -50 && !app.played) app.hintA = 0;
    drawHint(ctx, dpr, world, app.hintA, app.night ? 1 : 0);
  }
  if (!params.preview) {
    const rv = clamp01((T - STORY.words[0]) / STORY.words[1]);
    drawWords(ctx, dpr, world, G.words.x, G.words.y, rv, night, 1);
  }
  // late at night everything is a little dimmer, and it opens from dark
  const dim = app.night ? 0.16 * (1 - night) : 0;
  veil(ctx, dpr, L, COLORS.night.top, dim);
  const fade = 1 - smooth((T - app.start) / STORY.fadeIn);
  veil(ctx, dpr, L, '#000000', fade);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

let lastNow = null;
function frame(now) {
  requestAnimationFrame(frame);
  if (app.needsLayout) { app.needsLayout = false; layout(); }
  const t0 = performance.now();
  const T0 = app.clock.T;
  tick(app.clock, now);
  const T = app.clock.T;
  const dt = Math.min(0.05, Math.max(0, lastNow === null ? 0 : (now - lastNow) / 1000));
  lastNow = now;
  if (T < app.lastT - 0.001) { app.sparkles.length = 0; }
  // the runt's first bloom gets a spray of sparkles
  if (T0 < STORY.runtOpen[0] + 0.15 && T >= STORY.runtOpen[0] + 0.15) addSparkles(app.sparkles, app.G.runtUp.x, app.G.runtUp.y, 12, app.L.U, T, fxRng);
  for (const b of stirs()) if (T0 < b && T >= b) addSparkles(app.sparkles, app.G.runtUp.x, app.G.runtUp.y + app.G.runtR * 0.6, 3, app.L.U * 0.6, T, fxRng);
  // the greeting has landed: say it for screen readers, and count the visit
  const said = STORY.words[0] + STORY.words[1];
  if (T >= said && !app.spoken && !params.preview) {
    app.spoken = true; say.textContent = app.world.words.text;
    if (T - said < 0.5) { const e = wordsEnd(app.world, app.G.words.x, app.G.words.y); addSparkles(app.sparkles, e.x, e.y, 6, app.L.U * 0.7, T, fxRng); }
  }
  if (T >= said && !app.clock.frozen && !params.preview) countVisit();
  app.lastT = T;
  stepLive(T, dt);
  draw(T, dt);
  if (app.state === 'STORY' && T >= STORY.live) enterLive(T);
  updateMusic(app, T, !app.clock.paused && !app.clock.frozen, app.nap > 0.5);
  recordFrame(app.stats, now, performance.now() - t0);
}

function enterLive(T) {
  app.state = 'LIVE';
  resetPuffs();
  app.live.touchT = STORY.live;
  document.getElementById('rep').classList.add('on');
  if (app.night && app.nightFrom === null) app.nightFrom = STORY.live;
}

// she follows a dragging finger with a soft lag
function stepLive(T, dt) {
  const lv = app.live, G = app.G;
  if (!G || T < STORY.live) return;
  if (lv.drag && lv.drag.moving) {
    const k = 1 - Math.exp(-LIVE.follow * dt);
    const { x: tx, y: ty } = placeable(lv.drag.tx, lv.drag.ty);
    const nx = lerp(lv.x, tx, k), ny = lerp(lv.y, ty, k);
    if (dt > 0) { lv.vx = (nx - lv.x) / dt; lv.vy = (ny - lv.y) / dt; }
    lv.x = nx; lv.y = ny;
    lv.fx = lv.x / G.W; lv.fy = lv.y / G.H; lv.placed = true;
    if (T - lv.lastNote > 0.28 && Math.hypot(lv.vx, lv.vy) > G.U * 2) { touchSound(app, T, 'drag', lv.x); lv.lastNote = T; }
  } else { lv.vx *= 0.8; lv.vy *= 0.8; }
  stepPuffs(T, dt);
}

// ---- the little puffballs of free play ----
const PUFFS = [{ k: 0.42, sp: 1, fy: 0.1, start: 0.15 }, { k: 0.34, sp: 0.72, fy: 0.04, start: -0.35 }, { k: 0.5, sp: 1.25, fy: 0.15, start: -0.9 }];
function resetPuffs() {
  const W = app.G.W, cw = app.world.cloud.w;
  app.puffs = PUFFS.map((d, i) => ({ ...d, i, x: -cw * d.k * 0.7 + d.start * W - W * 0.2, y: 0, hy: 0, vx: 0, vy: 0, tapAt: -99, pokeAt: -99 }));
  placePuffs(true);
}
function placePuffs(snap) {
  const G = app.G, cw = app.world.cloud.w;
  const top = Math.max(0, ui.getBoundingClientRect().top - 12);
  for (const p of app.puffs) {
    const w = cw * p.k;
    p.hy = clamp(G.sky.y - G.r * 2.2 + p.fy * G.H, top + w * 0.46 + 4, G.hillTop - G.r * 2.4 - w * 0.37);
    if (snap) p.y = p.hy;
  }
}
function stepPuffs(T, dt) {
  const G = app.G, lv = app.live, s = app.frameSun, cw = app.world.cloud.w;
  const top = Math.max(0, ui.getBoundingClientRect().top - 12);
  const carried = lv.drag && lv.drag.moving;
  for (const p of app.puffs) {
    const w = cw * p.k;
    p.x += (LIVE.cloudSpeed * G.W * p.sp * 0.7 + p.vx) * dt;
    p.y += p.vy * dt;
    // carried into one, she shoves it along
    if (carried && s) {
      const dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy) || 1;
      const reach = s.r * 1.25 + w * 0.48;
      if (d < reach) {
        const o = reach - d;
        p.x += (dx / d) * o; p.y += (dy / d) * o;
        p.vx = lerp(p.vx, lv.vx * 0.7, 0.5); p.vy = lerp(p.vy, lv.vy * 0.5, 0.5);
        if (T - p.pokeAt > 0.6) touchSound(app, T, 'drag', p.x);
        p.pokeAt = T;
      }
    }
    const damp = Math.exp(-1.4 * dt);
    p.vx *= damp; p.vy *= damp;
    p.y += (p.hy - p.y) * (1 - Math.exp(-0.7 * dt));
    p.y = clamp(p.y, top + w * 0.46 + 4, G.hillTop - G.r * 1.6 - w * 0.37);
    if (p.x > G.W + w * 0.7) { p.x = -w * 0.7; p.vx = 0; }
    else if (p.x < -w * 0.75 && p.vx < 0) { p.x = G.W + w * 0.7; p.vx = 0; }
  }
}
function puffLook(p, T) {
  const ct = T - p.tapAt, pk = T - p.pokeAt;
  const c = { on: true, k: p.k, x: p.x, y: p.y + Math.sin(T * 0.7 + p.i * 2) * app.G.r * 0.08, sx: p.k, sy: p.k, happy: 1, eye: 'dot', mouth: 'smile', lx: 0, rain: 0 };
  const g = Math.min(ct >= 0 ? ct : 9, pk >= 0 ? pk : 9);
  if (g < 1.2) { c.eye = 'happy'; c.mouth = 'giggle'; }
  const wob = Math.max(0, 1 - g) * 0.07;
  c.sx *= 1 + Math.sin(T * 34) * wob; c.sy *= 1 - Math.sin(T * 34) * wob;
  if (ct >= 0 && ct < 3) c.rain = smooth(ct / 0.3) * (1 - smooth((ct - 2.4) / 0.6));
  return c;
}

// ---- a little music note bobbing by the sound button, until she tries it ----
function drawNote(T, night) {
  const b = snd.getBoundingClientRect();
  if (!b.width) return;
  const t = T - STORY.live - 2;
  if (t < 0) return;
  const a = 0.6 * smooth(t / 1.5) * (0.75 + 0.25 * Math.sin(T * 2.2));
  const x = b.left - 9, y = b.bottom + 9 + Math.sin(T * 1.9) * 3;
  const d = app.dpr;
  ctx.setTransform(d, 0, 0, d, d * x, d * y);
  ctx.rotate(Math.sin(T * 1.3) * 0.15);
  ctx.globalAlpha = a;
  ctx.fillStyle = ctx.strokeStyle = night > 0.5 ? COLORS.wordsNight : COLORS.words;
  ctx.lineWidth = 1.6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.ellipse(0, 0, 4.2, 3.1, -0.45, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(3.6, -1.2); ctx.lineTo(3.6, -13); ctx.quadraticCurveTo(8.5, -10.5, 8, -5.5); ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.setTransform(d, 0, 0, d, 0, 0);
}

// ---- touch ----
let down = null;
const sunHit = (x, y) => { const s = app.frameSun; return s && Math.hypot(x - s.x, y - s.y) < s.r * LIVE.grab; };
const asleep = () => app.nap > 0.5;
canvas.addEventListener('pointerdown', (e) => {
  if (down) return;
  const T = app.clock.T;
  down = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() };
  // keep this finger's moves and its release, even off the canvas
  try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* not supported */ }
  const lv = app.live;
  if (app.state === 'LIVE') {
    const onHer = sunHit(e.clientX, e.clientY);
    if (onHer) lv.drag = { tx: e.clientX, ty: e.clientY, moving: false };
    // asleep, only she can be woken, and only by carrying her
    // she's playing: the how-to note goes, and stays gone on later visits
    if (!app.played) { app.played = true; app.hintGoneAt = T; try { localStorage.setItem(PLAYED_KEY, '1'); } catch (err) { /* fine */ } }
    if (!asleep()) {
      if (lv.doze > 0.3) lv.wokeAt = T;
      lv.touchT = T;
      lv.look = { x: e.clientX, y: e.clientY, t: T };
      holdAwake(app, true);
    }
  }
});
function wakeHer(T) {
  const lv = app.live;
  lv.napAtWake = app.nap;
  lv.wakeAt = T;
  lv.wokeAt = T;
  const sit = sitSpot();
  lv.x = sit.x; lv.y = sit.y; lv.fx = sit.x / app.G.W; lv.fy = sit.y / app.G.H; lv.placed = true;
  holdAwake(app, true);
}
canvas.addEventListener('pointermove', (e) => {
  if (!down || e.pointerId !== down.id) return;
  const lv = app.live, T = app.clock.T;
  if (lv.drag) {
    lv.drag.tx = e.clientX; lv.drag.ty = e.clientY;
    if (!lv.drag.moving && Math.hypot(e.clientX - down.x, e.clientY - down.y) >= 8) {
      lv.drag.moving = true;
      if (asleep()) wakeHer(T);
    }
  }
  if (app.state === 'LIVE' && (!asleep() || (lv.drag && lv.drag.moving))) { lv.look = { x: e.clientX, y: e.clientY, t: T }; lv.touchT = T; }
});
function endTouch(e, cancel) {
  if (!down || e.pointerId !== down.id) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), held = performance.now() - down.t;
  const wasDrag = app.live.drag && app.live.drag.moving;
  down = null;
  app.live.drag = null;
  if (cancel || wasDrag || moved >= 10 || held >= 500) return;
  tap(e.clientX, e.clientY);
}
canvas.addEventListener('pointerup', (e) => endTouch(e, false));
canvas.addEventListener('pointercancel', (e) => endTouch(e, true));
canvas.addEventListener('lostpointercapture', (e) => endTouch(e, true));
function dropTouch() { down = null; app.live.drag = null; }
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('gesturestart', (e) => e.preventDefault());

function tap(x, y) {
  const T = app.clock.T, lv = app.live, U = app.L.U;
  lv.taps++;
  const f = hitFlower(app.field, x, y);
  if (app.state === 'LIVE') {
    if (sunHit(x, y)) {
      if (asleep()) { lv.peekAt = T; touchSound(app, T, 'peek', x); }
      else { lv.giggleAt = T; touchSound(app, T, 'sun', x); addSparkles(app.sparkles, app.frameSun.x, app.frameSun.y, 6, U, T, fxRng); }
      return;
    }
    for (let i = 0; i < app.frameClouds.length; i++) {
      const b = cloudBox(app.world, app.frameClouds[i]);
      if (x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1) { app.puffs[i].tapAt = T; touchSound(app, T, 'cloud', x); return; }
    }
  }
  if (f && f.w > 0.5) {
    bounce(f, x < f.hx ? 1 : -1);
    lv.bounces++;
    addSparkles(app.sparkles, f.hx, f.hy - f.R * 0.4, 4, U, T, fxRng);
    touchSound(app, T, 'flower', x);
    return;
  }
  if (app.state === 'LIVE') {
    if (app.nightSky > 0.5 && y < app.G.hillTop) {
      const dir = x > app.L.W / 2 ? -1 : 1;
      app.shooting.push({ x, y, dx: dir * app.L.W * 0.42, dy: app.L.H * 0.14, t0: T, dur: 1.0, k: Math.max(0.8, app.L.U / 45) });
      if (app.shooting.length > 4) app.shooting.shift();
      lv.stars = (lv.stars || 0) + 1;
      if (!asleep()) touchSound(app, T, 'star', x);
      return;
    }
    addSparkles(app.sparkles, x, y, 5, U, T, fxRng); if (!asleep()) touchSound(app, T, 'sky', x);
  }
}

// ---- buttons ----
const snd = document.getElementById('snd'), rep = document.getElementById('rep'), ui = document.getElementById('ui'), say = document.getElementById('say');
const SND_KEY = 'lilsun.sound';
try { app.music.want = localStorage.getItem(SND_KEY) === 'on'; } catch (e) { app.music.want = false; }
const paintSnd = () => {
  snd.setAttribute('aria-pressed', app.music.on ? 'true' : 'false');
  snd.setAttribute('aria-label', app.music.on ? 'Turn sound off' : 'Turn sound on');
};
snd.addEventListener('click', () => {
  setSound(app, !app.music.on);
  app.music.want = app.music.on;
  try { localStorage.setItem(SND_KEY, app.music.on ? 'on' : 'off'); } catch (e) { /* fine */ }
  snd.classList.remove('invite');
  app.invite = false;
  paintSnd();
});
rep.addEventListener('click', () => {
  rep.blur();
  rep.classList.remove('on');
  dropTouch();
  app.live.wakeAt = -99; app.live.napAtWake = 0;
  app.clock.T = 0; app.clock.last = null; app.start = 0;
  app.state = 'STORY';
  app.nightFrom = null; app.dayFrom = null;
  app.live.placed = false; app.live.x = app.G.sky.x; app.live.y = app.G.sky.y; app.live.fx = 0.5; app.live.fy = app.G.sky.y / app.G.H;
  app.sparkles.length = 0;
  app.spoken = false; say.textContent = ''; app.shooting.length = 0;
  app.music.resync = true;
  holdAwake(app, true);
});
if (!params.preview) { snd.classList.add('on'); if (!app.music.want) { snd.classList.add('invite'); app.invite = true; } }

// ---- the world outside ----
const onResize = () => { app.needsLayout = true; };
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', onResize);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseClock(app.clock); else resumeClock(app.clock);
  lastNow = null;
  app.music.resync = true;
  if (app.music.syn) { if (document.hidden) app.music.syn.ctx.suspend().catch(() => {}); else if (app.music.on) app.music.syn.ctx.resume().catch(() => {}); }
  if (!document.hidden && app.wake.want) { app.wake.sentinel = null; holdAwake(app, true); }
});
window.addEventListener('hashchange', () => { const n = readName(location.hash); if (n && n !== app.name) { app.name = n; app.needsLayout = true; } });
setInterval(() => {
  const n = readNight();
  if (n === app.night) return;
  app.night = n;
  const T = app.clock.T;
  if (app.state !== 'LIVE') return;
  if (n) { app.nightFrom = T; app.dayFrom = null; }
  else { app.skyAtDay = app.nightSky || 0; app.napAtDay = app.nap || 0; app.dayFrom = T; app.nightFrom = null; app.live.wokeAt = T; }
}, 60000);
setInterval(() => { if (app.state === 'LIVE' && app.nap >= 1 && app.wake.want) holdAwake(app, false); }, 5000);

if (params.test) {
  window.__sun = {
    get state() { return app.state; }, get T() { return app.clock.T; }, get name() { return app.name; }, get L() { return app.L; },
    get sun() { const s = app.frameSun; return s && { x: s.x, y: s.y, r: s.r, eye: s.eye, cap: s.cap }; },
    get sunBox() { const s = app.frameSun; const R = s.r * 1.75; return { x0: s.x - R, y0: s.y - R, x1: s.x + R, y1: s.y + R }; },
    get cloud() {
      const W = app.G.W;
      const all = [app.frameCloud, ...(app.frameClouds || [])].filter((c) => c && c.on).map((c) => ({ ...cloudBox(app.world, c), x: c.x, y: c.y, rain: c.rain }));
      const seen = all.filter((c) => c.x1 > 0 && c.x0 < W).sort((a, b) => Math.abs(a.x - W / 2) - Math.abs(b.x - W / 2));
      return seen[0] || null;
    },
    get clouds() { return (app.frameClouds || []).map((c) => ({ ...cloudBox(app.world, c), x: c.x, y: c.y, rain: c.rain })); },
    get storyCloud() { const c = app.frameCloud; return c && c.on ? { ...cloudBox(app.world, c), x: c.x, y: c.y } : null; },
    get heads() { return app.field.flowers.map(headBox); },
    get flowers() { return app.field.flowers.map((f) => ({ x: f.hx, y: f.hy, R: f.R, w: f.w, nx: f.nx, back: f.back, runt: !!f.runt })); },
    get awake() { return app.field.flowers.filter((f) => f.w > 0.95).length; },
    get runt() { return app.field.runt.w; }, get count() { return app.field.flowers.length; },
    get taps() { return app.live.taps; }, get bounces() { return app.live.bounces; }, get dragging() { return !!(app.live.drag && app.live.drag.moving); },
    get nap() { return app.nap || 0; }, get doze() { return app.live.doze || 0; }, get night() { return app.night; },
    get notes() { return app.music.notes; }, get sound() { return app.music.on; }, get wake() { return app.wake.state; },
    get frames() { return frameSummary(app.stats); }, get start() { return app.start; }, get said() { return say.textContent; }, get invite() { return !!app.invite; }, get hint() { return app.hintA || 0; }, get hintBox() { return hintBox(app.world, app.night); }, get stars() { return app.live.stars || 0; }, get shooting() { return app.shooting.length; }, get perk() { return Math.max(...app.field.flowers.map((f) => f.perk || 0)); }, get cap() { return app.frameSun ? app.frameSun.cap : 0; },
    get visits() { try { return parseInt(localStorage.getItem(KEY) || '0', 10) || 0; } catch (e) { return -1; } },
    get uiBox() { const b = ui.getBoundingClientRect(); return { x0: b.left, y0: b.top, x1: b.right, y1: b.bottom }; },
    get wordsBox() { const w = app.world.words.day, g = app.G.words; return { x0: g.x - w.w / 2, y0: g.y - w.h / 2, x1: g.x + w.w / 2, y1: g.y + w.h / 2, text: app.world.words.text }; },
    patch(x, y, w, h) {
      const d = ctx.getImageData(Math.round(x * app.dpr), Math.round(y * app.dpr), Math.max(1, Math.round(w * app.dpr)), Math.max(1, Math.round(h * app.dpr))).data;
      let r = 0, g = 0, b = 0; const n = d.length / 4;
      for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
      return [r / n, g / n, b / n];
    },
    resetStats() { app.stats.n = 0; app.stats.i = 0; app.stats.last = null; },
    idle(s) { app.live.touchT = app.clock.T - s; },
  };
}

holdAwake(app, true);
layout();
app.needsLayout = false;
requestAnimationFrame(frame);
