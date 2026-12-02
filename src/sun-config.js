// Lil Sun. Every number that shapes the story lives here.

// The story, seconds from the start. 72 bpm in 3/4, so a beat is 0.833s.
export const STORY = {
  bpm: 72, beatsPerBar: 3,
  fadeIn: 1.2,
  peek: [0.5, 1.1],          // her head rises over the hill
  blink: [1.9, 2.4],
  lookL: 2.7, lookR: 3.2, lookFront: 3.7,
  hop: 4.0,                  // squash, then up out of the hill
  hopTop: 4.45, hopLand: 5.0,
  yawn: [5.3, 1.1],
  rise: [6.4, 2.0],          // up into the sky; she is small, it barely warms
  cloudIn: [8.9, 1.8],       // a grumpy cloud crowds in on her
  peekOut: 11.0,             // squeezed against its edge
  pout: [11.4, 1.2],
  slip: 12.8,                // she wriggles free on her own
  shine: [13.4, 2.4],        // and shines; nobody had to rescue her
  cloudOut: [13.8, 2.8],     // it shrinks off the way it came and never comes back
  glide: [15.4, 1.6],        // she floats back to the middle of her sky
  rainbow: [14.4, 2.0],
  wake: [14.6, 0.3, 1.4],    // flowers wake, start, stagger, each takes
  notice: 20.0,              // one is still asleep
  down: [20.5, 1.6],         // she floats down and sits in the grass beside it
  stir: 22.9,                // the bud stirs; she smiles and keeps waiting
  lookAway: [23.3, 1.4],     // she looks up at the sky a while: giving it room
  runtLift: [24.9, 1.4],     // it lifts on its own, when it is ready
  runtOpen: [26.2, 1.0],
  hold: 27.2,                // it turns to her: hold
  up: [28.1, 2.0],           // back up into the sky
  blush: [30.3, 1.2],        // every flower is looking at her
  words: [31.5, 2.6],        // written in, line by line
  nod: 34.3,                 // the whole field bows to her, middle outward
  live: 35.7,
  returnAt: 22.0,            // later visits join here: beside the runt, waiting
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
  sizeU: 0.62, y: 0.47, yLand: 0.5, maxName: 24,
};
