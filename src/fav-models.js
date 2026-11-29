// The two flowers the first garden never had: tulips and daffodils, built
// from the same 3D petal engine as the roses, cosmos and daisies.
import { TULIP3D, DAFFODIL3D } from './fav-config.js';
import { MATERIAL } from './config-flora.js';
import { rgbOf, mixc } from './light3d.js';
import { ramp, jitters, whorl, posed } from './models.js';
import { TAU, mix, darker } from './util.js';

// ---- tulips: two whorls of three broad petals cupped into a goblet ----
export function tulipModel(rng) {
  const T = TULIP3D;
  return { jit: jitters(rng, 6, T.jitter, T.delay), ...posed(rng, T.pose) };
}

export function tulipPalette(hex) {
  const T = TULIP3D.shade;
  const deep = rgbOf(darker(hex, T.deep)), mid = rgbOf(hex), edge = rgbOf(mix(hex, T.edgeTo, T.edge));
  const base = rgbOf(mix(darker(hex, T.base), T.baseTo, T.baseMix));
  return {
    front: ramp(base, mid, edge),
    back: ramp(mixc(base, deep, 0.5), deep, mixc(mid, edge, 0.4)),
    shadow: deep,
  };
}

export function tulipParts(f, e, pal, green, lod) {
  const T = TULIP3D;
  const parts = [];
  for (const ring of [T.outer, T.inner]) {
    whorl(parts, {
      n: 3, jit: ring === T.outer ? f.model.jit : f.model.jit.slice(3), az0: f.petalRot + ring.turn,
      ring: ring.ring, z0: ring.z, len: ring.len, wid: ring.wid, budLen: T.budLen,
      open: ring.open, curl: ring.curl, curlPow: T.curlPow, cup: ring.cup, shape: T.shape,
      strips: lod ? 1 : T.strips, ao: T.ao, front: pal.front, back: pal.back, mat: MATERIAL.petal,
      contact: lod ? 0 : T.contact, shadowRgb: pal.shadow, veins: lod ? 0 : T.veins, veinRgb: pal.shadow, delay: T.delay,
    }, e);
  }
  parts.push({ kind: 'ball', z: T.hip.z, rad: T.hip.rad, rgb: green, mat: MATERIAL.leafy, bias: T.hip.bias });
  return parts;
}

// ---- daffodils: six pale tepals and a ruffled trumpet ----
export function daffodilModel(rng) {
  const D = DAFFODIL3D;
  const c = D.colors[rng.int(0, D.colors.length - 1)];
  return { jit: jitters(rng, D.corona.n, D.jitter, D.delay), color: c, ...posed(rng, D.pose) };
}

export function daffodilParts(f, e, green, lod) {
  const D = DAFFODIL3D;
  const c = f.model.color;
  const tp = rgbOf(c.tepal), tpDeep = rgbOf(darker(c.tepal, D.tepalDeep)), tpEdge = rgbOf(mix(c.tepal, D.edgeTo, D.tepalEdge));
  const cr = rgbOf(c.corona), crDeep = rgbOf(darker(c.corona, D.coronaDeep)), crLip = rgbOf(mix(c.corona, c.lip, 0.7));
  const parts = [];
  parts.push({ kind: 'ball', z: D.hip.z, rad: D.hip.rad, rgb: green, mat: MATERIAL.leafy, bias: D.hip.bias });
  for (const k of [0, 1]) {
    const W = D.tepals;
    whorl(parts, {
      n: 3, jit: f.model.jit.slice(k * 3), az0: f.petalRot + k * (TAU / 6), ring: W.ring, z0: k * W.lift, len: W.len * (k ? W.innerLen : 1), wid: W.wid,
      budLen: W.budLen, open: W.open, curl: W.curl, curlPow: 2, cup: W.cup, shape: W.shape, strips: lod ? 1 : W.strips, ao: W.ao,
      front: ramp(tpDeep, tp, tpEdge), back: ramp(tpDeep, mixc(tp, tpDeep, 0.3), tp), mat: MATERIAL.petal,
      contact: lod ? 0 : W.contact, shadowRgb: tpDeep, veins: lod ? 0 : W.veins, veinRgb: tpDeep, delay: W.delay, bias: k ? 0.01 : 0,
    }, e);
  }
  const C = D.corona;
  whorl(parts, {
    n: C.n, jit: f.model.jit, az0: f.petalRot, ring: C.ring, z0: C.z, len: C.len, wid: C.wid, budLen: C.budLen,
    open: C.open, curl: C.curl, curlPow: C.curlPow, cup: C.cup, shape: C.shape, teeth: C.teeth, teethDepth: C.teethDepth,
    strips: lod ? 1 : C.strips, ao: C.ao, front: ramp(crDeep, cr, crLip), back: ramp(crDeep, cr, crLip), mat: MATERIAL.petal,
    contact: lod ? 0 : C.contact, shadowRgb: crDeep, delay: C.delay, bias: C.bias,
  }, e);
  const S = D.stamens;
  parts.push({ kind: 'stamens', n: S.n, len: S.len * e, spread: S.spread, dot: S.dot, lineRgb: crDeep, dotRgb: crLip, az0: f.petalRot, bias: 0.02 });
  return parts;
}
