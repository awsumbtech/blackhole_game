// Camera look-ahead (v9.17.0). Plain numbers. CameraLookAhead reads these.
// The loop's dt is in 60Hz frames: dt 1 = 1/60 s (GameLoop divides ms by 16.67).
//
// Target offset = velocity * leadSeconds, then clamped. The clamp is a fraction
// of the shorter screen side, in world units (fraction * min(viewW, viewH)),
// so the same fraction is the same size on screen at every zoom.
// 0.16 sits just above a full-speed lead at the framed size
// (0.3s * 3.6 * shortSide/420 ≈ 0.154 of that side), so the 0.3s is kept
// and a faster drift later in a tier cannot lean further than this.
//
// The existing follow ease (Camera.FOLLOW 0.08) trails a steady drift by
// 11.5 frames. Held thrust settles slower than the speed cap (friction),
// so a framed cruise on a phone ends about 12px ahead of the hole.

export const lookAhead = {
  leadSeconds: 0.3,
  framesPerSecond: 60,
  smooth: 0.04,
  maxScreenFraction: 0.16,
  deadZone: 0.05,
  revealScale: 0
};
