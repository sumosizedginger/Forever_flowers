// The camera. Through the flood it sinks slowly toward her name; at the end it
// tips back, the field sliding away below faster than the sky, until she is
// lying in the flowers looking straight up. Everything here is a pure
// function of the show clock, so a frozen frame is always the same frame.
import { CAMERA } from './fav-config.js';
import { clamp01, easeInOutSine, smooth } from './util.js';

export function camera(T, L, anchorY) {
  const push = easeInOutSine(clamp01((T - CAMERA.push[0]) / (CAMERA.push[1] - CAMERA.push[0])));
  const u = clamp01((T - CAMERA.turn[0]) / (CAMERA.turn[1] - CAMERA.turn[0]));
  // the tilt starts slowly, carries, and lands softly
  const tilt = easeInOutSine(u);
  const zoom = 1 + CAMERA.zoom * push + CAMERA.zoom * 0.35 * tilt;
  return {
    push, tilt, zoom,
    ax: L.W / 2, ay: anchorY,
    field: tilt * L.H * CAMERA.fieldDrop,
    sky: tilt * L.H * CAMERA.skyDrop,
    lens: tilt * L.H * CAMERA.lensDrop,
    // the sky overhead arrives as the field leaves
    look: smooth((u - 0.34) / 0.36),
    lookScale: 1 + (CAMERA.lookFrom - 1) * (1 - smooth(u)),
    lookRise: -(1 - smooth(u)) * L.H * CAMERA.lookRise,
    fieldGone: u >= 1,
  };
}

// Set ctx to draw the field: zoomed about the anchor, slid down by the tilt.
export function fieldTransform(ctx, cam, dpr, extraZoom = 1, drop = cam.field) {
  const z = cam.zoom * extraZoom;
  ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * (cam.ax - cam.ax * z), dpr * (cam.ay - cam.ay * z + drop));
}
