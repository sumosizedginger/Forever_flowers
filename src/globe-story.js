// What everyone is doing at any moment, as a pure function of time: the story
// from the start, and the heist that replays whenever the cat is tapped.
// There is one carrot prop. r.carrot says who has it: in the bunny's paws, in
// the present, in the bear's paw, flying the last inch onto the snowman's face.
import { STORY, GAG, SPOTS } from './globe-config.js';
import { clamp01, lerp, smooth, easeInOutSine, easeOutBack, easeOutCubic } from './util.js';

const seg = (t, a, d) => clamp01((t - a) / d);
const hopArc = (u) => Math.sin(clamp01(u) * Math.PI);
// a hop that rises, hangs a moment at the top (a cartoon float), and drops
function floatHop(t, rise, hang, fall) {
  if (t <= 0) return 0;
  if (t < rise) return easeOutCubic(t / rise);
  if (t < rise + hang) return 1 + Math.sin(((t - rise) / hang) * Math.PI) * 0.03;
  return 1 - easeInOutSine((t - rise - hang) / fall);
}

// The cat's little routine: watch, wiggle, swat, and hold the paw on the glass a beat.
export function catSwat(c, wiggleAt, swatAt) {
  const wig = c >= wiggleAt && c < swatAt ? smooth((c - wiggleAt) / 0.2) : 0;
  const up = seg(c, swatAt, 0.22), back = seg(c, swatAt + 0.62, 0.4);
  const paw = up * (1 - back);
  return { wiggle: wig, paw, eyes: wig > 0 || paw > 0.1 ? 'wide' : 'open', look: 1 };
}

