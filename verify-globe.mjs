// Verification for the snow globe: a contact sheet of every beat on four
// screens, performance under 4x CPU throttling through the story and live,
// touch (the cat's heist replay, shaking, the bunny's hug, the teddy, the
// presents, a drag across the glass), sleep, a return visit, replay, sound,
// her name, clipping, network and console errors.
// Usage: node verify-globe.mjs   (writes harness/globe-contact.png and harness/globe-report.json)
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
const BEATS = [1.2, 3.62, 4.4, 6.9, 7.6, 9.0, 10.6, 11.5, 12.6, 14.0, 15.5, 16.8, 18.2, 19.2, 20.2, 21.2, 22.4, 24.5, 26.8, 28.4, 30.0, 33];
const NAME = 'Marianne'; // a made-up name: the real one only ever travels in her link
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
const BASE = `${ORIGIN}/globe/`;
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const external = [];

async function open(vp, query, hash = ENC, opts = {}) {
  const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: vp.dpr, hasTouch: !!vp.touch, ...opts });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(`${query}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${query}: ${m.text()}`); });
  page.on('request', (r) => { if (!r.url().startsWith(ORIGIN) && !r.url().startsWith('data:')) external.push(r.url()); });
  await page.goto(BASE + query + hash);
  await page.waitForFunction(() => window.__globe && window.__globe.frames.count > 3);
  return { context, page };
}
const G = (page, fn, arg) => page.evaluate(fn, arg);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- the contact sheet, and clipping ----
const shots = [];
const inside = (b, W, H, ui) => b.x0 >= -0.5 && b.y0 >= -0.5 && b.x1 <= W + 0.5 && b.y1 <= H + 0.5 && !(b.x1 > ui.x0 - 4 && b.y0 < ui.y1 + 4);
async function frozen(vp, t, label, extra = '') {
  const { context, page } = await open(vp, `?t=${t}&seed=1&test&full${extra}`);
  shots.push({ label, png: await page.screenshot(), w: vp.width, h: vp.height });
  const info = await G(page, () => ({ boxes: window.__globe.boxes, L: window.__globe.L, ui: window.__globe.uiBox }));
  await context.close();
  return info;
}
function clip(label, inf) {
  const { W, H } = inf.L;
  for (const k of ['globe', 'cat', 'teddy', 'mistletoe', 'fog']) check('clipping', `${label}: the ${k} is on screen and clear of the buttons`, inside(inf.boxes[k], W, H, inf.ui), inf.boxes[k]);
}
for (const t of BEATS) {
  const inf = await frozen(PHONE, t, `phone ${t}`);
  if (t === 1.2 || t === 33) clip(`phone ${t}`, inf);
}
for (const [vp, name] of [[DESK, 'desktop'], [LAND, 'landscape'], [SMALL, 'small phone']]) {
  for (const t of [3.62, 11.5, 20.2, 33]) {
    const inf = await frozen(vp, t, `${name} ${t}`);
    if (t === 33) clip(name, inf);
  }
}
{
  const { context, page } = await open(PHONE, '?t=40&seed=1&test&full', '');
  shots.push({ label: 'no name (the preview)', png: await page.screenshot(), w: PHONE.width, h: PHONE.height });
  check('name', 'without a name the fog just says Merry Christmas', (await G(page, () => window.__globe.name)) === null);
  await context.close();
}

