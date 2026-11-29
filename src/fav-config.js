// My favorite flowers: every number that shapes the piece. Sizes are head
// radii for the 3D models and flower units U (min of W/9, H/12) for the scene;
// times are seconds from load; colors hex, nothing above 95% lightness.

// ---- the words ----
export const WORDS = {
  open: ['These are my favorite flowers.', 'I thought I would share them with you,'],
  close: 'I hope you enjoyed the show.',
  maxName: 32,
  color: '#F4E7DA', glow: '#FFB8CF', glowAlpha: 0.42, nameColor: '#FFE3C2',
  serif: '"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Baskerville, Georgia, serif',
  script: '"Snell Roundhand", "Savoye LET", "Apple Chancery", "Segoe Script", "Lucida Handwriting", "Dancing Script", cursive',
  sizeU: 0.42, nameSizeU: 0.95, maxWidth: 0.88, lineGap: 1.5, nameGap: 1.35, topAt: 0.15, topLand: 0.12,
  closeSizeU: 0.62, writeSpeed: 15, feather: 0.12, spark: 0.5, glowScale: 6,
};

// ---- the show, seconds from load ----
export const SHOW = {
  fadeIn: 1.6,
  line: [1.4, 4.0], lineDur: [2.2, 2.6], name: 6.9, nameDur: 1.6,
  bouquet: 7.4,               // the first stems
  hush: [19.4, 20.4],         // the field holds still before the flood
  flood: 20.4,                // the first wave of the flood
  wavePeriod: 2.55, waveSpread: 2.6, grow: 1.1, open: 1.5,
  closeAt: 44.6, closeDur: 2.8,
  live: 48,
  gust: [17.7, 1.0, 1.3, 0.055], // start, travel time across the field, bow time, bow as a share of stem length
  first: { stemAt: 1.0, grow: 5.6, bloomAt: 6.6, open: 2.6, rU: 0.86, y: 0.5 }, // the one rose that grows while the words are written
  bpm: 72, beatsPerBar: 3,
};

// ---- the bouquet: the first field, live and swaying ----
// band: head height range as a fraction of H. at: when this section blooms. gap: stagger.
export const BOUQUET = {
  span: 0.86, spanLand: 0.62, baseSpread: 0.75, ground: 0.92,
  sections: [
    { species: 'cosmos', n: 7, band: [0.4, 0.55], rU: [0.5, 0.6], grow: 2.2, at: 9.0, gap: 0.21, start: 7.4, stemGap: 0.14 },
    { species: 'tulip', n: 6, band: [0.52, 0.7], rU: [0.52, 0.6], grow: 2.0, at: 10.4, gap: 0.42, start: 7.9, stemGap: 0.2 },
    { species: 'daffodil', n: 6, band: [0.58, 0.76], rU: [0.52, 0.6], grow: 2.0, at: 12.5, gap: 0.42, start: 8.4, stemGap: 0.2 },
    { species: 'rose', n: 12, band: [0.42, 0.68], rU: [0.66, 0.76], grow: 2.4, at: 14.6, gap: 0.4167, start: 8.0, stemGap: 0.16 },
    { species: 'daisy', n: 10, band: [0.7, 0.85], rU: [0.42, 0.5], grow: 1.6, at: 17.2, gap: 0.14, start: 9.2, stemGap: 0.1 },
  ],
  open: 2.2, minGap: 1.35, tries: 40,
  sway: { hz: [0.2, 0.36], amp: [0.012, 0.022], phaseX: 0.004 },
  tilt: 0.12, size: 0.08,
};

