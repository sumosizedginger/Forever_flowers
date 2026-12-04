// The snow globe. Every number that shapes the story lives here.
// Units: the globe's radius is 1. x grows right, y grows down, the globe's
// center is (0, 0) and the mantel top is at y = MANTEL.

// The story, seconds from the start. 72 bpm in 3/4, so a bar is 2.5s.
export const STORY = {
  bpm: 72, beatsPerBar: 3,
  fadeIn: 1.6,
  watch: [1.0, 3.4],        // the cat stares at the globe, tail going
  wiggle: [2.7, 3.35],      // the butt wiggle before the swat
  swat: 3.4,                // paw up; it hits the glass at swat + 0.22
  zoomIn: [4.3, 2.3],       // the camera drifts into the globe
  nose: 6.7,                // the bunny hops up and gives the snowman its carrot nose
  steal: 8.4,               // the heist, local time 0 of the gag
  zoomOut: [23.6, 2.5],     // after a held snuggle, back out to the whole mantel
  lights: [26.2, 1.4],      // once it's all in view, the tree lights come on one by one
  mistletoe: 27.5,          // a little sparkle up top
  breath: [27.9, 0.9],      // fog breathes onto the glass
  write: [28.8, 2.6],       // and a finger writes her name in it
  live: 31.8,
};

// The heist, seconds after it starts. The same gag replays when the cat is tapped.
export const GAG = {
  look: 0.0, away: 0.65, back: 1.35, crouch: 1.9, hop: 2.1, grab: 2.4, land: 2.85,
  munch: [2.85, 2.1],
  sad: 2.55,                // the snowman notices
  wake: 3.8, sitUp: 4.3, sigh: 4.85,
  toGift: [5.2, 1.4], open: 6.7, lift: 7.3,
  toSnowman: [7.75, 1.35], place: 9.1, happy: 9.35,
  guilty: 9.6,              // the bunny knows what it did
  turn: 10.0, soften: 10.4, // the bear sees it, and softens
  toBunny: [10.6, 0.7],     // steps over
  pat: [11.4, 1.5], forgiven: 12.9,
  snuggle: [13.3, 0.6], end: 14.2,
};

export const MANTEL = 1.02;

// Where everyone stands, in globe units (feet).
export const SPOTS = {
  tree: { x: -0.52, y: 0.42, h: 0.82 },
  gifts: [{ x: -0.74, y: 0.54, w: 0.2, h: 0.15, c: 0 }, { x: -0.34, y: 0.56, w: 0.17, h: 0.13, c: 1 }, { x: -0.52, y: 0.62, w: 0.15, h: 0.11, c: 2 }],
  snowman: { x: 0.56, y: 0.5, h: 0.66 },
  bunnyNose: { x: 0.36, y: 0.57 },     // in front of the snowman, feet on the snow
  noseHop: 1.2, noseReach: 0.39,        // how high and how far over she floats to hand over the nose
  bunnyMunch: { x: 0.02, y: 0.6 },
  bunnySnug: { x: -0.08, y: 0.6 },     // on the snow beside his leg, leaning in
  bearSleep: { x: -0.1, y: 0.44 },     // asleep off to the left, so nothing sits behind her hop
  bearGift: { x: -0.04, y: 0.53 },
  bearSnow: { x: 0.1, y: 0.5 },
  bearPat: { x: 0.3, y: 0.5 },      // close enough that the paw lands on the bunny's head
  bearSit: { x: 0.22, y: 0.5 },
  bunnyH: 0.37, bearH: 0.6,
  floor: 0.47,              // where the snow floor meets the glass behind
  cat: { x: -0.95, h: 0.98 },
  teddy: { x: 1.02, h: 0.62 },
  mistletoe: { x: -0.58, y: -1.36 },
  window: { x0: -0.05, y0: -2.25, x1: 1.2, y1: -1.18 },
  windowLand: { x0: -2.55, y0: -1.45, x1: -1.65, y1: -0.45 },
};

export const CAM = {
  // the whole tableau, wide: half width and half height in globe units
  wideHalfW: 1.42, wideTop: 1.9, wideBottom: 2.15,
  inHalfW: 0.62,
  // where the close-up looks, by story time (world x of the centre)
  track: [[4.3, 0.18], [12.6, 0.18], [13.8, 0.08], [16.2, 0.08], [17.0, 0.18]], inHalfH: 0.92, inCenter: { x: 0.13, y: 0.3 },
  land: { top: 1.6, bottom: 2.3 },
  centerY: 0.47,            // where the globe center sits on a portrait screen
};

