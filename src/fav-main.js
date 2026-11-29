// My favorite flowers. Boot, layout, the clock and the frame.
// Order of a frame, back to front: sky, twinkling stars, the opening words,
// the live bouquet and its grass, the bed of everything that has finished
// growing, the waves still growing, the scrim and the closing line, then the
// petals and fireflies.
import { SHOW, WORDS, COLORS, TEMPLATE } from './fav-config.js';
import { makeRng, smooth, clamp01, rgba, lerp } from './util.js';
import { makeClock, tick, pauseClock, resumeClock } from './clock.js';
import { buildTheme } from './theme.js';
import { makeLight } from './light3d.js';
import { buildLeaves } from './leaves.js';
import { makeCanvas } from './sprites.js';
import { buildSky, buildTwinkles, drawTwinkles, buildGrass } from './fav-sky.js';
import { buildWords, drawLine, written } from './fav-words.js';
import { makeLibrary, pumpLibrary } from './fav-heads.js';
import { buildField, resetBed, bakeUpTo, drawLiveBouquet, drawLiveWaves, drawLiveTaps, plantTap, bouquetBoxes, floodCount } from './fav-field.js';
import { buildLive, drawLive } from './fav-live.js';
import { makeMusic, setSound, updateMusic, buildCues, tapNote } from './fav-music.js';
import { readName, linkFor } from './fav-name.js';
import { makeWakeLock, holdAwake } from './wakelock.js';
import { makeStats, recordFrame, frameSummary } from './testhooks.js';

const q = new URLSearchParams(location.search);
const num = (k) => (q.has(k) && Number.isFinite(parseFloat(q.get(k))) ? parseFloat(q.get(k)) : null);
const params = { t: num('t'), seed: num('seed'), from: num('from'), test: q.has('test'), make: q.has('make'), preview: q.has('preview'), name: q.get('name') };
const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d', { alpha: false });
const theme = buildTheme('night');
theme.roses = { ...COLORS.roses };
const light = makeLight('night');

const app = {
  canvas, ctx, theme, light, reduced, params,
  seed: params.seed !== null ? params.seed >>> 0 : (Math.random() * 4294967296) >>> 0,
  name: params.name || readName(location.hash),
  palette: { dozen: COLORS.dozen },
  clock: makeClock(params.t), state: 'NAME',
  L: null, dpr: 1, lib: null, music: makeMusic(), wake: makeWakeLock(), stats: makeStats(),
  liveRng: null, needsLayout: true, stemRim: null,
};
app.liveRng = makeRng(app.seed ^ 0x7a9);

// ---- layout ----
function layout() {
  const W = window.innerWidth, H = window.innerHeight;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  app.dpr = dpr;
  app.L = { W, H, dpr, U: Math.min(W / 9, H / 12), portrait: H >= W };
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  const rng = makeRng(app.seed ^ 0x5c1);
  app.sky = buildSky(app.L, rng);
  app.twinkles = buildTwinkles(app.L, rng);
  app.grass = buildGrass(app.L, rng);
  app.words = buildWords(app.L, app.name);
  app.leaves = buildLeaves(theme, light);
  app.stemRim = rgba(COLORS.stemRim, 0.32);
  // flood templates are sized for the closest wave; rebuilt only if that changes a lot
  const rPx = Math.round(Math.min(96, Math.max(44, app.L.U * 1.25)));
  if (!app.lib || Math.abs(app.lib.rPx - rPx) / rPx > 0.25 || app.lib.dpr !== dpr) app.lib = makeLibrary(makeRng(app.seed ^ 0x11b), rPx, dpr);
  buildField(app);
  app.live = buildLive(app.L, makeRng(app.seed ^ 0x1fe));
  app.cues = buildCues(app);
  app.scrim = buildScrim();
  if (app.clock.frozen || reduced || params.from !== null) pumpLibrary(app.lib, theme, light, Infinity);
  app.music.resync = true;
}