// The heist. g is seconds since it began. fromSleep: the bear starts asleep.
export function gagAt(g, fromSleep) {
  const N = SPOTS.bunnyNose, M = SPOTS.bunnyMunch, Sn = SPOTS.bunnySnug;
  const b = { x: N.x, y: N.y, hop: 0, sq: 1, tilt: 0, face: 0.6, lx: 0, ly: 0, eyes: 'open', droop: 0, cheeks: 0, carrot: 'none', eat: 0, chew: 0, blush: 0 };
  const start = fromSleep ? SPOTS.bearSleep : SPOTS.bearSit;
  const bear = { mode: fromSleep ? 'sleep' : 'sit', x: start.x, y: start.y, eyes: 'closed', face: fromSleep ? 0 : -0.2, lx: 0, armL: 0.25, armR: 0.25, walk: 0, mouth: 'smile', lift: 0, rise: 1, nod: 0 };
  const snow = { nose: true, mood: 'neutral', wob: 0 };
  let carrot = { mode: 'none' };
  // the look, the look away, the look back
  if (g < GAG.away) { b.lx = 0.9; b.ly = -0.8; b.face = 0.6; }
  // a sneaky glance at the sleeping bear: is anyone watching?
  else if (g < GAG.back) { b.lx = -1; b.ly = 0.2; b.face = -0.5; b.droop = -0.2; b.tilt = -0.06 + Math.sin((g - GAG.away) * 10) * 0.03; }
  else if (g < GAG.hop) { b.lx = 0.9; b.ly = -0.9; b.face = 0.7; b.droop = -0.15; b.sq = g > GAG.crouch ? 0.82 : 1; }
  // up to the nose tip, one bite, down
  if (g >= GAG.hop && g < GAG.land) {
    const u = (g - GAG.hop) / (GAG.land - GAG.hop);
    b.hop = hopArc(u) * 1.0; b.sq = u < 0.15 ? 1.15 : 1; b.face = 0.8; b.lx = 0.9; b.ly = -0.6;
    b.x = N.x + hopArc(u) * 0.03;
    b.eyes = g > GAG.grab ? 'happy' : 'open';
    if (g > GAG.grab) b.carrot = 'mouth';
  }
  if (g >= GAG.grab) snow.nose = false;
  // munching, scooting back to the middle
  if (g >= GAG.land) {
    const u = easeInOutSine(seg(g, GAG.land, 0.7));
    b.x = lerp(N.x, M.x, u); b.y = lerp(N.y, M.y, u);
    b.hop = hopArc(seg(g, GAG.land, 0.35)) * 0.18 + hopArc(seg(g, GAG.land + 0.35, 0.35)) * 0.18;
    b.face = 0.2;
  }
  const mEnd = GAG.munch[0] + GAG.munch[1];
  if (g >= GAG.land && g < mEnd + 0.6) {
    b.carrot = g < mEnd ? 'mouth' : 'none';
    b.eat = seg(g, GAG.munch[0], GAG.munch[1]);
    b.cheeks = g < mEnd ? smooth(seg(g, GAG.land, 0.3)) : 1 - smooth(seg(g, mEnd, 0.6));
    b.chew = g * 3.2;
    b.eyes = 'happy';
    b.sq = 1 + Math.sin(g * 20) * 0.025;
  }
  // the snowman: a gasp, then a sad face
  if (g >= GAG.sad && g < GAG.happy) { snow.mood = g < GAG.sad + 0.35 ? 'shock' : 'sad'; snow.wob = g < GAG.sad + 0.4 ? 1 - seg(g, GAG.sad, 0.4) : 0; }
  // the bear wakes: eyes, then the head comes up, then he heaves himself up to sit
  if (fromSleep) {
    if (g >= GAG.wake) { bear.eyes = 'open'; bear.lift = smooth(seg(g, GAG.wake + 0.1, 0.4)); }
    if (g >= GAG.sitUp) { bear.mode = 'sit'; bear.rise = easeOutBack(seg(g, GAG.sitUp, 0.55), 1.2); }
  }
  if (!fromSleep && g >= GAG.wake) bear.eyes = 'open';
  if (g >= GAG.wake) { bear.lx = 0.6; bear.face = g >= GAG.sitUp ? 0.3 : 0; }
  if (g >= GAG.sigh && g < GAG.toGift[0]) { bear.mouth = 'sigh'; bear.eyes = 'half'; bear.face = Math.sin((g - GAG.sigh) * 9) * 0.25; }
  // to the presents
  if (g >= GAG.toGift[0]) {
    const u = seg(g, GAG.toGift[0], GAG.toGift[1]);
    bear.mode = u < 1 ? 'stand' : 'sit';
    bear.x = lerp(start.x, SPOTS.bearGift.x, easeInOutSine(u)); bear.y = lerp(start.y, SPOTS.bearGift.y, easeInOutSine(u));
    bear.walk = u * 6; bear.face = -0.8; bear.lx = -0.8; bear.eyes = 'open'; bear.mouth = 'smile';
  }
  // the lid comes off, the carrot rises out of the box, his paw comes down and takes it
  let giftOpen = 0;
  if (g >= GAG.open) {
    bear.mode = 'stand'; bear.walk = 0; bear.nod = 0.25;
    giftOpen = smooth(seg(g, GAG.open, 0.45));
    bear.armL = lerp(0.25, 0.5, smooth(seg(g, GAG.open - 0.3, 0.4)));
    carrot = { mode: 'box', u: easeOutBack(seg(g, GAG.open + 0.15, 0.45), 1.3) };
  }
  if (g >= GAG.lift) {
    const u = smooth(seg(g, GAG.lift, 0.35));
    bear.armL = lerp(0.5, 1.25, u); bear.eyes = 'happy'; bear.nod = 0.25 * (1 - u);
    carrot = { mode: 'bear', side: 0, ang: lerp(-Math.PI / 2, -Math.PI, u) };
  }
  // he turns, passes it to his other paw, and takes it over
  if (g >= GAG.toSnowman[0]) {
    const u = seg(g, GAG.toSnowman[0], GAG.toSnowman[1]);
    const sw = smooth(seg(g, GAG.toSnowman[0], 0.35));
    bear.x = lerp(SPOTS.bearGift.x, SPOTS.bearSnow.x, easeInOutSine(u)); bear.y = lerp(SPOTS.bearGift.y, SPOTS.bearSnow.y, easeInOutSine(u));
    bear.walk = u * 7; bear.face = lerp(-0.8, 0.8, sw); bear.lx = 0.8; bear.eyes = 'open';
    bear.armL = lerp(1.25, 0.25, sw); bear.armR = lerp(0.25, 1.6, sw); bear.reachR = lerp(1, 0.8, sw);
    carrot = { mode: 'bear', side: sw, ang: Math.PI };
  }
  // the last inch: the carrot slides off his paw onto the face, a beat of contact, he lets go
  if (g >= GAG.place - 0.35) {
    const u = smooth(seg(g, GAG.place - 0.35, 0.35));
    // he presses it on, holds it there a beat so it sticks, then lets go and lowers his paw
    const off = smooth(seg(g, GAG.place + 0.45, 0.45));
    bear.walk = 0; bear.armR = 1.6 + u * 0.04 - off * 1.35; bear.reachR = 0.8 + u * 0.04 + off * 0.16;
    if (g < GAG.place) carrot = { mode: 'flight', from: 'bear', u, ang: Math.PI };
    else { carrot = { mode: 'none' }; snow.nose = true; }
  }
  if (g >= GAG.happy) { snow.mood = g < GAG.pat[0] + GAG.pat[1] ? 'happy' : 'neutral'; snow.wob = g < GAG.happy + 0.5 ? 0.6 * (1 - seg(g, GAG.happy, 0.5)) : 0; }
  // the bunny knows what it did
  if (g >= GAG.guilty && g < GAG.pat[0] + 0.5) {
    b.eyes = 'guilty'; b.droop = smooth(seg(g, GAG.guilty, 0.4)); b.lx = -0.9; b.ly = 0.5; b.face = -0.3; b.blush = 1;
    // as the bear comes over, a small sorry look up at him
    if (g >= GAG.toBunny[0]) { b.lx = 0.7; b.ly = -0.5; b.face = 0.3; }
  }
  // the bear turns, sees the guilty bunny, and softens
  if (g >= GAG.turn) { bear.face = -0.8; bear.lx = -0.9; bear.eyes = 'open'; bear.armR = 0.25; }
  if (g >= GAG.soften) { bear.eyes = 'half'; bear.mouth = 'smile'; }
  if (g >= GAG.toBunny[0]) {
    const u = seg(g, GAG.toBunny[0], GAG.toBunny[1]);
    bear.x = lerp(SPOTS.bearSnow.x, SPOTS.bearPat.x, easeInOutSine(u)); bear.y = lerp(SPOTS.bearSnow.y, SPOTS.bearPat.y, easeInOutSine(u));
    bear.mode = 'stand'; bear.walk = u * 4; bear.armL = lerp(0.25, 0.6, seg(g, GAG.toBunny[0] + 0.4, 0.4));
    bear.patting = true; bear.nod = 0.16 * smooth(u);
  }
  // pat pat pat: the paw lands softly, her ears fold flat under it
  if (g >= GAG.pat[0] && g < GAG.pat[0] + GAG.pat[1]) {
    const u = (g - GAG.pat[0]) / GAG.pat[1];
    const pat = Math.max(0, Math.sin(u * Math.PI * 3));
    bear.armL = 0.6 - pat * 0.36; bear.eyes = 'happy'; bear.patting = true; bear.walk = 0; bear.nod = 0.16 + pat * 0.05; bear.face = -0.45;
    b.sq = 1 - pat * 0.08; b.droop = 1; b.blush = 1; b.face = 0.4;
    if (u > 0.35) { b.eyes = 'closed'; b.ly = 0; }
  }
  // forgiven: he sits down beside her; she hops over and leans into him, his arm comes round
  if (g >= GAG.forgiven) {
    const u = easeInOutSine(seg(g, GAG.forgiven, 0.6));
    bear.x = lerp(SPOTS.bearPat.x, SPOTS.bearSit.x, u); bear.y = lerp(SPOTS.bearPat.y, SPOTS.bearSit.y, u); bear.nod = 0.16 * (1 - u) + 0.12;
    bear.patting = false; bear.armL = lerp(0.6, 0.25, seg(g, GAG.forgiven, 0.3)); bear.mode = 'sit'; bear.eyes = 'happy';
    b.eyes = 'happy'; b.droop = 0.6 * (1 - seg(g, GAG.forgiven, 0.4)); b.face = 0.5;
  }
  if (g >= GAG.snuggle[0]) {
    const u = seg(g, GAG.snuggle[0], GAG.snuggle[1]);
    b.x = lerp(M.x, Sn.x, easeInOutSine(u)); b.y = lerp(M.y, Sn.y, easeInOutSine(u)); b.hop = hopArc(u) * 0.1; b.face = 0.6;
    const hug = smooth(seg(g, GAG.snuggle[0] + GAG.snuggle[1] - 0.1, 0.5));
    bear.hug = hug; bear.face = lerp(-0.2, -0.45, hug); bear.nod = 0.15 + hug * 0.15;
    if (u >= 1) { b.eyes = 'closed'; b.tilt = 0.16 * hug; b.blush = 0.7; b.face = 0.35; b.cheeks = 0.15 * hug; bear.eyes = 'happy'; }
  }
  return { bunny: b, bear, snowman: snow, giftOpen: Math.max(0, giftOpen - smooth(seg(g, GAG.toSnowman[0] + 0.4, 0.6))), carrot };
}

