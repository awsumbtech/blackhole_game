// CameraLookAhead
// The smoothed lead added to the camera's follow target. One job: turn the
// hole's velocity into a small world-space offset. Zoom, the tier pull-back
// and the growth-step ease belong to Camera and are not touched here.

import { lookAhead } from "../data/camera.js";

export class CameraLookAhead {
  constructor(state) {
    this.state = state;
    this.ox = 0;
    this.oy = 0;
    this.motionQuery = null;
  }

  reset() {
    this.ox = 0;
    this.oy = 0;
  }

  /** In-game Reduce Motion, or the device asking for reduced motion. */
  reduced() {
    const settings = this.state.settings;
    if (settings && settings.reduceMotion) return true;
    if (this.motionQuery) return !!this.motionQuery.matches;
    if (typeof matchMedia !== "function") return false;
    this.motionQuery = matchMedia("(prefers-reduced-motion: reduce)");
    return !!this.motionQuery.matches;
  }

  /**
   * Ease ox/oy toward velocity * leadSeconds, clamped.
   * dt is 60Hz frames. A tier reveal scales the target (0 eases it out).
   * Reduced motion holds the offset at zero.
   */
  update(dt) {
    if (this.reduced()) {
      this.ox = 0;
      this.oy = 0;
      return;
    }
    const s = this.state;
    let tx = 0;
    let ty = 0;
    const scale = s.reveal ? lookAhead.revealScale : 1;
    if (scale > 0) {
      const vx = s.playerVX;
      const vy = s.playerVY;
      const sp = Math.sqrt(vx * vx + vy * vy);
      if (sp > lookAhead.deadZone) {
        const lead = lookAhead.leadSeconds * lookAhead.framesPerSecond * scale;
        tx = vx * lead;
        ty = vy * lead;
        const mag = Math.sqrt(tx * tx + ty * ty);
        const view = Math.min(s.viewW, s.viewH);
        const cap = lookAhead.maxScreenFraction * view;
        if (mag > cap) {
          if (cap > 0) {
            const u = cap / mag;
            tx *= u;
            ty *= u;
          } else {
            tx = 0;
            ty = 0;
          }
        }
      }
    }
    const a = 1 - Math.exp(-lookAhead.smooth * dt);
    this.ox += (tx - this.ox) * a;
    this.oy += (ty - this.oy) * a;
  }
}