function buildScrim() {
  const c = makeCanvas(256, 256);
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, rgba(COLORS.scrim, 0.9));
  grad.addColorStop(0.45, rgba(COLORS.scrim, 0.72));
  grad.addColorStop(0.75, rgba(COLORS.scrim, 0.3));
  grad.addColorStop(1, rgba(COLORS.scrim, 0));
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  return c;
}

// ---- the frame ----
function draw(T) {
  const { L, dpr } = app;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const fade = app.skyLit ? 1 : smooth(T / SHOW.fadeIn);
  ctx.globalAlpha = fade;
  ctx.drawImage(app.sky, 0, 0, L.W, L.H);
  ctx.globalAlpha = 1;
  drawTwinkles(ctx, app.twinkles, T, fade);
  // the opening words, under everything that grows
  const lines = app.words.lines;
  if (!params.preview) lines.forEach((l, i) => {
    const at = l.name ? SHOW.name : SHOW.line[i];
    const dur = l.name ? SHOW.nameDur : SHOW.lineDur[i];
    drawLine(ctx, l, written(T, at, dur), 1, dpr);
  });
  drawLiveBouquet(ctx, app, T);
  ctx.drawImage(app.bed, 0, 0, L.W, L.H);
  drawLiveWaves(ctx, app, T);
  drawLiveTaps(ctx, app, T);
  // the end: a quiet pool of night in the middle of the flowers, and one line
  const s = smooth((T - SHOW.scrimAt) / SHOW.scrimDur);
  if (s > 0) {
    const c = app.words.close;
    const w = Math.max(c.w * 1.7, L.W * 0.9), h = Math.max(c.h * 6, L.U * 3.8);
    ctx.globalAlpha = s;
    ctx.drawImage(app.scrim, L.W / 2 - w / 2, c.y - h / 2, w, h);
    ctx.globalAlpha = 1;
    drawLine(ctx, c, written(T, SHOW.closeAt, SHOW.closeDur), 1, dpr);
  }
  drawLive(ctx, L, app.live, T);
}

let lastT = -1;
function frame(now) {
  requestAnimationFrame(frame);
  if (app.needsLayout) { app.needsLayout = false; layout(); app.baked && resetBed(app); }
  const t0 = performance.now();
  if (app.state !== 'NAME') tick(app.clock, now);
  const T = app.state === 'NAME' ? 0 : app.clock.T;
  if (T < lastT - 0.001) resetBed(app);
  lastT = T;
  if (app.lib.queue.length) pumpLibrary(app.lib, theme, light, TEMPLATE.budget);
  bakeUpTo(app, T);
  draw(T);
  if (app.state === 'SHOW' && T >= SHOW.live) { app.state = 'LIVE'; showButtons(); }
  updateMusic(app, T, app.state !== 'NAME' && !app.clock.paused && !app.clock.frozen);
  recordFrame(app.stats, now, performance.now() - t0);
}

// ---- the name ----
const said = document.getElementById('said');
function begin() {
  app.state = 'SHOW';
  app.clock.last = null;
  if (reduced) app.clock.T = SHOW.live + 1;
  else if (params.from !== null && !app.clock.frozen) app.clock.T = params.from;
  said.textContent = `${WORDS.open.join(' ')} ${app.name}.`;
  if (!params.preview) document.getElementById('snd').classList.add('on', 'invite');
  holdAwake(app, true);
  app.needsLayout = true;
}

const ask = document.getElementById('ask');
const who = document.getElementById('who');
function askName() {
  app.skyLit = true;
  ask.hidden = false;
  setTimeout(() => who.focus({ preventScroll: true }), 400);
  ask.addEventListener('submit', (e) => {
    e.preventDefault();
    const n = (who.value || '').replace(/\s+/g, ' ').trim().slice(0, WORDS.maxName);
    if (!n) { who.focus(); return; }
    app.name = n;
    who.blur();
    ask.classList.add('gone');
    setTimeout(() => { ask.hidden = true; }, 900);
    begin();
  });
}