// ---- the flood: waves that come closer and closer until nothing else is left ----
// f runs 0 to 1 across the waves; r is the head radius in U.
export const FLOOD = {
  waves: 9,
  r: [0.55, 2.45], rPow: 1.35,
  top: [0.5, -0.12], bottom: [1.02, 1.15], topPow: 0.8,
  cell: 1.42, jitter: 0.42,
  clearing: { from: 0.6, rx: 0.42, ry: 0.13, y: 0.5, keep: 0, stemsFrom: 0.85 },
  mix: { rose: 0.27, tulip: 0.19, daffodil: 0.17, cosmos: 0.19, daisy: 0.18 },
  leafChance: [0.5, 0.9], leafU: [0.7, 1.4],
  dark: [0, 0.32],            // closer waves sit a little deeper in shadow
  fronds: [8, 18],            // foliage sprays per wave that rise with it
  frondU: [1.6, 4.2],
  stemW: 0.042, rot: 0.35, flip: 0.5, size: 0.14,
};

// ---- the camera: it sinks toward her name through the flood, then tips back ----
// so she ends up lying in the flowers looking up at the sky.
export const CAMERA = {
  push: [20.4, 41.2], zoom: 0.14,          // slow push in toward the words while the flood rises
  turn: [40.8, 44.2],                        // the tilt up to the sky
  fieldDrop: 1.15, skyDrop: 0.55, lensDrop: 1.7, // how far each depth slides down the screen during the tilt, in H
  lookFrom: 1.3, lookRise: 0.08,            // the sky above arrives a little large and from above, then settles (the zoom always covers the rise)
};

// ---- depth of field: the flood falls out of focus behind its front ----
export const DEPTH = {
  blur: 2.4,        // each wave that passes blurs everything behind it once more (downscale factor)
  settle: 1.3,      // seconds for a wave to slip out of focus
  lens: { n: 8, from: 31.5, gap: 1.05, rU: [2.1, 3.4], rise: 2.6, dark: 0.22, alpha: 0.92, px: 30 },
  keep: { padU: 0.55, rx: 0.6, ry: 0.85 }, // the clear sky kept around her name
};

// ---- the last shot: lying in the flowers, looking up ----
export const LOOK = {
  win: { y: 0.5, rx: 0.37, ry: 0.2, rxLand: 0.27, ryLand: 0.3 }, // the window of sky, as a share of W and H
  back: { cell: 0.72, rU: [0.62, 1.0], rho: [0.98, 1.75], dark: 0.4 },
  front: { cell: 1.15, rU: [1.15, 2.3], rho: [1.55, 3.4], dark: 0.18 },
  stemW: [0.05, 0.2], leafChance: 0.35,
  mix: { rose: 0.36, cosmos: 0.34, daisy: 0.3 }, // seen from below, only the flowers that face her read well
  moon: { x: 0.16, y: -0.42, rU: 0.3 },     // in window radii from its center
  breathe: { hz: 0.09, back: 0.01, front: 0.016, scale: 0.008 },
};

// ---- head templates for the flood: a few renders shared by many flowers ----
export const TEMPLATE = {
  variants: { rose: 6, tulip: 5, daffodil: 4, cosmos: 5, daisy: 4 },
  opens: [0.4, 0.72, 1], rPx: 58, budget: 6,
};

// ---- colors ----
export const COLORS = {
  roses: { crimson: '#B3122E', crimson2: '#A30F2A', crimson3: '#C21A38', blush: '#F29BB2', coral: '#FF8A6B', lavender: '#B79CE8', peach: '#F7C39B', ivory: '#EFD9C8' },
  dozen: ['crimson', 'crimson2', 'crimson3'],
  floodRoses: ['crimson', 'crimson2', 'blush', 'coral', 'lavender', 'peach', 'ivory'],
  tulips: ['#C82648', '#E8739A', '#8E3A92', '#F0873A', '#F2C64B', '#E5A2C9'],
  sky: { zenith: '#07061A', mid: '#16103A', low: '#3A1A4A', horizon: '#7A2F5C' },
  hills: '#1A1230', ground: '#0C0814', grass: ['#0F1A1C', '#16302A'],
  stem: '#2F5E34', stemRim: '#7E9F86',
  moon: '#E9D8C8', moonHalo: '#F3D2DE',
  scrim: '#07061A',
  petals: ['#F29BB2', '#E86A92', '#FFE3EC', '#B3122E', '#F2C64B'],
  firefly: '#FFE08A',
};

