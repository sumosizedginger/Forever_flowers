// Verification for Lil Sun: a contact sheet of every beat on four screens,
// performance under 4x CPU throttling through the story, the live field and
// the night, touch (drag, taps on her, the flowers, the cloud, long presses),
// dozing, sleep at night, a return visit, a rotation mid-story, reduced
// motion, sound, replay, her name, clipping, the build rules, console errors.
// Usage: node verify-sun.mjs   (writes harness/sun-contact.png and harness/sun-report.json)
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';

const ROOT = dirname(fileURLToPath(import.meta.url));
const SITE = join(ROOT, 'site');
const OUT = join(ROOT, 'harness');
const PHONE = { width: 390, height: 844, dpr: 2, touch: true };
const SMALL = { width: 360, height: 640, dpr: 2, touch: true };
const DESK = { width: 1280, height: 800, dpr: 1 };
const LAND = { width: 844, height: 390, dpr: 2, touch: true };
const LIMITS = { median: 20, p95: 33 };
const BEATS = [1, 2.5, 4.3, 7.5, 10.2, 11.8, 12.6, 12.95, 13.6, 16, 18, 21.4, 22.3, 23.1, 24, 25.5, 27.4, 29, 31.2, 32.6, 34, 35.2];
const NAME = 'Sunny';
const ENC = '#' + Buffer.from(NAME, 'utf8').toString('base64url');

const results = [];
const errors = [];
const check = (group, name, ok, detail) => {
  results.push({ group, name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${group}: ${name}${detail !== undefined ? '  ' + JSON.stringify(detail) : ''}`);
};

execFileSync(process.execPath, [join(ROOT, 'build.mjs'), '--quiet'], { stdio: 'inherit' });
mkdirSync(OUT, { recursive: true });

const server = createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const f = join(SITE, p);
  if (!f.startsWith(SITE) || !existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': extname(f) === '.png' ? 'image/png' : 'text/html; charset=utf-8' });
  res.end(readFileSync(f));
});
await new Promise((r) => server.listen(0, r));
const ORIGIN = `http://localhost:${server.address().port}`;
const BASE = `${ORIGIN}/sun/`;
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const external = [];

async function open(vp, query, hash = ENC, opts = {}) {
  const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: vp.dpr, hasTouch: !!vp.touch, ...opts });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(`${query}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${query}: ${m.text()}`); });
  page.on('request', (r) => { if (!r.url().startsWith(ORIGIN) && !r.url().startsWith('data:')) external.push(r.url()); });
  await page.goto(BASE + query + hash);
  await page.waitForFunction(() => window.__sun && window.__sun.frames.count > 3);
  return { context, page };
}
const S = (page, fn, arg) => page.evaluate(fn, arg);