// ---- what the frames say ----
{
  const at = async (t, fn) => { const { context, page } = await open(PHONE, `?t=${t}&seed=1&test&full`); const v = await G(page, fn); await context.close(); return v; };
  const a = await at(5.5, () => ({ air: window.__globe.airborne, z: window.__globe.cam.z }));
  check('story', 'the cat\'s swat sends the snow flying, and the camera moves in', a.air > 100 && a.z > 0.3, a);
  const b = await at(8.2, () => ({ nose: window.__globe.nose, mood: window.__globe.mood, bear: window.__globe.bear }));
  check('story', 'the bunny gives the snowman its nose while the bear sleeps', b.nose && b.bear.mode === 'sleep', b);
  const c = await at(11.5, () => ({ nose: window.__globe.nose, mood: window.__globe.mood, carrot: window.__globe.carrot }));
  check('story', 'then eats it: the snowman is sad, the carrot is in the bunny\'s mouth', !c.nose && c.mood === 'sad' && c.carrot === 'mouth', c);
  const d = await at(15.6, () => ({ bear: window.__globe.bear, nose: window.__globe.nose }));
  check('story', 'the bear is up and fetching a new carrot', d.bear.mode === 'stand' && !d.nose, d);
  const e = await at(19.0, () => ({ nose: window.__globe.nose, mood: window.__globe.mood, bunny: window.__globe.bunny }));
  check('story', 'the nose is back, and the guilty bunny gets its pat', e.nose && e.mood === 'happy', e);
  const f = await at(25.0, () => ({ bunny: window.__globe.bunny, bear: window.__globe.bear, z: window.__globe.cam.z }));
  check('story', 'they end snuggled, and the camera pulls back out', f.bunny.eyes === 'closed' && f.bear.mode === 'sit' && f.z < 0.85, f);
  const g = await at(33, () => ({ said: window.__globe.said, z: window.__globe.cam.z, state: window.__globe.state }));
  check('story', 'the end is the whole mantel, and LIVE', g.z === 0 && g.state === 'LIVE', g);
  check('a11y', 'a screen reader hears who it is for', g.said === `A snow globe for ${NAME}.`, g.said);
}

// ---- performance under 4x CPU throttling ----
async function perf(label, query, vp, run) {
  const { context, page } = await open(vp, query);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await wait(800);
  await G(page, () => window.__globe.resetStats());
  if (run) await run(page); else await wait(10000);
  const fr = await G(page, () => window.__globe.frames);
  check('performance', `${label}: median ${fr.median.toFixed(1)}ms, p95 ${fr.p95.toFixed(1)}ms under 4x throttling`, fr.median <= LIMITS.median && fr.p95 <= LIMITS.p95, { frames: fr.count, work: +fr.workMedian.toFixed(1), workP95: +fr.workP95.toFixed(1) });
  await context.close();
}
await perf('phone, the story from the swat', '?seed=1&test&full&from=3', PHONE);
await perf('phone, the heist up close', '?seed=1&test&full&from=10', PHONE);
await perf('phone, live with shakes', '?seed=1&test&full&from=32.5', PHONE, async (page) => {
  for (let i = 0; i < 5; i++) { const p = await G(page, () => window.__globe.where('globe')); await page.mouse.click(p.x, p.y); await wait(2000); }
});
await perf('phone, tapped open the moment it loads (materials still baking)', '?seed=1&test', PHONE, async (page) => {
  await page.click('#open', { force: true });
  await G(page, () => window.__globe.resetStats());
  await wait(6000);
});
await perf('desktop, live', '?seed=1&test&full&from=32.5', DESK);

