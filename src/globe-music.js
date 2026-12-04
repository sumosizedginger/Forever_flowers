// The globe's music, off until she turns it on: Silent Night (Gruber, 1818,
// long in the public domain) on a music box over a rocking felt piano, at
// 72 bpm in 3/4, following the story clock so turning sound on joins it
// already playing. Every beat of the story has its own little sound.
import { STORY, GAG } from './globe-config.js';
import { MUSIC } from './config-music.js';
import { makeSynth, piano, musicBox, harp, strings, celesta } from './synth.js';

const BEAT = 60 / STORY.bpm;
const BAR = BEAT * STORY.beatsPerBar;
const GAIN = 0.85, FADE = 3;

// [beat, midi, beats], one bar each
const A = [[0, 67, 1.5], [1.5, 69, 0.5], [2, 67, 1]];
const B = [[0, 69, 2], [2, 69, 1]];
const Cb = [[0, 72, 1.5], [1.5, 71, 0.5], [2, 69, 1]];
const TUNE = [
  A, [[0, 64, 3]], A, [[0, 64, 3]],
  [[0, 74, 2], [2, 74, 1]], [[0, 71, 3]], [[0, 72, 2], [2, 72, 1]], [[0, 67, 3]],
  B, Cb, A, [[0, 64, 3]], B, Cb, A, [[0, 64, 3]],
  [[0, 74, 2], [2, 74, 1]], [[0, 77, 1.5], [1.5, 74, 0.5], [2, 71, 1]], [[0, 72, 3]], [[0, 76, 3]],
  [[0, 72, 1.5], [1.5, 67, 0.5], [2, 64, 1]], [[0, 67, 1.5], [1.5, 65, 0.5], [2, 62, 1]], [[0, 60, 3]], [],
];
const CH = { C: [48, 55, 64], G: [43, 53, 59], F: [41, 53, 57], Am: [45, 52, 60] };
const PROG = ['C', 'C', 'C', 'C', 'G', 'G', 'C', 'C', 'F', 'F', 'C', 'C', 'F', 'F', 'C', 'C', 'G', 'G', 'C', 'C', 'C', 'G', 'C', 'C'];
const MEL0 = 2; // the tune comes in after the swat
export const chordAt = (T) => CH[PROG[Math.max(0, Math.floor(T / BAR) - MEL0 + 48) % 24]];

function barNotes(b, sleepy) {
  const t0 = b * BAR;
  const out = [];
  if (b < 1) return out;
  const c = CH[PROG[(b - MEL0 + 48) % 24]];
  // hushed while the bunny decides
  const hush = t0 >= STORY.steal - 0.2 && t0 < STORY.steal + GAG.land;
  const vel = hush ? 0.1 : sleepy ? 0.13 : 0.17;
  const arp = [c[0], c[1] + 12, c[2], c[1] + 12, c[2], c[1] + 12];
  arp.forEach((m, i) => out.push({ t: t0 + i * BEAT * 0.5, v: 'piano', n: [m], vel: i === 0 ? vel * 1.25 : vel, dur: BEAT * 1.4, pan: i % 2 ? 0.15 : -0.15 }));
  const k = b - MEL0;
  // the tune plays, then rests a whole verse, then plays again
  if (k >= 0 && !sleepy && Math.floor(k / 24) % 2 === 0) {
    for (const [beat, m, len] of TUNE[k % 24]) out.push({ t: t0 + beat * BEAT, v: 'box', n: [m + 12], vel: hush ? 0.26 : 0.38, dur: len * BEAT, pan: 0.05 });
  }
  return out;
}