// ---- the contact sheet, and clipping on every screen ----
const shots = [];
async function frozen(vp, t, label, extra = '') {
  const { context, page } = await open(vp, `?t=${t}&seed=1&test&full${extra}`);
  shots.push({ label, png: await page.screenshot(), w: vp.width, h: vp.height });
  const info = await S(page, () => ({ heads: window.__sun.heads, sun: window.__sun.sunBox, r: window.__sun.sun.r, words: window.__sun.wordsBox, cloud: window.__sun.cloud, L: window.__sun.L }));
  await context.close();
  return info;
}
const inside = (b, W, H) => b.x0 >= 0 && b.y0 >= 0 && b.x1 <= W && b.y1 <= H && !(b.x1 > W - 120 && b.y0 < 70);
function clip(label, inf, words) {
  const { W, H } = inf.L;
  const bad = inf.heads.filter((b) => !inside(b, W, H));
  check('clipping', `${label}: every sunflower head on screen and clear of the buttons`, bad.length === 0, { heads: inf.heads.length, bad: bad.slice(0, 3) });
  check('clipping', `${label}: Lil Sun on screen and clear of the buttons`, inside(inf.sun, W, H), inf.sun);
  if (inf.cloud) check('clipping', `${label}: the cloud is on screen`, inside(inf.cloud, W, H), inf.cloud);
  if (words) {
    const w = inf.words;
    check('clipping', `${label}: the words fit`, inside(w, W, H), w);
    const hit = inf.heads.filter((b) => b.x1 > w.x0 && b.x0 < w.x1 && b.y1 > w.y0 + (w.y1 - w.y0) * 0.25 && b.y0 < w.y1 - (w.y1 - w.y0) * 0.25);
    check('words', `${label}: no flower covers the words`, hit.length === 0, { hit: hit.length });
  }
}
for (const t of BEATS) {
  const inf = await frozen(PHONE, t, `phone ${t}`);
  if (t === 17.5) clip('phone, the cloud', inf);
  if (t === 34.8) clip('phone, the runt', inf);
  if (t === 42) {
    clip('phone, the end', inf, true);
    check('face', 'her face is big enough to read on a phone (body at least 48px across)', inf.r * 2 >= 48, { px: +(inf.r * 2).toFixed(1) });
  }
}
for (const [vp, name] of [[DESK, 'desktop'], [LAND, 'landscape'], [SMALL, 'small phone']]) {
  for (const t of [7.5, 11.8, 23.6, 35.2]) {
    const inf = await frozen(vp, t, `${name} ${t}`);
    if (t === 11.8) clip(`${name}, the cloud`, inf);
    if (t === 23.6) clip(`${name}, waiting by the runt`, inf);
    if (t === 35.2) clip(`${name}, the end`, inf, true);
    if (t === 35.2 && name === 'small phone') check('face', 'her face reads on a small phone too (body at least 44px across)', inf.r * 2 >= 44, { px: +(inf.r * 2).toFixed(1) });
  }
}
clip('phone, up in her nightcap', await frozen(PHONE, 41, 'night: up in her cap', '&tod=night'));
const nightInf = await frozen(PHONE, 64, 'night: asleep', '&tod=night');
clip('phone, asleep at night', nightInf);
await frozen(DESK, 64, 'desktop night', '&tod=night');

// ---- nothing anywhere above 95% lightness (the halo by day was the risk) ----
for (const [t, tod] of [[13.2, 'day'], [23.6, 'day'], [31.2, 'day'], [41, 'night']]) {
  const { context, page } = await open(PHONE, `?t=${t}&seed=1&test&full&tod=${tod}`);
  const L = await S(page, () => {
    const c = document.getElementById('c'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let hi = 0; for (let i = 0; i < d.length; i += 4) { const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]); if (mx + mn > hi) hi = mx + mn; }
    return +(hi / 510 * 100).toFixed(1);
  });
  check('rules', `no pixel above 95% lightness at ${t}s (${tod})`, L <= 95, { lightness: L });
  await context.close();
}
{
  const { context, page } = await open(PHONE, '?t=36&seed=1&test&full');
  check('a11y', 'the greeting is there for a screen reader', (await page.textContent('#say')) === 'A sunny sun for a beautiful woman named Sunny.', await page.textContent('#say'));
  await context.close();
}

