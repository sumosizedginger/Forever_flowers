// The music, off until she turns it on: a felt piano lullaby at 72 bpm in 3/4
// that follows the show clock, so turning sound on joins it already playing.
// The flowers play along: a music box note for every bloom of the bouquet, a
// harp run as each wave of the flood rises, strings under the flood, and a
// last chord as the closing line is written.
import { SHOW, SCORE, CAMERA } from './fav-config.js';
import { MUSIC } from './config-music.js';
import { makeSynth, piano, musicBox, harp, strings, celesta } from './synth.js';

const BEAT = 60 / SHOW.bpm;
const BAR = BEAT * SHOW.beatsPerBar;

// [beat, midi, beats] for each bar of the eight bar tune, a short-long rocking motif.
const TUNE = [
  [[0, 76, 1], [1, 79, 2]],
  [[0, 81, 1], [1, 76, 2]],
  [[0, 77, 1], [1, 81, 1], [2, 84, 1]],
  [[0, 83, 2], [2, 79, 1]],
  [[0, 76, 1], [1, 79, 2]],
  [[0, 84, 1], [1, 81, 2]],
  [[0, 77, 1], [1, 76, 1], [2, 74, 1]],
  [[0, 74, 1], [1, 72, 2]],
];
const CHORDS = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]]; // C Am F G
const chordOf = (b) => (b % 8 === 7 ? CHORDS[3] : CHORDS[b % 4]);

export const chordAt = (T) => chordOf(Math.max(0, Math.floor(T / BAR)));

// The notes of bar b, in show time.
function barNotes(b, live) {
  const t0 = b * BAR;
  const c = chordOf(b);
  const out = [];
  if (b >= 2) {
    const arp = [c[0] - 12, c[2] - 12, c[1], c[2] - 12, c[1], c[2] - 12];
    const vel = live ? 0.22 : 0.28;
    arp.forEach((m, i) => out.push({ t: t0 + i * BEAT * 0.5, voice: 'piano', notes: [m], vel: i === 0 ? vel * 1.25 : vel, dur: BEAT * 1.4, pan: i % 2 ? 0.15 : -0.15 }));
  }
  const melodyOn = b >= 3 && (!live || Math.floor((b - 3) / 8) % 2 === 0);
  if (melodyOn) {
    for (const [beat, m, len] of TUNE[(b - 3) % 8]) out.push({ t: t0 + beat * BEAT, voice: 'piano', notes: [m], vel: SCORE.melVel, dur: len * BEAT, pan: 0.05 });
  }
  return out;
}

// The show's own cues, computed once from the flowers' times.
export function buildCues(app) {
  const cues = [];
  const add = (t, voice, notes, vel, pan, dur) => cues.push({ t, voice, notes, vel, pan: pan || 0, dur: dur || 2 });
  add(SHOW.line[0], 'celesta', [79], 0.5);
  add(SHOW.line[1], 'celesta', [76], 0.45);
  [72, 76, 79, 84].forEach((m, i) => add(SHOW.name + i * 0.09, 'harp', [m], 0.55, -0.3 + i * 0.2));
  for (const f of app.bouquet) {
    const tones = chordAt(f.bloomAt);
    const m = tones[f.order % 3] + 12 * (1 + Math.floor(f.order / 3) % 2);
    add(f.bloomAt + 0.08, 'box', [Math.min(m, 88)], f.species === 'rose' ? 0.55 : 0.35, (f.hx / app.L.W - 0.5) * 1.2);
  }
  for (const wv of app.waves) {
    const c = chordAt(wv.start);
    const run = [c[0], c[1], c[2], c[0] + 12, c[1] + 12, c[2] + 12];
    run.forEach((m, i) => add(wv.start + i * 0.075, 'harp', [m], 0.4 + wv.f * 0.25, -0.6 + i * 0.24));
  }
  add(SHOW.flood, 'strings', [48, 55, 64], 0.6, 0, SHOW.closeAt - SHOW.flood);
  // the camera tips back: a slow harp climbing up into the sky
  [55, 60, 64, 67, 72, 76, 79, 84].forEach((m, i) => add(CAMERA.turn[0] + 0.3 + i * BEAT * 0.5, 'harp', [m], 0.42, -0.4 + i * 0.11));
  add(SHOW.closeAt, 'piano', [48, 60, 64, 67, 72], 0.4, 0, 4);
  [76, 79, 84].forEach((m, i) => add(SHOW.closeAt + 0.9 + i * BEAT * 0.5, 'celesta', [m], 0.5, 0.1));
  cues.sort((a, b) => a.t - b.t);
  return cues;
}

const VOICE = {
  piano: (s, t, e) => e.notes.forEach((n) => piano(s, t, n, e.vel, e.dur, e.pan)),
  box: (s, t, e) => e.notes.forEach((n) => musicBox(s, t, n, e.vel, e.pan, 0)),
  harp: (s, t, e) => e.notes.forEach((n) => harp(s, t, n, e.vel, e.pan)),
  celesta: (s, t, e) => e.notes.forEach((n) => celesta(s, t, n, e.vel, e.pan)),
  strings: (s, t, e) => strings(s, t, e.notes, e.vel, e.dur),
};

export function makeMusic() {
  const m = { syn: null, on: false, offset: 0, schedTo: 0, notes: 0, resync: true };
  return m;
}

export function setSound(app, want) {
  const m = app.music;
  m.on = want;
  if (want && !m.syn) {
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'playback';
    } catch (e) { /* not on this phone */ }
    m.syn = makeSynth();
    if (!m.syn) { m.on = false; return; }
  }
  if (!m.syn) return;
  const ctx = m.syn.ctx;
  const g = m.syn.master.gain;
  const now = ctx.currentTime;
  g.cancelScheduledValues(now);
  g.setValueAtTime(g.value, now);
  if (want) {
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    g.linearRampToValueAtTime(SCORE.gain * MUSIC.master, now + SCORE.fadeIn);
    m.resync = true;
  } else {
    g.linearRampToValueAtTime(0, now + 0.6);
  }
}

// Schedule everything that falls in the next moment of show time.
export function updateMusic(app, T, playing) {
  const m = app.music;
  if (!m.on || !m.syn || !playing) { m.resync = true; return; }
  const ctx = m.syn.ctx;
  if (m.resync) { m.offset = ctx.currentTime - T; m.schedTo = T; m.resync = false; }
  const to = T + MUSIC.lookahead;
  if (to <= m.schedTo) return;
  const from = m.schedTo;
  const live = T >= SHOW.live;
  const play = (e) => {
    if (e.t < from || e.t >= to) return;
    const at = Math.max(ctx.currentTime, e.t + m.offset + MUSIC.latency);
    VOICE[e.voice](m.syn, at, e);
    m.notes++;
  };
  for (let b = Math.floor(from / BAR); b <= Math.floor(to / BAR); b++) barNotes(b, live).forEach(play);
  for (const e of app.cues) { if (e.t >= to) break; play(e); }
  m.schedTo = to;
}

// A touch answers at once with a note of the chord that is playing.
export function tapNote(app, T, x) {
  const m = app.music;
  if (!m.on || !m.syn) return;
  const c = chordAt(T);
  const n = c[Math.floor(Math.random() * 3)] + 12;
  harp(m.syn, m.syn.ctx.currentTime + 0.01, n, 0.5, (x / app.L.W - 0.5) * 1.2);
  m.notes++;
}
