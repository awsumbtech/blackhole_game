// Screen-space world overlays: landmark arrival banner and the gentle off-screen
// edge hint toward the nearest landmark when nearby edible food runs thin.
// Blits painted EdgeCue motes plus text labels only; holds no mutable state.

import { EdgeCue } from "./EdgeCue.js";

export class WorldOverlay {
  static BANNER_FADE_IN = 60;
  static BANNER_HOLD_END = 240;
  static BANNER_FADE_OUT = 90;
  static BANNER_ALPHA = 0.55;
  static BANNER_SHORT_H = 520;
  static HINT_MIN_ALPHA = 0.02;
  static EDGE_MARGIN = 34;
  static TOP_CLEAR = 50;
  static BOTTOM_CLEAR = 120;
  static MOTE_ALPHA = 0.55;
  static LABEL_ALPHA = 0.5;
  static LABEL_DX = 30;
  static LABEL_DY = 26;
  static LABEL_Y_NUDGE = 4;
  static LABEL_PAD_X = 50;
  static LABEL_MIN_Y = 70;
  static LABEL_BOTTOM_PAD = 10;

  static smooth(t) {
    const u = Math.max(0, Math.min(1, t));
    return u * u * (3 - 2 * u);
  }

  static draw(ctx, world, state, w, h, breath, toWorldX, toWorldY) {
    if (!world) return;
    if (world.banner) this.drawBanner(ctx, world.banner, w, h);
    const hint = world.hint;
    const lm = hint && (hint.lm || hint.last);
    if (hint && hint.a > this.HINT_MIN_ALPHA && lm) {
      this.drawHint(ctx, hint, lm, state, w, h, breath, toWorldX, toWorldY);
    }
  }

  static drawBanner(ctx, banner, w, h) {
    const t = banner.age;
    const a = t < this.BANNER_FADE_IN
      ? this.smooth(t / this.BANNER_FADE_IN)
      : t > this.BANNER_HOLD_END
        ? 1 - this.smooth((t - this.BANNER_HOLD_END) / this.BANNER_FADE_OUT)
        : 1;
    ctx.save();
    ctx.globalAlpha = this.BANNER_ALPHA * a;
    ctx.font = "300 17px Outfit, system-ui, sans-serif";
    if ("letterSpacing" in ctx) ctx.letterSpacing = "4px";
    ctx.textAlign = "center";
    ctx.fillStyle = "#e9edff";
    ctx.shadowColor = "rgba(150, 160, 255, 0.6)";
    ctx.shadowBlur = 12;
    // Short landscape screens: the top HUD already owns y < ~100, so the name sits below it.
    const by = h < this.BANNER_SHORT_H ? Math.max(112, h * 0.34) : h * 0.2;
    ctx.fillText(banner.text.toUpperCase(), w / 2, by);
    ctx.restore();
  }

  static drawHint(ctx, hint, lm, state, w, h, breath, toWorldX, toWorldY) {
    const z = state.zoom;
    const sx = (toWorldX(lm.x) - state.camX) * z + w / 2;
    const sy = (toWorldY(lm.y) - state.camY) * z + h / 2;
    if (sx > 0 && sx < w && sy > 0 && sy < h) return;
    const plx = (state.playerX - state.camX) * z + w / 2;
    const ply = (state.playerY - state.camY) * z + h / 2;
    const ang = Math.atan2(sy - ply, sx - plx);
    const m = this.EDGE_MARGIN;
    const bottom = h - this.BOTTOM_CLEAR;
    const cx = Math.cos(ang);
    const cy = Math.sin(ang);
    let k = Infinity;
    if (cx > 0) k = Math.min(k, (w - m - plx) / cx);
    else if (cx < 0) k = Math.min(k, (m - plx) / cx);
    if (cy > 0) k = Math.min(k, (bottom - ply) / cy);
    else if (cy < 0) k = Math.min(k, (m + this.TOP_CLEAR - ply) / cy);
    if (!Number.isFinite(k)) return;
    const ex = plx + cx * k;
    const ey = ply + cy * k;
    const a = hint.a * (0.7 + breath * 0.3);
    ctx.save();
    EdgeCue.draw(ctx, ex, ey, ang, this.MOTE_ALPHA * a, 0);
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = this.LABEL_ALPHA * a;
    ctx.font = "400 11px Outfit, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = `rgba(${lm.rgb}, 1)`;
    const tx = Math.max(this.LABEL_PAD_X, Math.min(w - this.LABEL_PAD_X, ex - cx * this.LABEL_DX));
    const ty = Math.max(this.LABEL_MIN_Y, Math.min(bottom - this.LABEL_BOTTOM_PAD, ey - cy * this.LABEL_DY + this.LABEL_Y_NUDGE));
    ctx.fillText(lm.name, tx, ty);
    ctx.restore();
  }
}