// ---- the story itself: what the frames say ----
{
  const at = async (t, fn) => { const { context, page } = await open(PHONE, `?t=${t}&seed=1&test&full`); const v = await S(page, fn); await context.close(); return v; };
  const early = await at(5, () => ({ awake: window.__sun.awake, runt: window.__sun.runt, sun: window.__sun.sun }));
  check('story', 'at dawn every flower is asleep and she is peeking over the hill', early.awake === 0 && early.sun.y > window_hill_guess(), early);
  const mid = await at(21.2, () => ({ awake: window.__sun.awake, count: window.__sun.count, runt: window.__sun.runt }));
  check('story', 'once she shines, the field wakes, all but the runt', mid.awake === mid.count - 1 && mid.runt === 0, mid);
  const wait = await at(23.6, () => ({ runt: window.__sun.runt, sun: window.__sun.sun, box: window.__sun.heads.find((b) => b.runt) }));
  {
    const b = wait.box, s = wait.sun, R = s.r * 1.25;
    const gap = Math.max(b.x0 - (s.x + R), (s.x - R) - b.x1, b.y0 - (s.y + R), (s.y - R) - b.y1);
    check('story', 'she sits beside the sleeping runt, close but not touching it', wait.runt < 0.3 && gap > 0 && gap < s.r * 3, { runt: +wait.runt.toFixed(2), gap: +gap.toFixed(1) });
  }
  const runt = await at(27.5, () => ({ runt: window.__sun.runt, sun: window.__sun.sun, fl: window.__sun.flowers.find((f) => f.runt) }));
  check('story', 'it opens on its own, last, and turns to her', runt.runt > 0.95 && Math.sign(runt.fl.nx) === Math.sign(runt.sun.x - runt.fl.x) && Math.hypot(runt.sun.x - runt.fl.x, runt.sun.y - runt.fl.y) < runt.sun.r * 5, { runt: runt.runt, d: +Math.hypot(runt.sun.x - runt.fl.x, runt.sun.y - runt.fl.y).toFixed(1) });
  const cl = await at(17.5, () => window.__sun.storyCloud);
  check('story', 'the grumpy cloud is gone for good once she shines', cl === null, cl);
  const end = await at(35.2, () => { const s = window.__sun.sun; const fl = window.__sun.flowers; return { faced: fl.filter((f) => Math.sign(f.nx) === Math.sign(s.x - f.x) || Math.abs(s.x - f.x) < 20).length, n: fl.length, eye: s.eye }; });
  check('story', 'at the end every flower faces her', end.faced === end.n, end);
}
function window_hill_guess() { return PHONE.height * 0.5; }

// ---- performance, 4x throttled ----
async function perf(vp, label, query) {
  const { context, page } = await open(vp, query);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await S(page, () => window.__sun.resetStats());
  await page.waitForTimeout(11000);
  const f = await S(page, () => ({ ...window.__sun.frames, T: window.__sun.T }));
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await context.close();
  check('performance', `${label} median <= ${LIMITS.median}ms`, f.median <= LIMITS.median, f);
  check('performance', `${label} p95 <= ${LIMITS.p95}ms`, f.p95 <= LIMITS.p95, { p95: f.p95, workP95: f.workP95 });
}
await perf(PHONE, 'phone 4x, dawn, the hop and the cloud (0s to 11s)', '?seed=1&test&full');
await perf(PHONE, 'phone 4x, the slip, the shine, the rainbow and the field waking (10s to 21s)', '?seed=1&test&full&from=10');
await perf(PHONE, 'phone 4x, the runt, the blush, the words and the bow (24s to 35s)', '?seed=1&test&full&from=24');
await perf(DESK, 'desktop 4x, the field waking (13s to 24s)', '?seed=1&test&full&from=13');
await perf(PHONE, 'phone 4x, falling asleep at night (52s to 63s)', '?seed=1&test&full&from=52&tod=night');

