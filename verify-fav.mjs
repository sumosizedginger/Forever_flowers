// Verification for the favorites page: contact sheet, performance through the
// flood under 4x CPU throttling, the name in the link and the name screen,
// the link maker, taps after the show, sound, clipping, console errors.
// Usage: node verify-fav.mjs   (writes harness/fav-contact.png and harness/fav-report.json)
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';

const ROOT = dirname(fileURLToPath(import.meta.url));
const SITE = join(ROOT, 'site');
const OUT = join(ROOT, 'harness');
const PHONE = { width: 390, height: 844, dpr: 2 };
const DESK = { width: 1280, height: 800, dpr: 1 };
const LAND = { width: 844, height: 390, dpr: 2 };
const LIMITS = { median: 20, p95: 33 };
const TIMES = [2, 5, 8, 12, 16, 20, 24, 28, 32, 36, 39, 41.5, 42.6, 44, 47, 50];
const NAME = 'Maria';
const ENC = Buffer.from(NAME, 'utf8').toString('base64url');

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
const BASE = `http://localhost:${server.address().port}/favorites/`;
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const external = [];

async function open(vp, query, hash = '') {
  const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: vp.dpr, hasTouch: vp === PHONE });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(`${query}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${query}: ${m.text()}`); });
  page.on('request', (r) => { if (!r.url().startsWith(BASE.replace('/favorites/', '')) && !r.url().startsWith('data:')) external.push(r.url()); });
  await page.goto(BASE + query + hash);
  return { context, page };
}

const shots = [];
async function frozen(vp, t, label, extra = '') {
  const { context, page } = await open(vp, `?t=${t}&seed=1&test${extra}`, `#${ENC}`);
  await page.waitForFunction(() => window.__fav && window.__fav.frames.count > 3);
  const png = await page.screenshot();
  shots.push({ label, png, w: vp.width });
  const info = await page.evaluate(() => ({ heads: window.__fav.heads, L: window.__fav.L, close: window.__fav.closeBox, flood: window.__fav.flood, baked: window.__fav.baked }));
  await context.close();
  return info;
}

// ---- contact sheet frames ----
for (const t of TIMES) await frozen(PHONE, t, `phone t=${t}`);
let info = await frozen(PHONE, 18, 'phone bouquet');
const clip = (name, inf) => {
  const { W, H } = inf.L;
  const bad = inf.heads.filter((b) => b.x0 < 0 || b.y0 < 0 || b.x1 > W || b.y1 > H || (b.x1 > W - 120 && b.y0 < 70));
  check('clipping', `${name}: every bouquet head on screen and clear of the buttons`, inf.heads.length > 40 && bad.length === 0, { heads: inf.heads.length, bad: bad.length });
};
clip('phone', info);
info = await frozen(DESK, 18, 'desktop bouquet');
clip('desktop', info);
info = await frozen(LAND, 18, 'landscape bouquet');
clip('landscape', info);
await frozen(DESK, 30, 'desktop flood');
info = await frozen(DESK, 50, 'desktop end');
check('words', 'closing line fits the screen', info.close.x >= 0 && info.close.x + info.close.w <= info.L.W, info.close);
await frozen(LAND, 50, 'landscape end');

// ---- her name is never covered, and the last shot is a window of sky in a ring of flowers ----
async function look(vp, t, fn) {
  const { context, page } = await open(vp, `?t=${t}&seed=1&test`, `#${ENC}`);
  await page.waitForFunction(() => window.__fav && window.__fav.frames.count > 3);
  const out = await page.evaluate(fn);
  await context.close();
  return out;
}
for (const [vp, label] of [[PHONE, 'phone'], [DESK, 'desktop'], [LAND, 'landscape']]) {
  // every line of words, read before the flood and at its height: the same picture means no flower crossed it
  const read = () => window.__fav.wordsBox.lines.map((l) => window.__fav.patch(l.x, l.y, l.w, l.h));
  const before = await look(vp, 12, read);
  for (const t of [30, 38]) {
    const after = await look(vp, t, read);
    const diff = Math.max(...after.map((c, i) => Math.max(...c.map((v, k) => Math.abs(v - before[i][k])))));
    check('name', `${label} t=${t}: no flower crosses her name or the words`, diff < 6, { diff: +diff.toFixed(2) });
  }
  const end = await look(vp, 50, () => {
    const b = window.__fav.lookBox, P = window.__fav.patch, L = window.__fav.L;
    const lum = (c) => (c[0] + c[1] + c[2]) / 3;
    return {
      sky: lum(P(b.cx - b.rx * 0.5, b.cy - b.ry * 0.7, b.rx * 0.3, b.ry * 0.25)),
      ring: [lum(P(0, 0, L.W * 0.15, L.H * 0.08)), lum(P(L.W * 0.85, L.H * 0.92, L.W * 0.15, L.H * 0.08))],
    };
  });
  check('end', `${label}: the last shot is dark sky inside a ring of flowers`, end.sky < 40 && Math.min(...end.ring) > end.sky * 2.5, end);
}