// ---- touch ----
async function tapAt(page, name, hold = 60) {
  const p = await G(page, (n) => window.__globe.where(n), name);
  await page.mouse.move(p.x, p.y); await page.mouse.down(); await wait(hold); await page.mouse.up();
  await wait(80);
  return G(page, () => window.__globe.lastHit);
}
{
  const { context, page } = await open(PHONE, '?seed=1&test&full&from=32.5');
  await wait(300);
  for (const k of ['teddy', 'mistletoe', 'fire', 'tree', 'snowman', 'gift0', 'gift1', 'bunny', 'bear', 'window', 'globe', 'garland']) {
    const hit = await tapAt(page, k);
    check('touch', `a tap on the ${k} lands on the ${k}`, hit === k, { hit });
    await wait(150);
  }
  // the edges count: the tip of a twig arm, a bear's paw, the bunny's ear (after the bear's wave has settled)
  await wait(1600);
  for (const [k, want] of [['twig', 'snowman'], ['carrot', 'snowman'], ['star', 'tree'], ['stocking', 'stocking0'], ['paw', 'bear'], ['ear', 'bunny']]) {
    const hit = await tapAt(page, k);
    check('touch', `a tap on the ${k} lands on the ${want}`, hit === want, { hit });
    await wait(150);
  }
  // the globe tap shook it
  const air = await G(page, () => window.__globe.airborne);
  check('touch', 'a tap on the glass shakes the snow up', air > 60, { air });
  const sl = await G(page, () => window.__globe.slump);
  check('touch', 'the teddy slumps further', sl > 0.3, { slump: sl });
  await wait(1800);
  // the cat replays the heist
  await wait(1500);
  const before = await G(page, () => window.__globe.gags);
  check('touch', 'a tap on the cat lands on the cat', (await tapAt(page, 'cat')) === 'cat');
  check('touch', 'tapping the cat starts the heist again', (await G(page, () => window.__globe.gags)) === before + 1);
  await wait(4600);
  check('touch', 'the bunny eats the nose again', !(await G(page, () => window.__globe.nose)), await G(page, () => ({ nose: window.__globe.nose, mood: window.__globe.mood })));
  await tapAt(page, 'cat');
  check('touch', 'no second heist while one is playing', (await G(page, () => window.__globe.gags)) === before + 1);
  await wait(9800);
  check('touch', 'and the bear fixes it, every time', await G(page, () => window.__globe.nose), await G(page, () => ({ nose: window.__globe.nose, bear: window.__globe.bear })));
  // a drag across the glass is a shake; a drag elsewhere does nothing
  const s0 = await G(page, () => window.__globe.shakes);
  const p = await G(page, () => window.__globe.where('globe'));
  await page.mouse.move(p.x - 40, p.y); await page.mouse.down(); await page.mouse.move(p.x + 40, p.y, { steps: 6 }); await page.mouse.up();
  await wait(80);
  check('touch', 'swiping across the glass shakes it', (await G(page, () => window.__globe.shakes)) === s0 + 1);
  const taps = await G(page, () => window.__globe.taps);
  const q = await G(page, () => window.__globe.where('fire'));
  await page.mouse.move(q.x - 40, q.y); await page.mouse.down(); await page.mouse.move(q.x + 40, q.y, { steps: 6 }); await page.mouse.up();
  await wait(80);
  check('touch', 'a drag over the fire is not a tap', (await G(page, () => window.__globe.taps)) === taps);
  const s1 = await G(page, () => window.__globe.shakes);
  const bp = await G(page, () => window.__globe.where('bunny'));
  await page.mouse.move(bp.x, bp.y); await page.mouse.down(); await page.mouse.move(bp.x + 60, bp.y - 20, { steps: 6 }); await page.mouse.up();
  await wait(80);
  check('touch', 'a swipe that starts on the bunny still shakes the globe', (await G(page, () => window.__globe.shakes)) === s1 + 1);
  // a long press is not a tap
  await tapAt(page, 'gift0', 750);
  check('touch', 'a long press is not a tap', (await G(page, () => window.__globe.taps)) === taps);
  // sleep: everyone dozes, and a touch wakes them and still does what it touched
  await G(page, () => window.__globe.idle(70));
  await wait(400);
  const z = await G(page, () => ({ sleep: window.__globe.sleep, bear: window.__globe.bear.eyes, bunny: window.__globe.bunny.eyes }));
  check('sleep', 'left alone a minute, everyone dozes off', z.sleep > 0.9 && z.bear === 'closed', z);
  const g0 = await G(page, () => window.__globe.gags);
  await tapAt(page, 'cat');
  await wait(300);
  const w = await G(page, () => ({ gags: window.__globe.gags, sleep: window.__globe.sleep }));
  check('sleep', 'a touch wakes them, and the cat still swats', w.gags === g0 + 1 && w.sleep < 0.9, w);
  // last, since it starts a heist: the cat's tail counts as the cat
  check('touch', 'a tap on the tail lands on the cat', (await tapAt(page, 'tail')) === 'cat');
  check('wake lock', 'the wake lock never throws', ['held', 'unsupported', 'denied', 'released', 'none'].includes(await G(page, () => window.__globe.wake)));
  await context.close();
}