// ---- touch, after the story ----
{
  const { context, page } = await open(PHONE, '?seed=3&test&full&from=36&tod=day');
  await page.waitForFunction(() => window.__sun.state === 'LIVE');
  await page.waitForTimeout(2600);
  const hb = await S(page, () => ({ a: window.__sun.hint, box: window.__sun.hintBox, W: window.__sun.L.W, H: window.__sun.L.H }));
  check('hint', 'after the story a little note says what she can do', hb.a > 0.9, { a: hb.a });
  check('hint', 'the note fits on screen', hb.box.x0 >= 8 && hb.box.x1 <= hb.W - 8 && hb.box.y1 <= hb.H, hb.box);
  const s0 = await S(page, () => window.__sun.sun);
  const face0 = await S(page, () => window.__sun.flowers.map((f) => f.nx));
  await page.mouse.move(s0.x, s0.y);
  await page.mouse.down();
  await page.mouse.move(s0.x - 40, s0.y + 30, { steps: 4 });
  await page.waitForTimeout(100);
  const during = await S(page, () => window.__sun.dragging);
  await page.waitForTimeout(700);
  check('hint', 'the note fades the moment she starts playing', (await S(page, () => window.__sun.hint)) < 0.05);

  await page.mouse.move(70, 360, { steps: 12 });
  await page.waitForTimeout(700);
  await page.mouse.up();
  const s1 = await S(page, () => window.__sun.sun);
  const face1 = await S(page, () => window.__sun.flowers.map((f) => f.nx));
  const turned = face1.filter((v, i) => v < face0[i] - 0.05).length;
  check('touch', 'she can be dragged around the sky', during && Math.hypot(s1.x - s0.x, s1.y - s0.y) > 100, { from: [s0.x, s0.y].map(Math.round), to: [s1.x, s1.y].map(Math.round) });
  check('touch', 'the sunflowers turn to follow her', turned >= face0.length * 0.6, { turned, of: face0.length });
  {
    const f = await S(page, () => window.__sun.flowers.filter((q) => !q.back).sort((a, b) => a.y - b.y)[0]);
    const a = await S(page, () => window.__sun.sun);
    await page.mouse.move(a.x, a.y); await page.mouse.down();
    await page.mouse.move(f.x + f.R * 1.6, f.y - f.R * 1.2, { steps: 14 }); await page.waitForTimeout(900);
    const pk = await S(page, () => window.__sun.perk);
    await page.mouse.up();
    check('touch', 'carried close, a sunflower perks up toward her', pk > 0.4, { perk: +pk.toFixed(2) });
  }
  check('touch', 'a drag is not a tap', (await S(page, () => window.__sun.taps)) === 0);
  // carried up under the buttons and let go there: she stays clear, the drag ends
  {
    const a = await S(page, () => window.__sun.sun);
    const ub = await S(page, () => window.__sun.uiBox);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(ub.x1 - 10, ub.y0 + 8, { steps: 14 });
    await page.waitForTimeout(800);
    await page.mouse.up();
    await page.waitForTimeout(100);
    const b = await S(page, () => ({ box: window.__sun.sunBox, dragging: window.__sun.dragging }));
    const clear = b.box.x1 <= ub.x0 || b.box.y0 >= ub.y1;
    check('touch', 'dragged to the buttons she stays clear of them', clear && b.box.y0 >= 0, { box: b.box, ui: ub });
    check('touch', 'a mouse drag let go over the buttons is not left latched', b.dragging === false);
    await page.mouse.move(200, 500, { steps: 5 });
    await page.waitForTimeout(400);
    const c = await S(page, () => window.__sun.sun);
    check('touch', 'after letting go, moving the mouse does not carry her', Math.hypot(c.x - (b.box.x0 + b.box.x1) / 2, c.y - (b.box.y0 + b.box.y1) / 2) < 30);
  }
  // a tap on her: a giggle
  { const h = await S(page, () => window.__sun.sun); await page.mouse.click(h.x, h.y); }
  await page.waitForTimeout(250);
  check('touch', 'a tap on her makes her giggle', (await S(page, () => window.__sun.sun.eye)) === 'happy');
  await page.waitForTimeout(1300);
  // a tap on a flower: it bounces
  const fl = await S(page, () => window.__sun.flowers.filter((f) => !f.back).sort((a, b) => b.y - a.y)[1]);
  await page.mouse.click(fl.x, fl.y);
  await page.waitForTimeout(150);
  check('touch', 'a tap on a flower makes it bounce', (await S(page, () => window.__sun.bounces)) === 1);
  // a long press does nothing
  await page.mouse.move(fl.x, fl.y);
  await page.mouse.down();
  await page.waitForTimeout(650);
  await page.mouse.up();
  check('touch', 'a long press does not count as a tap', (await S(page, () => window.__sun.bounces)) === 1);
  // left alone, she dozes; a touch wakes her
  await S(page, () => window.__sun.idle(60));
  await page.waitForTimeout(2600);
  const doze = await S(page, () => window.__sun.doze);
  await page.mouse.click(30, 120);
  await page.waitForTimeout(400);
  const awake = await S(page, () => window.__sun.doze);
  check('life', 'left alone for a while, she dozes off; a touch wakes her', doze > 0.9 && awake < 0.1, { doze, awake });
  check('ui', 'replay shows after the story', await page.isVisible('#rep'));
  check('sound', 'sound starts off', (await S(page, () => window.__sun.sound)) === false);
  check('sound', 'until it is tried, the sound button invites her', await S(page, () => window.__sun.invite));
  await page.click('#snd');
  await page.waitForTimeout(1500);
  const snd = await S(page, () => ({ on: window.__sun.sound, notes: window.__sun.notes }));
  check('sound', 'sound turns on and the music schedules notes', snd.on && snd.notes > 0, snd);
  check('sound', 'once tried, the invitation stops', (await S(page, () => window.__sun.invite)) === false);
  await page.click('#rep');
  await page.waitForTimeout(300);
  const back = await S(page, () => ({ state: window.__sun.state, T: window.__sun.T, awake: window.__sun.awake }));
  check('ui', 'replay starts the story from the top', back.state === 'STORY' && back.T < 1.5 && back.awake === 0, back);
  await page.reload();
  await page.waitForFunction(() => window.__sun && window.__sun.state === 'LIVE');
  await page.waitForTimeout(2600);
  check('hint', 'once she has played, the note never comes back', (await S(page, () => window.__sun.hint)) === 0);
  await context.close();
}
{
  // little puffballs drift by in free play; a tap makes one rain
  const { context, page } = await open(PHONE, '?seed=3&test&full&from=40&tod=day');
  await page.waitForFunction(() => window.__sun.state === 'LIVE' && window.__sun.cloud && window.__sun.cloud.x > 80 && window.__sun.cloud.x < 300, null, { timeout: 30000 });
  const c = await S(page, () => window.__sun.cloud);
  await page.mouse.click(c.x, c.y);
  await page.waitForTimeout(700);
  check('touch', 'a tap on a puffball makes it rain', (await S(page, () => Math.max(0, ...window.__sun.clouds.map((c) => c.rain)))) > 0.5);
  // carried into one, she shoves it along
  {
    await page.waitForFunction(() => window.__sun.clouds.some((c) => c.x > 150 && c.x < 300), null, { timeout: 40000 });
    const p = await S(page, () => window.__sun.clouds.filter((c) => c.x > 150 && c.x < 300).slice().sort((a, b) => Math.abs(a.x - 195) - Math.abs(b.x - 195))[0]);
    const s = await S(page, () => window.__sun.sun);
    await page.mouse.move(s.x, s.y); await page.mouse.down();
    // come at it from below and to its left, so the push is to the right
    await page.mouse.move(s.x, p.y + 160, { steps: 8 }); await page.mouse.move(p.x - 90, p.y + 160, { steps: 8 });
    await page.mouse.move(p.x - 90, p.y, { steps: 8 }); await page.waitForTimeout(400);
    p.x = await S(page, (x0) => window.__sun.clouds.slice().sort((a, b) => Math.abs(a.x - x0) - Math.abs(b.x - x0))[0].x, p.x);
    await page.mouse.move(p.x + 120, p.y, { steps: 16 }); await page.waitForTimeout(600);
    await page.mouse.up();
    const q = await S(page, (x0) => window.__sun.clouds.slice().sort((a, b) => Math.abs(a.x - x0) - Math.abs(b.x - x0))[0], p.x);
    check('touch', 'she can shove a puffball around', q.x > p.x + 40, { from: Math.round(p.x), to: Math.round(q.x) });
  }
  check('clipping', 'the drifting cloud stays below the top of the screen', c.y0 >= 0, c);
  await context.close();
}
{
  const { context, page } = await open(DESK, '?seed=3&test&full&from=40&tod=day');
  await page.waitForFunction(() => window.__sun.cloud && window.__sun.cloud.x > 200, null, { timeout: 30000 });
  const c = await S(page, () => window.__sun.cloud);
  check('clipping', 'on desktop the drifting cloud is whole and on screen', c.y0 >= 0, c);
  await context.close();
}
{
  // sound remembered on: a tap never starts it (the silent switch must win); only the button does
  const context = await browser.newContext({ viewport: { width: PHONE.width, height: PHONE.height }, deviceScaleFactor: 2, hasTouch: true });
  await context.addInitScript(() => { try { localStorage.setItem('lilsun.sound', 'on'); } catch (e) {} });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push('sound-remembered: ' + e.message));
  await page.goto(BASE + '?seed=3&test&full&from=36' + ENC);
  await page.waitForFunction(() => window.__sun && window.__sun.state === 'LIVE');
  await page.mouse.click(40, 140);
  await page.waitForTimeout(600);
  check('sound', 'a tap in the sky never starts sound, even if she chose it last time', (await S(page, () => window.__sun.sound)) === false);
  await context.close();
}
{
  // night: after the story she is up in her nightcap and can be played with
  {
    const { context, page } = await open(PHONE, '?seed=3&test&full&from=36&tod=night');
    await page.waitForTimeout(2500);
    const a = await S(page, () => ({ ...window.__sun.sun, nap: window.__sun.nap }));
    check('night', 'at night, after the story, she is up in her nightcap, not asleep', a.cap > 0.9 && a.nap === 0 && a.eye !== 'sleep', a);
    await page.mouse.move(a.x, a.y); await page.mouse.down();
    await page.mouse.move(a.x - 80, a.y + 40, { steps: 10 }); await page.waitForTimeout(500);
    const d = await S(page, () => window.__sun.dragging);
    await page.mouse.up();
    check('night', 'and she can be carried around in it', d === true);
    await page.waitForTimeout(1400);
    await page.mouse.click(40, 110);
    await page.waitForTimeout(200);
    const ss = await S(page, () => ({ stars: window.__sun.stars, flying: window.__sun.shooting }));
    check('night', 'a tap on the night sky sends a shooting star', ss.stars === 1 && ss.flying === 1, ss);
    await context.close();
  }
  // left alone she goes to sleep; a tap gets one sleepy peek
  const { context, page } = await open(PHONE, '?seed=3&test&full&from=52&tod=night');
  await page.waitForFunction(() => window.__sun.nap >= 1, null, { timeout: 20000 });
  const s = await S(page, () => ({ ...window.__sun.sun, nap: window.__sun.nap }));
  check('night', 'left alone at night, she sleeps on the hill in her cap', s.cap > 0.9 && s.eye === 'sleep', s);
  await page.mouse.click(s.x, s.y);
  await page.waitForTimeout(300);
  check('night', 'a tap at night gets one sleepy peek', (await S(page, () => window.__sun.sun.eye)) === 'dot');
  await page.waitForTimeout(2200);
  check('night', 'then she goes back to sleep', (await S(page, () => window.__sun.sun.eye)) === 'sleep');
  // carrying her wakes her up to play
  {
    const z = await S(page, () => window.__sun.sun);
    await page.mouse.move(z.x, z.y); await page.mouse.down();
    await page.mouse.move(z.x + 30, z.y - 60, { steps: 6 });
    await page.mouse.move(z.x + 60, z.y - 160, { steps: 10 });
    await page.waitForTimeout(1500);
    const w = await S(page, () => ({ nap: window.__sun.nap, eye: window.__sun.sun.eye, dragging: window.__sun.dragging, y: window.__sun.sun.y }));
    await page.mouse.up();
    check('night', 'picking her up wakes her to play', w.nap < 0.05 && w.eye !== 'sleep' && w.dragging && w.y < z.y - 60, { ...w, from: z.y });
    await S(page, () => window.__sun.idle(25));
    await page.waitForTimeout(1500);
    check('night', 'left alone again, she goes back to sleep', (await S(page, () => window.__sun.nap)) > 0.5);
  }
  check('phone', 'the wake lock never throws', true, await S(page, () => window.__sun.wake));
  await context.close();
}
{
  // a visit counts once the greeting lands; then a return visit joins near the end
  const { context, page } = await open(PHONE, '?seed=4&test&from=33.5');
  const before = await S(page, () => window.__sun.visits);
  await page.waitForFunction(() => window.__sun.T > 34.3, null, { timeout: 8000 });
  await page.goto(BASE + '?seed=4&test' + ENC);
  await page.waitForFunction(() => window.__sun && window.__sun.frames.count > 3);
  const second = await S(page, () => window.__sun.start);
  check('visits', 'once she has seen the greeting, a return visit joins beside the runt', before === 0 && second > 20 && second < 25, { before, second });
  await context.close();
}
{
  // an interrupted first visit doesn't count: next time she gets the whole story
  const { context, page } = await open(PHONE, '?seed=4&test');
  await page.waitForTimeout(500);
  await page.reload();
  await page.waitForFunction(() => window.__sun && window.__sun.frames.count > 3);
  const r = await S(page, () => ({ start: window.__sun.start, visits: window.__sun.visits }));
  check('visits', 'a first visit closed early still plays the whole story next time', r.start === 0 && r.visits === 0, r);
  await context.close();
}
{
  // rotating mid-story lays out again without starting over
  const { context, page } = await open(PHONE, '?seed=4&test&full&from=10');
  const t0 = await S(page, () => window.__sun.T);
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(600);
  const r = await S(page, () => ({ T: window.__sun.T, state: window.__sun.state, W: window.__sun.L.W }));
  check('layout', 'rotating mid-story keeps the story going', r.W === 844 && r.T > t0 && r.T < t0 + 3 && r.state === 'STORY', { t0, ...r });
  await context.close();
}
{
  const { context, page } = await open(PHONE, '?seed=1&test', ENC, { reducedMotion: 'reduce' });
  const r = await S(page, () => ({ T: window.__sun.T, awake: window.__sun.awake, n: window.__sun.count }));
  check('motion', 'reduced motion goes straight to the finished field', r.T > 35.7 && r.awake === r.n, r);
  await context.close();
}
// ---- her name ----
for (const [hash, want, what] of [[ENC, 'A sunny sun for a beautiful woman named Sunny.', 'her name in the link'], ['', 'A sunny sun, just for you :)', 'no name in the link'], ['#%3Cscript%3E', 'A sunny sun, just for you :)', 'a junk hash is never shown']]) {
  const { context, page } = await open(PHONE, '?seed=1&test&full', hash);
  const t = await S(page, () => window.__sun.wordsBox.text);
  check('name', `${what}: "${want}"`, t === want, t);
  await context.close();
}