// the heist's sounds, at time t0, panned around the globe
export function gagCues(t0, fromSleep, add) {
  add(t0 + GAG.look + 0.1, 'box', [81], 0.22, 0.3);
  add(t0 + GAG.away + 0.05, 'box', [79], 0.2, 0);
  add(t0 + GAG.back + 0.05, 'box', [81], 0.24, 0.3);
  [72, 76, 79, 84].forEach((m, i) => add(t0 + GAG.hop + i * 0.05, 'harp', [m], 0.3, 0.3));
  add(t0 + GAG.grab, 'box', [96], 0.36, 0.4);
  for (let i = 0; i < 10; i++) add(t0 + GAG.munch[0] + 0.1 + i * 0.19, 'box', [i % 2 ? 91 : 88], 0.13, -0.05);
  [76, 72, 67].forEach((m, i) => add(t0 + GAG.sad + 0.1 + i * 0.28, 'celesta', [m], 0.26, 0.5));
  if (fromSleep) add(t0 + GAG.wake, 'piano', [43, 50], 0.22, -0.1, 2);
  add(t0 + GAG.sigh, 'piano', [47], 0.2, 0, 1.2);
  add(t0 + GAG.sigh + 0.3, 'piano', [43], 0.2, 0, 1.6);
  for (let i = 0; i < 4; i++) add(t0 + GAG.toGift[0] + 0.15 + i * 0.33, 'piano', [i % 2 ? 40 : 43], 0.16, -0.2);
  [84, 88, 91, 96].forEach((m, i) => add(t0 + GAG.open + i * 0.07, 'celesta', [m], 0.3, -0.3));
  for (let i = 0; i < 4; i++) add(t0 + GAG.toSnowman[0] + 0.15 + i * 0.33, 'piano', [i % 2 ? 40 : 43], 0.16, 0.2);
  add(t0 + GAG.place, 'box', [84, 88], 0.3, 0.5);
  add(t0 + GAG.happy, 'strings', [48, 55, 64, 67], 0.32, 0, 2.5);
  add(t0 + GAG.guilty, 'box', [74], 0.2); add(t0 + GAG.guilty + 0.2, 'box', [71], 0.2);
  for (let i = 0; i < 3; i++) add(t0 + GAG.pat[0] + (i + 0.5) * GAG.pat[1] / 3, 'box', [79], 0.24);
  [72, 76, 79, 84].forEach((m, i) => add(t0 + GAG.forgiven + i * 0.1, 'harp', [m], 0.26));
  add(t0 + GAG.snuggle[0] + GAG.snuggle[1], 'strings', [53, 57, 60, 64], 0.3, 0, 3);
}

export function swatCues(tHit, add) {
  add(tHit, 'celesta', [96], 0.4, -0.3);
  add(tHit, 'piano', [36, 43], 0.3, -0.2, 1.5);
  [72, 76, 79, 84, 88, 91, 96].forEach((m, i) => add(tHit + 0.12 + i * 0.06, 'harp', [m], 0.22, -0.5 + i * 0.15));
}

export function buildCues() {
  const S = STORY;
  const cues = [];
  const add = (t, v, n, vel, pan, dur) => cues.push({ t, v, n, vel, pan: pan || 0, dur: dur || 2 });
  add(S.watch[0] + 0.3, 'celesta', [79], 0.26);
  add(S.wiggle[0], 'box', [83], 0.16); add(S.wiggle[0] + 0.25, 'box', [84], 0.18);
  swatCues(S.swat + 0.22, add);
  add(S.zoomIn[0] + 0.3, 'strings', [48, 55, 64, 67], 0.36, 0, 4);
  add(S.nose + 0.3, 'box', [84, 88], 0.3, 0.4);
  [88, 91].forEach((m, i) => add(S.nose + 0.8 + i * 0.18, 'celesta', [m], 0.24, 0.3));
  gagCues(S.steal, true, add);
  [60, 64, 67, 72, 76].forEach((m, i) => add(S.zoomOut[0] + i * BEAT * 0.5, 'harp', [m], 0.24, -0.3 + i * 0.15));
  const pent = [72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96, 98, 100];
  pent.forEach((m, i) => add(S.lights[0] + (i / 13) * S.lights[1], 'celesta', [m], 0.16, -0.6 + i * 0.05));
  add(S.mistletoe, 'box', [96, 91], 0.24, -0.4);
  add(S.breath[0], 'strings', [53, 57, 60, 64], 0.3, 0, 4);
  [72, 76, 79, 84, 88].forEach((m, i) => add(S.write[0] + i * 0.5, 'harp', [m], 0.2));
  add(S.write[0] + S.write[1], 'celesta', [84, 88], 0.3);
  cues.sort((a, b) => a.t - b.t);
  return cues;
}

