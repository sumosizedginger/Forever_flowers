// Lil Sun. Every number that shapes the story lives here.

// The story, seconds from the start. 72 bpm in 3/4, so a beat is 0.833s.
export const STORY = {
  bpm: 72, beatsPerBar: 3,
  fadeIn: 1.6,
  peek: [1.4, 1.3],          // her head rises over the hill
  blink: [2.9, 3.6],
  lookL: 4.0, lookR: 4.75, lookFront: 5.45,
  hop: 5.9,                  // squash, then up out of the hill
  hopTop: 6.45, hopLand: 7.1,
  yawn: [7.5, 1.8],
  rise: [9.6, 2.6],         // up into the sky; she is small, it barely warms
  cloudIn: [13.6, 2.2],      // the grumpy cloud drifts over her
  peekOut: 16.2,             // she leans out from behind it
  pout: [16.8, 1.6],
  boop: 18.6,                // wind up, boop
  giggle: [18.9, 1.3],
  rain: [20.0, 2.6],
  rainbow: [21.0, 2.0],
  cloudOut: [21.8, 3.2],
  shine: [22.6, 2.6],        // proud: now she really shines
  wake: [23.4, 0.34, 1.6],   // flowers wake, start, stagger, each takes
  notice: 28.6,              // one is still asleep
  down: [29.6, 1.9],         // she floats down to it
  glow: [31.7, 2.5],         // two warm heartbeats of light
  runtLift: [32.4, 2.0],
  runtOpen: [34.3, 1.1],
  hold: 35.4,                // the runt looks up at her: hold
  up: [36.6, 2.2],           // back up into the sky
  blush: [39.0, 1.2],        // every flower is looking at her
  words: [40.4, 1.6],
  live: 42.6,
  returnAt: 36.4,            // later visits join here: the field awake, the runt open
};

// At night, after the story: evening falls, her nightcap pops on, she stays up
// to play. Left alone, she yawns and sleeps on the hill.
export const NIGHT = {
  sky: 4,                    // seconds for the night sky to fade in
  capAt: 1.8,                // her cap pops on this long after
  idle: 20,                  // seconds without a touch before she goes to sleep
  fall: 6,                   // seconds from the yawn to fast asleep
};

export const SIZE = {
  sunU: 0.74,                // her body radius in U
  skyY: 0.24, skyYLand: 0.2, // where she lives in the sky (fraction of H)
  hillY: 0.6,               // top of the hill she peeks over
  groundY: 0.71,
  cloudU: 1.55,
  runtX: 0.43, runtU: 0.64,
};

export const COLORS = {
  sun: { center: '#FFE7A3', body: '#FFC94D', rim: '#F5A623', ray: '#FFC447', rayRim: '#F2A227', blushRay: '#FFB3C1', halo: '#FFD27A' },
  face: { eye: '#4A2A1A', cheek: '#FF9AA2', mouth: '#7A3A2A', tongue: '#F27C8C' },
  cap: { cap: '#B79CE8', capDark: '#9A80D6', pom: '#E4D8FA' },
  cloud: { top: '#B7C0DA', body: '#9AA6C4', under: '#8592B4', happy: '#C3CCE4', drop: '#9EC9EE' },
  dawn: { top: '#5E6A8C', mid: '#8C93AE', low: '#B9B3BE', hillBack: '#6D7891', hill: '#5D6E79', ground: '#4E5F62' },
  day: { top: '#7FB6E6', mid: '#A9D2F0', low: '#FFE3C2', hillBack: '#9BC58A', hill: '#7DB36A', ground: '#679E57' },
  night: { top: '#0D1030', mid: '#1C1C48', low: '#3A2C58', hillBack: '#1E2A40', hill: '#18283A', ground: '#121F2C' },
  moon: '#F6EBD9',
  petal: '#FFC83D', petalDeep: '#F2A81F', petalSleep: '#B8AE8A', petalSleepDeep: '#968E70',
  disc: '#6B3E1E', discRim: '#4E2C14', seed: '#8A5A2E',
  stem: '#5E9A4A', stemDark: '#3F7434', leaf: '#6FAE55', leafDark: '#4E8A3E',
  stemSleep: '#5B6E5C', leafSleep: '#66796A',
  sparkle: '#FFF1B8',
  words: '#7A4A2E', wordsNight: '#E8DCF2',
  rainbow: ['#FF9AA2', '#FFC38A', '#FFE79A', '#B5E6A3', '#9ED3F2', '#B7A7EE'],
};

export const FIELD = {
  backRow: { y: 0.755, hU: [2.9, 4.0], rU: [0.66, 0.84] },
  midRow: { y: 0.84, hU: [2.7, 3.6], rU: [0.74, 0.9] },
  frontRow: { y: 0.93, hU: [2.5, 3.5], rU: [0.82, 1.02] },
  spacingU: 1.08,
  lean: 0.46,                // how far a head turns toward her
  droop: 2.15,               // a sleeping head hangs this far over (radians)
};

export const LIVE = {
  dozeAfter: 45,             // seconds without a touch before she dozes
  grab: 1.9,                 // grab radius, in her body radius
  follow: 9,                 // how fast she follows a finger
  cloudSpeed: 0.022,         // fraction of the width per second
  sparkles: 40,
};

export const TEXT = {
  script: '"Noteworthy", "Chalkboard SE", "Bradley Hand", "Segoe Print", "Comic Sans MS", cursive',
  sizeU: 0.86, y: 0.47, yLand: 0.5, maxName: 24,
};