export const COLORS = {
  wall: ['#1A1018', '#2A1820', '#3A2026'],
  mantel: { top: '#7A4A32', face: '#5A3424', edge: '#9A6440', shadow: '#24140F' },
  brick: '#3E2220', hearth: '#140C0C',
  fire: { glow: '#FF9A4A', outer: '#E8622A', mid: '#FFA040', core: '#FFD27A', log: '#4A2A1A', logEnd: '#7A4A2A', ember: '#FF7A3A' },
  garland: '#2E4A30', garlandDark: '#1F3624', garlandLight: '#4A6E44', bulbs: ['#FFD27A', '#FFB36B', '#FFC857', '#F7B6DA', '#FFE08A'],
  sky: ['#1A2350', '#2A3A6E', '#4A5A8E'],
  hills: '#6E80AE', snow: '#DCE3F0', snowShade: '#A9B6D4', snowWarm: '#F0D8C4',
  glassRim: '#E8EEF8',
  base: { wood: '#6A3A24', woodDark: '#45241A', woodLight: '#8E5634', gold: '#D9A94A', goldLight: '#F2D38A' },
  bunny: { fur: '#F4E6D2', shade: '#DCC6AE', ear: '#F2AFB4', cheek: '#F59CA0', eye: '#2A1C18', nose: '#E8848E', scarf: '#B8333A', scarfDark: '#8E2329' },
  // ginger: a bright copper-orange coat, not brown
  bear: { fur: '#E08A4C', light: '#F6BC86', shade: '#B8642E', deep: '#8E4A26', muzzle: '#EC9C62', nose: '#3A2018', pad: '#8A4422', eye: '#2A1810', scarf: '#56693A', scarfDark: '#3E4E28', flake: '#F0C85A' },
  snowman: { snow: '#EAEAF0', shade: '#B9C3DA', coal: '#2B2526', carrot: '#E9822F', carrotDark: '#C2621E', leaf: '#5E8A3A', stick: '#6B4A33', stripeA: '#EFE3CF', stripeB: '#6E8DB8' },
  cat: { fur: '#6A5F58', stripe: '#433832', belly: '#CFC3B6', eye: '#E8C340', pupil: '#2A2420', nose: '#D98A8E', hat: '#B8333A', hatDark: '#8E2329', trim: '#EFE3D2', collar: '#9E2B2F', bell: '#D9A93A' },
  // a dark chocolate teddy, so it never reads as a twin of the ginger bear
  teddy: { fur: '#7A5236', shade: '#5C3C26', muzzle: '#C49A70', nose: '#2A1810', patch: '#A87E58', bow: '#B8333A' },
  tree: { a: '#2F5A3A', b: '#3E7448', dark: '#21402A', trunk: '#5A3A26', star: '#F2C85B', lights: ['#FFC857', '#FF8A6B', '#F7B6DA', '#A9D3F5', '#C9F2A0'] },
  gifts: [{ box: '#B8333A', dark: '#8E2329', ribbon: '#E8C35A' }, { box: '#3E7448', dark: '#2F5A3A', ribbon: '#EFE3CF' }, { box: '#6E8DB8', dark: '#55709A', ribbon: '#B8333A' }],
  mistletoe: { leaf: '#7A9450', leafDark: '#566E38', stem: '#6A5A30', berry: '#EDE6DC', ribbon: '#B8333A', ribbonDark: '#8E2329' },
  fog: '#DDE4EE',
  sparkle: '#FFE7A3',
};

export const SNOW = { count: 140, floaters: 26, gravity: 0.075, drag: 1.6, burst: 1.35, size: [0.005, 0.0125] };

export const LIVE = {
  sleepAfter: 50,           // seconds without a touch before everyone dozes off
  fall: 5,                  // seconds to fall asleep
  shake: 13,                // m/s^2 of change that counts as a shake
};

export const TEXT = {
  script: '"Snell Roundhand", "Savoye LET", "Apple Chancery", "Segoe Script", "Brush Script MT", cursive',
  line1: 'Merry Christmas',
};