// ---- sound, replay, the return visit ----
{
  const { context, page } = await open(PHONE, '?seed=1&test&full&from=4');
  await page.click('#snd', { force: true });
  await wait(3000);
  const n = await G(page, () => ({ on: window.__globe.sound, notes: window.__globe.notes }));
  check('sound', 'sound on schedules the music already playing', n.on && n.notes > 4, n);
  await context.close();
}
{
  const { context, page } = await open(PHONE, '?seed=1&test&full&from=30');
  await wait(2600);
  check('visits', 'the first show counts a visit once her name is written', (await G(page, () => window.__globe.visits)) === 1);
  await G(page, () => window.__globe.sleepNow(1));
  await page.click('#rep', { force: true });
  await wait(300);
  check('replay', 'replay wakes everyone up', (await G(page, () => window.__globe.sleep)) === 0);
  const r = await G(page, () => ({ state: window.__globe.state, T: window.__globe.T, gags: window.__globe.gags }));
  check('replay', 'replay goes back to the start', r.state === 'STORY' && r.T < 1, r);
  await page.goto(BASE + '?seed=1&test' + ENC);
  await page.waitForFunction(() => window.__globe && window.__globe.frames.count > 3);
  await wait(700);
  const gt = await G(page, () => ({ state: window.__globe.state, T: window.__globe.T }));
  check('gate', 'every visit waits on black for her tap, clock still', gt.state === 'GATE' && gt.T === 0, gt);
  check('gate', 'the sound button stays hidden until she opens it', !(await page.evaluate(() => document.getElementById('snd').classList.contains('on'))));
  const btn = await page.evaluate(() => { const b = document.getElementById('open'), r = b.getBoundingClientRect(); return { hidden: b.hidden, label: b.getAttribute('aria-label'), w: r.width, ready: b.classList.contains('ready') }; });
  check('gate', 'the start is a real, labelled round button, and it says when it is ready', !btn.hidden && btn.label === 'Open your snow globe' && btn.w >= 44 && btn.ready, btn);
  await page.focus('#open');
  await page.keyboard.press('Enter');
  await wait(500);
  const go = await G(page, () => ({ state: window.__globe.state, T: window.__globe.T, sound: window.__globe.sound, start: window.__globe.start }));
  check('gate', 'her tap plays the whole show from the start, with the music box', go.state === 'STORY' && go.T > 0.2 && go.T < 1.5 && go.start === 0 && go.sound, go);
  await context.close();
}
{
  const { context, page } = await open(PHONE, '?seed=1&test&preview&name=Someone');
  check('privacy', 'the preview never shows a name, and ?name does nothing', (await G(page, () => window.__globe.name)) === '' && (await G(page, () => window.__globe.said)) === 'A snow globe for you.');
  await context.close();
}
{
  const { context, page } = await open(PHONE, '?seed=1&test', ENC, { reducedMotion: 'reduce' });
  check('a11y', 'reduced motion goes straight to the finished globe', (await G(page, () => window.__globe.state)) === 'LIVE');
  await context.close();
}

// ---- the rules ----
{
  const src = ['globe-main.js', 'globe-scene.js', 'globe-cast.js', 'globe-cast2.js', 'globe-fig.js', 'globe-gate.js', 'globe-props.js', 'globe-snow.js', 'globe-story.js', 'globe-music.js', 'globe-draw.js'].map((f) => readFileSync(join(ROOT, 'src', f), 'utf8')).join('\n');
  check('rules', 'no shadowBlur and no canvas filter in the globe', !/\bshadowBlur\b|\.filter\s*=(?!=)/.test(src));
  const html = readFileSync(join(SITE, 'globe', 'index.html'), 'utf8');
  check('rules', 'one self contained page: no external scripts, styles or fonts', !/<script[^>]+src=|<link[^>]+stylesheet|@import|url\(http/.test(html));
  check('preview', 'link preview tags point at absolute URLs', /og:image" content="https:\/\/sumosizedginger\.github\.io\/Forever_flowers\/globe\/preview\.png"/.test(html));
  check('preview', 'the page source never carries a name', !html.includes(NAME));
}
check('rules', 'no network requests', external.length === 0, external.slice(0, 3));
check('rules', 'zero console errors or page errors', errors.length === 0, errors.slice(0, 5));

// ---- the contact sheet: one labeled image ----
{
  const cols = 6, w = 230;
  const cells = shots.map((s) => `<div><p>${s.label}</p><img src="data:image/png;base64,${s.png.toString('base64')}"></div>`).join('');
  const page = await browser.newPage({ viewport: { width: cols * (w + 6), height: 400 } });
  await page.setContent(`<style>body{margin:0;background:#222;display:grid;grid-template-columns:repeat(${cols},${w}px);gap:6px;font:12px sans-serif;color:#ddd;align-items:start}p{margin:3px}img{width:${w}px;display:block}</style>${cells}`);
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(OUT, 'globe-contact.png'), fullPage: true });
  await page.close();
}

await browser.close();
server.close();
const failed = results.filter((r) => !r.ok);
writeFileSync(join(OUT, 'globe-report.json'), JSON.stringify({ results, errors, external }, null, 2));
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