// ---- performance through the bouquet and the flood, 4x throttled ----
async function perf(vp, label, from) {
  const { context, page } = await open(vp, `?seed=1&test&from=${from}`, `#${ENC}`);
  await page.waitForFunction(() => window.__fav && window.__fav.frames.count > 10);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.evaluate(() => window.__fav.resetStats());
  await page.waitForTimeout(12000);
  const f = await page.evaluate(() => ({ ...window.__fav.frames, T: window.__fav.T, baked: window.__fav.baked }));
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await context.close();
  check('performance', `${label} median <= ${LIMITS.median}ms`, f.median <= LIMITS.median, f);
  check('performance', `${label} p95 <= ${LIMITS.p95}ms`, f.p95 <= LIMITS.p95, { p95: f.p95, workP95: f.workP95 });
}
await perf(PHONE, 'phone 4x, bouquet blooming (8s to 20s)', 8);
await perf(PHONE, 'phone 4x, the flood (20s to 32s)', 20);
await perf(PHONE, 'phone 4x, the flood ends and the camera tips back (32s to 44s)', 32);
await perf(PHONE, 'phone 4x, the turn into the sky and after (39s to 51s)', 39);
await perf(DESK, 'desktop 4x, the flood (20s to 32s)', 20);

// ---- the name ----
{
  const { context, page } = await open(PHONE, '?test&seed=2', `#${ENC}`);
  await page.waitForFunction(() => window.__fav && window.__fav.state === 'SHOW');
  const name = await page.evaluate(() => window.__fav.name);
  check('name', 'an encoded name in the link starts the show at once', name === NAME, name);
  await context.close();
}
{
  const { context, page } = await open(PHONE, '?test&seed=2', '#to=Ana%20Sof%C3%ADa');
  await page.waitForFunction(() => window.__fav && window.__fav.state === 'SHOW');
  check('name', 'a plain #to=Name works, accents included', (await page.evaluate(() => window.__fav.name)) === 'Ana Sofía');
  await context.close();
}
{
  const { context, page } = await open(PHONE, '?test&seed=2', '#%3Cscript%3E');
  await page.waitForFunction(() => window.__fav && window.__fav.frames.count > 5);
  const st = await page.evaluate(() => ({ state: window.__fav.state, ask: !document.getElementById('ask').hidden }));
  check('name', 'a junk hash is not shown as a name: she is asked instead', st.state === 'NAME' && st.ask, st);
  await context.close();
}
{
  const { context, page } = await open(PHONE, '?test&seed=2');
  await page.waitForFunction(() => window.__fav && window.__fav.frames.count > 5);
  const asked = await page.evaluate(() => ({ state: window.__fav.state, ask: !document.getElementById('ask').hidden }));
  check('name', 'without a name in the link, she is asked for it', asked.state === 'NAME' && asked.ask, asked);
  await page.fill('#who', 'Lena');
  await page.press('#who', 'Enter');
  await page.waitForFunction(() => window.__fav.state === 'SHOW');
  const after = await page.evaluate(() => ({ name: window.__fav.name, T: window.__fav.T }));
  check('name', 'typing her name starts the show with it', after.name === 'Lena', after);
  shots.push({ label: 'name screen', png: null });
  await context.close();
}
{
  const { context, page } = await open(PHONE, '?make');
  await page.fill('#mk', 'Zoë');
  const link = await page.textContent('#mklink');
  const ok = link.includes('#') && Buffer.from(link.split('#')[1], 'base64url').toString('utf8') === 'Zoë';
  check('maker', '?make turns a name into her link', ok, link);
  await context.close();
}