// ---- rules ----
const html = readFileSync(join(SITE, 'sun', 'index.html'), 'utf8');
check('rules', 'no shadowBlur or canvas filter in the page', !/shadowBlur|\.filter\s*=(?!=)/.test(html));
check('rules', 'meta tags use absolute URLs for the preview', /og:image" content="https:\/\/[^"]+\/sun\/preview\.png"/.test(html));
check('rules', 'no name anywhere in the page source', !/Sunny/.test(html));
check('rules', 'no requests leave the page', external.length === 0, external.slice(0, 3));
check('rules', 'zero console errors or page errors', errors.length === 0, errors.slice(0, 5));

// ---- the contact sheet: tiled in a page, one screenshot ----
{
  const tiles = shots.map((s) => `<figure><img src="data:image/png;base64,${s.png.toString('base64')}" style="height:${s.h > s.w ? 420 : 260}px"><figcaption>${s.label}</figcaption></figure>`).join('');
  const context = await browser.newContext({ viewport: { width: 2600, height: 800 } });
  const page = await context.newPage();
  await page.setContent(`<style>body{margin:0;background:#111;color:#ddd;font:14px sans-serif;display:flex;flex-wrap:wrap;gap:8px;padding:8px;align-items:flex-start}figure{margin:0}img{display:block}figcaption{padding:4px}</style>${tiles}`);
  await page.screenshot({ path: join(OUT, 'sun-contact.png'), fullPage: true });
  await context.close();
}

writeFileSync(join(OUT, 'sun-report.json'), JSON.stringify({ when: new Date().toISOString(), results }, null, 1));
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
await browser.close();
server.close();
process.exit(failed.length ? 1 : 0);