// ---- the 3D tulip ----
export const TULIP3D = {
  outer: { turn: 0, ring: 0.08, z: 0, len: 1.22, wid: 0.58, open: [0.04, 0.5], curl: -0.2, cup: [1.35, 1.0] },
  inner: { turn: Math.PI / 3, ring: 0.06, z: 0.02, len: 1.12, wid: 0.56, open: [0.0, 0.3], curl: -0.12, cup: [1.45, 1.1] },
  shape: { base: 0.42, peak: 0.6, rise: 0.8, blunt: 0.75, tipW: 0 },
  curlPow: 2.2, budLen: 0.8, delay: 0.2, strips: 3, ao: 0.72, contact: 0.14, veins: 0.12,
  jitter: { az: 0.08, len: 0.05, open: 0.06 },
  hip: { z: -0.04, rad: 0.11, bias: -1 },
  shade: { deep: 0.4, edge: 0.22, edgeTo: '#FFF1E4', base: 0.15, baseTo: '#E8C860', baseMix: 0.28 },
  pose: { pitch: [0.38, 0.75], yaw: [-0.6, 0.6] },
};

// ---- the 3D daffodil ----
export const DAFFODIL3D = {
  tepals: {
    ring: 0.08, lift: 0.015, len: 0.82, innerLen: 0.93, wid: 0.3, budLen: 0.55, open: [0.25, 1.42], curl: 0.12, cup: [0.4, 0.15],
    shape: { base: 0.32, peak: 0.5, rise: 0.8, blunt: 0.62, tipW: 0 }, strips: 2, ao: 0.78, contact: 0.12, veins: 0.1, delay: 0.25,
  },
  corona: {
    n: 12, ring: 0.1, z: 0.03, len: 0.78, wid: 0.09, budLen: 0.45, open: [0.02, 0.16], curl: 1.0, curlPow: 5, cup: [0.5, 0.3],
    shape: { base: 0.85, peak: 0.85, rise: 0.8, blunt: 0.3, tipW: 1 }, teeth: 2, teethDepth: 0.07, strips: 2, ao: 0.6, contact: 0.1, delay: 0.3, bias: 0.04,
  },
  colors: [
    { tepal: '#F4DC72', corona: '#F2A93B', lip: '#FFCF7A' },
    { tepal: '#F7E7A8', corona: '#F2C44A', lip: '#FFE08A' },
    { tepal: '#F3E8D2', corona: '#EE9A44', lip: '#FFC98A' },
    { tepal: '#F6D85C', corona: '#F0C040', lip: '#FFE27A' },
  ],
  tepalDeep: 0.3, tepalEdge: 0.25, coronaDeep: 0.35, edgeTo: '#FFF6DE',
  jitter: { az: 0.05, len: 0.06, open: 0.08 }, delay: 0.25,
  hip: { z: -0.2, rad: 0.1, bias: -1 },
  stamens: { n: 6, len: 0.3, spread: 0.18, dot: 0.04 },
  pose: { pitch: [0.85, 1.3], yaw: [-0.7, 0.7] },
};

// ---- the music ----
export const SCORE = {
  chords: [[48, 55, 64], [45, 52, 60], [41, 48, 57], [43, 50, 59]], // C, Am, F, G (root, fifth, third above)
  melody: [76, 74, 72, 74, 76, 76, 76, 74, 74, 76, 79, 79, 76, 74, 72, 74, 76, 76, 76, 74, 74, 76, 74, 72],
  bloom: [72, 74, 76, 79, 81, 84, 86, 88],
  gain: 0.85, fadeIn: 2.5, accVel: 0.32, melVel: 0.42, bloomVel: 0.3,
};

// ---- after the show ----
export const LIVE = {
  tapR: [0.9, 1.5], petals: 28, petalFall: [0.3, 0.55], fireflies: 16,
};