// After everything: snuggled together, breathing.
export function restingPose(t) {
  const r = gagAt(GAG.end + 5, false);
  r.bunny.ly = 0; r.bunny.sq = 1 + Math.sin(t * 1.4) * 0.015;
  r.giftOpen = 0;
  return r;
}

// The story before the heist: the bunny gives the snowman its carrot nose.
export function openingAt(T) {
  const r = gagAt(0, true);
  const b = r.bunny;
  const t = T - STORY.nose;
  r.snowman.nose = t >= 0.62;
  b.lx = 0.8; b.ly = -0.7; b.face = 0.6; b.eyes = 'open';
  if (t < 0.62) { b.carrot = 'hold'; r.carrot = { mode: 'bunny' }; }
  b.tilt = Math.sin(T * 2.1) * 0.03 * (t < 0 ? 1 : 0);
  if (t >= 0) {
    // up beside the face, the carrot held out in front; a beat of contact; down
    const h = floatHop(t, 0.32, 0.5, 0.32);
    b.hop = h * SPOTS.noseHop; b.x = lerp(SPOTS.bunnyNose.x, SPOTS.noseReach, Math.min(1, h)); b.sq = t < 0.08 ? 0.85 : 1;
    if (t >= 0.36 && t < 0.62) r.carrot = { mode: 'flight', from: 'bunny', u: smooth((t - 0.36) / 0.2), ang: Math.PI };
  }
  if (t >= 0.62 + 0.25) {
    // proud: happy eyes, a bounce, a blush
    b.eyes = 'happy'; b.blush = 0.8; b.lx = 0; b.ly = 0;
    b.hop = Math.max(b.hop, hopArc(seg(t, 1.25, 0.3)) * 0.2 + hopArc(seg(t, 1.6, 0.3)) * 0.15);
    r.snowman.mood = 'happy';
  }
  if (t >= 0.62 && t < 1.1) r.snowman.wob = 0.5;
  // he lowers his near twig arm so she has room to float up beside his face
  r.snowman.armDown = Math.sin(clamp01((t + 0.45) / 1.5) * Math.PI);
  return r;
}