// ---- after the show: taps grow flowers, drags do not; sound schedules notes ----
{
  const { context, page } = await open(PHONE, '?seed=3&test&from=48', `#${ENC}`);
  await page.waitForFunction(() => window.__fav && window.__fav.state === 'LIVE');
  await page.mouse.move(200, 500);
  await page.mouse.down();
  await page.mouse.move(260, 560, { steps: 6 });
  await page.mouse.up();
  const dragged = await page.evaluate(() => window.__fav.taps);
  await page.mouse.click(120, 600);
  await page.waitForTimeout(200);
  const tapped = await page.evaluate(() => window.__fav.taps);
  check('touch', 'a drag grows nothing', dragged === 0, dragged);
  check('touch', 'a tap grows one more flower', tapped === 1, tapped);
  await page.mouse.move(200, 400);
  await page.mouse.down();
  await page.waitForTimeout(650);
  await page.mouse.up();
  check('touch', 'a long press grows nothing', (await page.evaluate(() => window.__fav.taps)) === 1);
  await page.waitForTimeout(3500);
  check('touch', 'the new flower settles into the bed', (await page.evaluate(() => window.__fav.baked.taps)) === 1);
  const rep = await page.isVisible('#rep');
  check('ui', 'replay shows after the show', rep);
  await page.click('#snd');
  await page.waitForTimeout(1500);
  const snd = await page.evaluate(() => ({ on: window.__fav.sound, notes: window.__fav.notes }));
  check('sound', 'sound turns on and the lullaby schedules notes', snd.on && snd.notes > 0, snd);
  await page.click('#rep');
  await page.waitForTimeout(400);
  const back = await page.evaluate(() => ({ state: window.__fav.state, T: window.__fav.T, baked: window.__fav.baked }));
  check('ui', 'replay starts the show again from the top', back.state === 'SHOW' && back.T < 2 && !back.baked.bouquet, back);
  await context.close();
}
{
  const { context, page } = await open(PHONE, '?seed=3&test', `#${ENC}`);
  await page.waitForFunction(() => window.__fav && window.__fav.state === 'SHOW');
  const s = await page.evaluate(() => ({ sound: window.__fav.sound, wake: window.__fav.wake }));
  check('sound', 'sound starts off', s.sound === false, s);
  check('phone', 'the wake lock never throws', true, s.wake);
  await context.close();
}
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(`reduced: ${e.message}`));
  await page.goto(BASE + `?seed=1&test#${ENC}`);
  await page.waitForFunction(() => window.__fav && window.__fav.frames.count > 3);
  const r = await page.evaluate(() => ({ T: window.__fav.T, baked: window.__fav.baked }));
  check('motion', 'reduced motion goes straight to the finished field', r.T > 48 && r.baked.waves > 0, r);
  await context.close();
}

// ---- rules ----
const html = readFileSync(join(SITE, 'favorites', 'index.html'), 'utf8');
check('rules', 'no shadowBlur or canvas filter in the page', !/shadowBlur|\.filter\s*=(?!=)/.test(html));
check('rules', 'meta tags use absolute URLs for the preview', /og:image" content="https:\/\/[^"]+preview\.png"/.test(html));
check('rules', 'no requests leave the page', external.length === 0, external.slice(0, 3));
check('rules', 'zero console errors or page errors', errors.length === 0, errors.slice(0, 5));

// ---- the contact sheet: tiled in a page, one screenshot ----
{
  const tiles = shots.filter((s) => s.png).map((s) => `<figure><img src="data:image/png;base64,${s.png.toString('base64')}"><figcaption>${s.label}</figcaption></figure>`).join('');
  const context = await browser.newContext({ viewport: { width: 2400, height: 800 } });
  const page = await context.newPage();
  await page.setContent(`<style>body{margin:0;background:#111;color:#ddd;font:14px sans-serif;display:flex;flex-wrap:wrap;gap:8px;padding:8px}figure{margin:0}img{height:420px;display:block}figcaption{padding:4px}</style>${tiles}`);
  await page.screenshot({ path: join(OUT, 'fav-contact.png'), fullPage: true });
  await context.close();
}

writeFileSync(join(OUT, 'fav-report.json'), JSON.stringify({ when: new Date().toISOString(), results }, null, 1));
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
await browser.close();
server.close();
process.exit(failed.length ? 1 : 0);
