// Lil Sun's music, off until she turns it on: a music box tune at 72 bpm in
// 3/4 over a rocking felt piano, following the story clock so turning sound
// on joins it already playing. Every beat of the story has its own little
// sound: the peek, the hop, the yawn, the grumpy cloud, her wriggling free,
// each flower waking, the runt opening on its own, the blush and the bow.
import { STORY } from './sun-config.js';
import { MUSIC } from './config-music.js';
import { makeSynth, piano, musicBox, harp, strings, celesta } from './synth.js';
import { wakeStartOf } from './sun-story.js';

const BEAT = 60 / STORY.bpm;
const BAR = BEAT * STORY.beatsPerBar;
const GAIN = 0.85, FADE = 3;

// eight bars, [beat, midi, beats]: sunrise up, a little sigh, home
const TUNE = [
  [[0, 72, 1], [1, 76, 1], [2, 79, 1]],
  [[0, 81, 2], [2, 79, 1]],
  [[0, 77, 1], [1, 76, 1], [2, 74, 1]],
  [[0, 76, 3]],
  [[0, 72, 1], [1, 76, 1], [2, 79, 1]],
  [[0, 84, 2], [2, 81, 1]],
  [[0, 79, 1], [1, 77, 1], [2, 74, 1]],
  [[0, 72, 3]],
];
const CH = { C: [48, 55, 64], Am: [45, 52, 60], F: [41, 53, 57], G: [43, 50, 59], Em: [40, 52, 59] };
const PROG = ['C', 'Am', 'F', 'G', 'C', 'Am', 'F', 'C'];
const chordOf = (b, T0) => {
  // under the cloud the harmony goes a little gray
  if (T0 >= STORY.cloudIn[0] && T0 < STORY.slip) return CH[b % 2 ? 'Em' : 'Am'];
  return CH[PROG[b % 8]];
};
export const chordAt = (T) => { const b = Math.max(0, Math.floor(T / BAR)); return chordOf(b, b * BAR); };
const MEL0 = Math.ceil(STORY.blush[0] / BAR);

function barNotes(b, sleepy) {
  const t0 = b * BAR;
  const out = [];
  if (b < 1) return out;
  const c = chordOf(b, t0);
  // hushed while she waits beside the runt
  const hush = t0 >= STORY.notice - 0.5 && t0 < STORY.runtOpen[0];
  {
    const vel = hush ? 0.1 : sleepy ? 0.16 : t0 < STORY.shine[0] ? 0.17 : 0.22;
    const arp = [c[0], c[1] + 12, c[2], c[1] + 12, c[2], c[1] + 12];
    arp.forEach((m, i) => out.push({ t: t0 + i * BEAT * 0.5, v: 'piano', n: [m], vel: i === 0 ? vel * 1.25 : vel, dur: BEAT * 1.4, pan: i % 2 ? 0.15 : -0.15 }));
  }
  if (b >= MEL0 && !sleepy && Math.floor((b - MEL0) / 8) % 2 === 0) {
    for (const [beat, m, len] of TUNE[(b - MEL0) % 8]) out.push({ t: t0 + beat * BEAT, v: 'box', n: [m + 12], vel: 0.42, dur: len * BEAT, pan: 0.05 });
  }
  return out;
}