const VOICE = {
  piano: (s, t, e) => e.n.forEach((n) => piano(s, t, n, e.vel, e.dur, e.pan)),
  box: (s, t, e) => e.n.forEach((n) => musicBox(s, t, n, e.vel, e.pan, 0)),
  harp: (s, t, e) => e.n.forEach((n) => harp(s, t, n, e.vel, e.pan)),
  celesta: (s, t, e) => e.n.forEach((n) => celesta(s, t, n, e.vel, e.pan)),
  strings: (s, t, e) => strings(s, t, e.n, e.vel, e.dur),
};

export function makeMusic() { return { syn: null, on: false, offset: 0, schedTo: 0, notes: 0, resync: true, extra: [] }; }

export function setSound(app, want) {
  const m = app.music;
  m.on = want;
  if (want && !m.syn) {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* not on this phone */ }
    m.syn = makeSynth();
    if (!m.syn) { m.on = false; return; }
  }
  if (!m.syn) return;
  const ctx = m.syn.ctx, g = m.syn.master.gain, now = ctx.currentTime;
  g.cancelScheduledValues(now);
  g.setValueAtTime(g.value, now);
  if (want) {
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    g.linearRampToValueAtTime(GAIN * MUSIC.master, now + FADE);
    m.resync = true;
  } else {
    g.linearRampToValueAtTime(0, now + 0.6);
  }
}

// Live cues (a tapped cat's heist) join the schedule on the show clock.
export function addLiveCues(app, list) { for (const e of list) app.music.extra.push(e); app.music.extra.sort((a, b) => a.t - b.t); }

export function updateMusic(app, T, playing, sleepy, quiet) {
  const m = app.music;
  if (!m.on || !m.syn || !playing || quiet) { m.resync = true; return; }
  const ctx = m.syn.ctx;
  if (m.resync) { m.offset = ctx.currentTime - T; m.schedTo = T; m.resync = false; }
  const to = T + MUSIC.lookahead;
  if (to <= m.schedTo) return;
  const from = m.schedTo;
  const play = (e) => {
    if (e.t < from || e.t >= to) return;
    VOICE[e.v](m.syn, Math.max(ctx.currentTime, e.t + m.offset + MUSIC.latency), e);
    m.notes++;
  };
  for (let b = Math.floor(from / BAR); b <= Math.floor(to / BAR); b++) barNotes(b, sleepy).forEach(play);
  for (const e of app.cues) { if (e.t >= to) break; play(e); }
  for (const e of m.extra) { if (e.t >= to) break; play(e); }
  m.extra = m.extra.filter((e) => e.t >= from - 5);
  m.schedTo = to;
}

// Little sounds for touches, from the chord that is playing.
export function touchSound(app, T, kind, x) {
  const m = app.music;
  if (!m.on || !m.syn) return;
  const t = m.syn.ctx.currentTime + 0.01;
  const c = chordAt(T);
  const pan = Math.max(-0.8, Math.min(0.8, (x / app.L.W - 0.5) * 1.2));
  const r = (k) => c[Math.floor(Math.random() * k)];
  if (kind === 'shake') [96, 91, 88, 84, 79, 76, 72].forEach((n, i) => harp(m.syn, t + i * 0.05, n, 0.18, pan));
  else if (kind === 'gift') [84, 88, 91, 96].forEach((n, i) => celesta(m.syn, t + i * 0.07, n, 0.28, pan));
  else if (kind === 'tree') [84, 86, 88, 91, 93, 96].forEach((n, i) => celesta(m.syn, t + i * 0.06, n, 0.18, pan));
  else if (kind === 'bunny') [88, 91, 96].forEach((n, i) => musicBox(m.syn, t + i * 0.08, n, 0.26, pan, 0));
  else if (kind === 'bear') piano(m.syn, t, r(3), 0.3, 1.6, pan);
  else if (kind === 'snowman') musicBox(m.syn, t, 84, 0.26, pan, 0);
  else if (kind === 'mistletoe') [96, 91].forEach((n, i) => musicBox(m.syn, t + i * 0.12, n, 0.24, pan, 0));
  else if (kind === 'teddy') piano(m.syn, t, 55, 0.22, 1, pan);
  else if (kind === 'fire') [36, 43].forEach((n) => piano(m.syn, t, n, 0.16, 1.4, pan));
  else harp(m.syn, t, r(3) + 24, 0.22, pan);
  m.notes++;
}