// ?make: a little tool for him. Type a name, copy or share her link.
function maker() {
  const form = document.getElementById('make');
  const mk = document.getElementById('mk'), out = document.getElementById('mklink');
  form.hidden = false;
  const base = location.origin + location.pathname;
  const link = () => { const n = mk.value.replace(/\s+/g, ' ').trim(); return n ? linkFor(n, base) : ''; };
  mk.addEventListener('input', () => { out.textContent = link(); });
  form.addEventListener('submit', (e) => e.preventDefault());
  document.getElementById('mkcopy').addEventListener('click', async () => {
    const l = link(); if (!l) return;
    try { await navigator.clipboard.writeText(l); out.textContent = l + '  ✓'; } catch (e) { out.textContent = l; }
  });
  document.getElementById('mkshare').addEventListener('click', () => {
    const l = link(); if (!l) return;
    if (navigator.share) navigator.share({ url: l }).catch(() => {}); else out.textContent = l;
  });
  document.getElementById('mktry').addEventListener('click', () => { const l = link(); if (l) window.open(l, '_blank'); });
}

// ---- buttons ----
const snd = document.getElementById('snd'), rep = document.getElementById('rep');
function showButtons() { rep.classList.add('on'); }
snd.addEventListener('click', () => {
  const want = !app.music.on;
  setSound(app, want);
  snd.classList.remove('invite');
  snd.setAttribute('aria-pressed', app.music.on ? 'true' : 'false');
  snd.setAttribute('aria-label', app.music.on ? 'Turn sound off' : 'Turn sound on');
});
rep.addEventListener('click', () => {
  rep.blur();
  rep.classList.remove('on');
  app.clock.T = 0;
  app.clock.last = null;
  app.taps = [];
  resetBed(app);
  app.state = 'SHOW';
  app.music.resync = true;
});

// ---- touch: once the show is over, every tap grows another flower ----
let down = null;
canvas.addEventListener('pointerdown', (e) => {
  if (down) return;
  down = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() };
});
canvas.addEventListener('pointerup', (e) => {
  if (!down || e.pointerId !== down.id) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), held = performance.now() - down.t;
  down = null;
  if (moved >= 10 || held >= 500 || app.state !== 'LIVE') return;
  plantTap(app, e.clientX, e.clientY, app.clock.T);
  tapNote(app, app.clock.T, e.clientX);
});
canvas.addEventListener('pointercancel', () => { down = null; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('gesturestart', (e) => e.preventDefault());

const onResize = () => { app.needsLayout = true; };
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', onResize);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseClock(app.clock); else resumeClock(app.clock);
  app.music.resync = true;
  if (app.music.syn) { if (document.hidden) app.music.syn.ctx.suspend().catch(() => {}); else if (app.music.on) app.music.syn.ctx.resume().catch(() => {}); }
  if (!document.hidden && app.wake.want) { app.wake.sentinel = null; holdAwake(app, true); }
});
window.addEventListener('hashchange', () => {
  const n = readName(location.hash);
  if (n && n !== app.name) { app.name = n; app.needsLayout = true; }
});

if (params.test) {
  window.__fav = {
    get state() { return app.state; }, get T() { return app.clock.T; }, get name() { return app.name; },
    get flood() { return floodCount(app); }, get baked() { return { ...app.baked }; }, get taps() { return app.taps.length; },
    get heads() { return bouquetBoxes(app); }, get bouquet() { return app.bouquet.map((f) => f.species); },
    get frames() { return frameSummary(app.stats); }, get notes() { return app.music.notes; }, get sound() { return app.music.on; },
    get templates() { return { done: app.lib.done, total: app.lib.total }; }, get wake() { return app.wake.state; },
    get L() { return app.L; }, get closeBox() { const c = app.words.close; return { x: c.x, y: c.y - c.h / 2, w: c.w, h: c.h }; },
    resetStats() { app.stats.n = 0; app.stats.i = 0; app.stats.last = null; },
  };
}

layout();
if (params.make) { app.skyLit = true; maker(); }
else if (app.name || params.preview) begin();
else askName();
requestAnimationFrame(frame);