export function buildCues(app) {
  const S = STORY;
  const cues = [];
  const add = (t, v, n, vel, pan, dur) => cues.push({ t, v, n, vel, pan: pan || 0, dur: dur || 2 });
  add(S.peek[0] + 0.5, 'celesta', [79], 0.4);
  add(S.blink[0], 'box', [91], 0.18);
  add(S.blink[1], 'box', [91], 0.18);
  add(S.lookL, 'harp', [74], 0.25, -0.4);
  add(S.lookR, 'harp', [76], 0.25, 0.4);
  [67, 72, 76, 79].forEach((m, i) => add(S.hop + 0.25 + i * 0.06, 'harp', [m], 0.4));
  add(S.hopLand, 'piano', [55, 60], 0.3, 0, 1.5);
  [84, 79, 76, 72].forEach((m, i) => add(S.yawn[0] + 0.15 + i * 0.24, 'celesta', [m], 0.3));
  [60, 64, 67, 72, 76].forEach((m, i) => add(S.rise[0] + i * BEAT * 0.5, 'harp', [m], 0.32, -0.3 + i * 0.15));
  // the cloud: two low, heavy notes
  add(S.cloudIn[0] + 0.3, 'piano', [45, 57], 0.32, 0.4, 3);
  add(S.cloudIn[0] + 1.4, 'piano', [44, 56], 0.26, 0.4, 3);
  add(S.pout[0] + 0.5, 'box', [74], 0.3);
  add(S.pout[0] + 0.7, 'box', [71], 0.3);
  // she wriggles free: a scrunch, a pop, and up
  add(S.slip - 0.2, 'box', [79], 0.2, -0.3);
  add(S.slip - 0.05, 'box', [81], 0.2, -0.3);
  add(S.slip + 0.12, 'box', [96], 0.42, -0.3);
  [72, 76, 79, 84, 88].forEach((m, i) => add(S.slip + 0.25 + i * 0.07, 'harp', [m], 0.3, -0.4));
  add(S.shine[0], 'strings', [48, 55, 64, 67], 0.55, 0, 5);
  [60, 64, 67, 72, 76, 79, 84, 88, 91, 96].forEach((m, i) => add(S.rainbow[0] + i * 0.11, 'harp', [m], 0.26, -0.6 + i * 0.12));
  const pent = [72, 74, 76, 79, 81, 84, 86, 88];
  for (const f of app.field.flowers) {
    if (f.runt) continue;
    add(wakeStartOf(f, app.field) + 0.7, 'box', [pent[f.order % pent.length]], 0.26, (f.x / app.L.W - 0.5) * 1.2);
  }
  // the runt: she notices, floats down, sits, and waits
  add(S.notice + 0.1, 'celesta', [76], 0.3);
  [79, 76, 72].forEach((m, i) => add(S.down[0] + i * 0.4, 'harp', [m], 0.28));
  add(S.down[0] + S.down[1], 'piano', [48, 55], 0.22, 0, 2.5);
  add(S.stir + 0.1, 'celesta', [79], 0.2);
  add(S.stir + 0.5, 'box', [88], 0.2);
  [67, 72, 76].forEach((m, i) => add(S.runtLift[0] + 0.3 + i * 0.4, 'harp', [m], 0.2));
  [72, 76, 79, 84].forEach((m, i) => add(S.runtOpen[0] + i * 0.07, 'celesta', [m], 0.42));
  add(S.runtOpen[0] + 0.3, 'box', [96], 0.3);
  add(S.runtOpen[0] + 0.2, 'strings', [53, 57, 60, 64], 0.4, 0, 3);
  [67, 72, 76, 79, 84].forEach((m, i) => add(S.up[0] + i * BEAT * 0.5, 'harp', [m], 0.3, -0.3 + i * 0.15));
  add(S.blush[0] + 0.75, 'box', [88, 91], 0.32);
  [84, 88].forEach((m, i) => add(S.words[0] + i * 0.3, 'celesta', [m], 0.32));
  // the bow rolls out from the middle
  [84, 88, 91, 96].forEach((m, i) => { add(S.nod + 0.1 + i * 0.16, 'box', [m], 0.22, -0.2 - i * 0.12); add(S.nod + 0.1 + i * 0.16, 'box', [m], 0.22, 0.2 + i * 0.12); });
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

export function makeMusic() { return { syn: null, on: false, offset: 0, schedTo: 0, notes: 0, resync: true }; }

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

export function updateMusic(app, T, playing, sleepy) {
  const m = app.music;
  if (!m.on || !m.syn || !playing) { m.resync = true; return; }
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
  m.schedTo = to;
}

// Little sounds for touches, from the chord that is playing.
export function touchSound(app, T, kind, x) {
  const m = app.music;
  if (!m.on || !m.syn) return;
  const t = m.syn.ctx.currentTime + 0.01;
  const c = chordAt(T);
  const pan = (x / app.L.W - 0.5) * 1.2;
  if (kind === 'flower') musicBox(m.syn, t, c[1 + Math.floor(Math.random() * 2)] + 24, 0.32, pan, 0);
  else if (kind === 'sun') [88, 91, 96].forEach((n, i) => musicBox(m.syn, t + i * 0.08, n, 0.26, pan, 0));
  else if (kind === 'cloud') [79, 84, 76, 88, 81, 86].forEach((n, i) => harp(m.syn, t + 0.3 + i * 0.2, n, 0.2, pan));
  else if (kind === 'drag') harp(m.syn, t, c[Math.floor(Math.random() * 3)] + 24, 0.16, pan);
  else if (kind === 'peek') celesta(m.syn, t, 84, 0.22, pan);
  else if (kind === 'star') [96, 93, 91, 88, 84, 81, 79].forEach((n, i) => harp(m.syn, t + i * 0.07, n, 0.18 - i * 0.012, pan + (i / 7) * (x < app.L.W / 2 ? 0.5 : -0.5)));
  else harp(m.syn, t, c[Math.floor(Math.random() * 3)] + 24, 0.22, pan);
  m.notes++;
}
