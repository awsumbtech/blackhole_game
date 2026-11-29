// ─── MeteorStreak ───
// One job: a hot meteor's glowing ionised train, drawn along the path that
// meteor actually took ON SCREEN (ScreenPath, camera-relative), like a real
// meteor's train: attached to the head, brightest there, narrowing and
// fading with distance and age, gone within about two seconds, and it bends
// when the meteor's screen path bends. Its length follows the meteor's speed
// (it can only be as long as the path flown in that time). Stamps slices of
// the existing entry-streak and leading-heat caches; draws no new art.

import { tailFor, heatFor } from "../art.js";
import { ScreenPath } from "./ScreenPath.js";

export class MeteorStreak extends ScreenPath {
  static owned = new WeakMap();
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
  // A train fades out within LIFE frames (60 = 1 s) of the meteor passing.
  static LIFE = 120;
  static SLICES = 24;
  static TAPER = 0.35;
  static PAD_PX = 0.5;

  static for(e) {
    let s = MeteorStreak.owned.get(e);
    if (!s) {
      s = new MeteorStreak();
      MeteorStreak.owned.set(e, s);
    }
    return s;
  }

  constructor(ang = 0) {
    super(ang);
    this.heat = 0;
    this.at = { x: 0, y: 0, ang: 0, age: 0 };
  }

  reset() {
    super.reset();
    this.heat = 0;
  }

  /**
   * The train, drawn behind the meteor body. Slices of the painted streak
   * are laid along the recorded on-screen path, each narrower and fainter
   * than the one before. Returns false until there is a path to follow.
   */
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
    const wish = r * (MeteorStreak.STREAK_BASE + Math.min(MeteorStreak.STREAK_CAP, speed * MeteorStreak.STREAK_GAIN));
    this.span = wish;   // keep a path that long (the ring thins its points to cover it)
    const rec = this.length();
    const start = r * MeteorStreak.STREAK_OFFSET;
    const reach = Math.min(wish, rec);
    const span = reach - start;
    if (!(span > 0.5)) return false;
    const N = MeteorStreak.SLICES;
    const hgt = r * MeteorStreak.STREAK_HEIGHT;
    const cw = t.c.width, ch = t.c.height;
    let pad = 0;
    if (MeteorStreak.PAD_PX > 0 && ctx.getTransform) {
      const m = ctx.getTransform();
      const k = Math.hypot(m.a, m.b);
      if (k > 1e-6) pad = MeteorStreak.PAD_PX / k;
    }
    const base = alpha * MeteorStreak.STREAK_ALPHA * this.heat;
    let any = false;
    let px = sx, py = sy;
    this._place(start, this.at);
    px = sx + (this.at.x - this.sx);
    py = sy + (this.at.y - this.sy);
    let pAge = this.at.age;
    for (let i = 0; i < N; i++) {
      const d1 = start + span * (i + 1) / N;
      this._place(d1, this.at);
      const qx = sx + (this.at.x - this.sx);
      const qy = sy + (this.at.y - this.sy);
      const qAge = this.at.age;
      const dx = qx - px, dy = qy - py;
      const seg = Math.hypot(dx, dy);
      const tMid = (i + 0.5) / N;
      const age = (pAge + qAge) / 2;
      const life = 1 - age / MeteorStreak.LIFE;
      if (seg > 1e-4 && life > 0) {
        const a = base * life;
        if (a > 0.01) {
          const sx0 = cw * i / N, sw = cw / N;
          const h = hgt * (1 - MeteorStreak.TAPER * tMid);
          ctx.save();
          ctx.globalAlpha = a;
          ctx.translate((px + qx) / 2, (py + qy) / 2);
          ctx.rotate(Math.atan2(dy, dx));
          ctx.drawImage(t.c, sx0, 0, sw, ch, -seg / 2, -h / 2, seg + pad, h);
          ctx.restore();
          any = true;
        }
      }
      px = qx; py = qy; pAge = qAge;
    }
    return any;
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
