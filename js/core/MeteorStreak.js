// ─── MeteorStreak ───
// One job: aim a hot meteor's entry streak and heated leading edge from the
// step that meteor actually took in the world, using CometTail's hold, ease,
// and jump-guard rules. Camera pan, player steering, and zoom are not part
// of the step. Stamps the existing entry-streak and leading-heat caches;
// draws no new procedural art.

import { tailFor, heatFor } from "../art.js";

export class MeteorStreak {
  static owned = new WeakMap();
  static TAU = Math.PI * 2;
  // Per frame-time (dt 1 = one 60Hz frame), matching CometTail.
  static HOLD = 0.06;
  static FOLLOW = 0.7;
  static SPEED_UP = 0.62;
  static SPEED_DOWN = 0.09;
  static HEAT_SCALE = 0.9;
  static STILL_HEAT = 0.6;
  static HEAT_MIN = 0.05;
  static STREAK_BASE = 6;
  static STREAK_GAIN = 4;
  static STREAK_CAP = 4;
  static STREAK_HEIGHT = 1.6;
  static STREAK_OFFSET = 0.2;
  static STREAK_ALPHA = 0.85;
  static HEAT_ALPHA = 0.9;

  static wrap(a) {
    a = (a + Math.PI) % MeteorStreak.TAU;
    if (a < 0) a += MeteorStreak.TAU;
    return a - Math.PI;
  }

  static for(e) {
    let s = MeteorStreak.owned.get(e);
    if (!s) {
      s = new MeteorStreak();
      MeteorStreak.owned.set(e, s);
    }
    return s;
  }

  constructor(ang = 0) {
    this.ang = ang;
    this.have = false;
    this.aimed = false;
    this.sx = 0;
    this.sy = 0;
    this.speed = 0;
    this.heat = 0;
  }

  /** Forget the last world position. A teleport must not aim the streak. */
  reset() {
    this.have = false;
    this.aimed = false;
    this.speed = 0;
    this.heat = 0;
  }

  /**
   * x, y: meteor centre in world coordinates. Camera pan, steering, and zoom
   * do not move this point. A step longer than `limit` (view diagonal in world
   * units) is a respawn or jump: drop speed and keep the prior heading.
   */
  sample(x, y, dt = 1, limit = Infinity) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const frames = dt > 0 ? dt : 0;

    if (!this.have) {
      this.sx = x;
      this.sy = y;
      this.have = true;
      this.speed = 0;
      return;
    }

    const dx = x - this.sx;
    const dy = y - this.sy;
    const step = Math.hypot(dx, dy);
    if (step > limit) {
      this.speed = 0;
      this.sx = x;
      this.sy = y;
      return;
    }

    const inst = frames > 0 ? step / frames : 0;
    if (frames > 0) {
      const rate = inst >= this.speed ? MeteorStreak.SPEED_UP : MeteorStreak.SPEED_DOWN;
      const take = 1 - Math.pow(1 - rate, frames);
      this.speed += (inst - this.speed) * take;
    }
    if (step >= MeteorStreak.HOLD * frames && frames > 0) {
      const target = Math.atan2(-dy, -dx);
      if (!this.aimed) {
        this.ang = target;
        this.aimed = true;
      } else {
        const take = 1 - Math.pow(1 - MeteorStreak.FOLLOW, frames);
        this.ang += MeteorStreak.wrap(target - this.ang) * take;
      }
    }
    this.sx = x;
    this.sy = y;
  }

  /** Trailing glowing entry streak, drawn behind the meteor body. */
  drawStreak(ctx, sx, sy, r, rpx, alpha, color, baseSpeed, still = false, tailFn = tailFor) {
    if (!this.aimed || !(alpha > 0) || !(r > 0)) {
      this.heat = 0;
      return false;
    }
    const speed = this.speed;
    this.heat = Math.min(1, speed / (baseSpeed || 1) * MeteorStreak.HEAT_SCALE)
      * (still ? MeteorStreak.STILL_HEAT : 1);
    if (!(this.heat > MeteorStreak.HEAT_MIN)) return false;
    const t = tailFn ? tailFn(color, rpx, false, true) : null;
    if (!t || !t.c) return false;
    const len = r * (MeteorStreak.STREAK_BASE + Math.min(MeteorStreak.STREAK_CAP, speed * MeteorStreak.STREAK_GAIN));
    const hgt = r * MeteorStreak.STREAK_HEIGHT;
    ctx.save();
    ctx.globalAlpha = alpha * MeteorStreak.STREAK_ALPHA * this.heat;
    ctx.translate(sx, sy);
    ctx.rotate(this.ang);
    ctx.drawImage(t.c, r * MeteorStreak.STREAK_OFFSET, -hgt / 2, len, hgt);
    ctx.restore();
    return true;
  }

  /** Heated leading rim, drawn over the meteor body facing forward travel. */
  drawHeat(ctx, sx, sy, r, rpx, alpha, heatFn = heatFor) {
    if (!this.aimed || !(this.heat > MeteorStreak.HEAT_MIN) || !(alpha > 0) || !(r > 0)) return false;
    const hs = heatFn ? heatFn(rpx) : null;
    if (!hs || !hs.c) return false;
    const hd = hs.k * r;
    const lead = MeteorStreak.wrap(this.ang + Math.PI);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = alpha * this.heat * MeteorStreak.HEAT_ALPHA;
    ctx.translate(sx, sy);
    ctx.rotate(lead);
    ctx.drawImage(hs.c, -hd / 2, -hd / 2, hd, hd);
    ctx.restore();
    return true;
  }
}
